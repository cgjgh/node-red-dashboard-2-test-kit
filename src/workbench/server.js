'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { readD2Manifest } = require('../utils/manifest.js')
const { importPeer } = require('../utils/peer.js')
const { createLocalCjsPlugin } = require('../vue.js')

const VIRTUAL_ID = 'virtual:d2-workbench-widget'
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_ID

async function startWorkbench (opts = {}) {
    const cwd = path.resolve(opts.cwd || process.cwd())
    const kitRoot = path.resolve(__dirname, '..', '..')
    const workbenchRoot = __dirname

    const manifest = readD2Manifest(cwd)
    const widgetNames = Object.keys(manifest.widgets)
    const widgetName = opts.widget || widgetNames[0]
    if (!widgetName || !manifest.widgets[widgetName]) {
        throw new Error(`Widget "${widgetName || ''}" not found in package.json "node-red-dashboard-2.widgets". Available: ${widgetNames.join(', ') || '(none)'}`)
    }
    const widgetMeta = manifest.widgets[widgetName]
    const entryPath = path.resolve(cwd, opts.entry || 'ui/index.js')
    if (!fs.existsSync(entryPath)) {
        throw new Error(`Workbench entry not found: ${entryPath}`)
    }

    const viteMod = await importPeer('vite', { cwd, reason: 'd2-workbench requires Vite.' })
    const vueMod = await importPeer('@vitejs/plugin-vue', { cwd, reason: 'd2-workbench requires @vitejs/plugin-vue.' })
    const createServer = viteMod.createServer || (viteMod.default && viteMod.default.createServer)
    if (typeof createServer !== 'function') {
        throw new Error('Could not resolve Vite createServer() from installed "vite" package.')
    }
    const vuePlugin = vueMod.default || vueMod

    const entryUrl = entryPath.replace(/\\/g, '/')
    const componentName = widgetMeta.component
    const defaultProps = opts.defaultProps || {}

    const virtualPlugin = {
        name: 'd2-workbench-virtual',
        resolveId (id) {
            if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID
            return null
        },
        load (id) {
            if (id !== RESOLVED_VIRTUAL_ID) return null
            return [
                `import * as WidgetMod from ${JSON.stringify(entryUrl)}`,
                `const component = WidgetMod[${JSON.stringify(componentName)}] || WidgetMod.default`,
                `export default {`,
                `  component,`,
                `  widgetName: ${JSON.stringify(widgetName)},`,
                `  packageName: ${JSON.stringify(manifest.name)},`,
                `  entry: ${JSON.stringify(entryUrl)},`,
                `  defaultProps: ${JSON.stringify(defaultProps)}`,
                `}`
            ].join('\n')
        }
    }

    const server = await createServer({
        root: workbenchRoot,
        configFile: false,
        logLevel: opts.logLevel || 'info',
        plugins: [
            virtualPlugin,
            createLocalCjsPlugin(),
            vuePlugin()
        ],
        server: {
            host: '127.0.0.1',
            port: opts.port !== undefined ? Number(opts.port) : 5179,
            strictPort: false,
            fs: {
                allow: [cwd, kitRoot]
            }
        }
    })

    await server.listen()
    const addr = server.httpServer && server.httpServer.address()
    const port = addr && typeof addr === 'object' ? addr.port : (opts.port || 5179)
    const url = `http://127.0.0.1:${port}/`

    return {
        server,
        url,
        port,
        widgetName,
        close: () => server.close()
    }
}

module.exports = {
    VIRTUAL_ID,
    startWorkbench
}
