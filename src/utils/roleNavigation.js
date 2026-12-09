// Navigation par rôle. Les droits effectifs restent vérifiés par le garde du routeur.
const espaceParRole = Object.freeze({
  PATIENT: '/patient',
  MEDECIN: '/medecin',
  SECRETAIRE: '/secretaire',
  ADMIN: '/admin',
})

const cheminsAutorises = Object.freeze({
  PATIENT: ['/patient', '/messagerie'],
  MEDECIN: ['/medecin', '/messagerie'],
  SECRETAIRE: ['/secretaire'],
  ADMIN: ['/admin', '/secretaire'],
})

export function obtenirEspaceRole(role) {
  return espaceParRole[role] ?? null
}

export function roleAutoriseChemin(role, chemin) {
  return cheminsAutorises[role]?.includes(chemin) ?? false
}

/** Ne reprend une destination mémorisée que si elle est permise au rôle connecté. */
export function obtenirDestinationConnexion(role, cheminDemande) {
  if (typeof cheminDemande === 'string' && cheminDemande.startsWith('/') && !cheminDemande.startsWith('//')) {
    const chemin = cheminDemande.split(/[?#]/, 1)[0]
    if (roleAutoriseChemin(role, chemin)) return cheminDemande
  }
  return obtenirEspaceRole(role)
}
