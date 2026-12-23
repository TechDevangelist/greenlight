const fs = require('node:fs')
const Module = require('node:module')
const path = require('node:path')
const ts = require('typescript')

function load(relativePath, mocks) {
    const filename = path.resolve(__dirname, relativePath)
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
    }).outputText
    const loaded = new Module(filename, module)
    loaded.filename = filename
    loaded.paths = Module._nodeModulePaths(path.dirname(filename))
    const originalLoad = Module._load
    Module._load = function(request, parent, isMain) {
        return Object.hasOwn(mocks, request) ? mocks[request] : originalLoad.call(this, request, parent, isMain)
    }
    try {
        loaded._compile(code, filename)
        return loaded.exports
    } finally {
        Module._load = originalLoad
    }
}

function createFixture() {
    const state = []
    let index = 0
    let opened = 0
    let closed = 0
    let cleanup = () => {}
    const sent = []
    const React = {
        Fragment: Symbol('Fragment'),
        createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        useState: initial => {
            const current = index++
            if (!(current in state)) state[current] = initial
            return [state[current], value => { state[current] = value }]
        },
        useRef: () => ({ current: { showModal: () => opened++, close: () => closed++ } }),
        useId: () => 'message-id',
        useEffect: effect => { cleanup = effect() || (() => {}) },
    }
    const reactMock = { __esModule: true, default: React }
    const Dialog = load('../renderer/components/ui/dialog.tsx', { react: reactMock }).default
    const Header = load('../renderer/components/header.tsx', {
        react: reactMock,
        'next/link': { __esModule: true, default: () => null },
        'next/router': { useRouter: () => ({ pathname: '/home' }) },
        'react-i18next': { useTranslation: () => ({ t: key => key }) },
        '../lib/ipc': { __esModule: true, default: { send: (...args) => sent.push(args) } },
        './ui/dialog': { __esModule: true, default: Dialog },
    }).default
    global.window = { Greenlight: { isWebUI: () => false } }
    return {
        Dialog, sent,
        renderHeader: () => { index = 0; return Header({ gamertag: 'test', level: 1 }) },
        showModalCalls: () => opened,
        closeCalls: () => closed,
        cleanup: () => cleanup(),
    }
}

function createLogoutFixture() {
    const state = []
    let index = 0
    const sent = []
    const React = {
        Fragment: Symbol('Fragment'),
        createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        useState: initial => {
            const current = index++
            if (!(current in state)) state[current] = initial
            return [state[current], value => { state[current] = value }]
        },
        useRef: initial => ({ current: initial }),
        useEffect: () => {},
    }
    const reactMock = { __esModule: true, default: React }
    const ipc = { __esModule: true, default: { send: (...args) => sent.push(args) } }
    const translation = { useTranslation: () => ({ t: key => key }) }
    const Dialog = load('../renderer/components/ui/dialog.tsx', { react: reactMock }).default
    const Auth = load('../renderer/components/auth.tsx', {
        react: reactMock,
        'react-i18next': translation,
        '../lib/ipc': ipc,
        'next/image': { __esModule: true, default: 'Image' },
        '../components/ui/card': { __esModule: true, default: 'Card' },
        './ui/button': { __esModule: true, default: 'Button' },
        './ui/loader': { __esModule: true, default: 'Loader' },
        './ui/dialog': { __esModule: true, default: Dialog },
    }).default
    const SettingsHome = load('../renderer/pages/settings/home.tsx', {
        react: reactMock,
        'react-i18next': translation,
        '../../components/settings/LanguageSelector': { __esModule: true, default: 'LanguageSelector' },
        'next/head': { __esModule: true, default: 'Head' },
        'next/link': { __esModule: true, default: 'Link' },
        '../../lib/ipc': ipc,
        '../../components/settings/sidebar': { __esModule: true, default: 'SettingsSidebar' },
        'next/image': { __esModule: true, default: 'Image' },
        '../../public/images/logo.png': { __esModule: true, default: 'GreenlightLogo' },
        '../../components/ui/card': { __esModule: true, default: 'Card' },
        '../../components/ui/button': { __esModule: true, default: 'Button' },
        '../../components/ui/dialog': { __esModule: true, default: Dialog },
    }).default
    global.window = {
        Greenlight: {
            isWebUI: () => false,
            getVersion: () => 'test',
        },
    }

    return {
        Dialog,
        sent,
        renderAuth: (signedIn = true) => {
            index = 0
            return Auth({ signedIn, gamertag: 'test', gamerpic: '/test.png', gamerscore: '0' })
        },
        renderSettings: () => {
            index = 0
            return SettingsHome()
        },
    }
}

