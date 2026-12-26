const assert = require('node:assert/strict')
const test = require('node:test')
const { createFixture, createLogoutFixture, createEndStreamFixture, createStreamFixture, createDialogProviderFixture, find } = require('./dialog-ui.fixture.cjs')

test('quit confirmation can be cancelled or confirmed without a native dialog', () => {
    const fixture = createFixture()
    let tree = fixture.renderHeader()
    find(tree, node => node.props?.id === 'actionBarLogo').props.onClick()
    tree = fixture.renderHeader()
    let dialog = find(tree, node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'header.quitQuestion')
    assert.equal(dialog.props.children[0].props.autoFocus, true)
    dialog.props.children[0].props.onClick()
    assert.equal(find(fixture.renderHeader(), node => node.type === fixture.Dialog), undefined)
    assert.deepEqual(fixture.sent, [])

    find(fixture.renderHeader(), node => node.props?.id === 'actionBarLogo').props.onClick()
    dialog = find(fixture.renderHeader(), node => node.type === fixture.Dialog)
    dialog.props.children[1].props.onClick()
    assert.deepEqual(fixture.sent, [['app', 'quit']])
})

test('in-window dialog opens modally and Escape cancels it', () => {
    const fixture = createFixture()
    let cancelled = false
    const tree = fixture.Dialog({ message: 'Enter code ABCD', onCancel: () => { cancelled = true }, children: [] })
    assert.equal(tree.type, 'dialog')
    assert.equal(fixture.showModalCalls(), 1)
    let prevented = false
    tree.props.onCancel({ preventDefault: () => { prevented = true } })
    assert.equal(prevented, true)
    assert.equal(cancelled, true)
    fixture.cleanup()
    assert.equal(fixture.closeCalls(), 1)
})

test('account logout confirmation uses the in-window dialog', () => {
    const fixture = createLogoutFixture()
    let tree = fixture.renderAuth()
    find(tree, node => node.props?.label === 'auth.logoutBtn').props.onClick()
    tree = fixture.renderAuth()
    let dialog = find(tree, node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'auth.logoutQuestion')
    dialog.props.children[0].props.onClick()
    assert.equal(find(fixture.renderAuth(), node => node.type === fixture.Dialog), undefined)
    assert.deepEqual(fixture.sent, [])

    find(fixture.renderAuth(), node => node.props?.label === 'auth.logoutBtn').props.onClick()
    dialog = find(fixture.renderAuth(), node => node.type === fixture.Dialog)
    dialog.props.children[1].props.onClick()
    assert.deepEqual(fixture.sent, [['app', 'clearData']])
})

test('settings logout confirmation uses the in-window dialog', () => {
    const fixture = createLogoutFixture()
    let tree = fixture.renderSettings()
    find(tree, node => node.props?.label === 'settings.about.logout').props.onClick()
    tree = fixture.renderSettings()
    let dialog = find(tree, node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'settings.about.logoutQuestion')
    dialog.props.onCancel()
    assert.equal(find(fixture.renderSettings(), node => node.type === fixture.Dialog), undefined)
    assert.deepEqual(fixture.sent, [])

    find(fixture.renderSettings(), node => node.props?.label === 'settings.about.logout').props.onClick()
    dialog = find(fixture.renderSettings(), node => node.type === fixture.Dialog)
    dialog.props.children[1].props.onClick()
    assert.deepEqual(fixture.sent, [['app', 'clearData']])
})

test('clear-data confirmation does nothing on cancel and clears only on confirmation', () => {
    const fixture = createLogoutFixture()
    find(fixture.renderAuth(false), node => node.props?.label === 'auth.clearDataBtn').props.onClick()
    let dialog = find(fixture.renderAuth(false), node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'auth.clearDataQuestion')
    dialog.props.onCancel()
    assert.deepEqual(fixture.sent, [])
    find(fixture.renderAuth(false), node => node.props?.label === 'auth.clearDataBtn').props.onClick()
    dialog = find(fixture.renderAuth(false), node => node.type === fixture.Dialog)
    dialog.props.children[1].props.onClick()
    assert.deepEqual(fixture.sent, [['app', 'clearData']])
})

