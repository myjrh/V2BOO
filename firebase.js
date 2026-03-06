// Firebase configuration (your provided keys)
const firebaseConfig = {
  apiKey: "AIzaSyD3cuMK2FpiaaqppnX0EcyojscXqDL1wV8",
  authDomain: "boostifyx-9d728.firebaseapp.com",
  projectId: "boostifyx-9d728",
  storageBucket: "boostifyx-9d728.firebasestorage.app",
  messagingSenderId: "34541851556",
  appId: "1:34541851556:web:637b665dd9917a4037a731"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize services
const auth = firebase.auth();
const db = firebase.firestore();

// Export for use in other files
window.auth = auth;
window.db = db;