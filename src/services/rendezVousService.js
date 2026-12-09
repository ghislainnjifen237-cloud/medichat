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
import { dateLocaleISO } from '../utils/dates.js'

/**
 * Réserve un créneau de manière atomique.
 * Toute réservation concurrente sur le même créneau échoue grâce à runTransaction.
 */
export async function reserverCreneauAtomique({
  patientId,
  medecinId,
  creneauId,
  motif,
  informationsMedicales,
}) {
  if (!Number.isInteger(informationsMedicales?.age) || informationsMedicales.age < 0 || informationsMedicales.age > 120) {
    throw new Error('Indiquez un âge valide entre 0 et 120 ans.')
  }
  if (!informationsMedicales?.symptomes?.trim() || informationsMedicales.symptomes.trim().length > 2000) {
    throw new Error('Décrivez vos symptômes (2 000 caractères maximum).')
  }
  const poids = informationsMedicales.poidsKg === '' || informationsMedicales.poidsKg == null
    ? null
    : Number(informationsMedicales.poidsKg)
  if (poids !== null && (!Number.isFinite(poids) || poids < 1 || poids > 400)) {
    throw new Error('Le poids doit être compris entre 1 et 400 kg.')
  }

  const formulaire = {
    age: informationsMedicales.age,
    poidsKg: poids,
    symptomes: informationsMedicales.symptomes.trim(),
    depuisQuand: informationsMedicales.depuisQuand?.trim() ?? '',
    allergies: informationsMedicales.allergies?.trim() ?? '',
    traitements: informationsMedicales.traitements?.trim() ?? '',
    antecedents: informationsMedicales.antecedents?.trim() ?? '',
  }
  for (const [champ, valeur] of Object.entries(formulaire)) {
    if (typeof valeur === 'string' && valeur.length > 1000) {
      throw new Error(`Le champ ${champ} ne peut pas dépasser 1 000 caractères.`)
    }
  }

  const creneauRef = doc(db, 'creneaux', creneauId)
  const appointmentRef = doc(collection(db, 'appointments'))
  const dossierInitialRef = doc(db, 'appointments', appointmentRef.id, 'intake', 'initial')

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

    const dateService = dateLocaleISO(creneau.dateHeureDebut.toDate())
    const queueId = `${dateService}_${medecinId}`
    const queueRef = doc(db, 'queues', queueId)
    const ticketRef = doc(db, 'queues', queueId, 'tickets', appointmentRef.id)
    const queueSnapshot = await transaction.get(queueRef)
    const numero = (queueSnapshot.exists() ? queueSnapshot.data().dernierNumeroAttribue ?? 0 : 0) + 1
    const codeTicket = `T-${String(numero).padStart(3, '0')}`

    // Soumet le ticket à l'institution dans la même transaction que la réservation.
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
      ticketCode: codeTicket,
      queueId,
      createdAt: serverTimestamp(),
    })
    transaction.set(dossierInitialRef, {
      ...formulaire,
      createdAt: serverTimestamp(),
    })
    const donneesQueue = {
      medecinId,
      dateService,
      dernierNumeroAttribue: numero,
      ticketActuel: queueSnapshot.exists() ? queueSnapshot.data().ticketActuel ?? null : null,
      dernierTicketId: appointmentRef.id,
    }
    if (queueSnapshot.exists()) transaction.update(queueRef, donneesQueue)
    else transaction.set(queueRef, donneesQueue)
    transaction.set(ticketRef, {
      code: codeTicket,
      patientId,
      appointmentId: appointmentRef.id,
      medecinId,
      statut: 'EN_ATTENTE',
      createdAt: serverTimestamp(),
    })

    return {
      appointmentId: appointmentRef.id,
      ticketId: ticketRef.id,
      ticketCode: codeTicket,
      queueId,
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
    const creneauRef = doc(db, 'creneaux', appointment.creneauId)
    const creneauSnapshot = await transaction.get(creneauRef)
    if (!creneauSnapshot.exists() || creneauSnapshot.data().appointmentId !== appointmentId) {
      throw new Error('Le créneau associé à ce rendez-vous est introuvable.')
    }
    if ((creneauSnapshot.data().dateHeureDebut?.toMillis?.() ?? 0) <= Date.now()) {
      throw new Error('Un rendez-vous commencé ou passé ne peut plus être annulé en ligne.')
    }

    const ticketRef = appointment.ticketCode && appointment.queueId
      ? doc(db, 'queues', appointment.queueId, 'tickets', appointmentId)
      : null
    const ticketSnapshot = ticketRef ? await transaction.get(ticketRef) : null
    if (ticketRef && (!ticketSnapshot?.exists() || !['EN_ATTENTE', 'VALIDE'].includes(ticketSnapshot.data().statut))) {
      throw new Error('Le ticket a déjà été pris en charge et ne peut plus être annulé en ligne.')
    }

    transaction.update(appointmentRef, { statut: StatutRendezVous.ANNULE })
    if (ticketRef) transaction.update(ticketRef, { statut: 'ANNULE', updatedAt: serverTimestamp() })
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
  let documentsActuels = []
  const ticketsEcoutes = new Map()
  const statutsTickets = new Map()

  async function publierRendezVous() {
    const versionCourante = ++versionSnapshot
    try {
      const rendezVous = await Promise.all(documentsActuels.map(async (item) => {
        const donnees = { id: item.id, ...item.data() }
        const lectures = [getDoc(doc(db, 'creneaux', donnees.creneauId))]
        if (medecinId) {
          lectures.push(getDoc(doc(db, 'users', donnees.patientId)))
          lectures.push(getDoc(doc(db, 'appointments', donnees.id, 'intake', 'initial')))
        }
        const [creneau, patient, intake] = await Promise.all(lectures)
        return {
          ...donnees,
          dateHeureDebut: creneau.exists() ? creneau.data().dateHeureDebut : null,
          patientNom: patient?.exists()
            ? `${patient.data().prenom ?? ''} ${patient.data().nom ?? ''}`.trim()
            : '',
          preconsultation: intake?.exists() ? intake.data() : null,
          ticketStatut: !medecinId ? statutsTickets.get(donnees.id) ?? null : null,
        }
      }))
      if (versionCourante === versionSnapshot) callback(rendezVous)
    } catch (error) {
      if (versionCourante === versionSnapshot) onError?.(error)
    }
  }

  const unsubscribeRendezVous = onSnapshot(
    requete,
    (snapshot) => {
      documentsActuels = snapshot.docs
      if (!medecinId) {
        const idsTicketsActuels = new Set(snapshot.docs
          .filter((item) => item.data().queueId && item.data().ticketCode)
          .map((item) => item.id))

        for (const [appointmentId, unsubscribe] of ticketsEcoutes) {
          if (!idsTicketsActuels.has(appointmentId)) {
            unsubscribe()
            ticketsEcoutes.delete(appointmentId)
            statutsTickets.delete(appointmentId)
          }
        }

        for (const item of snapshot.docs) {
          const rendezVous = item.data()
          if (!rendezVous.queueId || !rendezVous.ticketCode || ticketsEcoutes.has(item.id)) continue
          const ticketRef = doc(db, 'queues', rendezVous.queueId, 'tickets', item.id)
          const unsubscribeTicket = onSnapshot(ticketRef, (ticketSnapshot) => {
            statutsTickets.set(item.id, ticketSnapshot.exists() ? ticketSnapshot.data().statut : null)
            publierRendezVous()
          }, onError)
          ticketsEcoutes.set(item.id, unsubscribeTicket)
        }
      }
      publierRendezVous()
    },
    onError,
  )

  return () => {
    unsubscribeRendezVous()
    for (const unsubscribe of ticketsEcoutes.values()) unsubscribe()
    ticketsEcoutes.clear()
    statutsTickets.clear()
    documentsActuels = []
  }
}
