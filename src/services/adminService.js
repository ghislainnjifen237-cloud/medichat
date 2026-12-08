// Opérations accessibles uniquement aux administrateurs via les règles Firestore.
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore'
import { db } from '../config/firebase.js'

export async function obtenirDonneesAdministration() {
  const [utilisateursSnapshot, rendezVousSnapshot] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'appointments')),
  ])

  const utilisateurs = utilisateursSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
  const rendezVous = rendezVousSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
  return { utilisateurs, rendezVous }
}

export async function modifierProfilProfessionnel(userId, { role, specialite }) {
  const rolesAutorises = ['PATIENT', 'MEDECIN', 'SECRETAIRE', 'ADMIN']
  if (!rolesAutorises.includes(role)) throw new Error('Rôle invalide.')
  return updateDoc(doc(db, 'users', userId), { role, specialite: specialite?.trim() ?? '' })
}
