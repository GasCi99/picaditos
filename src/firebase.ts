import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const env = import.meta.env;
const useEmulators = env.VITE_USE_EMULATORS === 'true';
/**
 * Con el plan gratis de Firebase (Spark) no hay Cloud Functions: sin mails, sin votación por mail
 * y el pago Pro se simula en el navegador. Se apaga con VITE_SERVER=off.
 */
export const SERVER = env.VITE_SERVER !== 'off';

const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY || 'demo-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-picaditos',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);

if (useEmulators) {
  const host = location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
}

// Solo en desarrollo con emuladores: atajo para entrar sin la ventana de Google (pruebas automáticas).
if (useEmulators) {
  import('firebase/auth').then(({ GoogleAuthProvider, signInWithCredential }) => {
    (window as unknown as Record<string, unknown>).__devSignIn = (email: string, name = email.split('@')[0]) =>
      signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name })));
  });
}