function createEndStreamFixture(preloading) {
    const state = []
    let index = 0
    let disconnected = 0
    let closed = 0
    let wentBack = 0
    const holder = { innerHTML: 'stream' }
    const React = {
        Fragment: Symbol('Fragment'),
        createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        useState: initial => {
            const current = index++
            if (!(current in state)) state[current] = initial
            return [state[current], value => { state[current] = value }]
        },
        useRef: initial => ({ current: initial }),
        useEffect: () => {},
    }
    const reactMock = { __esModule: true, default: React }
    const Dialog = load('../renderer/components/ui/dialog.tsx', { react: reactMock }).default
    const component = preloading ? '../renderer/components/ui/streampreload.tsx' : '../renderer/components/ui/streamcomponent.tsx'
    const Component = load(component, {
        react: reactMock,
        './dialog': { __esModule: true, default: Dialog },
        './button': { __esModule: true, default: 'Button' },
        './slider': { __esModule: true, default: 'Slider' },
        './loader': { __esModule: true, default: 'Loader' },
        './card': { __esModule: true, default: 'Card' },
        './progressbar': { __esModule: true, default: 'ProgressBar' },
        'uplot': { __esModule: true, default: function UPlot() {} },
        'xbox-xcloud-player': { __esModule: true, default: function Player() {} },
        '../../lib/ipc': { __esModule: true, default: {} },
        '../../context/userContext': { useSettings: () => ({ settings: {} }) },
        '../../lib/mousesensitivitypatch': { getEstimatedPointer: () => 0 },
        'react-i18next': { useTranslation: () => ({ t: key => key }) },
    }).default
    global.document = { getElementById: id => id === 'streamComponentHolder' ? holder : null }
    global.window = { history: { back: () => { wentBack++ } } }
    return {
        Dialog, holder,
        render: () => {
            index = 0
            return Component({
                onDisconnect: () => { disconnected++ },
                xPlayer: { close: () => { closed++ } },
            })
        },
        counts: () => ({ disconnected, closed, wentBack }),
    }
}

