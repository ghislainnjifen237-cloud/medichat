// Opérations accessibles uniquement aux administrateurs via les règles Firestore.
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { db } from '../config/firebase.js'
import { dateLocaleISO } from '../utils/dates.js'

export async function obtenirDonneesAdministration(dateService = dateLocaleISO()) {
  const [utilisateursSnapshot, rendezVousSnapshot, queuesSnapshot] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'appointments')),
    getDocs(query(collection(db, 'queues'), where('dateService', '==', dateService))),
  ])

  const utilisateurs = utilisateursSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
  const rendezVous = rendezVousSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
  const utilisateursParId = new Map(utilisateurs.map((utilisateur) => [utilisateur.id, utilisateur]))
  const ticketsParFile = await Promise.all(queuesSnapshot.docs.map(async (queueDoc) => {
    const snapshot = await getDocs(collection(db, 'queues', queueDoc.id, 'tickets'))
    return snapshot.docs.map((item) => {
      const ticket = { id: item.id, queueId: queueDoc.id, ...item.data() }
      const patient = utilisateursParId.get(ticket.patientId)
      const medecin = utilisateursParId.get(ticket.medecinId)
      return {
        ...ticket,
        patientNom: patient ? `${patient.prenom ?? ''} ${patient.nom ?? ''}`.trim() : 'Patient',
        medecinNom: medecin ? `${medecin.prenom ?? ''} ${medecin.nom ?? ''}`.trim() : 'Médecin',
      }
    })
  }))
  const tickets = ticketsParFile.flat().sort((a, b) =>
    (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
  )
  return { utilisateurs, rendezVous, tickets, dateService }
}

export async function modifierProfilProfessionnel(userId, { role, specialite }) {
  const rolesAutorises = ['PATIENT', 'MEDECIN', 'SECRETAIRE', 'ADMIN']
  if (!rolesAutorises.includes(role)) throw new Error('Rôle invalide.')
  return updateDoc(doc(db, 'users', userId), { role, specialite: specialite?.trim() ?? '' })
}
