// Gestion transactionnelle des créneaux et des rendez-vous.
import {
  collection,
  doc,
  deleteField,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { auth, db } from '../config/firebase.js'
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
    transaction.update(creneauRef, {
      statut: StatutCreneau.RESERVE,
      reservationUid: patientId,
      appointmentId: appointmentRef.id,
    })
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

    if (appointment.patientId !== auth.currentUser?.uid) {
      throw new Error('Vous ne pouvez annuler que vos propres rendez-vous.')
    }

    if (appointment.statut !== StatutRendezVous.CONFIRME) {
      throw new Error('Seul un rendez-vous confirmé peut être annulé.')
    }
    if (appointment.ticketCode) {
      throw new Error('Un rendez-vous avec ticket attribué ne peut plus être annulé en ligne.')
    }

    const creneauRef = doc(db, 'creneaux', appointment.creneauId)
    const creneauSnapshot = await transaction.get(creneauRef)
    if (!creneauSnapshot.exists() || creneauSnapshot.data().appointmentId !== appointmentId) {
      throw new Error('Le créneau associé à ce rendez-vous est introuvable.')
    }
    if ((creneauSnapshot.data().dateHeureDebut?.toMillis?.() ?? 0) <= Date.now()) {
      throw new Error('Un rendez-vous commencé ou passé ne peut plus être annulé en ligne.')
    }

    transaction.update(appointmentRef, { statut: StatutRendezVous.ANNULE })
    transaction.update(creneauRef, {
      statut: StatutCreneau.DISPONIBLE,
      reservationUid: deleteField(),
      appointmentId: deleteField(),
    })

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
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((item) => (item.dateHeureDebut?.toMillis?.() ?? 0) > Date.now())
    .sort((a, b) => (a.dateHeureDebut?.toMillis?.() ?? 0) - (b.dateHeureDebut?.toMillis?.() ?? 0))
}

/** Publie un nouveau créneau futur pour le médecin connecté. */
export async function creerCreneauMedecin({ medecinId, dateHeureDebut }) {
  if (!medecinId || !dateHeureDebut || Number.isNaN(new Date(dateHeureDebut).getTime())) {
    throw new Error('Choisissez une date et une heure valides.')
  }
  const date = new Date(dateHeureDebut)
  if (date.getTime() <= Date.now()) throw new Error('Le créneau doit être dans le futur.')

  const creneauRef = doc(collection(db, 'creneaux'))
  await setDoc(creneauRef, {
    medecinId,
    dateHeureDebut: Timestamp.fromDate(date),
    statut: StatutCreneau.DISPONIBLE,
    createdAt: serverTimestamp(),
  })
  return creneauRef.id
}

/** Charge l'annuaire des médecins visibles pour les patients. */
export async function obtenirMedecins() {
  const requete = query(collection(db, 'users'), where('role', '==', 'MEDECIN'))
  const snapshot = await getDocs(requete)
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => `${a.nom ?? ''} ${a.prenom ?? ''}`.localeCompare(`${b.nom ?? ''} ${b.prenom ?? ''}`, 'fr'))
}

/** Recherche un patient par adresse exacte pour le guichet, sans charger l'annuaire complet. */
export async function rechercherPatientParEmail(email) {
  const requete = query(
    collection(db, 'users'),
    where('role', '==', 'PATIENT'),
    where('email', '==', email.trim().toLowerCase()),
    limit(1),
  )
  const snapshot = await getDocs(requete)
  const patient = snapshot.docs[0]
  return patient ? { id: patient.id, ...patient.data() } : null
}

/** Liste les rendez-vous confirmés d'un patient et résout leurs créneaux. */
export async function obtenirRendezVousConfirmes(patientId) {
  const requete = query(
    collection(db, 'appointments'),
    where('patientId', '==', patientId),
    where('statut', '==', StatutRendezVous.CONFIRME),
  )
  const snapshot = await getDocs(requete)
  return Promise.all(snapshot.docs.map(async (item) => {
    const rendezVous = { id: item.id, ...item.data() }
    const creneau = await getDoc(doc(db, 'creneaux', rendezVous.creneauId))
    return { ...rendezVous, creneau: creneau.exists() ? { id: creneau.id, ...creneau.data() } : null }
  })).then((items) => items.filter((item) =>
    !item.ticketCode && (item.creneau?.dateHeureDebut?.toMillis?.() ?? 0) >= Date.now(),
  ))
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
  let versionSnapshot = 0

  return onSnapshot(
    requete,
    async (snapshot) => {
      const versionCourante = ++versionSnapshot
      try {
        const rendezVous = await Promise.all(snapshot.docs.map(async (item) => {
          const donnees = { id: item.id, ...item.data() }
          const lectures = [getDoc(doc(db, 'creneaux', donnees.creneauId))]
          if (medecinId) lectures.push(getDoc(doc(db, 'users', donnees.patientId)))
          const [creneau, patient] = await Promise.all(lectures)
          return {
            ...donnees,
            dateHeureDebut: creneau.exists() ? creneau.data().dateHeureDebut : null,
            patientNom: patient?.exists()
              ? `${patient.data().prenom ?? ''} ${patient.data().nom ?? ''}`.trim()
              : '',
          }
        }))
        if (versionCourante === versionSnapshot) callback(rendezVous)
      } catch (error) {
        if (versionCourante === versionSnapshot) onError?.(error)
      }
    },
    onError,
  )
}
