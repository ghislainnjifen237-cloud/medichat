// Store centralisant la session utilisateur et son profil métier.
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  connecterUtilisateur,
  deconnecterUtilisateur,
  inscrireUtilisateur,
  obtenirProfilUtilisateur,
  observerUtilisateur,
} from '../services/authService.js'

export const useAuthStore = defineStore('auth', () => {
  const firebaseUser = ref(null)
  const profil = ref(null)
  const chargement = ref(false)
  const erreur = ref('')
  let unsubscribeAuth = null
  let sessionPromise = null
  let synchronisationSession = Promise.resolve()
  let premiereSessionResolue = false
  let versionSession = 0

  // Attend la première restauration Firebase avant de laisser le routeur décider des accès.
  function initialiserSession() {
    if (sessionPromise) return sessionPromise

    sessionPromise = new Promise((resolve) => {
      unsubscribeAuth = observerUtilisateur((user) => {
        const version = ++versionSession
        const profilDejaCharge = user && firebaseUser.value?.uid === user.uid && profil.value?.id === user.uid
        firebaseUser.value = user
        erreur.value = ''

        if (!user) {
          profil.value = null
          chargement.value = false
          synchronisationSession = Promise.resolve()
          if (!premiereSessionResolue) {
            premiereSessionResolue = true
            resolve()
          }
          return synchronisationSession
        }

        if (!profilDejaCharge) profil.value = null
        chargement.value = !profilDejaCharge

        synchronisationSession = (async () => {
          try {
            if (!profilDejaCharge) {
              const profilCharge = await obtenirProfilUtilisateur(user.uid)
              if (version === versionSession) profil.value = profilCharge
            }
          } catch (error) {
            if (version === versionSession) erreur.value = error.message
          } finally {
            if (version === versionSession) chargement.value = false
            if (!premiereSessionResolue) {
              premiereSessionResolue = true
              resolve()
            }
          }
        })()

        return synchronisationSession
      }, (error) => {
        erreur.value = error.message
        chargement.value = false
        if (!premiereSessionResolue) {
          premiereSessionResolue = true
          resolve()
        }
      })
    })

    return sessionPromise
  }

  // Attend aussi les changements Auth survenus après la restauration initiale.
  async function attendreSession() {
    await initialiserSession()
    while (true) {
      const synchronisationEnCours = synchronisationSession
      await synchronisationEnCours
      if (synchronisationEnCours === synchronisationSession) return
    }
  }

  async function inscrire(payload) {
    chargement.value = true
    erreur.value = ''
    try {
      const user = await inscrireUtilisateur(payload)
      profil.value = await obtenirProfilUtilisateur(user.uid)
      return user
    } catch (error) {
      erreur.value = error.message
      throw error
    } finally {
      chargement.value = false
    }
  }

  async function connecter(email, motDePasse) {
    chargement.value = true
    erreur.value = ''
    try {
      const credential = await connecterUtilisateur(email, motDePasse)
      firebaseUser.value = credential.user
      profil.value = await obtenirProfilUtilisateur(credential.user.uid)
      if (!profil.value) {
        await deconnecterUtilisateur()
        firebaseUser.value = null
        throw new Error('Profil utilisateur introuvable dans Firestore. Demandez à l’administrateur de vérifier le document users/' + credential.user.uid + '.')
      }
      await attendreSession()
      return credential.user
    } catch (error) {
      erreur.value = error.message
      throw error
    } finally {
      chargement.value = false
    }
  }

  async function deconnecter() {
    await deconnecterUtilisateur()
    firebaseUser.value = null
    profil.value = null
    erreur.value = ''
  }

  function nettoyerListener() {
    if (unsubscribeAuth) {
      unsubscribeAuth()
      unsubscribeAuth = null
    }
  }

  return {
    firebaseUser,
    profil,
    chargement,
    erreur,
    sessionPromise: () => sessionPromise,
    initialiserSession,
    attendreSession,
    inscrire,
    connecter,
    deconnecter,
    nettoyerListener,
  }
})
