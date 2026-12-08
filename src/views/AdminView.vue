<script setup>
import { ShieldCheck, Users, CalendarRange, Activity } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'

const indicateurs = [
  { label: 'Utilisateurs', valeur: '—', icone: Users, couleur: 'metric-teal' },
  { label: 'Rendez-vous', valeur: '—', icone: CalendarRange, couleur: 'metric-blue' },
  { label: 'Services actifs', valeur: '—', icone: Activity, couleur: 'metric-violet' },
]
</script>

<template>
  <AppShell title="Administration" subtitle="Pilotage global de la plateforme">
    <div class="dashboard-grid">
      <article v-for="item in indicateurs" :key="item.label" class="card card-padding"><div class="row"><div><p class="muted">{{ item.label }}</p><b class="metric-value">{{ item.valeur }}</b></div><span class="icon-mark" :class="item.couleur"><component :is="item.icone" :size="20" /></span></div></article>
    </div>
    <section class="card card-padding admin-panel"><div class="ticket-info"><ShieldCheck class="accent-icon" /><div><h3>Tableau de bord administrateur</h3><p class="muted">Gestion des utilisateurs, rôles et configuration système.</p></div></div></section>
  </AppShell>
</template>
