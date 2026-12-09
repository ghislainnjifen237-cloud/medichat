import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router/index.js'
import { useAuthStore } from './stores/useAuthStore.js'
import './style.css'

try {
  document.documentElement.dataset.theme = localStorage.getItem('medichat-theme') === 'dark' ? 'dark' : 'light'
} catch {
  document.documentElement.dataset.theme = 'light'
}

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

async function demarrerApplication() {
  await useAuthStore(pinia).initialiserSession()
  app.use(router)
  app.mount('#app')
}

demarrerApplication()
