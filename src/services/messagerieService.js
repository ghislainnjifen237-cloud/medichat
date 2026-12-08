// Messagerie temps réel basée sur les sous-collections Firestore.
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../config/firebase.js'

/** Crée une nouvelle conversation ou écrase ses métadonnées si elle existe déjà. */
export function creerConversation({ conversationId, participants, rendezVousId = null }) {
  return setDoc(doc(db, 'conversations', conversationId), {
    participants,
    rendezVousId,
    dernierMessage: '',
    dateDernierMessage: serverTimestamp(),
  }, { merge: true })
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
    orderBy('createdAt', 'asc'),
  )

  return onSnapshot(requete, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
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
  const requete = query(messagesRef, where('lu', '==', false))
  const snapshot = await getDocs(requete)
  const batch = writeBatch(db)
  let nombreModifie = 0

  snapshot.docs
    .filter((message) => message.data().expediteurId !== userId)
    .forEach((message) => {
      batch.update(message.ref, { lu: true })
      nombreModifie += 1
    })

  if (nombreModifie > 0) {
    await batch.commit()
  }

  return nombreModifie
}
