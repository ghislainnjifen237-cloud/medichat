<script setup>
import { ShieldAlert } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
</script>

<template>
  <main class="register-page"><section class="card forbidden-card"><span class="icon-mark"><ShieldAlert :size="30" /></span><h1>Accès refusé</h1><p class="muted">Votre rôle ne permet pas d'accéder à cette page.</p><RouterLink to="/connexion" class="primary-button">Retour</RouterLink></section></main>
</template>
