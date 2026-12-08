// Compatibilité : toute la configuration Firebase passe désormais par src/config/firebase.js.
export { auth, db, default } from './config/firebase.js'


// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries
