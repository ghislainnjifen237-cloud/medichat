// Énumérations métier utilisées partout dans l'application.
// Les valeurs sont gelées pour éviter toute modification accidentelle.

export const RoleUtilisateur = Object.freeze({
  PATIENT: 'PATIENT',
  MEDECIN: 'MEDECIN',
  SECRETAIRE: 'SECRETAIRE',
  ADMIN: 'ADMIN',
})

export const StatutCreneau = Object.freeze({
  DISPONIBLE: 'DISPONIBLE',
  RESERVE: 'RESERVE',
  ANNULE: 'ANNULE',
})

export const StatutRendezVous = Object.freeze({
  CONFIRME: 'CONFIRME',
  ANNULE: 'ANNULE',
  HONORE: 'HONORE',
  ABSENT: 'ABSENT',
})

export const StatutTicket = Object.freeze({
  EN_ATTENTE: 'EN_ATTENTE',
  VALIDE: 'VALIDE',
  APPELE: 'APPELE',
  EN_CONSULTATION: 'EN_CONSULTATION',
  TERMINE: 'TERMINE',
  ABSENT: 'ABSENT',
  ANNULE: 'ANNULE',
})

// Liste des transitions autorisées pour sécuriser les changements d'état côté services.
export const TransitionsTicket = Object.freeze({
  [StatutTicket.EN_ATTENTE]: [StatutTicket.VALIDE, StatutTicket.APPELE, StatutTicket.ANNULE],
  [StatutTicket.VALIDE]: [StatutTicket.APPELE],
  [StatutTicket.APPELE]: [StatutTicket.EN_CONSULTATION, StatutTicket.ABSENT],
  [StatutTicket.EN_CONSULTATION]: [StatutTicket.TERMINE],
  [StatutTicket.TERMINE]: [],
  [StatutTicket.ABSENT]: [],
  [StatutTicket.ANNULE]: [],
})
