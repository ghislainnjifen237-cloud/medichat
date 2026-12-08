<script setup>
import { onMounted, onUnmounted } from 'vue'
import { Activity, CheckCircle2, Clock3, PhoneMissed, UserRound } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { useQueueStore } from '../stores/useQueueStore.js'
import { StatutTicket } from '../constants/enums.js'

const authStore = useAuthStore()
const queueStore = useQueueStore()

onMounted(() => {
  const today = new Date().toISOString().slice(0, 10)
  queueStore.observer(`${today}_${authStore.firebaseUser?.uid}`)
})
onUnmounted(() => queueStore.nettoyerListeners())

async function changerStatut(ticket, statut) {
  await queueStore.changerStatut({ queueId: queueStore.queue?.id, ticketId: ticket.id, nouveauStatut: statut })
}
</script>

<template>
  <AppShell title="Salle de consultation" subtitle="Gérez l'appel et le suivi des patients">
    <div class="page-grid">
      <section class="card card-padding">
        <div class="row"><div><p class="muted">Patient en cours</p><h2>{{ queueStore.queue?.ticketActuel || 'Aucun appel' }}</h2></div><span class="icon-mark"><Activity /></span></div>
        <div class="action-grid">
          <button class="primary-button" @click="queueStore.tickets.find(t => t.statut === StatutTicket.EN_ATTENTE) && changerStatut(queueStore.tickets.find(t => t.statut === StatutTicket.EN_ATTENTE), StatutTicket.APPELE)"><Clock3 :size="18" /> Appeler suivant</button>
          <button class="secondary-button" @click="queueStore.tickets.find(t => t.statut === StatutTicket.APPELE) && changerStatut(queueStore.tickets.find(t => t.statut === StatutTicket.APPELE), StatutTicket.ABSENT)"><PhoneMissed :size="18" /> Marquer absent</button>
        </div>
      </section>

      <aside class="card card-padding">
        <h3>File d'attente</h3>
        <article v-for="ticket in queueStore.tickets" :key="ticket.id" class="list-item">
          <div class="ticket-info"><span class="ticket-avatar"><UserRound :size="18" /></span><div><b>{{ ticket.code }}</b><p class="muted">{{ ticket.statut }}</p></div></div>
          <button v-if="ticket.statut === StatutTicket.APPELE" class="icon-button" @click="changerStatut(ticket, StatutTicket.EN_CONSULTATION)"><CheckCircle2 :size="18" /></button>
        </article>
        <p v-if="!queueStore.tickets.length" class="empty-text">Aucun patient en attente.</p>
      </aside>
    </div>
  </AppShell>
</template>
