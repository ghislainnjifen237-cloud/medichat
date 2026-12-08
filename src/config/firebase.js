// Initialisation centralisée de Firebase avec des variables d'environnement Vite.
// Les clés Firebase sont chargées depuis .env.local et ne sont jamais écrites en dur ici.
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  ...(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
    ? { measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID }
    : {}),
}

// Vérification des champs requis; Analytics reste facultatif.
const clesRequises = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId']
const missingKeys = clesRequises
  .map((key) => [key, firebaseConfig[key]])
  .filter(([, value]) => !value)
  .map(([key]) => key)

if (missingKeys.length > 0) {
  console.warn(
    `[Firebase] Variables d'environnement manquantes : ${missingKeys.join(', ')}. `
      + 'Créez un fichier .env.local à partir de .env.example.',
  )
}

const app = initializeApp(firebaseConfig)

// Instances uniques utilisées dans toute l'application.
export const auth = getAuth(app)
export const db = getFirestore(app)
export default app
