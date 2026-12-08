<script setup>
import { computed, onMounted, ref } from 'vue'
import { ShieldCheck, Users, CalendarRange, Activity, Search } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { modifierProfilProfessionnel, obtenirDonneesAdministration } from '../services/adminService.js'

const authStore = useAuthStore()
const utilisateurs = ref([])
const rendezVous = ref([])
const recherche = ref('')
const chargement = ref(true)
const erreur = ref('')
const retour = ref('')
const rolesModifies = ref({})
const specialitesModifiees = ref({})
const roles = ['PATIENT', 'MEDECIN', 'SECRETAIRE', 'ADMIN']
const utilisateursFiltres = computed(() => utilisateurs.value.filter((utilisateur) =>
  `${utilisateur.prenom ?? ''} ${utilisateur.nom ?? ''} ${utilisateur.email ?? ''} ${utilisateur.role ?? ''}`
    .toLocaleLowerCase('fr').includes(recherche.value.trim().toLocaleLowerCase('fr')),
))
const indicateurs = computed(() => [
  { label: 'Utilisateurs', valeur: utilisateurs.value.length, icone: Users, couleur: 'metric-teal' },
  { label: 'Rendez-vous', valeur: rendezVous.value.length, icone: CalendarRange, couleur: 'metric-blue' },
  { label: 'Rendez-vous confirmés', valeur: rendezVous.value.filter((item) => item.statut === 'CONFIRME').length, icone: Activity, couleur: 'metric-violet' },
])

onMounted(async () => {
  try {
    const donnees = await obtenirDonneesAdministration()
    utilisateurs.value = donnees.utilisateurs
    rendezVous.value = donnees.rendezVous
    rolesModifies.value = Object.fromEntries(donnees.utilisateurs.map((utilisateur) => [utilisateur.id, utilisateur.role]))
    specialitesModifiees.value = Object.fromEntries(donnees.utilisateurs.map((utilisateur) => [utilisateur.id, utilisateur.specialite ?? '']))
  } catch (error) {
    erreur.value = error.message
  } finally {
    chargement.value = false
  }
})

async function changerRole(utilisateur) {
  const role = rolesModifies.value[utilisateur.id] ?? utilisateur.role
  erreur.value = ''
  retour.value = ''
  try {
    const specialite = specialitesModifiees.value[utilisateur.id] ?? ''
    await modifierProfilProfessionnel(utilisateur.id, { role, specialite })
    utilisateur.role = role
    utilisateur.specialite = specialite
    retour.value = `Rôle mis à jour pour ${utilisateur.prenom} ${utilisateur.nom}.`
  } catch (error) {
    erreur.value = error.message
  }
}
</script>

<template>
  <AppShell title="Administration" subtitle="Pilotage global de la plateforme">
    <div class="dashboard-grid">
      <article v-for="item in indicateurs" :key="item.label" class="card card-padding"><div class="row"><div><p class="muted">{{ item.label }}</p><b class="metric-value">{{ item.valeur }}</b></div><span class="icon-mark" :class="item.couleur"><component :is="item.icone" :size="20" /></span></div></article>
    </div>
    <section class="card card-padding admin-panel">
      <div class="row"><div class="ticket-info"><ShieldCheck class="accent-icon" /><div><h3>Comptes et rôles</h3><p class="muted">Les comptes sont créés via l’inscription, puis leur rôle est géré ici.</p></div></div><label class="input-shell search-shell"><Search :size="17" /><input v-model="recherche" type="search" placeholder="Nom, e-mail ou rôle" /></label></div>
      <p v-if="chargement" role="status">Chargement des données…</p>
      <p v-if="erreur" class="error-message" role="alert">{{ erreur }}</p>
      <p v-if="retour" class="success-message" role="status">{{ retour }}</p>
      <div v-for="utilisateur in utilisateursFiltres" :key="utilisateur.id" class="list-item admin-user-row">
        <div><b>{{ utilisateur.prenom }} {{ utilisateur.nom }}</b><p class="muted">{{ utilisateur.email }}</p></div>
        <div class="role-editor"><select v-model="rolesModifies[utilisateur.id]" :disabled="utilisateur.id === authStore.firebaseUser?.uid" :aria-label="`Rôle de ${utilisateur.prenom} ${utilisateur.nom}`"><option v-for="role in roles" :key="role" :value="role">{{ role }}</option></select><input v-if="(rolesModifies[utilisateur.id] ?? utilisateur.role) === 'MEDECIN'" v-model="specialitesModifiees[utilisateur.id]" aria-label="Spécialité du médecin" placeholder="Spécialité" /><button class="secondary-button" :disabled="utilisateur.id === authStore.firebaseUser?.uid || ((rolesModifies[utilisateur.id] ?? utilisateur.role) === utilisateur.role && (specialitesModifiees[utilisateur.id] ?? '') === (utilisateur.specialite ?? ''))" @click="changerRole(utilisateur)">Enregistrer</button></div>
      </div>
      <p v-if="!chargement && !utilisateursFiltres.length" class="empty-text">Aucun compte correspondant.</p>
    </section>
  </AppShell>
</template>

<style scoped>
.role-editor { display: flex; align-items: center; gap: 8px; }
.role-editor select { min-height: 42px; border: 1px solid #dce3ec; border-radius: 10px; padding: 0 10px; background: #fff; }
.admin-user-row { flex-wrap: wrap; }
@media (max-width: 680px) { .role-editor { width: 100%; } .role-editor select { flex: 1; } }
</style>
