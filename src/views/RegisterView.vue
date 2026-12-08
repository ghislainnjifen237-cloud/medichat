<script setup>
import { ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { Activity, ArrowLeft, UserPlus } from 'lucide-vue-next'
import { useAuthStore } from '../stores/useAuthStore.js'
import { RoleUtilisateur } from '../constants/enums.js'

const router = useRouter()
const authStore = useAuthStore()
const formulaire = ref({ prenom: '', nom: '', email: '', telephone: '', motDePasse: '' })

async function soumettre() {
  try {
    await authStore.inscrire({ ...formulaire.value, role: RoleUtilisateur.PATIENT })
    router.push('/patient')
  } catch (error) {
    console.error(error)
  }
}
</script>

<template>
  <main class="register-page">
    <form class="card register-form" @submit.prevent="soumettre">
      <RouterLink to="/connexion" class="back-link"><ArrowLeft :size="17" /> Retour</RouterLink>
      <div class="profile-row"><span class="brand-mark"><Activity /></span><div><p class="profile-name">Egy-MediChat</p><p class="profile-role">Créer un compte patient</p></div></div>
      <div class="register-grid">
        <label class="field">Prénom<input v-model="formulaire.prenom" required /></label>
        <label class="field">Nom<input v-model="formulaire.nom" required /></label>
        <label class="field full-field">E-mail<input v-model="formulaire.email" type="email" required /></label>
        <label class="field full-field">Téléphone<input v-model="formulaire.telephone" type="tel" /></label>
        <label class="field full-field">Mot de passe<input v-model="formulaire.motDePasse" type="password" required minlength="6" /></label>
      </div>
      <p v-if="authStore.erreur" class="error-message">{{ authStore.erreur }}</p>
      <button class="primary-button register-button"><UserPlus :size="18" /> Créer mon compte</button>
    </form>
  </main>
</template>

<style>
.register-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px 16px;
  background: #f5f7fb;
}

.card {
  width: 100%;
  max-width: 640px;
  border: 1px solid #edf1f5;
  border-radius: 24px;
  background: #fff;
  padding: 40px;
  box-shadow: 0 18px 50px rgba(23,32,51,.12);
}

.back-link {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
  color: #718096;
  font-size: 14px;
  font-weight: 800;
}

.profile-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: #0d9488;
  color: #fff;
}

.profile-name { margin: 0; font-weight: 800; }
.profile-role { margin: 4px 0 0; color: #718096; font-size: 14px; }
.register-grid { display: grid; grid-template-columns: repeat(2,1fr); gap: 16px; }
.field { display: grid; gap: 8px; font-size: 14px; font-weight: 800; }
.field input { width: 100%; height: 46px; border: 1px solid #dce3ec; border-radius: 10px; padding: 0 14px; outline: none; }
.field input:focus { border-color: #0d9488; }
.full-field { grid-column: 1/-1; }
.error-message { margin-top: 20px; padding: 12px; border-radius: 10px; background: #fff1f2; color: #be123c; }
.primary-button { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 48px; margin-top: 24px; border: 0; border-radius: 10px; background: #0d9488; color: #fff; font-weight: 800; }

@media (max-width: 680px) {
  .card { padding: 24px 18px; }
  .register-grid { grid-template-columns: 1fr; }
  .full-field { grid-column: auto; }
}
</style>
