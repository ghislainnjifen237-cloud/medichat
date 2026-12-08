import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router/index.js'
import { useAuthStore } from './stores/useAuthStore.js'
import './style.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

async function demarrerApplication() {
  await useAuthStore(pinia).initialiserSession()
  app.use(router)
  app.mount('#app')
}

demarrerApplication()
