<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Search,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { modifierProfilProfessionnel, obtenirDonneesAdministration } from '../services/adminService.js'
import { dateLocaleISO, formaterDateHeure } from '../utils/dates.js'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const utilisateurs = ref([])
const rendezVous = ref([])
const tickets = ref([])
const dateService = ref(dateLocaleISO())
const recherche = ref('')
const roleFiltre = ref('PATIENT')
const chargement = ref(true)
const erreur = ref('')
const retour = ref('')
const rolesModifies = ref({})
const specialitesModifiees = ref({})
const roles = ['PATIENT', 'MEDECIN', 'SECRETAIRE', 'ADMIN']
const statutConfig = [
  { id: 'EN_ATTENTE', label: 'En attente', couleur: 'stat-waiting' },
  { id: 'VALIDE', label: 'Validés', couleur: 'stat-validated' },
  { id: 'APPELE', label: 'Appelés', couleur: 'stat-called' },
  { id: 'EN_CONSULTATION', label: 'En consultation', couleur: 'stat-consulting' },
  { id: 'TERMINE', label: 'Terminés', couleur: 'stat-done' },
  { id: 'ABSENT', label: 'Absents', couleur: 'stat-absent' },
  { id: 'ANNULE', label: 'Annulés', couleur: 'stat-neutral' },
]
const sectionActive = computed(() => ['tickets', 'patients'].includes(route.query.section) ? route.query.section : 'overview')
const titre = computed(() => ({
  overview: 'Vue d’ensemble',
  tickets: 'Suivi des tickets',
  patients: 'Patients & comptes',
}[sectionActive.value]))
const sousTitre = computed(() => ({
  overview: 'Les indicateurs essentiels de votre institution, réunis au même endroit.',
  tickets: `Activité de la file institutionnelle du ${dateService.value}.`,
  patients: 'Consultez les patients et gérez les comptes de votre équipe.',
}[sectionActive.value]))
const patients = computed(() => utilisateurs.value.filter((utilisateur) => utilisateur.role === 'PATIENT'))
const rendezVousConfirmes = computed(() => rendezVous.value.filter((item) => item.statut === 'CONFIRME'))
const ticketsParStatut = computed(() => Object.fromEntries(
  statutConfig.map(({ id }) => [id, tickets.value.filter((ticket) => ticket.statut === id).length]),
))
const totalTicketsSuivis = computed(() => Object.values(ticketsParStatut.value).reduce((total, valeur) => total + valeur, 0))
const ticketsEnAttente = computed(() => ticketsParStatut.value.EN_ATTENTE + ticketsParStatut.value.VALIDE)
const maxTicketsStatut = computed(() => Math.max(1, ...Object.values(ticketsParStatut.value)))
const indicateurs = computed(() => [
  { label: 'Patients inscrits', valeur: patients.value.length, detail: `${utilisateurs.value.length} comptes au total`, icone: Users, tone: 'teal', variation: 'stable' },
  { label: 'Tickets aujourd’hui', valeur: totalTicketsSuivis.value, detail: `${ticketsEnAttente.value} à traiter`, icone: Ticket, tone: 'blue', variation: 'up' },
  { label: 'En consultation', valeur: ticketsParStatut.value.EN_CONSULTATION, detail: `${ticketsParStatut.value.APPELE} actuellement appelés`, icone: Activity, tone: 'violet', variation: 'stable' },
  { label: 'Rendez-vous confirmés', valeur: rendezVousConfirmes.value.length, detail: `${rendezVous.value.length} rendez-vous enregistrés`, icone: CalendarDays, tone: 'amber', variation: 'up' },
])
const ticketsRecents = computed(() => tickets.value.slice(0, 6))
const rendezVousRecents = computed(() => [...rendezVous.value]
  .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
  .slice(0, 5))
const utilisateursFiltres = computed(() => utilisateurs.value.filter((utilisateur) => {
  const texte = `${utilisateur.prenom ?? ''} ${utilisateur.nom ?? ''} ${utilisateur.email ?? ''} ${utilisateur.role ?? ''}`
    .toLocaleLowerCase('fr')
  return (roleFiltre.value === 'TOUS' || utilisateur.role === roleFiltre.value)
    && texte.includes(recherche.value.trim().toLocaleLowerCase('fr'))
}))

