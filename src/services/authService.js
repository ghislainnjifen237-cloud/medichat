// Couche Firebase Authentication et profil utilisateur.
// Les composants ne doivent jamais manipuler directement getDoc, setDoc ou onSnapshot.
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  onAuthStateChanged,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../config/firebase.js'

/**
 * Inscrit un utilisateur puis crée son profil dans Firestore.
 * Le rôle est défini lors de l'inscription initiale et doit être limité côté règles.
 */
export async function inscrireUtilisateur({
  email,
  motDePasse,
  nom,
  prenom,
  specialite = '',
  telephone = '',
}) {
  const emailNormalise = email.trim().toLowerCase()
  const credentiel = await createUserWithEmailAndPassword(auth, emailNormalise, motDePasse)

  await updateProfile(credentiel.user, {
    displayName: `${prenom} ${nom}`.trim(),
  })

  await setDoc(doc(db, 'users', credentiel.user.uid), {
    nom,
    prenom,
    email: emailNormalise,
    role: 'PATIENT',
    specialite,
    telephone,
    createdAt: serverTimestamp(),
  })

  return credentiel.user
}

/** Connecte un utilisateur avec son adresse e-mail et son mot de passe. */
export function connecterUtilisateur(email, motDePasse) {
  return signInWithEmailAndPassword(auth, email, motDePasse)
}

/** Déconnecte l'utilisateur Firebase courant. */
export function deconnecterUtilisateur() {
  return signOut(auth)
}

/** Charge le profil métier associé à l'utilisateur Firebase. */
export async function obtenirProfilUtilisateur(userId) {
  const snapshot = await getDoc(doc(db, 'users', userId))
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null
}

/**
 * Observe les changements de session Firebase.
 * Le store doit conserver et appeler la fonction retournée lors du démontage.
 */
export function observerUtilisateur(callback, onError) {
  return onAuthStateChanged(auth, callback, onError)
}
