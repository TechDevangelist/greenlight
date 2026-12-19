const assert = require('node:assert/strict')
const test = require('node:test')
const { createFixture, find } = require('./dialog-ui.fixture.cjs')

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
