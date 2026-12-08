<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { Activity, CalendarPlus, CheckCircle2, Clock3, PhoneMissed, UserRound } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { useQueueStore } from '../stores/useQueueStore.js'
import { useRdvStore } from '../stores/useRdvStore.js'
import { StatutTicket } from '../constants/enums.js'
import { dateLocaleISO, formaterDateHeure } from '../utils/dates.js'
import { creerCreneauMedecin } from '../services/rendezVousService.js'

const authStore = useAuthStore()
const queueStore = useQueueStore()
const rdvStore = useRdvStore()
const dateHeureCreneau = ref('')
const erreurCreneau = ref('')
const succesCreneau = ref('')
const creationCreneau = ref(false)

onMounted(() => {
  const today = dateLocaleISO()
  queueStore.observer(`${today}_${authStore.firebaseUser?.uid}`)
  rdvStore.observer({ medecinId: authStore.firebaseUser?.uid })
})
onUnmounted(() => {
  queueStore.nettoyerListeners()
  rdvStore.nettoyerListener()
})

async function changerStatut(ticket, statut) {
  try {
    await queueStore.changerStatut({ queueId: queueStore.queue?.id, ticketId: ticket.id, nouveauStatut: statut })
  } catch {
    // L'erreur détaillée est affichée depuis le store.
  }
}
const prochain = () => queueStore.tickets.find((ticket) => ticket.statut === StatutTicket.EN_ATTENTE)
const enConsultation = () => queueStore.tickets.find((ticket) => ticket.statut === StatutTicket.EN_CONSULTATION)

async function publierCreneau() {
  erreurCreneau.value = ''
  succesCreneau.value = ''
  creationCreneau.value = true
  try {
    await creerCreneauMedecin({ medecinId: authStore.firebaseUser.uid, dateHeureDebut: dateHeureCreneau.value })
    dateHeureCreneau.value = ''
    succesCreneau.value = 'Votre créneau est publié et peut être réservé.'
  } catch (error) {
    erreurCreneau.value = error.message
  } finally {
    creationCreneau.value = false
  }
}
</script>

<template>
  <AppShell title="Salle de consultation" subtitle="Gérez l'appel et le suivi des patients">
    <div class="page-grid">
      <section class="card card-padding">
        <div class="row"><div><p class="muted">Patient en cours</p><h2>{{ queueStore.queue?.ticketActuel || 'Aucun appel' }}</h2></div><span class="icon-mark"><Activity /></span></div>
        <p v-if="queueStore.erreur" class="error-message" role="alert">{{ queueStore.erreur }}</p>
        <div class="action-grid">
          <button class="primary-button" :disabled="!prochain() || Boolean(enConsultation())" @click="prochain() && changerStatut(prochain(), StatutTicket.APPELE)"><Clock3 :size="18" /> Appeler suivant</button>
          <button class="secondary-button" :disabled="!enConsultation()" @click="enConsultation() && changerStatut(enConsultation(), StatutTicket.TERMINE)"><CheckCircle2 :size="18" /> Terminer la consultation</button>
        </div>
      </section>

      <aside class="card card-padding">
        <h3>File d'attente</h3>
        <article v-for="ticket in queueStore.tickets" :key="ticket.id" class="list-item">
          <div class="ticket-info"><span class="ticket-avatar"><UserRound :size="18" /></span><div><b>{{ ticket.code }}</b><p class="muted">{{ ticket.statut }}</p></div></div>
          <div class="ticket-actions">
            <button v-if="ticket.statut === StatutTicket.APPELE" class="icon-button" aria-label="Démarrer la consultation" @click="changerStatut(ticket, StatutTicket.EN_CONSULTATION)"><CheckCircle2 :size="18" /></button>
            <button v-if="ticket.statut === StatutTicket.APPELE" class="icon-button" aria-label="Marquer absent" @click="changerStatut(ticket, StatutTicket.ABSENT)"><PhoneMissed :size="18" /></button>
          </div>
        </article>
        <p v-if="!queueStore.tickets.length" class="empty-text">Aucun patient en attente.</p>
      </aside>
    </div>
    <section class="card card-padding appointments-panel">
      <h3>Rendez-vous des patients</h3>
      <p v-if="rdvStore.erreur" class="error-message" role="alert">{{ rdvStore.erreur }}</p>
      <article v-for="rdv in rdvStore.rendezVous" :key="rdv.id" class="list-item">
        <div><b>{{ rdv.patientNom || 'Patient' }}</b><p class="muted">{{ rdv.motif || 'Consultation' }} · {{ formaterDateHeure(rdv.dateHeureDebut) }}</p></div>
        <span class="status">{{ rdv.ticketCode || rdv.statut }}</span>
      </article>
      <p v-if="!rdvStore.rendezVous.length" class="empty-text">Aucun rendez-vous associé à votre compte.</p>
    </section>
    <section class="card card-padding appointments-panel">
      <h3><CalendarPlus :size="19" /> Publier une disponibilité</h3>
      <form class="field-row" @submit.prevent="publierCreneau">
        <label class="field">Date et heure<input v-model="dateHeureCreneau" type="datetime-local" required /></label>
        <button class="primary-button" :disabled="creationCreneau">{{ creationCreneau ? 'Publication…' : 'Publier le créneau' }}</button>
      </form>
      <p v-if="erreurCreneau" class="error-message" role="alert">{{ erreurCreneau }}</p>
      <p v-if="succesCreneau" class="success-message" role="status">{{ succesCreneau }}</p>
    </section>
  </AppShell>
</template>

<style scoped>
.appointments-panel { margin-top: 20px; }
</style>
