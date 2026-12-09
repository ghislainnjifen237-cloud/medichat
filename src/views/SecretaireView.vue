<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Activity, CheckCircle2, Clock3, Search, UserRound } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useQueueStore } from '../stores/useQueueStore.js'
import { obtenirMedecins } from '../services/rendezVousService.js'
import { dateLocaleISO } from '../utils/dates.js'
import { StatutTicket } from '../constants/enums.js'

const queueStore = useQueueStore()
const dateService = ref(dateLocaleISO())
const medecinId = ref('')
const medecins = ref([])
const recherche = ref('')
const erreurLocale = ref('')
const retour = ref('')
const chargementMedecins = ref(false)
const ticketsFiltres = computed(() => queueStore.tickets.filter((ticket) =>
  `${ticket.code} ${ticket.patientNom ?? ''} ${ticket.statut}`
    .toLocaleLowerCase('fr')
    .includes(recherche.value.trim().toLocaleLowerCase('fr')),
))
const enAttente = computed(() => queueStore.tickets.filter((ticket) => ticket.statut === StatutTicket.EN_ATTENTE).length)
const valides = computed(() => queueStore.tickets.filter((ticket) => ticket.statut === StatutTicket.VALIDE).length)

onMounted(async () => {
  chargementMedecins.value = true
  try {
    medecins.value = await obtenirMedecins()
    if (medecins.value.length) medecinId.value = medecins.value[0].id
  } catch (error) {
    erreurLocale.value = error.message
  } finally {
    chargementMedecins.value = false
  }
})

watch([medecinId, dateService], ([id, date]) => {
  if (id && date) queueStore.observer(`${date}_${id}`)
})
onUnmounted(() => queueStore.nettoyerListeners())

function actionsSecours(ticket) {
  if (ticket.statut === StatutTicket.EN_ATTENTE) return [{ statut: StatutTicket.VALIDE, label: 'Valider' }]
  if (ticket.statut === StatutTicket.VALIDE) return [{ statut: StatutTicket.APPELE, label: 'Appeler' }]
  if (ticket.statut === StatutTicket.APPELE) {
    return [
      { statut: StatutTicket.EN_CONSULTATION, label: 'En consultation' },
      { statut: StatutTicket.ABSENT, label: 'Absent' },
    ]
  }
  if (ticket.statut === StatutTicket.EN_CONSULTATION) return [{ statut: StatutTicket.TERMINE, label: 'Terminer' }]
  return []
}

async function corrigerStatut(ticket, nouveauStatut) {
  erreurLocale.value = ''
  retour.value = ''
  try {
    await queueStore.changerStatut({
      queueId: queueStore.queue?.id,
      ticketId: ticket.id,
      nouveauStatut,
    })
    retour.value = `Le ticket ${ticket.code} est maintenant « ${nouveauStatut} ».`
  } catch (error) {
    erreurLocale.value = error.message
  }
}
</script>

<template>
  <AppShell title="Suivi des tickets" subtitle="La secrétaire suit la file et intervient en soutien du médecin">
    <div class="secretary-layout">
      <section class="card card-padding queue-controls">
        <h2><Activity :size="20" /> File à surveiller</h2>
        <label class="field">Médecin
          <select v-model="medecinId" :disabled="chargementMedecins || !medecins.length">
            <option disabled value="">Sélectionner un médecin</option>
            <option v-for="medecin in medecins" :key="medecin.id" :value="medecin.id">
              {{ medecin.prenom }} {{ medecin.nom }} · {{ medecin.specialite || 'Généraliste' }}
            </option>
          </select>
        </label>
        <label class="field">Date de service<input v-model="dateService" type="date" /></label>
        <p class="muted">Les tickets sont soumis par les patients. Ici, vous pouvez les suivre et aider à mettre à jour un statut si nécessaire.</p>
      </section>

      <section class="card card-padding queue-panel">
        <div class="row queue-heading">
          <div><p class="muted">{{ dateService }}</p><h2>Tickets reçus</h2></div>
          <label class="input-shell search-shell"><Search :size="17" /><input v-model="recherche" type="search" placeholder="Code, patient ou statut" /></label>
        </div>

        <p v-if="erreurLocale || queueStore.erreur" class="error-message" role="alert">{{ erreurLocale || queueStore.erreur }}</p>
        <p v-if="retour" class="success-message" role="status">{{ retour }}</p>

        <div class="dashboard-grid ticket-metrics">
          <div class="metric metric-dark"><p>Tickets reçus</p><b>{{ queueStore.tickets.length }}</b></div>
          <div class="metric metric-teal"><p>En attente</p><b>{{ enAttente }}</b></div>
          <div class="metric metric-blue"><p>Validés</p><b>{{ valides }}</b></div>
        </div>

        <article v-for="ticket in ticketsFiltres" :key="ticket.id" class="list-item secretary-ticket">
          <div class="ticket-info">
            <span class="ticket-avatar"><UserRound :size="18" /></span>
            <div><b>{{ ticket.code }} · {{ ticket.patientNom || 'Patient' }}</b><p class="muted">{{ ticket.appointmentId ? 'Rendez-vous réservé' : 'Ticket institutionnel' }} · {{ ticket.statut }}</p></div>
          </div>
          <div class="ticket-actions">
            <button
              v-for="action in actionsSecours(ticket)"
              :key="action.statut"
              class="secondary-button status-action"
              :disabled="queueStore.chargement"
              @click="corrigerStatut(ticket, action.statut)"
            ><CheckCircle2 :size="16" /> {{ action.label }}</button>
          </div>
        </article>
        <p v-if="!ticketsFiltres.length" class="empty-text">Aucun ticket pour cette file et cette date.</p>
        <p class="queue-current"><Clock3 :size="17" /> Ticket actuellement appelé : <strong>{{ queueStore.queue?.ticketActuel || 'aucun' }}</strong></p>
      </section>
    </div>
  </AppShell>
</template>

<style scoped>
.secretary-layout { display: grid; grid-template-columns: minmax(240px, 310px) minmax(0, 1fr); gap: 18px; }
.queue-controls h2, .queue-heading h2 { display: flex; align-items: center; gap: 8px; margin-top: 0; }
.queue-controls .field { margin: 18px 0; }
.queue-controls select { width: 100%; min-height: 46px; padding: 0 12px; border: 1px solid #dce3ec; border-radius: 10px; background: white; }
.queue-heading { align-items: flex-start; }
.ticket-metrics { margin: 16px 0; }
.secretary-ticket { align-items: flex-start; flex-wrap: wrap; }
.ticket-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.status-action { height: 38px; padding: 0 12px; font-size: 13px; }
.queue-current { display: flex; align-items: center; gap: 7px; margin-top: 20px; color: #64748b; }
@media (max-width: 900px) { .secretary-layout { grid-template-columns: 1fr; } }
@media (max-width: 600px) { .queue-heading { flex-direction: column; } .search-shell { width: 100%; } }
</style>
