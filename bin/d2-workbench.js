#!/usr/bin/env node
'use strict'

const { startWorkbench } = require('../src/workbench/server.js')

function parseArgs (argv) {
    const out = { cwd: process.cwd() }
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        if (arg === '--widget' && argv[i + 1]) out.widget = argv[++i]
        else if (arg === '--port' && argv[i + 1]) out.port = Number(argv[++i])
        else if (arg === '--entry' && argv[i + 1]) out.entry = argv[++i]
        else if (arg === '--cwd' && argv[i + 1]) out.cwd = argv[++i]
    }
    return out
}

async function main () {
    const opts = parseArgs(process.argv.slice(2))
    const wb = await startWorkbench(opts)
    console.log(`\n  D2 Workbench ready for "${wb.widgetName}": ${wb.url}\n`)

    const shutdown = async () => {
        await wb.close()
        process.exit(0)
    }
    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err.message || err)
        process.exit(1)
    })
}

module.exports = { startWorkbench }
