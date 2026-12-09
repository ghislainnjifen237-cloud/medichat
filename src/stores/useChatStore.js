// Store réactif de la messagerie temps réel.
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  envoyerMessage,
  marquerMessagesCommeLus,
  ouvrirConversation as ouvrirConversationService,
  ouvrirConversationTicket as ouvrirConversationTicketService,
  observerConversations,
  observerMessages,
} from '../services/messagerieService.js'

export const useChatStore = defineStore('chat', () => {
  const conversations = ref([])
  const messages = ref([])
  const erreur = ref('')
  let unsubscribeConversations = null
  let unsubscribeMessages = null

  function observerListe(userId) {
    nettoyerConversations()
    unsubscribeConversations = observerConversations(
      userId,
      (items) => { conversations.value = items },
      (error) => { erreur.value = error.message },
    )
  }

  function observerConversation(conversationId) {
    nettoyerMessages()
    unsubscribeMessages = observerMessages(
      conversationId,
      (items) => { messages.value = items },
      (error) => { erreur.value = error.message },
    )
  }

  async function envoyer(payload) {
    erreur.value = ''
    try {
      return await envoyerMessage(payload)
    } catch (error) {
      erreur.value = error.message
      throw error
    }
  }

  async function ouvrirConversation(payload) {
    erreur.value = ''
    try {
      return await ouvrirConversationService(payload)
    } catch (error) {
      erreur.value = error.message
      throw error
    }
  }

  async function ouvrirConversationTicket(payload) {
    erreur.value = ''
    try {
      return await ouvrirConversationTicketService(payload)
    } catch (error) {
      erreur.value = error.message
      throw error
    }
  }

  async function marquerLu(conversationId, userId) {
    try {
      return await marquerMessagesCommeLus(conversationId, userId)
    } catch (error) {
      erreur.value = error.message
      throw error
    }
  }

  function nettoyerMessages() {
    if (unsubscribeMessages) unsubscribeMessages()
    unsubscribeMessages = null
  }

  function nettoyerConversations() {
    if (unsubscribeConversations) unsubscribeConversations()
    unsubscribeConversations = null
  }

  function nettoyerListeners() {
    nettoyerMessages()
    nettoyerConversations()
  }

  return {
    conversations,
    messages,
    erreur,
    observerListe,
    observerConversation,
    envoyer,
    ouvrirConversation,
    ouvrirConversationTicket,
    marquerLu,
    nettoyerMessages,
    nettoyerConversations,
    nettoyerListeners,
  }
})
