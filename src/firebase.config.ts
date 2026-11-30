import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase web app config (Project settings → Your apps → Web). It is public by design: access to the data
 * is guarded by the Firestore rules in firestore.rules, not by these values. `null` hides sign-in.
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyCji6OOe_PQjB8WKK6xr3YgBcVS1ROV5Lg',
  authDomain: 'math-for-ds.firebaseapp.com',
  projectId: 'math-for-ds',
  storageBucket: 'math-for-ds.firebasestorage.app',
  messagingSenderId: '978509554581',
  appId: '1:978509554581:web:0bb2682cd545de316f8c9c',
  // No measurementId: the course uses no analytics (see public/privacy.html).
};