onMounted(chargerDonnees)

async function chargerDonnees() {
  chargement.value = true
  erreur.value = ''
  try {
    const donnees = await obtenirDonneesAdministration(dateService.value)
    utilisateurs.value = donnees.utilisateurs
    rendezVous.value = donnees.rendezVous
    tickets.value = donnees.tickets
    rolesModifies.value = Object.fromEntries(donnees.utilisateurs.map((utilisateur) => [utilisateur.id, utilisateur.role]))
    specialitesModifiees.value = Object.fromEntries(donnees.utilisateurs.map((utilisateur) => [utilisateur.id, utilisateur.specialite ?? '']))
  } catch (error) {
    erreur.value = error.code === 'permission-denied'
      ? 'Votre rôle ADMIN est reconnu, mais Firestore refuse la lecture. Déployez les règles Firestore du projet puis reconnectez-vous.'
      : error.message
  } finally {
    chargement.value = false
  }
}

function ouvrirSection(section) {
  router.push({ name: 'admin', query: section === 'overview' ? {} : { section } })
}

async function changerRole(utilisateur) {
  const role = rolesModifies.value[utilisateur.id] ?? utilisateur.role
  erreur.value = ''
  retour.value = ''
  try {
    const specialite = specialitesModifiees.value[utilisateur.id] ?? ''
    await modifierProfilProfessionnel(utilisateur.id, { role, specialite })
    utilisateur.role = role
    utilisateur.specialite = specialite
    retour.value = `Le compte de ${utilisateur.prenom} ${utilisateur.nom} a été mis à jour.`
  } catch (error) {
    erreur.value = error.message
  }
}

function statutLabel(statut) {
  return statutConfig.find((item) => item.id === statut)?.label ?? statut ?? 'Inconnu'
}

function statutClasse(statut) {
  return statutConfig.find((item) => item.id === statut)?.couleur ?? 'stat-neutral'
}
</script>

