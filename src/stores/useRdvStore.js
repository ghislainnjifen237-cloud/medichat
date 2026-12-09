// Store réactif des créneaux et rendez-vous.
import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  annulerRendezVousAtomique,
  obtenirCreneauxDisponibles,
  observerRendezVous,
  reserverCreneauAtomique,
} from '../services/rendezVousService.js'

export const useRdvStore = defineStore('rdv', () => {
  const creneaux = ref([])
  const rendezVous = ref([])
  const chargement = ref(false)
  const erreur = ref('')
  let unsubscribeRdv = null

  async function chargerCreneaux(medecinId) {
    chargement.value = true
    erreur.value = ''
    creneaux.value = []
    try {
      creneaux.value = await obtenirCreneauxDisponibles(medecinId)
    } catch (error) {
      erreur.value = error.message
      throw error
    } finally {
      chargement.value = false
    }
  }

  async function reserver(payload) {
    chargement.value = true
    erreur.value = ''
    try {
      return await reserverCreneauAtomique(payload)
    } catch (error) {
      erreur.value = error.message
      throw error
    } finally {
      chargement.value = false
    }
  }

  async function annuler(appointmentId) {
    erreur.value = ''
    try {
      return await annulerRendezVousAtomique(appointmentId)
    } catch (error) {
      erreur.value = error.message
      throw error
    }
  }

  function observer({ patientId, medecinId }) {
    nettoyerListener()
    rendezVous.value = []
    erreur.value = ''
    unsubscribeRdv = observerRendezVous({
      patientId,
      medecinId,
      callback: (items) => { rendezVous.value = items },
      onError: (error) => { erreur.value = error.message },
    })
  }

  function nettoyerListener() {
    if (unsubscribeRdv) {
      unsubscribeRdv()
      unsubscribeRdv = null
    }
    rendezVous.value = []
  }

  return {
    creneaux,
    rendezVous,
    chargement,
    erreur,
    chargerCreneaux,
    reserver,
    annuler,
    observer,
    nettoyerListener,
  }
})
