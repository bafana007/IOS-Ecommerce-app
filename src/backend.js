import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getDatabase, ref, get, set, push, update } from 'firebase/database';
import { createClient } from '@supabase/supabase-js';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.databaseURL && firebaseConfig.projectId);
let app = null;
let auth = null;
let db = null;
if (firebaseConfigured) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  try { auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) }); }
  catch { auth = getAuth(app); }
  db = getDatabase(app);
}
export { auth, db };
export const supabase = process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
  ? createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
    }) : null;

export async function loadProducts() {
  if (supabase) {
    const { data, error } = await supabase.from('products').select('*').eq('status', 'approved').order('id');
    if (!error && data?.length) return data.map(p => ({ ...p, id: Number(p.id) || p.id, desc: p.description || p.desc || '' }));
  }
  if (db) {
    const snap = await get(ref(db, 'products'));
    if (snap.exists()) return Object.entries(snap.val()).map(([id, p]) => ({ ...p, id: Number(id) || p.id }));
  }
  return null;
}
export async function loadCart(uid) {
  if (!db || !uid) return [];
  const snap = await get(ref(db, `users/${uid}/cart`));
  return snap.exists() && Array.isArray(snap.val()) ? snap.val() : [];
}
export async function saveCart(uid, cart) {
  if (db && uid) await update(ref(db, `users/${uid}`), { cart, updatedAt: Date.now() });
}
export async function createOrder(order) {
  if (!db) throw new Error('Firebase is not configured.');
  const orderRef = push(ref(db, 'orders'));
  await set(orderRef, { ...order, status: 'pending', progress: 10, createdAt: Date.now() });
  return orderRef.key;
}
