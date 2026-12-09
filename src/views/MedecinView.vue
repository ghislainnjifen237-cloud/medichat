<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { Activity, CalendarPlus, CheckCircle2, Clock3, MessageCircle, PhoneMissed, UserRound } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { useQueueStore } from '../stores/useQueueStore.js'
import { useRdvStore } from '../stores/useRdvStore.js'
import { StatutTicket } from '../constants/enums.js'
import { dateLocaleISO, formaterDateHeure } from '../utils/dates.js'
import { creerCreneauMedecin } from '../services/rendezVousService.js'

const authStore = useAuthStore()
const router = useRouter()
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
const prochain = () => queueStore.tickets.find((ticket) => ticket.statut === StatutTicket.VALIDE)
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

function discuter(ticket) {
  router.push({
    name: 'messagerie',
    query: { queue: queueStore.queue?.id, ticket: ticket.id },
  })
}
</script>

<template>
  <AppShell title="Salle de consultation" subtitle="Gérez l'appel et le suivi des patients">
    <div class="page-grid">
      <section class="card card-padding">
        <div class="row"><div><p class="muted">Patient en cours</p><h2>{{ queueStore.queue?.ticketActuel || 'Aucun appel' }}</h2></div><span class="icon-mark"><Activity /></span></div>
        <p v-if="queueStore.erreur" class="error-message" role="alert">{{ queueStore.erreur }}</p>
        <div class="action-grid">
          <button class="primary-button" :disabled="!prochain() || Boolean(enConsultation())" @click="prochain() && changerStatut(prochain(), StatutTicket.APPELE)"><Clock3 :size="18" /> Appeler le prochain ticket validé</button>
          <button class="secondary-button" :disabled="!enConsultation()" @click="enConsultation() && changerStatut(enConsultation(), StatutTicket.TERMINE)"><CheckCircle2 :size="18" /> Terminer la consultation</button>
        </div>
        <p v-if="!prochain() && queueStore.tickets.some((ticket) => ticket.statut === StatutTicket.EN_ATTENTE)" class="muted">Validez d’abord un ticket de la file pour pouvoir l’appeler ou démarrer sa discussion.</p>
      </section>

      <aside class="card card-padding">
        <h3>File d'attente</h3>
        <article v-for="ticket in queueStore.tickets" :key="ticket.id" class="list-item">
          <div class="ticket-info"><span class="ticket-avatar"><UserRound :size="18" /></span><div><b>{{ ticket.code }} · {{ ticket.patientNom }}</b><p class="muted">{{ ticket.statut }}</p></div></div>
          <div class="ticket-actions">
            <button v-if="ticket.statut === StatutTicket.EN_ATTENTE" class="secondary-button ticket-action-button" @click="changerStatut(ticket, StatutTicket.VALIDE)"><CheckCircle2 :size="17" /> Valider</button>
            <button v-if="ticket.patientId && [StatutTicket.VALIDE, StatutTicket.APPELE, StatutTicket.EN_CONSULTATION].includes(ticket.statut)" class="secondary-button ticket-action-button" @click="discuter(ticket)"><MessageCircle :size="17" /> Discussion</button>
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
        <div class="appointment-content"><b>{{ rdv.patientNom || 'Patient' }}</b><p class="muted">{{ rdv.motif || 'Consultation' }} · {{ formaterDateHeure(rdv.dateHeureDebut) }}</p><span class="status">{{ rdv.ticketCode || rdv.statut }}</span>
          <details v-if="rdv.preconsultation" class="preconsultation-details">
            <summary>Voir les informations de préconsultation</summary>
            <dl>
              <div><dt>Âge</dt><dd>{{ rdv.preconsultation.age }} ans</dd></div>
              <div><dt>Poids</dt><dd>{{ rdv.preconsultation.poidsKg ? `${rdv.preconsultation.poidsKg} kg` : 'Non renseigné' }}</dd></div>
              <div><dt>Symptômes</dt><dd>{{ rdv.preconsultation.symptomes }}</dd></div>
              <div><dt>Depuis quand</dt><dd>{{ rdv.preconsultation.depuisQuand || 'Non renseigné' }}</dd></div>
              <div><dt>Allergies</dt><dd>{{ rdv.preconsultation.allergies || 'Non renseignées' }}</dd></div>
              <div><dt>Traitements actuels</dt><dd>{{ rdv.preconsultation.traitements || 'Non renseignés' }}</dd></div>
              <div><dt>Antécédents</dt><dd>{{ rdv.preconsultation.antecedents || 'Non renseignés' }}</dd></div>
            </dl>
          </details>
          <p v-else class="muted">Aucune fiche de préconsultation pour ce rendez-vous.</p>
        </div>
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
.ticket-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ticket-action-button { height: 38px; padding: 0 11px; font-size: 13px; }
.appointment-content { width: 100%; }
.preconsultation-details { margin-top: 12px; padding: 12px; border-radius: 10px; background: #f8fafc; }
.preconsultation-details summary { cursor: pointer; color: #0f766e; font-weight: 800; }
.preconsultation-details dl { display: grid; gap: 9px; margin: 12px 0 0; }
.preconsultation-details dl div { display: grid; grid-template-columns: minmax(110px, .35fr) 1fr; gap: 10px; }
.preconsultation-details dt { color: #64748b; font-weight: 700; }
.preconsultation-details dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
