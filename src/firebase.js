// Compatibilité : toute la configuration Firebase passe désormais par src/config/firebase.js.
export { auth, db, default } from './config/firebase.js'


// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// // Your web app's Firebase configuration
// const firebaseConfig = {
//   apiKey: "AIzaSyAIMPOaDCE0oEcYhOeVJ2b5U0sh9HTSqqs",
//   authDomain: "egy-medichat.firebaseapp.com",
//   projectId: "egy-medichat",
//   storageBucket: "egy-medichat.firebasestorage.app",
//   messagingSenderId: "1053013637638",
//   appId: "1:1053013637638:web:5694a235196dba81ffa187"
// };

// // Initialize Firebase
// const app = initializeApp(firebaseConfig);