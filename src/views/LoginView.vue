<script setup>
import { ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { Activity, ArrowRight, LockKeyhole, Mail } from 'lucide-vue-next'
import { useAuthStore } from '../stores/useAuthStore.js'
import { obtenirDestinationConnexion } from '../utils/roleNavigation.js'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const email = ref('')
const motDePasse = ref('')
const erreurConnexion = ref('')

async function soumettre() {
  erreurConnexion.value = ''
  try {
    await authStore.connecter(email.value, motDePasse.value)
    await authStore.attendreSession()
    const destination = obtenirDestinationConnexion(authStore.profil?.role, route.query.redirect)
    if (!destination) {
      await authStore.deconnecter()
      throw new Error('Le rôle enregistré pour ce compte est absent ou invalide. Contactez l’administrateur.')
    }
    await router.replace(destination)
  } catch (error) {
    erreurConnexion.value = error.message || authStore.erreur || 'La connexion a échoué.'
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-visual">
      <div class="auth-brand"><span class="icon-mark"><Activity /></span><span>Egy-MediChat</span></div>
      <div class="auth-copy"><p>Espace médical connecté</p><h1>Vos soins, organisés simplement.</h1><p>Prenez rendez-vous, suivez votre file d'attente et échangez avec votre équipe médicale en temps réel.</p></div>
      <p class="muted">© 2026 Egy-MediChat</p>
    </section>

    <section class="auth-form-area">
      <form class="auth-form" @submit.prevent="soumettre">
        <p class="accent-text">Bienvenue</p>
        <h2>Connexion</h2>
        <p>Accédez à votre espace professionnel ou patient.</p>
        <label>Adresse e-mail<div class="input-shell"><Mail :size="19" /><input v-model="email" type="email" required placeholder="nom@exemple.com" /></div></label>
        <label>Mot de passe<div class="input-shell"><LockKeyhole :size="19" /><input v-model="motDePasse" type="password" required minlength="6" placeholder="••••••••" /></div></label>
        <p v-if="erreurConnexion || authStore.erreur" class="error-message">{{ erreurConnexion || authStore.erreur }}</p>
        <button :disabled="authStore.chargement" class="primary-button">{{ authStore.chargement ? 'Connexion...' : 'Se connecter' }}<ArrowRight :size="18" /></button>
        <p class="auth-footer">Nouveau patient ? <RouterLink to="/inscription">Créer un compte</RouterLink></p>
      </form>
    </section>
  </main>
</template>
