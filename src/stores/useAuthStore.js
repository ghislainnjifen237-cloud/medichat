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

  // Ouvre l'observateur Firebase Authentication une seule fois dans l'application.
  function initialiserSession() {
    if (unsubscribeAuth) return unsubscribeAuth

    unsubscribeAuth = observerUtilisateur(async (user) => {
      firebaseUser.value = user

      if (user) {
        chargement.value = true
        try {
          profil.value = await obtenirProfilUtilisateur(user.uid)
        } catch (error) {
          erreur.value = error.message
        } finally {
          chargement.value = false
        }
      } else {
        profil.value = null
      }
    }, (error) => {
      erreur.value = error.message
    })

    return unsubscribeAuth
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
    initialiserSession,
    inscrire,
    connecter,
    deconnecter,
    nettoyerListener,
  }
})
