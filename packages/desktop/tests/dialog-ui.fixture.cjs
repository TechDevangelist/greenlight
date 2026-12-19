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
        renderAuth: () => {
            index = 0
            return Auth({ signedIn: true, gamertag: 'test', gamerpic: '/test.png', gamerscore: '0' })
        },
        renderSettings: () => {
            index = 0
            return SettingsHome()
        },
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

module.exports = { createFixture, createLogoutFixture, find }
