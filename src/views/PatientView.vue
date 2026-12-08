<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarDays, Clock3, MessageCircle, Search, Stethoscope, XCircle } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { useRdvStore } from '../stores/useRdvStore.js'
import { obtenirMedecins } from '../services/rendezVousService.js'
import { formaterDateHeure } from '../utils/dates.js'

const authStore = useAuthStore()
const rdvStore = useRdvStore()
const router = useRouter()
const medecins = ref([])
const recherche = ref('')
const chargementMedecins = ref(false)
const erreurMedecins = ref('')
const retour = ref('')
const medecinsFiltres = () => {
  const texte = recherche.value.trim().toLocaleLowerCase('fr')
  if (!texte) return medecins.value
  return medecins.value.filter((medecin) =>
    `${medecin.prenom ?? ''} ${medecin.nom ?? ''} ${medecin.specialite ?? ''}`.toLocaleLowerCase('fr').includes(texte),
  )
}

onMounted(async () => {
  rdvStore.observer({ patientId: authStore.firebaseUser?.uid })
  chargementMedecins.value = true
  try {
    medecins.value = await obtenirMedecins()
  } catch (error) {
    erreurMedecins.value = error.message
  } finally {
    chargementMedecins.value = false
  }
})
onUnmounted(() => rdvStore.nettoyerListener())

async function rechercherCreneaux(medecin) {
  try {
    await rdvStore.chargerCreneaux(medecin.id)
  } catch {
    // L'erreur détaillée est affichée depuis le store.
  }
}
async function reserver(creneau) {
  retour.value = ''
  try {
    await rdvStore.reserver({ patientId: authStore.firebaseUser.uid, medecinId: creneau.medecinId, creneauId: creneau.id, motif: 'Consultation médicale' })
    await rdvStore.chargerCreneaux(creneau.medecinId)
    retour.value = 'Votre rendez-vous est confirmé.'
  } catch {
    // L'erreur détaillée est affichée depuis le store.
  }
}
async function annuler(rendezVous) {
  retour.value = ''
  try {
    await rdvStore.annuler(rendezVous.id)
    retour.value = 'Votre rendez-vous a été annulé et le créneau est de nouveau disponible.'
  } catch {
    // L'erreur détaillée est affichée depuis le store.
  }
}
function contacter(medecinId) {
  router.push({ name: 'messagerie', query: medecinId ? { medecin: medecinId } : {} })
}
</script>

<template>
  <AppShell title="Mes rendez-vous" subtitle="Réservez et suivez vos consultations">
    <div class="page-grid">
      <section class="stack">
        <div class="card card-padding">
          <label class="field">Rechercher un médecin ou une spécialité<div class="input-shell"><Search :size="18" /><input v-model="recherche" type="search" placeholder="Ex. cardiologie, Amine…" /></div></label>
          <p v-if="erreurMedecins" class="error-message">{{ erreurMedecins }}</p>
        </div>

        <p v-if="rdvStore.erreur" class="error-message">{{ rdvStore.erreur }}</p>
        <p v-if="retour" class="success-message" role="status">{{ retour }}</p>
        <p v-if="rdvStore.chargement" class="muted" role="status">Chargement…</p>
        <div v-if="!chargementMedecins && !medecinsFiltres().length" class="empty-card">Aucun médecin trouvé. Contactez l’accueil pour compléter l’annuaire.</div>
        <div class="stack">
          <article v-for="medecin in medecinsFiltres()" :key="medecin.id" class="card card-padding">
            <div class="row"><div class="ticket-info"><span class="icon-mark"><Stethoscope :size="20" /></span><div><h3>{{ medecin.prenom }} {{ medecin.nom }}</h3><p class="muted">{{ medecin.specialite || 'Médecine générale' }}</p></div></div><button class="secondary-button" @click="contacter(medecin.id)"><MessageCircle :size="17" /> Écrire</button></div>
            <button class="text-button" @click="rechercherCreneaux(medecin)">Voir les disponibilités</button>
            <div v-if="rdvStore.creneaux.some((item) => item.medecinId === medecin.id)" class="creneaux-grid">
              <article v-for="creneau in rdvStore.creneaux.filter((item) => item.medecinId === medecin.id)" :key="creneau.id" class="creneau-card">
                <p><CalendarDays :size="16" /> {{ formaterDateHeure(creneau.dateHeureDebut) }}</p>
                <button class="secondary-button full-width" :disabled="rdvStore.chargement" @click="reserver(creneau)">Réserver ce créneau</button>
              </article>
            </div>
          </article>
        </div>
      </section>

      <aside class="stack">
        <div class="card card-padding"><h3>Mes rendez-vous</h3>
          <div v-for="rdv in rdvStore.rendezVous" :key="rdv.id" class="list-item"><div><b>{{ rdv.motif || 'Consultation' }}</b><p class="muted">{{ medecins.find((item) => item.id === rdv.medecinId)?.prenom || 'Médecin' }} {{ medecins.find((item) => item.id === rdv.medecinId)?.nom || '' }} · {{ formaterDateHeure(rdv.dateHeureDebut) }}</p><p v-if="rdv.ticketCode" class="muted">Ticket {{ rdv.ticketCode }}</p></div><button v-if="rdv.statut === 'CONFIRME' && !rdv.ticketCode" class="icon-button" aria-label="Annuler le rendez-vous" :disabled="rdvStore.chargement" @click="annuler(rdv)"><XCircle :size="18" /></button></div>
          <p v-if="!rdvStore.rendezVous.length" class="empty-text">Aucun rendez-vous pour le moment.</p>
        </div>
        <div class="card card-padding dark-card"><p class="muted">Besoin d'aide ?</p><h3>Échangez avec un médecin</h3><button class="secondary-button full-width" @click="contacter()"><MessageCircle :size="18" /> Ouvrir la messagerie</button></div>
      </aside>
    </div>
  </AppShell>
</template>
