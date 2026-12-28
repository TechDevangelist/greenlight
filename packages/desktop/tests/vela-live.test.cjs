const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')
const ts = require('typescript')

function loadHelper() {
    const source = fs.readFileSync(
        path.join(__dirname, '../main/helpers/lossless-scaling.ts'),
        'utf8',
    )
    const code = ts.transpileModule(source, {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
            esModuleInterop: true,
        },
    }).outputText
    const exports = {}
    vm.runInNewContext(code, {
        exports,
        require(name) {
            if(name === 'node:fs') return fs
            if(name === 'node:os') return os
            if(name === 'node:path') return path
            throw new Error(`unexpected module ${name}`)
        },
        process,
        console,
    })
    return exports
}

test('writes Vela split compare while preserving other live settings', () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'greenlight-vela-'))
    const live = path.join(temp, 'npufg-123.ini')
    fs.writeFileSync(live, 'fg=1\nmult=2\ncompare=0\nfg_quality=quality\n')

    const helper = loadHelper()
    const failures = helper.setVelaLiveIniCompare([live], 50)

    assert.equal(failures.length, 0)
    const content = fs.readFileSync(live, 'utf8')
    assert.match(content, /^fg=1$/m)
    assert.match(content, /^mult=2$/m)
    assert.match(content, /^compare=50$/m)
    assert.match(content, /^fg_quality=quality$/m)
})

test('writes Vela frame generation enable and multiplier live keys', () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'greenlight-vela-'))
    const live = path.join(temp, 'npufg-123.ini')
    fs.writeFileSync(live, 'fg=0\ncompare=25\n')

    const helper = loadHelper()
    assert.equal(helper.setVelaLiveIniFrameGeneration(live, true, 3), true)
    let content = fs.readFileSync(live, 'utf8')
    assert.match(content, /^compare=25$/m)
    assert.match(content, /^fg=1$/m)
    assert.match(content, /^mult=3$/m)

    assert.equal(helper.setVelaLiveIniFrameGeneration(live, false, 3), true)
    content = fs.readFileSync(live, 'utf8')
    assert.match(content, /^compare=25$/m)
    assert.match(content, /^fg=0$/m)
    assert.match(content, /^mult=3$/m)
})
