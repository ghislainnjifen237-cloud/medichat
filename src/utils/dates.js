/** Retourne la date locale au format YYYY-MM-DD pour les files de service. */
export function dateLocaleISO(date = new Date()) {
  const annee = date.getFullYear()
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${annee}-${mois}-${jour}`
}

/** Formate un Timestamp Firestore ou une date pour l'affichage local. */
export function formaterDateHeure(valeur) {
  const date = valeur?.toDate ? valeur.toDate() : valeur instanceof Date ? valeur : null
  return date ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : 'Date à confirmer'
}
