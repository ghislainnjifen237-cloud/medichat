<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { MessageCircle, Send, UserRound } from 'lucide-vue-next'
import AppShell from '../components/AppShell.vue'
import { useAuthStore } from '../stores/useAuthStore.js'
import { useChatStore } from '../stores/useChatStore.js'
import { obtenirProfilUtilisateur } from '../services/authService.js'

const route = useRoute()
const authStore = useAuthStore()
const chatStore = useChatStore()
const conversationSelectionnee = ref('')
const texte = ref('')
const interlocuteurs = ref({})
const erreurLocale = ref('')
const conversationsTriees = computed(() => chatStore.conversations
  .filter((conversation) => conversation.ticketId && conversation.queueId)
  .sort((a, b) => {
  const dateA = a.dateDernierMessage?.toMillis?.() ?? 0
  const dateB = b.dateDernierMessage?.toMillis?.() ?? 0
  return dateB - dateA
  }))
const conversationActive = computed(() => conversationsTriees.value.find((item) => item.id === conversationSelectionnee.value))

onMounted(async () => {
  const userId = authStore.firebaseUser?.uid
  if (!userId) return
  chatStore.observerListe(userId)
  if (route.query.ticket && route.query.queue && authStore.profil?.role === 'MEDECIN') {
    try {
      conversationSelectionnee.value = await chatStore.ouvrirConversationTicket({
        queueId: String(route.query.queue),
        ticketId: String(route.query.ticket),
        medecinId: userId,
      })
    } catch (error) {
      erreurLocale.value = error.message
    }
  } else if (route.query.conversation) {
    conversationSelectionnee.value = String(route.query.conversation)
  }
})

watch(conversationsTriees, async (items) => {
  for (const conversation of items) {
    const partenaireId = conversation.participants?.find((id) => id !== authStore.firebaseUser?.uid)
    if (!partenaireId || interlocuteurs.value[partenaireId]) continue
    try {
      const profil = await obtenirProfilUtilisateur(partenaireId)
      interlocuteurs.value[partenaireId] = profil ? `${profil.prenom ?? ''} ${profil.nom ?? ''}`.trim() || 'Compte médical' : 'Compte indisponible'
    } catch {
      interlocuteurs.value[partenaireId] = 'Compte médical'
    }
  }
  if (!conversationSelectionnee.value && items.length) conversationSelectionnee.value = items[0].id
}, { immediate: true })

watch(conversationSelectionnee, (conversationId) => {
  if (!conversationId) return
  chatStore.observerConversation(conversationId)
  chatStore.marquerLu(conversationId, authStore.firebaseUser.uid).catch(() => {})
})

onUnmounted(() => chatStore.nettoyerListeners())

async function envoyer() {
  if (!texte.value.trim() || !conversationSelectionnee.value) return
  erreurLocale.value = ''
  try {
    await chatStore.envoyer({
      conversationId: conversationSelectionnee.value,
      expediteurId: authStore.firebaseUser.uid,
      contenu: texte.value,
    })
    texte.value = ''
  } catch (error) {
    erreurLocale.value = error.message
  }
}

function partenaire(conversation) {
  const id = conversation?.participants?.find((participantId) => participantId !== authStore.firebaseUser?.uid)
  return interlocuteurs.value[id] || 'Chargement du contact…'
}
</script>

