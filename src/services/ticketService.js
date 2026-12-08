// Gestion transactionnelle de la file d'attente et du cycle de vie des tickets.
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../config/firebase.js'
import {
  StatutRendezVous,
  StatutTicket,
  TransitionsTicket,
} from '../constants/enums.js'

/** Calcule l'identifiant journalier de la file : date YYYY-MM-DD + médecin. */
export function obtenirQueueId(dateService, medecinId) {
  return `${dateService}_${medecinId}`
}

/** Formate un numéro séquentiel sur trois chiffres : T-001, T-002, etc. */
export function formaterCodeTicket(numero) {
  return `T-${String(numero).padStart(3, '0')}`
}

/**
 * Génère un ticket atomique à la confirmation ou à l'enregistrement au guichet.
 * Le compteur de queues/{queueId} est incrémenté dans la même transaction.
 */
export async function attribuerTicket({ medecinId, dateService, appointmentId = null, patientId = null }) {
  const queueId = obtenirQueueId(dateService, medecinId)
  const queueRef = doc(db, 'queues', queueId)
  const ticketRef = doc(collection(db, 'queues', queueId, 'tickets'))

  return runTransaction(db, async (transaction) => {
    const queueSnapshot = await transaction.get(queueRef)

    if (queueSnapshot.exists()) {
      const dernierNumero = queueSnapshot.data().dernierNumeroAttribue ?? 0
      const nouveauNumero = dernierNumero + 1

      transaction.update(queueRef, {
        dernierNumeroAttribue: nouveauNumero,
        ticketActuel: queueSnapshot.data().ticketActuel ?? null,
      })

      const codeTicket = formaterCodeTicket(nouveauNumero)
      transaction.set(ticketRef, {
        code: codeTicket,
        patientId,
        appointmentId,
        medecinId,
        statut: StatutTicket.EN_ATTENTE,
        createdAt: serverTimestamp(),
      })

      if (appointmentId) {
        transaction.update(doc(db, 'appointments', appointmentId), {
          ticketCode: codeTicket,
        })
      }

      return { ticketId: ticketRef.id, codeTicket, numero: nouveauNumero }
    }

    // Première création de la file pour cette date et ce médecin.
    transaction.set(queueRef, {
      medecinId,
      dateService,
      dernierNumeroAttribue: 1,
      ticketActuel: null,
    })

    const codeTicket = formaterCodeTicket(1)
    transaction.set(ticketRef, {
      code: codeTicket,
      patientId,
      appointmentId,
      medecinId,
      statut: StatutTicket.EN_ATTENTE,
      createdAt: serverTimestamp(),
    })

    if (appointmentId) {
      transaction.update(doc(db, 'appointments', appointmentId), {
        ticketCode: codeTicket,
        statut: StatutRendezVous.CONFIRME,
      })
    }

    return { ticketId: ticketRef.id, codeTicket, numero: 1 }
  })
}

/** Met à jour un ticket uniquement si la transition de cycle de vie est autorisée. */
export async function changerStatutTicket({ queueId, ticketId, nouveauStatut }) {
  const ticketRef = doc(db, 'queues', queueId, 'tickets', ticketId)
  const queueRef = doc(db, 'queues', queueId)

  return runTransaction(db, async (transaction) => {
    const ticketSnapshot = await transaction.get(ticketRef)

    if (!ticketSnapshot.exists()) {
      throw new Error('Ticket introuvable.')
    }

    const ancienStatut = ticketSnapshot.data().statut
    const transitionsAutorisees = TransitionsTicket[ancienStatut] ?? []

    if (!transitionsAutorisees.includes(nouveauStatut)) {
      throw new Error(`Transition interdite : ${ancienStatut} -> ${nouveauStatut}.`)
    }

    transaction.update(ticketRef, {
      statut: nouveauStatut,
      updatedAt: serverTimestamp(),
    })

    // ticketActuel représente le ticket appelé ou actuellement en consultation.
    if (nouveauStatut === StatutTicket.APPELE || nouveauStatut === StatutTicket.EN_CONSULTATION) {
      transaction.update(queueRef, { ticketActuel: ticketSnapshot.data().code })
    }

    if (nouveauStatut === StatutTicket.TERMINE || nouveauStatut === StatutTicket.ABSENT) {
      transaction.update(queueRef, { ticketActuel: null })
    }

    return ticketId
  })
}

/** Observe tous les tickets d’une file dans l’ordre d’attribution. */
export function observerTickets(queueId, callback, onError) {
  const requete = query(
    collection(db, 'queues', queueId, 'tickets'),
    orderBy('createdAt', 'asc'),
  )

  return onSnapshot(requete, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

/** Observe les informations générales de la file en temps réel. */
export function observerQueue(queueId, callback, onError) {
  return onSnapshot(doc(db, 'queues', queueId), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null)
  }, onError)
}
