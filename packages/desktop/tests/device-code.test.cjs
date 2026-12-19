const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const Module = require('node:module')
const path = require('node:path')
const test = require('node:test')
const typescript = require('typescript')

function loadTypescript(relativePath, mocks) {
    const filename = path.resolve(__dirname, relativePath)
    const source = fs.readFileSync(filename, 'utf8')
    const compiled = typescript.transpileModule(source, {
        compilerOptions: { module: typescript.ModuleKind.CommonJS },
    }).outputText
    const loaded = new Module(filename, module)
    loaded.filename = filename
    loaded.paths = Module._nodeModulePaths(path.dirname(filename))
    const originalLoad = Module._load
    Module._load = function(request, parent, isMain) {
        return Object.hasOwn(mocks, request) ? mocks[request] : originalLoad.call(this, request, parent, isMain)
    }
    try {
        loaded._compile(compiled, filename)
        return loaded.exports
    } finally {
        Module._load = originalLoad
    }
}

function deferred() {
    let resolve, reject
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail })
    return { promise, resolve, reject }
}

function setupAuthentication() {
    const poll = deferred()
    const sent = []
    const errors = []
    class TokenStore { load() {} }
    class Msal {
        setDefaultHeaders() {}
        doDeviceCodeAuth() { return Promise.resolve({ message: 'Enter code ABCD', device_code: 'secret' }) }
        doPollForDeviceCodeAuth(code) {
            assert.equal(code, 'secret')
            return poll.promise
        }
    }
    const Authentication = loadTypescript('../main/authentication.ts', {
        electron: { dialog: { showErrorBox: (...args) => errors.push(args) } },
        './helpers': {},
        './helpers/tokenstore': { default: TokenStore },
        'xal-node': { Msal },
        i18next: { default: { t: key => key } },
    }).default
    const application = {
        log() {},
        _store: { get: () => '' },
        _mainWindow: { isDestroyed: () => false, webContents: { send: (...args) => sent.push(args) } },
    }
    const auth = new Authentication(application)
    let tokensRequested = false
    auth.getTokens = () => { tokensRequested = true }
    return { auth, poll, sent, errors, tokensRequested: () => tokensRequested }
}

test('device code is sent locally while polling, then cleared on success', async () => {
    const { auth, poll, sent, tokensRequested } = setupAuthentication()
    auth.startAuthflow()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(auth._isAuthenticating, true)
    assert.equal(auth._deviceCodeMessage, 'Enter code ABCD')
    assert.deepEqual(sent, [['device-code', 'Enter code ABCD']])
    poll.resolve({})
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(auth._deviceCodeMessage, null)
    assert.deepEqual(sent[1], ['device-code', null])
    assert.equal(tokensRequested(), true)
})

test('failed polling clears the device code and reports the error', async () => {
    const { auth, poll, sent, errors } = setupAuthentication()
    auth.startAuthflow()
    await new Promise(resolve => setImmediate(resolve))
    poll.reject(new Error('expired'))
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(auth._isAuthenticating, false)
    assert.equal(auth._deviceCodeMessage, null)
    assert.deepEqual(sent[1], ['device-code', null])
    assert.equal(errors.length, 1)
})

test('preload registers before requesting the current code and unsubscribes', () => {
    const ipcRenderer = new EventEmitter()
    ipcRenderer.send = channel => {
        assert.equal(channel, 'device-code-ready')
        ipcRenderer.emit('device-code', {}, 'already available')
    }
    const { Preload } = loadTypescript('../main/preload.ts', {
        electron: { ipcRenderer, contextBridge: { exposeInMainWorld() {} }, shell: {} },
    })
    const received = []
    const remove = Preload.onDeviceCode(message => received.push(message))
    ipcRenderer.emit('device-code', {}, null)
    remove()
    ipcRenderer.emit('device-code', {}, 'ignored')
    assert.deepEqual(received, ['already available', null])
})