<template>
  <AppShell title="Messagerie" subtitle="Échanges avec votre équipe médicale">
    <p v-if="erreurLocale || chatStore.erreur" class="error-message" role="alert">{{ erreurLocale || chatStore.erreur }}</p>
    <div class="chat-layout card">
      <aside class="conversation-list" aria-label="Conversations">
        <h2>Conversations</h2>
        <button v-for="conversation in conversationsTriees" :key="conversation.id" class="conversation-item" :class="{ active: conversation.id === conversationSelectionnee }" @click="conversationSelectionnee = conversation.id">
          <span class="ticket-avatar"><UserRound :size="18" /></span>
          <span><b>{{ partenaire(conversation) }}</b><small>{{ conversation.dernierMessage || 'Démarrer la conversation' }}</small></span>
        </button>
        <p v-if="!conversationsTriees.length" class="empty-text">Aucune discussion liée à un ticket pour le moment. Un médecin pourra vous écrire à partir de votre ticket.</p>
      </aside>

      <section class="chat-panel" aria-label="Messages">
        <header v-if="conversationActive" class="chat-header"><span class="icon-mark"><MessageCircle :size="19" /></span><div><b>{{ partenaire(conversationActive) }}</b><p class="muted">Échange privé<span v-if="conversationActive.ticketCode"> · Ticket {{ conversationActive.ticketCode }}</span></p></div></header>
        <div v-if="!conversationActive" class="chat-empty"><MessageCircle :size="30" /><p>Sélectionnez une conversation pour afficher les messages.</p></div>
        <div v-else-if="authStore.profil?.role === 'PATIENT' && !conversationActive.medecinAInitie" class="waiting-for-doctor">
          <MessageCircle :size="24" /><p>Le médecin a ouvert cette discussion depuis votre ticket. Vous pourrez répondre dès qu’il vous aura envoyé son premier message.</p>
        </div>
        <div v-else class="messages" aria-live="polite">
          <p v-if="!chatStore.messages.length" class="empty-text">Envoyez le premier message.</p>
          <article v-for="message in chatStore.messages" :key="message.id" class="message-bubble" :class="{ mine: message.expediteurId === authStore.firebaseUser?.uid }">
            <p>{{ message.contenu }}</p>
            <small>{{ message.createdAt?.toDate?.()?.toLocaleString?.('fr-FR') || 'À l’instant' }}</small>
          </article>
        </div>
        <form v-if="conversationActive && (authStore.profil?.role !== 'PATIENT' || conversationActive.medecinAInitie)" class="composer" @submit.prevent="envoyer">
          <label class="sr-only" for="message">Votre message</label>
          <textarea id="message" v-model="texte" rows="2" maxlength="4000" placeholder="Écrire un message…" />
          <button class="primary-button" :disabled="!texte.trim()"><Send :size="17" /> Envoyer</button>
        </form>
      </section>
    </div>
  </AppShell>
</template>

<style scoped>
.chat-layout { display: grid; grid-template-columns: minmax(230px, 320px) minmax(0, 1fr); min-height: 65vh; overflow: hidden; }
.conversation-list { padding: 18px; border-right: 1px solid #e3e8ef; }
.conversation-list h2 { margin: 0 0 14px; font-size: 18px; }
.conversation-item { width: 100%; display: flex; align-items: center; gap: 10px; text-align: left; border: 0; border-radius: 12px; padding: 12px 8px; background: transparent; color: inherit; }
.conversation-item.active, .conversation-item:hover { background: #eafaf7; }
.conversation-item span:last-child { min-width: 0; display: grid; }
.conversation-item small { overflow: hidden; color: #718096; text-overflow: ellipsis; white-space: nowrap; }
.chat-panel { min-width: 0; display: flex; flex-direction: column; }
.chat-header { display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-bottom: 1px solid #e3e8ef; }
.chat-header p { margin: 4px 0 0; }
.messages { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 20px; overflow-y: auto; }
.message-bubble { max-width: min(78%, 560px); padding: 10px 14px; border-radius: 14px 14px 14px 4px; background: #f1f5f9; }
.message-bubble.mine { align-self: flex-end; color: #fff; background: #0f766e; border-radius: 14px 14px 4px 14px; }
.message-bubble p { margin: 0 0 5px; white-space: pre-wrap; overflow-wrap: anywhere; }
.message-bubble small { opacity: .75; font-size: 11px; }
.composer { display: flex; align-items: flex-end; gap: 10px; padding: 14px; border-top: 1px solid #e3e8ef; }
.composer textarea { flex: 1; resize: vertical; border: 1px solid #dce3ec; border-radius: 10px; padding: 12px; }
.chat-empty { flex: 1; display: grid; place-content: center; justify-items: center; color: #718096; }
.waiting-for-doctor { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 28px; color: #64748b; text-align: center; }
.waiting-for-doctor p { max-width: 430px; line-height: 1.6; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
@media (max-width: 680px) { .chat-layout { grid-template-columns: 1fr; } .conversation-list { border-right: 0; border-bottom: 1px solid #e3e8ef; max-height: 230px; overflow-y: auto; } .composer { align-items: stretch; flex-direction: column; } }
</style>