for (const preloading of [true, false]) {
    test(`end-stream confirmation preserves cancel and confirm behavior while ${preloading ? 'loading' : 'playing'}`, () => {
        const fixture = createEndStreamFixture(preloading)
        const open = () => find(fixture.render(), node => node.props?.title === 'streamWindow.endStreamBtn').props.onClick()
        open()
        let dialog = find(fixture.render(), node => node.type === fixture.Dialog)
        assert.equal(dialog.props.message, 'streamWindow.endStreamConfirmMessage')
        dialog.props.onCancel()
        assert.deepEqual(fixture.counts(), { disconnected: 0, closed: 0, wentBack: 0 })
        open()
        dialog = find(fixture.render(), node => node.type === fixture.Dialog)
        dialog.props.children[1].props.onClick()
        assert.deepEqual(fixture.counts(), {
            disconnected: 1,
            closed: preloading ? 0 : 1,
            wentBack: preloading ? 1 : 0,
        })
    })
}

test('failed console session shows one in-window error and returns after dismissal', async t => {
    const fixture = createStreamFixture()
    t.after(() => fixture.cleanup())
    fixture.render()
    await Promise.resolve()
    fixture.render()
    let resolveOlderRequest
    fixture.setPlayerState(() => new Promise(resolve => { resolveOlderRequest = resolve }))
    fixture.tick()
    fixture.setPlayerState(() => Promise.resolve({
        playerState: 'failed',
        errorDetails: { code: 'WNSError', message: 'WaitingForServerToRegister' },
    }))
    fixture.tick()
    await Promise.resolve()
    await Promise.resolve()
    resolveOlderRequest({
        playerState: 'failed',
        errorDetails: { code: 'WNSError', message: 'WaitingForServerToRegister' },
    })
    await Promise.resolve()

    const dialog = find(fixture.render(), node => node.type === fixture.Dialog)
    assert.match(dialog.props.message, /errors\.unableToStartStreamSession/)
    assert.match(dialog.props.message, /errors\.streamErrorResult failed/)
    assert.match(dialog.props.message, /\[WNSError\] WaitingForServerToRegister/)
    assert.equal(fixture.sent.filter(([, action]) => action === 'stopStream').length, 1)
    assert.equal(fixture.timerCount(), 0)
    assert.equal(dialog.props.children[0].props.autoFocus, true)
    dialog.props.onCancel()
    assert.equal(fixture.historyBackCalls(), 1)
})

test('player-state request errors show an in-window dialog and retry after dismissal', async t => {
    const fixture = createStreamFixture()
    t.after(() => fixture.cleanup())
    fixture.render()
    await Promise.resolve()
    fixture.render()
    fixture.setPlayerState(() => Promise.reject(new Error('Connection lost')))
    fixture.tick()
    await Promise.resolve()
    const dialog = find(fixture.render(), node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'errors.failedToGetPlayerState\nConnection lost')
    assert.equal(fixture.timerCount(), 0)
    dialog.props.children[0].props.onClick()
    assert.equal(find(fixture.render(), node => node.type === fixture.Dialog), undefined)
    assert.equal(fixture.timerCount(), 1)
    assert.equal(fixture.historyBackCalls(), 0)
})

test('queued dialogs translate main-process messages, avoid duplicates, and preserve actions', () => {
    const fixture = createDialogProviderFixture()
    let tree = fixture.render()
    tree.props.value('first error')
    const request = {
        id: 7,
        message: [{ key: 'updater.newReleaseAvailable' }, { text: '\n2.5.0' }],
        buttons: ['updater.downloadBtn', 'updater.laterBtn'],
        defaultId: 0,
        cancelId: 1,
    }
    fixture.mainDialog(request)
    fixture.mainDialog(request)
    let dialog = find(fixture.render(), node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'first error')
    dialog.props.onCancel()
    dialog = find(fixture.render(), node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'translated:updater.newReleaseAvailable\n2.5.0')
    assert.equal(dialog.props.children[0][0].props.children[0], 'translated:updater.downloadBtn')
    fixture.setTranslationPrefix('new-language:')
    dialog = find(fixture.render(), node => node.type === fixture.Dialog)
    assert.equal(dialog.props.message, 'new-language:updater.newReleaseAvailable\n2.5.0')
    dialog.props.onCancel()
    assert.deepEqual(fixture.responses, [[7, 1]])
    assert.equal(find(fixture.render(), node => node.type === fixture.Dialog), undefined)
})
