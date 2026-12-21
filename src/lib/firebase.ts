import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  writeBatch,
  collection,
  query,
  where,
  getDocs,
  limit,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const OWNER_EMAIL = 'mustafajamalshabqadar@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOutUser() {
  return signOut(auth);
}

export function makeSlotKey(carId: string, date: string, slot: string): string {
  const cleanCar = carId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanSlot = slot.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `${cleanCar}_${date}_${cleanSlot}`;
}

export function makeRecordId(prefix: 'LD' | 'TD'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${rand}`;
}

export interface StoredLead {
  id: string;
  date: string;
  name: string;
  phone: string;
  email: string;
  interestedCar: string;
  budget: string;
  notes: string;
  source: 'contact' | 'finance' | 'assistant';
  status: 'New' | 'Contacted' | 'Closed';
  createdAt?: Timestamp | null;
}

export interface StoredBooking {
  id: string;
  slotKey: string;
  carId: string;
  carLabel: string;
  date: string;
  slot: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  status: 'Confirmed' | 'Completed' | 'Cancelled';
  createdAt?: Timestamp | null;
}

export async function saveLeadToFirestore(input: {
  id?: string;
  name: string;
  phone?: string;
  email: string;
  interestedCar?: string;
  budget?: string;
  notes: string;
  source?: 'contact' | 'finance' | 'assistant';
}): Promise<string> {
  const id = input.id && /^[a-zA-Z0-9_-]+$/.test(input.id) ? input.id : makeRecordId('LD');
  const today = new Date().toISOString().split('T')[0];
  const path = `leads/${id}`;
  try {
    await setDoc(doc(db, 'leads', id), {
      id,
      date: today,
      name: input.name.trim().slice(0, 120),
      phone: (input.phone ?? '').trim().slice(0, 30),
      email: input.email.trim().slice(0, 160),
      interestedCar: (input.interestedCar ?? '').trim().slice(0, 180),
      budget: (input.budget ?? '').trim().slice(0, 80),
      notes: input.notes.trim().slice(0, 2000),
      source: input.source ?? 'contact',
      status: 'New',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveBookingToFirestore(input: {
  id?: string;
  carId: string;
  carLabel: string;
  date: string;
  slot: string;
  name: string;
  phone: string;
  email: string;
  notes?: string;
}): Promise<{ id: string; slotKey: string }> {
  const id = input.id && /^[a-zA-Z0-9_-]+$/.test(input.id) ? input.id : makeRecordId('TD');
  const slotKey = makeSlotKey(input.carId, input.date, input.slot);
  const path = `bookings/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'booked_slots', slotKey), {
      carId: input.carId.trim().slice(0, 32),
      date: input.date.trim().slice(0, 10),
      slot: input.slot.trim().slice(0, 20),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'bookings', id), {
      id,
      slotKey,
      carId: input.carId.trim().slice(0, 32),
      carLabel: input.carLabel.trim().slice(0, 160),
      date: input.date.trim().slice(0, 10),
      slot: input.slot.trim().slice(0, 20),
      name: input.name.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 30),
      email: input.email.trim().slice(0, 160),
      notes: (input.notes ?? '').trim().slice(0, 600),
      status: 'Confirmed',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { id, slotKey };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchBookedSlotsForDate(
  carId: string,
  date: string,
): Promise<Set<string>> {
  const path = 'booked_slots';
  try {
    const q = query(
      collection(db, path),
      where('date', '==', date),
      where('carId', '==', carId),
      limit(20),
    );
    const snap = await getDocs(q);
    const set = new Set<string>();
    snap.forEach((docSnap) => {
      const data = docSnap.data() as { slot?: string };
      if (data.slot) set.add(data.slot);
    });
    return set;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateLeadStatus(
  id: string,
  status: StoredLead['status'],
): Promise<void> {
  const path = `leads/${id}`;
  try {
    await updateDoc(doc(db, 'leads', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBookingStatus(
  id: string,
  status: StoredBooking['status'],
): Promise<void> {
  const path = `bookings/${id}`;
  try {
    await updateDoc(doc(db, 'bookings', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function isValidCarImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 500) return false;
  return /^(https:\/\/|\/src\/assets\/)[^\s]+$/.test(trimmed);
}

export async function fetchCarImageOverrides(): Promise<Record<string, string>> {
  const path = 'car_images';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const map: Record<string, string> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as { carId?: string; imageUrl?: string };
      if (data.carId && data.imageUrl && isValidCarImageUrl(data.imageUrl)) {
        map[data.carId] = data.imageUrl;
      }
    });
    return map;
  } catch (error) {
    console.warn('Could not load custom vehicle photos:', error instanceof Error ? error.message : String(error));
    return {};
  }
}

export async function saveCarImageOverride(carId: string, imageUrl: string): Promise<string> {
  const cleanId = carId.trim().slice(0, 32);
  const cleanUrl = imageUrl.trim();
  if (!isValidCarImageUrl(cleanUrl)) {
    throw new Error('Please enter a valid https:// image URL (no spaces, max 500 characters).');
  }
  const path = `car_images/${cleanId}`;
  try {
    await setDoc(doc(db, 'car_images', cleanId), {
      carId: cleanId,
      imageUrl: cleanUrl,
      updatedAt: serverTimestamp(),
    });
    return cleanUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCarImageOverride(carId: string): Promise<void> {
  const cleanId = carId.trim().slice(0, 32);
  const path = `car_images/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'car_images', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
