import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyB9xk2EXBoUuA9UQtYjp2oUr07am4WWw74',
  authDomain: 'app-web-tienda-c5c03.firebaseapp.com',
  projectId: 'app-web-tienda-c5c03',
  storageBucket: 'app-web-tienda-c5c03.firebasestorage.app',
  messagingSenderId: '556222360299',
  appId: '1:556222360299:web:a69938c087d6f35d5dacae',
  measurementId: 'G-6JKTWPP3R7',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
