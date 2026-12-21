import { createApp } from 'vue'
import WorkbenchApp from './WorkbenchApp.vue'
import widgetMeta from 'virtual:d2-workbench-widget'

const app = createApp(WorkbenchApp, { widgetMeta })
app.mount('#app')
