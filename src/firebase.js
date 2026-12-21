import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyDiHyM3slseZ8P2RkSTxoPSTO6P17Z_7IU",
  authDomain: "visvesvarayavikasa.firebaseapp.com",
  databaseURL: "https://visvesvarayavikasa-default-rtdb.firebaseio.com",
  projectId: "visvesvarayavikasa",
  storageBucket: "visvesvarayavikasa.firebasestorage.app",
  messagingSenderId: "142132101207",
  appId: "1:142132101207:web:39638907ac1b4be5ad6312",
  measurementId: "G-075984KMCT",
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);