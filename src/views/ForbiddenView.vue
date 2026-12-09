<script setup>
import { ShieldAlert } from 'lucide-vue-next'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/useAuthStore.js'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const roleActuel = authStore.profil?.role || 'aucun rôle chargé'
const pagesParRole = {
  PATIENT: '/patient',
  MEDECIN: '/medecin',
  SECRETAIRE: '/secretaire',
  ADMIN: '/admin',
}
const pageAdaptee = pagesParRole[authStore.profil?.role]
const accesAdminDemande = route.query.page === '/admin'

async function deconnecter() {
  await authStore.deconnecter()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <main class="register-page"><section class="card forbidden-card"><span class="icon-mark"><ShieldAlert :size="30" /></span><h1>Accès refusé</h1><p class="muted">Page demandée : {{ route.query.page || 'espace protégé' }}</p><p>Rôle chargé pour votre compte : <strong>{{ roleActuel }}</strong></p><p v-if="authStore.erreur" class="error-message">Impossible de charger votre profil : {{ authStore.erreur }}</p><p v-else-if="!authStore.profil" class="error-message">Votre compte est connecté, mais aucun profil correspondant n’a été chargé dans Firestore. Vérifiez le document users/{uid} et que son champ role vaut PATIENT, MEDECIN, SECRETAIRE ou ADMIN.</p><template v-else-if="accesAdminDemande && authStore.profil.role !== 'ADMIN'"><p class="error-message">La connexion a réussi, mais ce compte n’a pas le rôle administrateur. Son identifiant Firebase est <strong>{{ authStore.firebaseUser?.uid }}</strong>.</p><p class="muted">Dans Firebase Console → Firestore Database → collection <strong>users</strong>, ouvrez le document portant cet identifiant et réglez son champ <strong>role</strong> sur <strong>ADMIN</strong>. Ensuite, déconnectez-vous puis reconnectez-vous. Ne modifiez pas les règles pour contourner ce contrôle.</p></template><p v-else class="muted">Cette page n’est pas accessible à ce rôle.</p><RouterLink v-if="pageAdaptee" :to="pageAdaptee" class="primary-button">Ouvrir mon espace</RouterLink><button v-else class="primary-button" @click="deconnecter">Se déconnecter</button></section></main>
</template>
