// Messagerie temps réel basée sur les sous-collections Firestore.
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  startAfter,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../config/firebase.js'

/** Crée une nouvelle conversation ou écrase ses métadonnées si elle existe déjà. */
export function creerConversation({ conversationId, participants, rendezVousId = null }) {
  const conversationRef = doc(db, 'conversations', conversationId)
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(conversationRef)
    if (!snapshot.exists()) {
      transaction.set(conversationRef, {
        participants,
        rendezVousId,
        dernierMessage: '',
        dateDernierMessage: serverTimestamp(),
      })
    }
  })
}

/** Ouvre une conversation patient-médecin à identifiant stable. */
export async function ouvrirConversation({ userId, medecinId, rendezVousId = null }) {
  const participants = [userId, medecinId].sort()
  const conversationId = participants.join('__')
  await creerConversation({ conversationId, participants, rendezVousId })
  return conversationId
}

/** Crée ou récupère la discussion privée associée à un ticket de la file du médecin. */
export async function ouvrirConversationTicket({ queueId, ticketId, medecinId }) {
  if (!queueId || !ticketId || !medecinId) {
    throw new Error('La file, le ticket et le médecin sont requis pour ouvrir cette discussion.')
  }

  const queueRef = doc(db, 'queues', queueId)
  const ticketRef = doc(db, 'queues', queueId, 'tickets', ticketId)
  const conversationId = `ticket_${queueId}_${ticketId}`
  const conversationRef = doc(db, 'conversations', conversationId)

  return runTransaction(db, async (transaction) => {
    const queueSnapshot = await transaction.get(queueRef)
    const ticketSnapshot = await transaction.get(ticketRef)
    const conversationSnapshot = await transaction.get(conversationRef)

    if (!queueSnapshot.exists() || !ticketSnapshot.exists()) {
      throw new Error('La file ou le ticket demandé n’existe plus.')
    }
    if (queueSnapshot.data().medecinId !== medecinId) {
      throw new Error('Ce ticket n’appartient pas à votre file.')
    }
    const ticket = ticketSnapshot.data()
    if (!ticket.patientId || ticket.medecinId !== medecinId) {
      throw new Error('Ce ticket ne possède pas de patient ou de médecin valide.')
    }

    const participants = [ticket.patientId, medecinId].sort()
    if (conversationSnapshot.exists()) {
      const existante = conversationSnapshot.data()
      if (existante.ticketId !== ticketId || existante.queueId !== queueId
        || existante.ticketCode !== ticket.code
        || existante.participants?.length !== 2
        || participants.some((participant) => !existante.participants?.includes(participant))) {
        throw new Error('La discussion existante ne correspond pas à ce ticket.')
      }
      return conversationId
    }

    transaction.set(conversationRef, {
      participants,
      ticketId,
      ticketCode: ticket.code,
      queueId,
      rendezVousId: ticket.appointmentId ?? null,
      dernierMessage: '',
      dateDernierMessage: serverTimestamp(),
    })
    return conversationId
  })
}

/**
 * Envoie un message puis met à jour le résumé de la conversation parente.
 * Une seule opération batch garantit la cohérence des deux écritures.
 */
export async function envoyerMessage({ conversationId, expediteurId, contenu }) {
  if (!contenu?.trim()) {
    throw new Error('Le message ne peut pas être vide.')
  }

  const messagesRef = collection(db, 'conversations', conversationId, 'messages')
  const messageRef = doc(messagesRef)
  const conversationRef = doc(db, 'conversations', conversationId)
  const batch = writeBatch(db)

  batch.set(messageRef, {
    expediteurId,
    contenu: contenu.trim(),
    lu: false,
    createdAt: serverTimestamp(),
  })

  batch.update(conversationRef, {
    dernierMessage: contenu.trim(),
    dateDernierMessage: serverTimestamp(),
  })

  await batch.commit()
  return messageRef.id
}

/** Observe les messages d’une conversation dans l’ordre chronologique. */
export function observerMessages(conversationId, callback, onError) {
  const requete = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(50),
  )

  return onSnapshot(requete, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).reverse())
  }, onError)
}

/** Observe toutes les conversations auxquelles participe l’utilisateur. */
export function observerConversations(userId, callback, onError) {
  const requete = query(
    collection(db, 'conversations'),
    where('participants', 'array-contains', userId),
  )

  return onSnapshot(requete, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

/** Marque les messages reçus d’une autre personne comme lus. */
export async function marquerMessagesCommeLus(conversationId, userId) {
  const messagesRef = collection(db, 'conversations', conversationId, 'messages')
  let curseur = null
  let nombreModifie = 0

  while (true) {
    const contraintes = [where('lu', '==', false), limit(400)]
    if (curseur) contraintes.push(startAfter(curseur))
    const snapshot = await getDocs(query(messagesRef, ...contraintes))
    const aMarquer = snapshot.docs.filter((message) => message.data().expediteurId !== userId)
    if (aMarquer.length) {
      const batch = writeBatch(db)
      aMarquer.forEach((message) => batch.update(message.ref, { lu: true }))
      await batch.commit()
      nombreModifie += aMarquer.length
    }
    if (snapshot.size < 400) break
    curseur = snapshot.docs[snapshot.docs.length - 1]
  }

  return nombreModifie
}
