// Configuration centralisée des routes et gardes par rôle.
import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/useAuthStore.js'

const routes = [
  { path: '/', redirect: '/connexion' },
  { path: '/connexion', name: 'login', component: () => import('../views/LoginView.vue'), meta: { public: true } },
  { path: '/inscription', name: 'register', component: () => import('../views/RegisterView.vue'), meta: { public: true } },
  { path: '/patient', name: 'patient', component: () => import('../views/PatientView.vue'), meta: { roles: ['PATIENT'] } },
  { path: '/medecin', name: 'medecin', component: () => import('../views/MedecinView.vue'), meta: { roles: ['MEDECIN'] } },
  { path: '/secretaire', name: 'secretaire', component: () => import('../views/SecretaireView.vue'), meta: { roles: ['SECRETAIRE', 'ADMIN'] } },
  { path: '/admin', name: 'admin', component: () => import('../views/AdminView.vue'), meta: { roles: ['ADMIN'] } },
  { path: '/messagerie', name: 'messagerie', component: () => import('../views/MessagerieView.vue'), meta: { roles: ['PATIENT', 'MEDECIN'] } },
  { path: '/non-autorise', name: 'forbidden', component: () => import('../views/ForbiddenView.vue'), meta: { public: true } },
  { path: '/:pathMatch(.*)*', redirect: '/connexion' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  await authStore.attendreSession()

  if (to.name === 'login' && authStore.firebaseUser) {
    const accueil = {
      PATIENT: 'patient',
      MEDECIN: 'medecin',
      SECRETAIRE: 'secretaire',
      ADMIN: 'admin',
    }[authStore.profil?.role]
    return accueil ? { name: accueil } : { name: 'forbidden' }
  }

  if (to.meta.public) {
    return true
  }

  if (!authStore.firebaseUser) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.roles?.length) {
    const role = authStore.profil?.role
    if (!role || !to.meta.roles.includes(role)) {
      return { name: 'forbidden', query: { page: to.path } }
    }
  }

  return true
})

export default router
