'use strict'

const path = require('node:path')
const fs = require('node:fs')
const { createRequire } = require('node:module')
const { pathToFileURL } = require('node:url')

function resolvePeer (pkgName, { cwd = process.cwd() } = {}) {
    const candidates = []
    if (cwd) {
        const pkgJsonPath = path.join(cwd, 'package.json')
        candidates.push(fs.existsSync(pkgJsonPath) ? pkgJsonPath : path.join(cwd, 'noop.js'))
    }
    for (const anchor of candidates) {
        try {
            const req = createRequire(anchor)
            return req.resolve(pkgName)
        } catch {
            // Try next resolution strategy
        }
    }
    try {
        return require.resolve(pkgName)
    } catch {
        return null
    }
}

function makeMissingPeerError (pkgName, reason) {
    const hint = `Missing optional peer dependency "${pkgName}".${reason ? ' ' + reason : ''}\nInstall it with:\n  npm install -D ${pkgName}`
    const err = new Error(hint)
    err.code = 'D2_MISSING_PEER'
    err.peer = pkgName
    return err
}

function requirePeer (pkgName, opts = {}) {
    const resolved = resolvePeer(pkgName, opts)
    if (!resolved) {
        throw makeMissingPeerError(pkgName, opts.reason)
    }
    return require(resolved)
}

async function importPeer (pkgName, opts = {}) {
    const resolved = resolvePeer(pkgName, opts)
    if (!resolved) {
        throw makeMissingPeerError(pkgName, opts.reason)
    }
    return import(pathToFileURL(resolved).href)
}

module.exports = {
    resolvePeer,
    requirePeer,
    importPeer,
    makeMissingPeerError
}
