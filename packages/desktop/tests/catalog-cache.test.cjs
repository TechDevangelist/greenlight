const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const vm = require('node:vm')
const ts = require('typescript')

function createManager(stores, options = {}) {
    class Store {
        constructor(config = {}) {
            this.data = stores[config.name || 'config'] ||= {}
        }
        get(key, fallback) {
            return Object.hasOwn(this.data, key) ? this.data[key] : fallback
        }
        has(key) {
            return Object.hasOwn(this.data, key)
        }
        set(key, value) {
            if (options.failWrite) throw new Error('catalog write failed')
            this.data[key] = value
        }
        delete(key) {
            delete this.data[key]
        }
    }
    class HTTP {
        post() {
            return Promise.resolve({ Products: options.products })
        }
    }
    const source = fs.readFileSync(path.join(__dirname, '../main/helpers/titlemanager.ts'), 'utf8')
    const code = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    const exports = {}
    vm.runInNewContext(code, {
        exports,
        require(name) {
            if (name === 'electron-store') return { default: Store }
            if (name === './http') return { default: HTTP }
            throw new Error(`unexpected module ${name}`)
        },
        console: { log() {} },
    })
    return new exports.default({ log() {} })
}

test('migrates the old catalog without changing other settings', () => {
    const catalog = { product: { XCloudTitleId: 'title' } }
    const stores = { config: { xcloud_catalog_cache: catalog, user: { signedIn: true } } }
    createManager(stores)
    assert.equal(stores['xcloud-catalog-cache'].catalog, catalog)
    assert.equal(Object.hasOwn(stores.config, 'xcloud_catalog_cache'), false)
    assert.equal(stores.config.user.signedIn, true)
})

test('keeps the original catalog if migration fails', () => {
    const catalog = { product: {} }
    const stores = { config: { xcloud_catalog_cache: catalog } }
    assert.throws(() => createManager(stores, { failWrite: true }), /catalog write failed/)
    assert.equal(stores.config.xcloud_catalog_cache, catalog)
})

test('does not overwrite an already migrated catalog', () => {
    const catalog = { newer: {} }
    const stores = { config: { xcloud_catalog_cache: { older: {} } }, 'xcloud-catalog-cache': { catalog } }
    createManager(stores)
    assert.equal(stores['xcloud-catalog-cache'].catalog, catalog)
    assert.equal(Object.hasOwn(stores.config, 'xcloud_catalog_cache'), false)
})

test('restores titles from the migrated catalog', async () => {
    const catalog = { product: { XCloudTitleId: 'title', ProductTitle: 'Cached Game' } }
    const stores = { config: { xcloud_catalog_cache: catalog } }
    const manager = createManager(stores)
    await manager.setCloudTitles({ results: [{ titleId: 'title', details: {} }] })
    assert.equal(manager.findTitle('title').catalogDetails.ProductTitle, 'Cached Game')
})

test('writes refreshed catalog data outside the settings store', async () => {
    const products = { product: { XCloudTitleId: 'title', StoreId: 'product', ProductTitle: 'Game' } }
    const stores = { config: { user: { signedIn: true } } }
    const manager = createManager(stores, { products })
    await manager.setCloudTitles({ results: [{ titleId: 'title', details: { productId: 'product' } }] })
    assert.equal(stores['xcloud-catalog-cache'].catalog.product.ProductTitle, 'Game')
    assert.equal(Object.hasOwn(stores.config, 'xcloud_catalog_cache'), false)
})
