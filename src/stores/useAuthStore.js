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
  let premiereSessionResolue = false
  let versionSession = 0

  // Attend la première restauration Firebase avant de laisser le routeur décider des accès.
  function initialiserSession() {
    if (sessionPromise) return sessionPromise

    sessionPromise = new Promise((resolve) => {
      unsubscribeAuth = observerUtilisateur(async (user) => {
        const version = ++versionSession
        firebaseUser.value = user
        profil.value = null
        erreur.value = ''
        chargement.value = Boolean(user)

        try {
          if (user) {
            const profilCharge = await obtenirProfilUtilisateur(user.uid)
            if (version === versionSession) profil.value = profilCharge
          }
        } catch (error) {
          erreur.value = error.message
        } finally {
          chargement.value = false
          if (!premiereSessionResolue) {
            premiereSessionResolue = true
            resolve()
          }
        }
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
      if (!profil.value) throw new Error('Votre compte ne possède pas encore de profil médical. Contactez l’administrateur.')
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
    inscrire,
    connecter,
    deconnecter,
    nettoyerListener,
  }
})
