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
        showError: message => { errors.push(message); return Promise.resolve(0) },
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

test('main dialogs wait for the local window, serialize, and reject foreign responses', async () => {
    const ipcMain = new EventEmitter()
    const messages = []
    const webContents = { send: (...args) => messages.push(args) }
    const window = { webContents, isDestroyed: () => false }
    const AppDialogs = loadTypescript('../main/helpers/app-dialogs.ts', { electron: { ipcMain } }).default
    const dialogs = new AppDialogs(() => window)
    const options = { message: [{ text: 'first' }], buttons: ['dialog.ok'], defaultId: 0, cancelId: 0 }
    const first = dialogs.show(options)
    const second = dialogs.show({ ...options, message: [{ text: 'second' }] })
    assert.equal(messages.length, 0)
    ipcMain.emit('app-dialog-ready', { sender: {} })
    assert.equal(messages.length, 0)
    ipcMain.emit('app-dialog-ready', { sender: webContents })
    assert.equal(messages.length, 1)
    assert.equal(messages[0][1].message[0].text, 'first')
    const firstId = messages[0][1].id
    ipcMain.emit('app-dialog-response', { sender: {} }, firstId, 0)
    ipcMain.emit('app-dialog-response', { sender: webContents }, firstId, 9)
    assert.equal(messages.length, 1)
    ipcMain.emit('app-dialog-response', { sender: webContents }, firstId, 0)
    assert.equal(await first, 0)
    assert.equal(messages[1][1].message[0].text, 'second')
    dialogs.windowLoading()
    ipcMain.emit('app-dialog-ready', { sender: webContents })
    assert.equal(messages[2][1].id, messages[1][1].id)
    ipcMain.emit('app-dialog-response', { sender: webContents }, messages[2][1].id, 0)
    assert.equal(await second, 0)
})

test('preload subscribes to app dialogs before signaling readiness', () => {
    const ipcRenderer = new EventEmitter()
    const sent = []
    ipcRenderer.send = (...args) => {
        sent.push(args)
        if(args[0] === 'app-dialog-ready') ipcRenderer.emit('app-dialog', {}, { id: 1 })
    }
    const { Preload } = loadTypescript('../main/preload.ts', {
        electron: { ipcRenderer, contextBridge: { exposeInMainWorld() {} }, shell: {} },
    })
    const received = []
    const remove = Preload.onAppDialog(request => received.push(request))
    Preload.respondAppDialog(1, 0)
    remove()
    ipcRenderer.emit('app-dialog', {}, { id: 2 })
    assert.deepEqual(received, [{ id: 1 }])
    assert.deepEqual(sent, [['app-dialog-ready'], ['app-dialog-response', 1, 0]])
})

test('updater opens the release only when Download is selected', async () => {
    const opened = []
    const options = []
    let response = 1
    const { showUpdateDialog } = loadTypescript('../main/helpers/updater.ts', {
        electron: { default: { app: { getVersion: () => '2.4.2' }, shell: { openExternal: url => opened.push(url) } } },
        axios: { default: {} },
        'compare-versions': { compare: () => false },
        'github-url-to-object': { default: () => null },
        '../../package.json': { default: {} },
    })
    const application = { _dialogs: { show: dialog => { options.push(dialog); return Promise.resolve(response) } } }
    const release = { tag_name: 'v2.5.0', body: 'notes', html_url: 'https://example.com/release' }
    showUpdateDialog(release, application)
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(opened, [])
    assert.deepEqual(options[0].buttons, ['updater.downloadBtn', 'updater.laterBtn'])
    response = 0
    showUpdateDialog(release, application)
    await new Promise(resolve => setImmediate(resolve))
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(opened, [release.html_url])
})

for (const failingStep of ['token', 'send']) {
    test(`MSAL ${failingStep} failure marks the stream session failed`, async () => {
        const StreamManager = loadTypescript('../main/helpers/streammanager.ts', {}).default
        const originalSetTimeout = global.setTimeout
        let runMonitor
        global.setTimeout = callback => { runMonitor = callback }
        try {
            const api = {
                getStreamState: () => Promise.resolve({ state: 'ReadyToConnect' }),
                sendMSALAuth: () => Promise.reject(new Error('send failed')),
            }
            const application = {
                log() {},
                _xHomeApi: api,
                _authentication: { _msal: {
                    getMsalToken: () => failingStep === 'token'
                        ? Promise.reject(new Error('token failed'))
                        : Promise.resolve({ data: { lpt: 'test' } }),
                } },
            }
            const manager = new StreamManager(application)
            manager._sessions.test = { id: 'test', type: 'home', playerState: 'pending' }
            manager.monitorSession('test')
            runMonitor()
            await new Promise(resolve => setImmediate(resolve))
            assert.equal(manager.getSession('test').playerState, 'failed')
            assert.deepEqual(manager.getSession('test').errorDetails, {
                code: 'MSALAuthError',
                message: `${failingStep} failed`,
            })
        } finally {
            global.setTimeout = originalSetTimeout
        }
    })
}
