import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getFirestore,
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    limit
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCnvn1UWr6NDl2QN3L2tRaizhf4ImvVxvk",
    authDomain: "schale-defense.firebaseapp.com",
    projectId: "schale-defense",
    storageBucket: "schale-defense.firebasestorage.app",
    messagingSenderId: "857451326152",
    appId: "1:857451326152:web:f65c2e15ea4c5d53e093fd"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);

export {
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    limit
};