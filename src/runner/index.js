'use strict'

const { startLocalDashboard, prepareLocalUserDir } = require('./local.js')
const { startDockerDashboard, buildDockerRunArgs } = require('./docker.js')

async function startLiveDashboard (opts = {}) {
    const backend = opts.backend === 'docker' ? 'docker' : 'local'
    if (backend === 'docker') {
        return startDockerDashboard(opts)
    }
    return startLocalDashboard(opts)
}

module.exports = {
    startLiveDashboard,
    startLocalDashboard,
    startDockerDashboard,
    prepareLocalUserDir,
    buildDockerRunArgs
}