<template>
  <AppShell :title="titre" :subtitle="sousTitre">
    <div v-if="erreur" class="error-message admin-alert" role="alert">{{ erreur }}</div>
    <p v-if="retour" class="success-message" role="status">{{ retour }}</p>

    <template v-if="sectionActive === 'overview'">
      <section class="admin-hero">
        <div class="hero-copy">
          <span class="hero-kicker"><ShieldCheck :size="15" /> ESPACE ADMINISTRATEUR</span>
          <h2>Bonjour {{ authStore.profil?.prenom || 'Administrateur' }} 👋</h2>
          <p>Voici l’activité de l’institution pour aujourd’hui. Suivez les files, les patients et les rendez-vous en un coup d’œil.</p>
        </div>
        <div class="hero-date"><CalendarDays :size="18" /><div><small>JOUR DE SERVICE</small><strong>{{ dateService }}</strong></div></div>
      </section>

      <div v-if="chargement" class="loading-panel card" role="status">Chargement des statistiques…</div>
      <section v-else class="admin-kpis" aria-label="Indicateurs de l’institution">
        <article v-for="(item, index) in indicateurs" :key="item.label" class="kpi-card" :class="`kpi-${item.tone}`">
          <div class="kpi-top"><span>{{ item.label }}</span><span class="kpi-icon"><component :is="item.icone" :size="20" /></span></div>
          <strong class="kpi-value">{{ item.valeur }}</strong>
          <div class="kpi-foot"><span :class="item.variation === 'up' ? 'trend-up' : 'trend-neutral'"><ArrowUpRight v-if="item.variation === 'up'" :size="15" /><Activity v-else :size="14" /> {{ item.variation === 'up' ? 'En suivi' : 'Vue globale' }}</span><small>{{ item.detail }}</small></div>
        </article>
      </section>

      <section class="admin-main-grid">
        <article class="card analytics-card">
          <div class="section-heading"><div><span class="section-eyebrow">FLUX DE L’INSTITUTION</span><h3>État des tickets</h3></div><button class="text-link" @click="ouvrirSection('tickets')">Voir les tickets <ArrowUpRight :size="16" /></button></div>
          <div v-if="!totalTicketsSuivis" class="chart-empty"><span class="chart-empty-icon"><Ticket :size="23" /></span><div><strong>La file est encore calme</strong><p>Les tickets soumis par les patients apparaîtront ici.</p></div></div>
          <div v-else class="status-chart">
            <div v-for="statut in statutConfig" :key="statut.id" class="status-row">
              <div class="status-label"><span class="status-dot" :class="statut.couleur" />{{ statut.label }}<strong>{{ ticketsParStatut[statut.id] }}</strong></div>
              <div class="status-track"><span :class="statut.couleur" :style="{ width: `${Math.max(ticketsParStatut[statut.id] ? 6 : 0, (ticketsParStatut[statut.id] / maxTicketsStatut) * 100)}%` }" /></div>
            </div>
          </div>
          <div class="analytics-footer"><span><span class="status-dot stat-waiting" />À traiter <strong>{{ ticketsEnAttente }}</strong></span><span><span class="status-dot stat-done" />Terminés <strong>{{ ticketsParStatut.TERMINE }}</strong></span><span><span class="status-dot stat-absent" />Absents <strong>{{ ticketsParStatut.ABSENT }}</strong></span></div>
        </article>

        <article class="card recent-card">
          <div class="section-heading"><div><span class="section-eyebrow">FILE DU JOUR</span><h3>Tickets récents</h3></div><button class="round-link" aria-label="Voir tous les tickets" @click="ouvrirSection('tickets')"><ArrowUpRight :size="17" /></button></div>
          <div v-if="!ticketsRecents.length" class="compact-empty">Aucun ticket soumis pour le moment.</div>
          <div v-for="ticket in ticketsRecents" :key="ticket.id" class="recent-ticket">
            <div class="ticket-code"><Ticket :size="17" /><strong>{{ ticket.code }}</strong></div>
            <div class="recent-ticket-main"><strong>{{ ticket.patientNom }}</strong><small>Dr. {{ ticket.medecinNom }}</small></div>
            <span class="status-pill" :class="statutClasse(ticket.statut)">{{ statutLabel(ticket.statut) }}</span>
          </div>
          <button v-if="tickets.length" class="secondary-button see-all-button" @click="ouvrirSection('tickets')">Ouvrir le suivi des tickets</button>
        </article>
      </section>

      <section class="card appointment-card">
        <div class="section-heading"><div><span class="section-eyebrow">ACTIVITÉ RÉCENTE</span><h3>Rendez-vous enregistrés</h3></div><span class="small-counter">{{ rendezVous.length }} au total</span></div>
        <div v-if="!rendezVousRecents.length" class="compact-empty">Aucun rendez-vous à afficher.</div>
        <div v-for="rdv in rendezVousRecents" :key="rdv.id" class="appointment-row">
          <span class="appointment-icon"><CalendarDays :size="18" /></span>
          <div class="appointment-main"><strong>{{ rdv.motif || 'Consultation médicale' }}</strong><small>{{ utilisateurs.find((item) => item.id === rdv.patientId)?.prenom || 'Patient' }} {{ utilisateurs.find((item) => item.id === rdv.patientId)?.nom || '' }}</small></div>
          <span class="status-pill" :class="rdv.statut === 'CONFIRME' ? 'stat-validated' : 'stat-neutral'">{{ rdv.statut }}</span>
          <small class="appointment-time">{{ rdv.createdAt ? formaterDateHeure(rdv.createdAt) : 'Date non disponible' }}</small>
        </div>
      </section>
    </template>

    <template v-else-if="sectionActive === 'tickets'">
      <section class="section-banner"><div><span class="section-eyebrow">{{ dateService }}</span><h2>Tickets de l’institution</h2><p>Tickets soumis par les patients, regroupés par médecin et statut.</p></div><div class="ticket-date-controls"><label class="date-picker">Date de service<input v-model="dateService" type="date" @change="chargerDonnees" /></label><button class="secondary-button" :disabled="chargement" @click="chargerDonnees"><Activity :size="17" /> Actualiser</button></div></section>
      <div class="admin-kpis ticket-kpis">
        <article v-for="item in indicateurs.slice(1, 3)" :key="item.label" class="kpi-card" :class="`kpi-${item.tone}`"><div class="kpi-top"><span>{{ item.label }}</span><span class="kpi-icon"><component :is="item.icone" :size="20" /></span></div><strong class="kpi-value">{{ item.valeur }}</strong><div class="kpi-foot"><small>{{ item.detail }}</small></div></article>
        <article class="kpi-card kpi-teal"><div class="kpi-top"><span>À traiter</span><span class="kpi-icon"><Clock3 :size="20" /></span></div><strong class="kpi-value">{{ ticketsEnAttente }}</strong><div class="kpi-foot"><small>En attente ou validés</small></div></article>
      </div>
      <div v-if="!tickets.length" class="card empty-state"><span class="chart-empty-icon"><Ticket :size="24" /></span><h3>Pas encore de ticket aujourd’hui</h3><p>Les tickets seront ajoutés dès qu’un patient confirme une réservation.</p></div>
      <article v-for="ticket in tickets" :key="ticket.id" class="card ticket-detail-row">
        <span class="ticket-icon-large"><Ticket :size="20" /></span>
        <div class="ticket-detail-main"><strong>{{ ticket.code }} · {{ ticket.patientNom }}</strong><small>Dr. {{ ticket.medecinNom }} · {{ ticket.appointmentId ? 'Rendez-vous réservé' : 'Passage' }}</small></div>
        <span class="status-pill" :class="statutClasse(ticket.statut)">{{ statutLabel(ticket.statut) }}</span>
        <small class="appointment-time">{{ ticket.createdAt ? formaterDateHeure(ticket.createdAt) : 'Date non disponible' }}</small>
      </article>
    </template>

    <template v-else>
      <section class="section-banner"><div><span class="section-eyebrow">ANNUAIRE DE L’INSTITUTION</span><h2>Patients & comptes</h2><p>{{ patients.length }} patients inscrits · {{ utilisateurs.length }} comptes au total.</p></div><label class="input-shell patient-search"><Search :size="17" /><input v-model="recherche" type="search" placeholder="Rechercher nom, e-mail, rôle" /></label></section>
      <div class="patient-filters"><button v-for="filtre in [{ id: 'PATIENT', label: 'Patients' }, { id: 'MEDECIN', label: 'Médecins' }, { id: 'SECRETAIRE', label: 'Secrétaires' }, { id: 'ADMIN', label: 'Administrateurs' }, { id: 'TOUS', label: 'Tous les comptes' }]" :key="filtre.id" class="filter-chip" :class="{ selected: roleFiltre === filtre.id }" @click="roleFiltre = filtre.id">{{ filtre.label }}<span>{{ filtre.id === 'TOUS' ? utilisateurs.length : utilisateurs.filter((item) => item.role === filtre.id).length }}</span></button></div>
      <div v-if="!utilisateursFiltres.length" class="card empty-state"><Users :size="25" /><h3>Aucun compte correspondant</h3><p>Essayez un autre filtre ou une autre recherche.</p></div>
      <article v-for="utilisateur in utilisateursFiltres" :key="utilisateur.id" class="card patient-row">
        <span class="patient-avatar">{{ utilisateur.prenom?.[0] ?? 'U' }}{{ utilisateur.nom?.[0] ?? '' }}</span>
        <div class="patient-info"><strong>{{ utilisateur.prenom }} {{ utilisateur.nom }}</strong><small>{{ utilisateur.email }}</small></div>
        <div class="role-editor"><select v-model="rolesModifies[utilisateur.id]" :disabled="utilisateur.id === authStore.firebaseUser?.uid" :aria-label="`Rôle de ${utilisateur.prenom} ${utilisateur.nom}`"><option v-for="role in roles" :key="role" :value="role">{{ role }}</option></select><input v-if="(rolesModifies[utilisateur.id] ?? utilisateur.role) === 'MEDECIN'" v-model="specialitesModifiees[utilisateur.id]" aria-label="Spécialité du médecin" placeholder="Spécialité" /><button class="secondary-button" :disabled="utilisateur.id === authStore.firebaseUser?.uid || ((rolesModifies[utilisateur.id] ?? utilisateur.role) === utilisateur.role && (specialitesModifiees[utilisateur.id] ?? '') === (utilisateur.specialite ?? ''))" @click="changerRole(utilisateur)"><CheckCircle2 :size="16" /> Enregistrer</button></div>
      </article>
    </template>
  </AppShell>
