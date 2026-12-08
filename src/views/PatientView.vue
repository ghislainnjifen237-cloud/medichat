<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { CalendarDays, Clock3, MessageCircle, Stethoscope } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { useRdvStore } from '../stores/useRdvStore.js'

const authStore = useAuthStore()
const rdvStore = useRdvStore()
const medecinSelectionne = ref('')

onMounted(() => rdvStore.observer({ patientId: authStore.firebaseUser?.uid }))
onUnmounted(() => rdvStore.nettoyerListener())

async function rechercherCreneaux() {
  if (medecinSelectionne.value) await rdvStore.chargerCreneaux(medecinSelectionne.value)
}
async function reserver(creneau) {
  await rdvStore.reserver({ patientId: authStore.firebaseUser.uid, medecinId: creneau.medecinId, creneauId: creneau.id, motif: 'Consultation médicale' })
}
</script>

<template>
  <AppShell title="Mes rendez-vous" subtitle="Réservez et suivez vos consultations">
    <div class="page-grid">
      <section class="stack">
        <div class="card card-padding">
          <div class="field-row">
            <label class="field">Médecin ou spécialité<input v-model="medecinSelectionne" placeholder="Identifiant du médecin" /></label>
            <button class="primary-button" @click="rechercherCreneaux">Rechercher</button>
          </div>
        </div>

        <div class="creneaux-grid">
          <article v-for="creneau in rdvStore.creneaux" :key="creneau.id" class="card creneau-card">
            <div class="creneau-head"><span class="icon-mark"><Stethoscope :size="20" /></span><span class="status">Disponible</span></div>
            <h3>Consultation médicale</h3>
            <p class="muted"><CalendarDays :size="16" /> {{ creneau.dateHeureDebut?.toDate?.()?.toLocaleString?.() ?? 'Date à confirmer' }}</p>
            <button class="secondary-button full-width" @click="reserver(creneau)">Réserver</button>
          </article>
          <div v-if="!rdvStore.creneaux.length" class="empty-card"><CalendarDays /> Recherchez un médecin pour afficher les créneaux.</div>
        </div>
      </section>

      <aside class="stack">
        <div class="card card-padding dark-card"><p class="muted">Prochain rendez-vous</p><h3>Votre santé suit son cours</h3><div class="list-item"><Clock3 :size="20" /><span>Aucune heure confirmée</span></div></div>
        <div class="card card-padding"><h3>Mes rendez-vous</h3><div v-for="rdv in rdvStore.rendezVous" :key="rdv.id" class="list-item"><div><b>{{ rdv.motif }}</b><p class="muted">{{ rdv.statut }}</p></div></div></div>
        <button class="secondary-button full-width"><MessageCircle :size="18" /> Contacter l'équipe</button>
      </aside>
    </div>
  </AppShell>
</template>
