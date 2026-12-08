// Gestion transactionnelle des créneaux et des rendez-vous.
import {
  collection,
  doc,
  documentId,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore'
import { db } from '../config/firebase.js'
import { StatutCreneau, StatutRendezVous } from '../constants/enums.js'

/**
 * Réserve un créneau de manière atomique.
 * Toute réservation concurrente sur le même créneau échoue grâce à runTransaction.
 */
export async function reserverCreneauAtomique({
  patientId,
  medecinId,
  creneauId,
  motif,
}) {
  const creneauRef = doc(db, 'creneaux', creneauId)
  const appointmentRef = doc(collection(db, 'appointments'))

  return runTransaction(db, async (transaction) => {
    const creneauSnapshot = await transaction.get(creneauRef)

    if (!creneauSnapshot.exists()) {
      throw new Error('Le créneau demandé est introuvable.')
    }

    const creneau = creneauSnapshot.data()

    if (creneau.medecinId !== medecinId) {
      throw new Error('Le créneau n’appartient pas à ce médecin.')
    }

    if (creneau.statut !== StatutCreneau.DISPONIBLE) {
      throw new Error('Ce créneau n’est plus disponible.')
    }

    // Réservation exclusive et création du rendez-vous dans la même transaction.
    transaction.update(creneauRef, { statut: StatutCreneau.RESERVE })
    transaction.set(appointmentRef, {
      patientId,
      medecinId,
      creneauId,
      motif,
      statut: StatutRendezVous.CONFIRME,
      ticketCode: null,
      createdAt: serverTimestamp(),
    })

    return {
      appointmentId: appointmentRef.id,
      creneauId,
      medecinId,
      patientId,
    }
  })
}

/** Annule un rendez-vous confirmé et remet son créneau disponible. */
export async function annulerRendezVousAtomique(appointmentId) {
  const appointmentRef = doc(db, 'appointments', appointmentId)

  return runTransaction(db, async (transaction) => {
    const appointmentSnapshot = await transaction.get(appointmentRef)

    if (!appointmentSnapshot.exists()) {
      throw new Error('Rendez-vous introuvable.')
    }

    const appointment = appointmentSnapshot.data()

    if (appointment.statut === StatutRendezVous.ANNULE) {
      throw new Error('Ce rendez-vous est déjà annulé.')
    }

    const creneauRef = doc(db, 'creneaux', appointment.creneauId)
    transaction.update(appointmentRef, { statut: StatutRendezVous.ANNULE })
    transaction.update(creneauRef, { statut: StatutCreneau.DISPONIBLE })

    return appointmentId
  })
}

/** Charge les créneaux disponibles d’un médecin. */
export async function obtenirCreneauxDisponibles(medecinId, nombreMax = 50) {
  const requete = query(
    collection(db, 'creneaux'),
    where('medecinId', '==', medecinId),
    where('statut', '==', StatutCreneau.DISPONIBLE),
    limit(nombreMax),
  )
  const snapshot = await getDocs(requete)
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

/** Observe les rendez-vous d’un patient ou d’un médecin en temps réel. */
export function observerRendezVous({ patientId, medecinId, callback, onError }) {
  let champ = null
  let identifiant = null

  if (patientId) {
    champ = 'patientId'
    identifiant = patientId
  } else if (medecinId) {
    champ = 'medecinId'
    identifiant = medecinId
  } else {
    throw new Error('patientId ou medecinId est requis.')
  }

  const requete = query(collection(db, 'appointments'), where(champ, '==', identifiant))

  return onSnapshot(
    requete,
    (snapshot) => {
      callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
    },
    onError,
  )
}
