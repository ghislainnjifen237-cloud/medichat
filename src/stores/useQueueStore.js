// Store réactif de la file d'attente.
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  changerStatutTicket,
  observerQueue,
  observerTickets,
} from '../services/ticketService.js'

export const useQueueStore = defineStore('queue', () => {
  const queue = ref(null)
  const tickets = ref([])
  const chargement = ref(false)
  const erreur = ref('')
  let unsubscribeQueue = null
  let unsubscribeTickets = null

  function observer(queueId) {
    nettoyerListeners()
    queue.value = null
    tickets.value = []
    erreur.value = ''

    unsubscribeQueue = observerQueue(
      queueId,
      (item) => { queue.value = item },
      (error) => { erreur.value = error.message },
    )

    unsubscribeTickets = observerTickets(
      queueId,
      (items) => { tickets.value = items },
      (error) => { erreur.value = error.message },
    )
  }

  async function changerStatut(payload) {
    erreur.value = ''
    try {
      return await changerStatutTicket(payload)
    } catch (error) {
      erreur.value = error.message
      throw error
    }
  }

  function nettoyerListeners() {
    if (unsubscribeQueue) unsubscribeQueue()
    if (unsubscribeTickets) unsubscribeTickets()
    unsubscribeQueue = null
    unsubscribeTickets = null
  }

  return {
    queue,
    tickets,
    chargement,
    erreur,
    observer,
    changerStatut,
    nettoyerListeners,
  }
})
