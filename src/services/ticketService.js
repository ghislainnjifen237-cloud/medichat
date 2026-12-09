// Gestion transactionnelle de la file d'attente et du cycle de vie des tickets.
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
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
    const appointmentId = ticketSnapshot.data().appointmentId
    const appointmentRef = appointmentId ? doc(db, 'appointments', appointmentId) : null
    const appointmentSnapshot = appointmentRef ? await transaction.get(appointmentRef) : null
    const queueSnapshot = await transaction.get(queueRef)

    if (!queueSnapshot.exists()) throw new Error('File d’attente introuvable.')
    if (appointmentRef && !appointmentSnapshot?.exists()) throw new Error('Rendez-vous associé introuvable.')

    const transitionsAutorisees = TransitionsTicket[ancienStatut] ?? []

    if (!transitionsAutorisees.includes(nouveauStatut)) {
      throw new Error(`Transition interdite : ${ancienStatut} -> ${nouveauStatut}.`)
    }

    transaction.update(ticketRef, {
      statut: nouveauStatut,
      updatedAt: serverTimestamp(),
    })

    if (appointmentRef && (nouveauStatut === StatutTicket.TERMINE || nouveauStatut === StatutTicket.ABSENT)) {
      transaction.update(appointmentRef, {
        statut: nouveauStatut === StatutTicket.TERMINE
          ? StatutRendezVous.HONORE
          : StatutRendezVous.ABSENT,
      })
    }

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

  let versionSnapshot = 0
  return onSnapshot(requete, async (snapshot) => {
    const versionCourante = ++versionSnapshot
    try {
      const tickets = await Promise.all(snapshot.docs.map(async (item) => {
        const ticket = { id: item.id, ...item.data() }
        const patientSnapshot = ticket.patientId
          ? await getDoc(doc(db, 'users', ticket.patientId))
          : null
        return {
          ...ticket,
          patientNom: patientSnapshot?.exists()
            ? `${patientSnapshot.data().prenom ?? ''} ${patientSnapshot.data().nom ?? ''}`.trim()
            : 'Patient',
        }
      }))
      if (versionCourante === versionSnapshot) callback(tickets)
    } catch (error) {
      if (versionCourante === versionSnapshot) onError?.(error)
    }
  }, onError)
}

/** Observe les informations générales de la file en temps réel. */
export function observerQueue(queueId, callback, onError) {
  return onSnapshot(doc(db, 'queues', queueId), (snapshot) => {
    callback(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null)
  }, onError)
}