function createStreamFixture() {
    const state = []
    let index = 0
    let effect
    let cleanup = () => {}
    let nextTimer = 0
    let playerState = () => Promise.resolve({ playerState: 'pending' })
    let historyBackCalls = 0
    const timers = new Map()
    const sent = []
    const originalSetInterval = global.setInterval
    const originalClearInterval = global.clearInterval
    global.setInterval = callback => {
        const id = ++nextTimer
        timers.set(id, callback)
        return id
    }
    global.clearInterval = id => timers.delete(id)

    const React = {
        Fragment: Symbol('Fragment'),
        createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        useState: initial => {
            const current = index++
            if (!(current in state)) state[current] = initial
            return [state[current], value => { state[current] = value }]
        },
        useEffect: callback => { effect = callback },
    }
    const reactMock = { __esModule: true, default: React }
    const Dialog = load('../renderer/components/ui/dialog.tsx', { react: reactMock }).default
    const Stream = load('../renderer/pages/stream/[serverid].tsx', {
        react: reactMock,
        'next/head': { __esModule: true, default: 'Head' },
        'next/router': { useRouter: () => ({ query: { serverid: 'console-id' } }) },
        'xbox-xcloud-player': { __esModule: true, default: function Player() {} },
        '../../context/userContext': { useSettings: () => ({ settings: {} }) },
        '../../context/dialogContext': { useAlert: () => () => {} },
        '../../components/ui/streamcomponent': { __esModule: true, default: 'StreamComponent' },
        '../../components/ui/streampreload': { __esModule: true, default: 'StreamPreload' },
        '../../components/ui/dialog': { __esModule: true, default: Dialog },
        '../../lib/gamepaddriver': { __esModule: true, default: function CompactGamepadDriver() {} },
        '../../lib/mousesensitivitypatch': { setMouseSensitivity: () => {} },
        '../../lib/keyboardsticks': { applyKeyboardSticks: () => {} },
        '../../lib/escapekey': { applyEscapeAsHome: () => {}, pressHomeButton: () => {} },
        '../../lib/streamresolution': { configureStreamResolution: () => {} },
        '../../lib/ipc': { __esModule: true, default: { send: (...args) => {
            sent.push(args)
            if (args[1] === 'startStream') return Promise.resolve('session-id')
            if (args[1] === 'getPlayerState') return playerState()
            return Promise.resolve()
        } } },
        'react-i18next': { useTranslation: () => ({ t: key => key }) },
    }).default
    global.window = { history: { back: () => { historyBackCalls++ } } }

    return {
        Dialog, sent,
        render: () => {
            index = 0
            const tree = Stream()
            cleanup()
            cleanup = effect() || (() => {})
            return tree
        },
        setPlayerState: callback => { playerState = callback },
        tick: () => { for (const callback of [...timers.values()]) callback() },
        timerCount: () => timers.size,
        historyBackCalls: () => historyBackCalls,
        cleanup: () => {
            cleanup()
            global.setInterval = originalSetInterval
            global.clearInterval = originalClearInterval
        },
    }
}

function createDialogProviderFixture() {
    const hooks = []
    let index = 0
    let mainListener
    let prefix = 'translated:'
    const listeners = {}
    const responses = []
    const React = {
        createContext: () => ({ Provider: Symbol('Provider') }),
        createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        useState: initial => {
            const current = index++
            if (!(current in hooks)) hooks[current] = initial
            return [hooks[current], value => {
                hooks[current] = typeof value === 'function' ? value(hooks[current]) : value
            }]
        },
        useRef: initial => {
            const current = index++
            if (!(current in hooks)) hooks[current] = { current: initial }
            return hooks[current]
        },
        useCallback: callback => { index++; return callback },
        useEffect: callback => {
            const current = index++
            if (!(current in hooks)) hooks[current] = callback()
        },
    }
    const reactMock = { __esModule: true, default: React }
    const Dialog = load('../renderer/components/ui/dialog.tsx', { react: reactMock }).default
    const { DialogProvider } = load('../renderer/context/dialogContext.tsx', {
        react: reactMock,
        'react-i18next': { useTranslation: () => ({ t: key => prefix + key }) },
        '../components/ui/dialog': { __esModule: true, default: Dialog },
    })
    global.window = {
        Greenlight: {
            onAppDialog: callback => { mainListener = callback; return () => {} },
            respondAppDialog: (...args) => responses.push(args),
        },
        addEventListener: (name, callback) => { listeners[name] = callback },
        removeEventListener: () => {},
    }
    return {
        Dialog, responses,
        render: () => { index = 0; return DialogProvider({ children: 'app' }) },
        setTranslationPrefix: value => { prefix = value },
        mainDialog: request => mainListener(request),
        reject: reason => listeners.unhandledrejection({ reason, promise: Promise.resolve() }),
    }
}

function find(node, predicate) {
    if (!node || typeof node !== 'object') return undefined
    if (predicate(node)) return node
    for (const child of node.props?.children || []) {
        const found = find(child, predicate)
        if (found) return found
    }
    return undefined
}

module.exports = { createFixture, createLogoutFixture, createEndStreamFixture, createStreamFixture, createDialogProviderFixture, find }
