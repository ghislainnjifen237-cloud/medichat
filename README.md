# Egy-MediChat

Application de gestion des rendez-vous, des files d'attente et des échanges patient–médecin. Stack : Vue 3, Vite, Pinia et Firebase Authentication/Firestore.

## Démarrage local

1. Installer les dépendances avec `npm install`.
2. Créer `.env.local` à la racine avec les variables `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` et `VITE_FIREBASE_APP_ID`.
3. Dans Firebase Console, activer Email/Mot de passe et créer Firestore.
4. Lancer `npm run dev`. Pour vérifier la compilation de production : `npm run build`.

Les variables `VITE_*` sont intégrées au client web : elles ne doivent pas contenir de secrets serveur. La sécurité des données repose sur les règles Firestore et la configuration du projet Firebase.

## Mise en service des rôles

L’inscription publique crée uniquement des comptes `PATIENT`. Pour amorcer l’administration :

1. Créer votre propre compte depuis l’application.
2. Dans Firebase Console, vérifier le document `users/{uid}` correspondant et lui attribuer le rôle `ADMIN`.
3. Se déconnecter puis se reconnecter pour recharger le profil.
4. Les professionnels et secrétaires créent d’abord un compte patient; l’administrateur leur attribue ensuite le rôle voulu et, pour les médecins, renseigne la spécialité.

Ne jamais donner un rôle privilégié par une modification contrôlée par le navigateur. Le tableau d’administration ne permet pas de modifier le rôle de l’administrateur connecté afin d’éviter son verrouillage accidentel.

## Parcours disponibles

- **Patient :** recherche d’un médecin par nom/spécialité, consultation des créneaux futurs, formulaire de préconsultation (âge, poids facultatif, symptômes, durée, allergies, traitements et antécédents). À la confirmation, l’application crée atomiquement le rendez-vous et le ticket puis le soumet dans la file de l’institution. Le patient suit son ticket et peut annuler avant sa prise en charge.
- **Secrétaire :** choisit une file par médecin/date, voit les tickets soumis par les patients en temps réel et leurs statuts. Elle ne crée pas de tickets; elle peut exceptionnellement valider, appeler, avancer ou terminer un ticket si le médecin a omis l’action.
- **Médecin :** reçoit la file en temps réel avec le nom du patient, valide un ticket, ouvre depuis ce ticket une discussion privée liée au patient, appelle le prochain ticket validé, signale une absence et clôture la consultation; la clôture met également à jour le rendez-vous.
- **Ticket → discussion :** un ticket patient commence `EN_ATTENTE`; le médecin le valide (`VALIDE`), puis peut ouvrir une discussion privée depuis ce ticket ou l’appeler. Seul le médecin peut créer ce fil. Le patient ne peut pas choisir un médecin ni démarrer une conversation; le fil apparaît dans sa messagerie après que le médecin a envoyé le premier message.
- **Messagerie patient–médecin :** échanges en temps réel réservés aux participants du ticket, indicateur de lecture et chargement limité aux 50 messages récents. Les règles Firestore refusent les créations de conversations qui ne sont pas liées à un ticket initié par le médecin.
- **Administrateur :** indicateurs globaux, recherche des comptes et attribution des rôles/spécialités.

Les files utilisent le jour local au format `YYYY-MM-DD`; les créneaux Firestore doivent contenir `medecinId`, `statut: DISPONIBLE` et `dateHeureDebut` (Timestamp Firestore). Les profils médecins doivent avoir `role: MEDECIN`.

Les informations de préconsultation sont stockées dans `appointments/{id}/intake/initial`, séparément du ticket et du résumé du rendez-vous. Les règles n’autorisent leur lecture qu’au patient concerné et au médecin affecté; elles sont immuables après la réservation dans cette version. Ne demandez que les informations nécessaires et n’utilisez pas ce formulaire pour le triage d’urgences.

## Déploiement Firestore

Le fichier `firebase.json` référence les règles et index du dépôt. Après avoir configuré le projet Firebase actif dans la CLI, déployer les règles et index Firestore du dépôt avant d’utiliser les parcours. La création de certains index peut prendre quelques minutes.

**Avant d’appliquer les nouvelles règles à une base déjà utilisée**, migrer les créneaux réservés existants pour ajouter `reservationUid` et `appointmentId`, à partir du rendez-vous lié, et vérifier qu’il n’existe qu’un rendez-vous confirmé par créneau. Les nouvelles annulations exigent ce lien atomique; les anciennes réservations sans ces champs nécessitent une correction administrative contrôlée.

Les tickets créés par l’ancien guichet ne sont pas automatiquement convertis en tickets soumis par le patient. Tester avec une nouvelle réservation et déployer les règles mises à jour avant d’utiliser le nouveau flux.

À tester dans l’émulateur avant production : création de profil patient uniquement, élévation de rôle refusée côté client, réservation concurrente, annulation atomique, permissions de lecture des files, transitions de tickets et accès aux conversations/messages.

## Limites et données personnelles

Les règles permettent aux utilisateurs authentifiés de lire les documents de profil médecin pour alimenter l’annuaire. Firestore n’offre pas de filtrage de champs à la lecture : ne stockez donc dans ces profils que les informations destinées à être visibles dans l’annuaire, ou migrez celui-ci vers une collection publique distincte. Les données médicales réelles nécessitent une revue sécurité, conformité, sauvegarde et rétention avant production.
