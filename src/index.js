'use strict'

const { createWidgetHarness } = require('./server.js')
const { assertValidD2Package, inspectD2Package } = require('./bundle.js')
const { mountD2Widget, createD2VitestConfig, createMockSocket, createMockDataTracker } = require('./vue.js')
const { startLiveDashboard, prepareLocalUserDir, buildDockerRunArgs } = require('./runner/index.js')
const { createD2PlaywrightTest, openTwoClients, assertZeroExternalRequests, testOfflineReconnect } = require('./playwright.js')

module.exports = {
    createWidgetHarness,
    assertValidD2Package,
    inspectD2Package,
    mountD2Widget,
    createD2VitestConfig,
    createMockSocket,
    createMockDataTracker,
    startLiveDashboard,
    prepareLocalUserDir,
    buildDockerRunArgs,
    createD2PlaywrightTest,
    openTwoClients,
    assertZeroExternalRequests,
    testOfflineReconnect
}
