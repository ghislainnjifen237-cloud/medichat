import test from 'node:test'
import assert from 'node:assert/strict'
import {
  obtenirDestinationConnexion,
  obtenirEspaceRole,
  roleAutoriseChemin,
} from '../src/utils/roleNavigation.js'

const roles = {
  PATIENT: '/patient',
  MEDECIN: '/medecin',
  SECRETAIRE: '/secretaire',
  ADMIN: '/admin',
}

test('chaque rôle reçoit son propre espace après connexion', () => {
  for (const [role, espace] of Object.entries(roles)) {
    assert.equal(obtenirEspaceRole(role), espace)
    assert.equal(obtenirDestinationConnexion(role), espace)
  }
})

test('une redirection mémorisée autorisée est conservée', () => {
  assert.equal(obtenirDestinationConnexion('PATIENT', '/messagerie'), '/messagerie')
  assert.equal(obtenirDestinationConnexion('PATIENT', '/messagerie?conversation=abc'), '/messagerie?conversation=abc')
  assert.equal(obtenirDestinationConnexion('ADMIN', '/secretaire'), '/secretaire')
})

test('une redirection vers un espace d’un autre rôle revient à son propre accueil', () => {
  assert.equal(obtenirDestinationConnexion('PATIENT', '/admin'), '/patient')
  assert.equal(obtenirDestinationConnexion('MEDECIN', '/secretaire'), '/medecin')
  assert.equal(obtenirDestinationConnexion('SECRETAIRE', '/patient'), '/secretaire')
  assert.equal(obtenirDestinationConnexion('ADMIN', '/medecin'), '/admin')
})

test('les chemins externes ou inconnus ne sont jamais repris', () => {
  assert.equal(obtenirDestinationConnexion('ADMIN', '//example.com'), '/admin')
  assert.equal(obtenirDestinationConnexion('ADMIN', 'https://example.com'), '/admin')
  assert.equal(obtenirDestinationConnexion('INCONNU', '/admin'), null)
})

test('les droits de messagerie suivent les rôles configurés', () => {
  assert.equal(roleAutoriseChemin('PATIENT', '/messagerie'), true)
  assert.equal(roleAutoriseChemin('MEDECIN', '/messagerie'), true)
  assert.equal(roleAutoriseChemin('SECRETAIRE', '/messagerie'), false)
  assert.equal(roleAutoriseChemin('ADMIN', '/messagerie'), false)
})
