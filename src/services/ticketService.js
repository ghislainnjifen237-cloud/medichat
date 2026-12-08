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
import { dateLocaleISO } from '../utils/dates.js'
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
  if (!medecinId || !/^\d{4}-\d{2}-\d{2}$/.test(dateService) || !patientId && !appointmentId) {
    throw new Error('Un médecin, une date valide et un patient sont requis pour créer un ticket.')
  }

  const queueId = obtenirQueueId(dateService, medecinId)
  const queueRef = doc(db, 'queues', queueId)
  const ticketRef = doc(collection(db, 'queues', queueId, 'tickets'))

  return runTransaction(db, async (transaction) => {
    const appointmentRef = appointmentId ? doc(db, 'appointments', appointmentId) : null
    const appointmentSnapshot = appointmentRef ? await transaction.get(appointmentRef) : null
    const queueSnapshot = await transaction.get(queueRef)

    if (appointmentId) {
      if (!appointmentSnapshot?.exists()) throw new Error('Rendez-vous introuvable.')
      const rendezVous = appointmentSnapshot.data()
      if (rendezVous.statut !== StatutRendezVous.CONFIRME || rendezVous.medecinId !== medecinId) {
        throw new Error('Ce rendez-vous ne peut pas recevoir de ticket pour cette file.')
      }
      if (rendezVous.ticketCode) throw new Error('Un ticket existe déjà pour ce rendez-vous.')
      if (patientId && rendezVous.patientId !== patientId) {
        throw new Error('Le patient ne correspond pas au rendez-vous sélectionné.')
      }
      patientId = rendezVous.patientId
      const creneauSnapshot = await transaction.get(doc(db, 'creneaux', rendezVous.creneauId))
      const dateCreneau = creneauSnapshot.data()?.dateHeureDebut
      if (!creneauSnapshot.exists() || !dateCreneau || dateLocaleISO(dateCreneau.toDate()) !== dateService) {
        throw new Error('La date de service ne correspond pas au créneau du rendez-vous.')
      }
    }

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
        transaction.update(appointmentRef, {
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
      transaction.update(appointmentRef, {
        ticketCode: codeTicket,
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
