<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ClipboardPlus, Search, Ticket } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useQueueStore } from '../stores/useQueueStore.js'
import { obtenirMedecins, obtenirRendezVousConfirmes, rechercherPatientParEmail } from '../services/rendezVousService.js'
import { dateLocaleISO, formaterDateHeure } from '../utils/dates.js'

const queueStore = useQueueStore()
const recherche = ref('')
const dateService = ref(dateLocaleISO())
const medecinId = ref('')
const medecins = ref([])
const emailPatient = ref('')
const patient = ref(null)
const rendezVous = ref([])
const rendezVousId = ref('')
const retour = ref('')
const erreur = ref('')
const chargementPatient = ref(false)
const ticketsFiltres = computed(() => queueStore.tickets.filter((ticket) =>
  `${ticket.code} ${ticket.statut}`.toLocaleLowerCase('fr').includes(recherche.value.trim().toLocaleLowerCase('fr')),
))

onMounted(async () => {
  try {
    medecins.value = await obtenirMedecins()
    if (medecins.value.length) medecinId.value = medecins.value[0].id
  } catch (error) {
    erreur.value = error.message
  }
})

watch([medecinId, dateService], ([id, date]) => {
  if (id && date) queueStore.observer(`${date}_${id}`)
})
watch(rendezVousId, (id) => {
  const rendezVousChoisi = rendezVous.value.find((item) => item.id === id)
  if (!rendezVousChoisi?.creneau?.dateHeureDebut) return
  medecinId.value = rendezVousChoisi.medecinId
  dateService.value = dateLocaleISO(rendezVousChoisi.creneau.dateHeureDebut.toDate())
})
onUnmounted(() => queueStore.nettoyerListeners())

async function rechercherPatient() {
  chargementPatient.value = true
  erreur.value = ''
  retour.value = ''
  patient.value = null
  rendezVous.value = []
  rendezVousId.value = ''
  try {
    patient.value = await rechercherPatientParEmail(emailPatient.value)
    if (!patient.value) {
      erreur.value = 'Aucun patient ne correspond à cette adresse e-mail.'
      return
    }
    rendezVous.value = await obtenirRendezVousConfirmes(patient.value.id)
  } catch (error) {
    erreur.value = error.message
  } finally {
    chargementPatient.value = false
  }
}

async function enregistrerTicket() {
  if (!patient.value || !medecinId.value || !dateService.value) {
    erreur.value = 'Recherchez un patient et sélectionnez un médecin ainsi qu’une date.'
    return
  }
  erreur.value = ''
  retour.value = ''
  try {
    const rendezVousChoisi = rendezVous.value.find((item) => item.id === rendezVousId.value)
    const resultat = await queueStore.attribuer({
      medecinId: rendezVousChoisi?.medecinId ?? medecinId.value,
      dateService: rendezVousChoisi?.creneau?.dateHeureDebut
        ? dateLocaleISO(rendezVousChoisi.creneau.dateHeureDebut.toDate())
        : dateService.value,
      patientId: patient.value.id,
      appointmentId: rendezVousChoisi?.id ?? null,
    })
    retour.value = `Ticket ${resultat.codeTicket} créé pour ${patient.value.prenom} ${patient.value.nom}.`
    if (rendezVousChoisi) {
      rendezVous.value = rendezVous.value.filter((item) => item.id !== rendezVousChoisi.id)
      rendezVousId.value = ''
    }
  } catch (error) {
    erreur.value = error.message
  }
}
</script>

<template>
  <AppShell title="Accueil & guichet" subtitle="Enregistrez les patients et gérez les tickets">
    <div class="page-grid guichet-grid">
      <aside class="card card-padding">
        <h3><ClipboardPlus :size="19" /> Nouveau ticket</h3>
        <label class="field">Patient · adresse e-mail<input v-model="emailPatient" type="email" placeholder="patient@exemple.com" @keydown.enter.prevent="rechercherPatient" /></label>
        <button class="secondary-button full-width" :disabled="chargementPatient || !emailPatient" @click="rechercherPatient"><Search :size="17" /> Rechercher le patient</button>
        <div v-if="patient" class="list-item"><div><b>{{ patient.prenom }} {{ patient.nom }}</b><p class="muted">{{ patient.email }}</p></div></div>
        <label class="field">Médecin<select v-model="medecinId"><option disabled value="">Sélectionner un médecin</option><option v-for="medecin in medecins" :key="medecin.id" :value="medecin.id">{{ medecin.prenom }} {{ medecin.nom }} · {{ medecin.specialite || 'Généraliste' }}</option></select></label>
        <label class="field">Date de service<input v-model="dateService" type="date" /></label>
        <label v-if="rendezVous.length" class="field">Rendez-vous à associer
          <select v-model="rendezVousId"><option value="">Passage sans rendez-vous</option><option v-for="rdv in rendezVous" :key="rdv.id" :value="rdv.id">{{ formaterDateHeure(rdv.creneau?.dateHeureDebut) }} · {{ medecins.find((item) => item.id === rdv.medecinId)?.prenom || 'Médecin' }}</option></select>
        </label>
        <p v-if="erreur || queueStore.erreur" class="error-message" role="alert">{{ erreur || queueStore.erreur }}</p>
        <p v-if="retour" class="success-message" role="status">{{ retour }}</p>
        <button class="primary-button full-width" :disabled="queueStore.chargement || !patient || !medecinId" @click="enregistrerTicket"><Ticket :size="18" />{{ queueStore.chargement ? 'Création…' : 'Générer le ticket' }}</button>
      </aside>

      <section class="card card-padding">
        <div class="row"><div><p class="muted">{{ dateService }}</p><h3>File d’attente</h3></div><div class="input-shell search-shell"><Search :size="17" /><input v-model="recherche" placeholder="Filtrer par ticket ou statut" /></div></div>
        <div v-if="queueStore.queue?.dernierNumeroAttribue" class="dashboard-grid ticket-metrics">
          <div class="metric metric-dark"><p>Dernier numéro</p><b>T-{{ String(queueStore.queue.dernierNumeroAttribue).padStart(3, '0') }}</b></div>
          <div class="metric metric-teal"><p>En attente</p><b>{{ queueStore.tickets.filter(t => t.statut === 'EN_ATTENTE').length }}</b></div>
          <div class="metric"><p>Ticket actuel</p><b>{{ queueStore.queue.ticketActuel || '—' }}</b></div>
        </div>
        <article v-for="ticket in ticketsFiltres" :key="ticket.id" class="list-item"><div><b>{{ ticket.code }}</b><p class="muted">{{ ticket.statut }}</p></div><span>{{ ticket.appointmentId ? 'Rendez-vous' : 'Passage' }}</span></article>
        <p v-if="!ticketsFiltres.length" class="empty-text">Aucun ticket dans cette file pour cette date.</p>
      </section>
    </div>
  </AppShell>
</template>
