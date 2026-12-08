<script setup>
import { ref } from 'vue'
import { ClipboardPlus, Search, Ticket } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useQueueStore } from '../stores/useQueueStore.js'

const queueStore = useQueueStore()
const recherche = ref('')
const dateService = ref(new Date().toISOString().slice(0, 10))
const medecinId = ref('')

async function enregistrerTicket() {
  if (!medecinId.value) return
  await queueStore.attribuer({ medecinId: medecinId.value, dateService: dateService.value })
}
</script>

<template>
  <AppShell title="Accueil & guichet" subtitle="Enregistrez les patients et gérez les tickets">
    <div class="page-grid guichet-grid">
      <aside class="card card-padding">
        <h3><ClipboardPlus :size="19" /> Nouveau ticket</h3>
        <label class="field">Médecin<input v-model="medecinId" placeholder="ID du médecin" /></label>
        <label class="field">Date de service<input v-model="dateService" type="date" /></label>
        <button class="primary-button full-width" @click="enregistrerTicket"><Ticket :size="18" /> Générer le ticket</button>
      </aside>

      <section class="card card-padding">
        <div class="row"><div><p class="muted">Aujourd'hui</p><h3>Patients enregistrés</h3></div><div class="input-shell search-shell"><Search :size="17" /><input v-model="recherche" placeholder="Rechercher" /></div></div>
        <div v-if="queueStore.queue?.dernierNumeroAttribue" class="dashboard-grid ticket-metrics">
          <div class="metric metric-dark"><p>Dernier numéro</p><b>T-{{ String(queueStore.queue.dernierNumeroAttribue).padStart(3, '0') }}</b></div>
          <div class="metric metric-teal"><p>En attente</p><b>{{ queueStore.tickets.filter(t => t.statut === 'EN_ATTENTE').length }}</b></div>
          <div class="metric"><p>Ticket actuel</p><b>{{ queueStore.queue.ticketActuel || '—' }}</b></div>
        </div>
      </section>
    </div>
  </AppShell>
</template>