</template>

<style scoped>
.admin-alert { margin-bottom: 16px; }
.admin-hero { position: relative; display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; min-height: 205px; margin-bottom: 22px; padding: 30px 34px; overflow: hidden; border-radius: 22px; color: #fff; background: radial-gradient(circle at 85% 15%, rgba(45,212,191,.27), transparent 30%), linear-gradient(120deg, #10243b, #0f766e); }
.admin-hero::after { content: ''; position: absolute; width: 220px; height: 220px; right: 15%; bottom: -155px; border: 1px solid rgba(255,255,255,.16); border-radius: 50%; box-shadow: 0 0 0 26px rgba(255,255,255,.035), 0 0 0 52px rgba(255,255,255,.025); }
.hero-copy { position: relative; z-index: 1; max-width: 720px; }
.hero-kicker, .section-eyebrow { display: inline-flex; align-items: center; gap: 7px; color: #5eead4; font-size: 10px; font-weight: 900; letter-spacing: .13em; }
.hero-copy h2 { margin: 14px 0 8px; color: #fff; font-size: clamp(25px, 3vw, 36px); letter-spacing: -.04em; }
.hero-copy p { max-width: 620px; margin: 0; color: #d3e2ea; font-size: 14px; line-height: 1.65; }
.hero-date { position: relative; z-index: 1; display: flex; align-items: center; gap: 11px; min-width: 190px; padding: 13px 15px; border: 1px solid rgba(255,255,255,.18); border-radius: 14px; background: rgba(255,255,255,.09); backdrop-filter: blur(8px); }
.hero-date div { display: grid; gap: 4px; }
.hero-date small { color: #b6d2d7; font-size: 9px; font-weight: 800; letter-spacing: .12em; }
.hero-date strong { color: #fff; font-size: 14px; }
.admin-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 15px; margin-bottom: 20px; }
.kpi-card { min-width: 0; padding: 18px; border: 1px solid #e8edf2; border-radius: 17px; background: #fff; box-shadow: 0 5px 16px rgba(23,32,51,.035); }
.kpi-top, .kpi-foot { display: flex; align-items: center; justify-content: space-between; gap: 9px; }
.kpi-top > span:first-child { color: #596579; font-size: 12px; font-weight: 750; }
.kpi-icon { display: grid; place-items: center; width: 37px; height: 37px; border-radius: 12px; }
.kpi-value { display: block; margin: 11px 0 12px; color: #172033; font-size: 31px; letter-spacing: -.05em; }
.kpi-foot { align-items: flex-start; flex-direction: column; }
.kpi-foot small { color: #7b8797; font-size: 11px; }
.trend-up, .trend-neutral { display: inline-flex; align-items: center; gap: 2px; color: #0f766e; font-size: 10px; font-weight: 850; }
.trend-neutral { color: #64748b; }
.kpi-teal .kpi-icon { color: #0f766e; background: #e8faf6; }
.kpi-blue .kpi-icon { color: #2563eb; background: #eff6ff; }
.kpi-violet .kpi-icon { color: #7c3aed; background: #f5f3ff; }
.kpi-amber .kpi-icon { color: #b45309; background: #fffbeb; }
.admin-main-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(320px, .85fr); gap: 18px; margin-bottom: 18px; }
.card { border: 1px solid #e7edf2; border-radius: 18px; background: #fff; box-shadow: 0 5px 19px rgba(23,32,51,.04); }
.analytics-card, .recent-card, .appointment-card { min-width: 0; padding: 21px; }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 17px; }
.section-heading h3 { margin: 5px 0 0; color: #172033; font-size: 18px; letter-spacing: -.025em; }
.section-eyebrow { color: #0f766e; font-size: 9px; }
.text-link, .round-link { display: inline-flex; align-items: center; justify-content: center; gap: 5px; border: 0; color: #0f766e; background: transparent; font-size: 12px; font-weight: 800; cursor: pointer; }
.round-link { width: 36px; height: 36px; border: 1px solid #e5eaf0; border-radius: 11px; }
.status-chart { display: grid; gap: 15px; padding: 5px 0 14px; }
.status-row { display: grid; grid-template-columns: minmax(120px, .5fr) 1fr; align-items: center; gap: 15px; }
.status-label { display: flex; align-items: center; gap: 8px; color: #526174; font-size: 12px; }
.status-label strong { margin-left: auto; color: #172033; }
.status-dot { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; }
.status-track { height: 8px; overflow: hidden; border-radius: 20px; background: #f1f5f9; }
.status-track span { display: block; height: 100%; min-width: 0; border-radius: inherit; transition: width .3s ease; }
.stat-waiting { background: #f59e0b; }
.stat-validated { background: #0d9488; }
.stat-called { background: #3b82f6; }
.stat-consulting { background: #8b5cf6; }
.stat-done { background: #10b981; }
.stat-absent { background: #f43f5e; }
.stat-neutral { background: #64748b; }
.analytics-footer { display: flex; flex-wrap: wrap; gap: 10px 20px; padding-top: 15px; border-top: 1px solid #edf1f5; }
.analytics-footer span { display: inline-flex; align-items: center; gap: 7px; color: #667487; font-size: 10px; }
.analytics-footer strong { color: #172033; }
.recent-card { display: flex; flex-direction: column; }
.recent-ticket { display: grid; grid-template-columns: 72px minmax(80px, 1fr) auto; align-items: center; gap: 9px; padding: 11px 0; border-top: 1px solid #f0f3f6; }
.ticket-code { display: flex; align-items: center; gap: 5px; color: #0f766e; font-size: 11px; }
.recent-ticket-main, .appointment-main, .patient-info, .ticket-detail-main { min-width: 0; display: grid; gap: 4px; }
.recent-ticket-main strong, .appointment-main strong, .patient-info strong, .ticket-detail-main strong { overflow: hidden; color: #263449; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.recent-ticket-main small, .appointment-main small, .patient-info small, .ticket-detail-main small { overflow: hidden; color: #8792a0; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.status-pill { display: inline-flex; align-items: center; justify-content: center; padding: 5px 8px; border-radius: 999px; color: #475569; background: #f1f5f9; font-size: 9px; font-weight: 850; white-space: nowrap; }
.status-pill.stat-waiting { color: #92400e; background: #fffbeb; }
.status-pill.stat-validated { color: #0f766e; background: #e8faf6; }
.status-pill.stat-called { color: #1d4ed8; background: #eff6ff; }
.status-pill.stat-consulting { color: #6d28d9; background: #f5f3ff; }
.status-pill.stat-done { color: #047857; background: #ecfdf5; }
.status-pill.stat-absent { color: #be123c; background: #fff1f2; }
.status-pill.stat-neutral { color: #475569; background: #f1f5f9; }
.see-all-button { width: 100%; height: 39px; margin-top: auto; padding: 0 10px; font-size: 11px; }
.chart-empty, .compact-empty { display: flex; align-items: center; gap: 13px; min-height: 118px; color: #64748b; }
.chart-empty { min-height: 198px; }
.chart-empty-icon { display: grid; flex: 0 0 auto; place-items: center; width: 46px; height: 46px; border-radius: 15px; color: #0f766e; background: #e8faf6; }
.chart-empty strong { color: #334155; font-size: 13px; }
.chart-empty p, .compact-empty { margin: 4px 0 0; font-size: 11px; }
.compact-empty { justify-content: center; min-height: 96px; text-align: center; }
.appointment-card { margin-bottom: 22px; }
.small-counter { color: #64748b; font-size: 11px; }
.appointment-row { display: grid; grid-template-columns: 38px minmax(120px, 1fr) auto auto; align-items: center; gap: 12px; padding: 11px 0; border-top: 1px solid #f0f3f6; }
.appointment-icon, .ticket-icon-large { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 12px; color: #2563eb; background: #eff6ff; }
.appointment-time { color: #8792a0; font-size: 10px; white-space: nowrap; }
.loading-panel { padding: 35px; color: #64748b; text-align: center; }
.section-banner { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 18px; padding: 20px 24px; border: 1px solid #e7edf2; border-radius: 18px; background: linear-gradient(120deg, #fff, #f3fbf9); }
.section-banner h2 { margin: 5px 0; color: #172033; font-size: 23px; letter-spacing: -.035em; }
.section-banner p { margin: 0; color: #718096; font-size: 12px; }
.ticket-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.empty-state { display: grid; justify-items: center; padding: 48px 20px; color: #64748b; text-align: center; }
.empty-state h3 { margin: 15px 0 4px; color: #263449; }
.empty-state p { margin: 0; font-size: 12px; }
.ticket-detail-row, .patient-row { display: flex; align-items: center; gap: 14px; margin-bottom: 9px; padding: 13px 16px; }
.ticket-detail-main { flex: 1; }
.ticket-icon-large { color: #0f766e; background: #e8faf6; }
.patient-search { width: min(320px, 100%); }
.ticket-date-controls { display: flex; align-items: flex-end; gap: 10px; }
.date-picker { display: grid; gap: 5px; color: #64748b; font-size: 10px; font-weight: 800; }
.date-picker input { min-height: 40px; padding: 0 10px; border: 1px solid #dce3ec; border-radius: 9px; color: #334155; background: #fff; font: inherit; }
.patient-filters { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 15px; }
.filter-chip { display: inline-flex; align-items: center; gap: 8px; padding: 8px 11px; border: 1px solid #e1e8ee; border-radius: 999px; color: #5e6b7b; background: #fff; font-size: 11px; font-weight: 750; cursor: pointer; }
.filter-chip span { display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px; background: #f1f5f9; }
.filter-chip.selected { border-color: #99ded2; color: #0f766e; background: #effcf9; }
.patient-row { min-height: 74px; }
.patient-avatar { display: grid; flex: 0 0 auto; place-items: center; width: 40px; height: 40px; border-radius: 50%; color: #0f766e; background: #e8faf6; font-size: 12px; font-weight: 850; }
.patient-info { flex: 1; }
.role-editor { display: flex; align-items: center; gap: 7px; }
.role-editor select, .role-editor input { min-height: 38px; max-width: 170px; padding: 0 9px; border: 1px solid #dce3ec; border-radius: 9px; background: #fff; font-size: 11px; }
.role-editor button { height: 38px; padding: 0 10px; font-size: 10px; }
@media (max-width: 1100px) { .admin-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .admin-main-grid { grid-template-columns: 1fr; } }
@media (max-width: 700px) { .admin-hero { align-items: flex-start; flex-direction: column; padding: 23px; } .hero-date { min-width: 0; } .admin-kpis, .ticket-kpis { grid-template-columns: 1fr 1fr; gap: 10px; } .kpi-card { padding: 14px; } .kpi-value { font-size: 26px; } .section-banner { align-items: stretch; flex-direction: column; padding: 17px; } .ticket-date-controls { align-items: stretch; flex-direction: column; } .appointment-row { grid-template-columns: 36px minmax(80px, 1fr) auto; } .appointment-time { grid-column: 2 / -1; } .ticket-detail-row, .patient-row { align-items: flex-start; flex-wrap: wrap; } .role-editor { width: 100%; flex-wrap: wrap; } .role-editor select, .role-editor input { flex: 1; max-width: none; } .analytics-card, .recent-card, .appointment-card { padding: 16px; } .status-row { grid-template-columns: 115px 1fr; gap: 10px; } }
@media (max-width: 420px) { .admin-kpis, .ticket-kpis { grid-template-columns: 1fr; } .recent-ticket { grid-template-columns: 67px minmax(60px, 1fr); } .recent-ticket .status-pill { grid-column: 2; justify-self: start; } .appointment-row { grid-template-columns: 34px minmax(70px, 1fr); } .appointment-row .status-pill, .appointment-time { grid-column: 2; justify-self: start; } }
</style>
