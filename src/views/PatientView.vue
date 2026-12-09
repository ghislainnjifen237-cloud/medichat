<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue'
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
const creneauAReserver = ref(null)
const formulaireMedical = reactive({
  age: '',
  poidsKg: '',
  symptomes: '',
  depuisQuand: '',
  allergies: '',
  traitements: '',
  antecedents: '',
})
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
function ouvrirFormulaireReservation(creneau) {
  Object.assign(formulaireMedical, {
    age: '',
    poidsKg: '',
    symptomes: '',
    depuisQuand: '',
    allergies: '',
    traitements: '',
    antecedents: '',
  })
  rdvStore.erreur = ''
  creneauAReserver.value = creneau
}
async function reserver() {
  const creneau = creneauAReserver.value
  if (!creneau) return
  retour.value = ''
  try {
    const resultat = await rdvStore.reserver({
      patientId: authStore.firebaseUser.uid,
      medecinId: creneau.medecinId,
      creneauId: creneau.id,
      motif: 'Consultation médicale',
      informationsMedicales: { ...formulaireMedical },
    })
    creneauAReserver.value = null
    retour.value = `Votre demande est transmise à l’institution. Rendez-vous confirmé, ticket ${resultat.ticketCode}.`
    try {
      await rdvStore.chargerCreneaux(creneau.medecinId)
    } catch {
      // La transaction de réservation est déjà confirmée; le rechargement est secondaire.
    }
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
                <button class="secondary-button full-width" :disabled="rdvStore.chargement" @click="ouvrirFormulaireReservation(creneau)">Réserver ce créneau</button>
              </article>
            </div>
          </article>
        </div>
      </section>

      <aside class="stack">
        <div class="card card-padding"><h3>Mes rendez-vous</h3>
          <div v-for="rdv in rdvStore.rendezVous" :key="rdv.id" class="list-item"><div><b>{{ rdv.motif || 'Consultation' }}</b><p class="muted">{{ medecins.find((item) => item.id === rdv.medecinId)?.prenom || 'Médecin' }} {{ medecins.find((item) => item.id === rdv.medecinId)?.nom || '' }} · {{ formaterDateHeure(rdv.dateHeureDebut) }}</p><p v-if="rdv.ticketCode" class="ticket-status">Ticket <strong>{{ rdv.ticketCode }}</strong> · {{ rdv.ticketStatut || 'EN_ATTENTE' }}</p></div><button v-if="rdv.statut === 'CONFIRME' && ['EN_ATTENTE', 'VALIDE'].includes(rdv.ticketStatut || 'EN_ATTENTE')" class="icon-button" aria-label="Annuler le rendez-vous et son ticket" :disabled="rdvStore.chargement" @click="annuler(rdv)"><XCircle :size="18" /></button></div>
          <p v-if="!rdvStore.rendezVous.length" class="empty-text">Aucun rendez-vous pour le moment.</p>
        </div>
        <div class="card card-padding dark-card"><p class="muted">Besoin d'aide ?</p><h3>Échangez avec un médecin</h3><button class="secondary-button full-width" @click="contacter()"><MessageCircle :size="18" /> Ouvrir la messagerie</button></div>
      </aside>
    </div>

    <div v-if="creneauAReserver" class="intake-overlay" @click.self="creneauAReserver = null">
      <section class="intake-dialog card" role="dialog" aria-modal="true" aria-labelledby="intake-title">
        <div class="row"><div><p class="accent-text">Avant votre réservation</p><h2 id="intake-title">Quelques informations pour le médecin</h2><p class="muted">Créneau du {{ formaterDateHeure(creneauAReserver.dateHeureDebut) }}</p></div><button type="button" class="icon-button" aria-label="Fermer le formulaire" @click="creneauAReserver = null">×</button></div>
        <p class="privacy-note">Ces informations seront visibles uniquement par vous et le médecin de ce rendez-vous. Elles ne seront pas ajoutées au ticket de file d’attente.</p>
        <form class="intake-form" @submit.prevent="reserver">
          <div class="intake-fields">
            <label class="field">Âge (années)<input v-model.number="formulaireMedical.age" type="number" min="0" max="120" step="1" required /></label>
            <label class="field">Poids (kg) · facultatif<input v-model="formulaireMedical.poidsKg" type="number" min="1" max="400" step="0.1" placeholder="Ex. 68,5" /></label>
            <label class="field full-field">Quels symptômes vous amènent ?<textarea v-model="formulaireMedical.symptomes" rows="3" maxlength="2000" required placeholder="Décrivez ce que vous ressentez…" /></label>
            <label class="field full-field">Depuis quand ?<input v-model="formulaireMedical.depuisQuand" maxlength="1000" placeholder="Ex. depuis trois jours" /></label>
            <label class="field full-field">Allergies connues<input v-model="formulaireMedical.allergies" maxlength="1000" placeholder="Indiquez « aucune connue » si applicable" /></label>
            <label class="field full-field">Traitements ou médicaments actuels<textarea v-model="formulaireMedical.traitements" rows="2" maxlength="1000" /></label>
            <label class="field full-field">Antécédents ou maladies importantes<textarea v-model="formulaireMedical.antecedents" rows="2" maxlength="1000" /></label>
          </div>
          <p v-if="rdvStore.erreur" class="error-message" role="alert">{{ rdvStore.erreur }}</p>
          <p class="medical-notice">Ce formulaire ne remplace pas un avis médical. N’y indiquez pas une urgence; contactez les services d’urgence de votre région si nécessaire.</p>
          <div class="intake-actions"><button type="button" class="secondary-button" :disabled="rdvStore.chargement" @click="creneauAReserver = null">Retour</button><button type="submit" class="primary-button" :disabled="rdvStore.chargement">{{ rdvStore.chargement ? 'Réservation…' : 'Confirmer la réservation' }}</button></div>
        </form>
      </section>
    </div>
  </AppShell>
</template>

<style scoped>
.intake-overlay { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 18px; overflow-y: auto; background: rgba(15, 23, 42, .62); }
.intake-dialog { width: min(760px, 100%); max-height: calc(100vh - 36px); overflow-y: auto; padding: 26px; }
.intake-dialog h2 { margin: 4px 0; font-size: 22px; }
.intake-dialog .row { align-items: flex-start; }
.intake-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 16px; }
.intake-fields textarea { width: 100%; resize: vertical; border: 1px solid #dce3ec; border-radius: 10px; padding: 12px; font: inherit; }
.intake-fields textarea:focus { outline: 2px solid rgba(13, 148, 136, .2); border-color: #0d9488; }
.privacy-note, .medical-notice { padding: 11px 13px; border-radius: 10px; background: #eff6ff; color: #1e3a8a; font-size: 13px; line-height: 1.5; }
.medical-notice { background: #fffbeb; color: #92400e; }
.ticket-status { color: #0f766e; font-size: 13px; }
.intake-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
.intake-actions .primary-button { width: auto; margin: 0; }
@media (max-width: 600px) { .intake-dialog { padding: 20px 16px; } .intake-fields { grid-template-columns: 1fr; } .full-field { grid-column: auto; } .intake-actions { flex-direction: column-reverse; } }
</style>
