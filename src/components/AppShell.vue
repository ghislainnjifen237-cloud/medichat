<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/useAuthStore.js'
import { CalendarDays, ChevronRight, LogOut, Menu, MessageCircle, Stethoscope, Ticket, UserCog, Users, X } from 'lucide-vue-next'

const props = defineProps({ title: { type: String, required: true }, subtitle: { type: String, default: '' } })
const router = useRouter()
const authStore = useAuthStore()
const menuOuvert = ref(false)

const navigationParRole = {
  PATIENT: [{ label: 'Mes rendez-vous', chemin: '/patient', icone: CalendarDays }, { label: 'Messagerie', chemin: '/messagerie', icone: MessageCircle }],
  MEDECIN: [{ label: 'Consultation', chemin: '/medecin', icone: Stethoscope }, { label: 'Messagerie', chemin: '/messagerie', icone: MessageCircle }],
  SECRETAIRE: [{ label: 'Rendez-vous', chemin: '/secretaire', icone: Users }, { label: 'File d’attente', chemin: '/secretaire', icone: Ticket }],
  ADMIN: [{ label: 'Administration', chemin: '/admin', icone: UserCog }],
}
const navigation = computed(() => navigationParRole[authStore.profil?.role] ?? [])

function fermerMenu(event) {
  if (event.key === 'Escape') menuOuvert.value = false
}
onMounted(() => window.addEventListener('keydown', fermerMenu))
onUnmounted(() => window.removeEventListener('keydown', fermerMenu))

async function deconnecter() {
  await authStore.deconnecter()
  router.push('/connexion')
}
</script>

<template>
  <div class="app-layout">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark"><Stethoscope :size="22" /></div>
        <div><p class="brand-name">Egy-MediChat</p><p class="brand-subtitle">Santé connectée</p></div>
      </div>

      <nav class="sidebar-nav">
        <RouterLink v-for="item in navigation" :key="item.chemin + item.label" :to="item.chemin" class="nav-link">
          <component :is="item.icone" :size="19" /> {{ item.label }}
        </RouterLink>
      </nav>

      <div class="sidebar-profile">
        <div class="profile-row">
          <div class="avatar">{{ authStore.profil?.prenom?.[0] ?? 'U' }}{{ authStore.profil?.nom?.[0] ?? '' }}</div>
          <div><p class="profile-name">{{ authStore.profil?.prenom }} {{ authStore.profil?.nom }}</p><p class="profile-role">{{ authStore.profil?.role }}</p></div>
        </div>
        <button class="text-button" @click="deconnecter"><LogOut :size="18" /> Déconnexion</button>
      </div>
    </aside>

    <div class="app-main">
      <header class="topbar">
        <button class="menu-button" aria-label="Ouvrir le menu" :aria-expanded="menuOuvert" @click="menuOuvert = true"><Menu :size="20" /></button>
        <div><h1>{{ props.title }}</h1><p v-if="props.subtitle">{{ props.subtitle }}</p></div>
        <span class="mobile-avatar" role="img" aria-label="Profil utilisateur">{{ authStore.profil?.prenom?.[0] ?? 'U' }}</span>
      </header>
      <main class="content"><slot /></main>
    </div>

    <div v-if="menuOuvert" class="mobile-menu open" @keydown="fermerMenu">
      <button class="mobile-overlay" aria-label="Fermer le menu" @click="menuOuvert = false" />
      <aside class="mobile-drawer">
        <div class="row"><span class="brand-name">Egy-MediChat</span><button class="menu-button" aria-label="Fermer le menu" @click="menuOuvert = false"><X :size="20" /></button></div>
        <nav class="sidebar-nav">
          <RouterLink v-for="item in navigation" :key="item.label" :to="item.chemin" class="nav-link" @click="menuOuvert = false">
            <component :is="item.icone" :size="19" /> {{ item.label }} <ChevronRight :size="18" />
          </RouterLink>
        </nav>
        <button class="text-button" @click="deconnecter"><LogOut :size="18" /> Déconnexion</button>
      </aside>
    </div>
  </div>
</template>

<style>
.app-layout {
  min-height: 100vh;
  display: flex;
  background-color: #f8fafc;
  color: #374151;
}

.sidebar {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  width: 18rem;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #e5e7eb;
  background-color: #fff;
}

.brand {
  display: flex;
  align-items: center;
  padding: 1.25rem 1.5rem;
}

.brand-mark {
  display: grid;
  place-items: center;
  height: 2.75rem;
  width: 2.75rem;
  border-radius: 1.25rem;
  background-color: #0d9488;
  color: #fff;
}

.brand-name { font-weight: 800; }
.brand-subtitle { font-size: 0.75rem; color: #6b7280; }

.sidebar-nav {
  flex: 1;
  padding: 1.25rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  color: #596579;
  font-weight: 700;
}

.nav-link:hover,
.nav-link.router-link-active {
  background: #eafaf7;
  color: #0f766e;
}

.sidebar-profile {
  border-top: 1px solid #edf1f5;
  padding: 1rem;
}

.profile-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.avatar {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #172033;
  color: #fff;
  font-weight: 800;
}

.profile-name { margin: 0; font-size: 14px; font-weight: 800; }
.profile-role { margin: 2px 0 0; color: #718096; font-size: 12px; }

.app-main {
  min-height: 100vh;
  width: 100%;
  margin-left: 18rem;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  min-height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  background: #fff;
  border-bottom: 1px solid #e3e8ef;
}

.topbar h1 { margin: 0; font-size: 24px; }
.topbar p { margin: 4px 0 0; color: #718096; }
.content { max-width: 1500px; margin: 0 auto; padding: 28px 32px; }
.mobile-menu { display: none; }

.menu-button,
.mobile-avatar { display: none; }

.mobile-overlay {
  position: absolute;
  inset: 0;
  border: 0;
  background: rgba(23,32,51,.45);
}

.mobile-drawer {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: min(82%, 340px);
  padding: 20px;
  background: #fff;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

@media (max-width: 1024px) {
  .sidebar { display: none; }
  .app-main { margin-left: 0; }
  .menu-button { display: grid; width: 42px; height: 42px; place-items: center; border: 1px solid #dce3ec; border-radius: 10px; background: #fff; }
  .mobile-avatar { display: grid; width: 40px; height: 40px; place-items: center; border: 0; border-radius: 50%; background: #172033; color: #fff; }
  .topbar { min-height: 66px; padding: 0 16px; }
  .topbar p { display: none; }
  .topbar h1 { font-size: 19px; }
  .content { padding: 18px 16px; }
  .mobile-menu.open { display: block; position: fixed; inset: 0; z-index: 50; }
}
</style>
