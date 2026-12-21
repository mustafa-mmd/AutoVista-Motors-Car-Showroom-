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
  getDoc,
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

export async function deleteLead(id: string): Promise<void> {
  const path = `leads/${id}`;
  try {
    await deleteDoc(doc(db, 'leads', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function releaseBookedSlot(slotKey: string): Promise<void> {
  const cleanKey = slotKey.trim();
  if (!cleanKey) return;
  const path = `booked_slots/${cleanKey}`;
  try {
    await deleteDoc(doc(db, 'booked_slots', cleanKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteBookingAndReleaseSlot(
  id: string,
  slotKey: string,
): Promise<void> {
  const path = `bookings/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'bookings', id));
    if (slotKey.trim()) {
      batch.delete(doc(db, 'booked_slots', slotKey.trim()));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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

export interface StoredInventoryItem {
  id: string;
  make: string;
  model: string;
  year: number;
  bodyType: 'SUV' | 'Sedan' | 'Hatchback' | 'Coupe' | 'Electric' | 'Pickup';
  price: number;
  mileage: number;
  fuel: 'Petrol' | 'Diesel' | 'Gasoline' | 'Hybrid' | 'Electric';
  transmission: 'Automatic' | 'Manual';
  color: string;
  status: 'Available' | 'Reserved' | 'Sold';
  imageUrl: string;
  updatedAt?: Timestamp | null;
}

export async function fetchInventoryFromFirestore(): Promise<Record<string, StoredInventoryItem>> {
  const path = 'inventory';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const map: Record<string, StoredInventoryItem> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as StoredInventoryItem;
      if (data.id) map[data.id] = data;
    });
    return map;
  } catch (error) {
    console.warn(
      'Could not load Firestore inventory:',
      error instanceof Error ? error.message : String(error),
    );
    return {};
  }
}

export async function seedInventoryToFirestore(
  cars: Array<Omit<StoredInventoryItem, 'updatedAt'>>,
): Promise<number> {
  const batch = writeBatch(db);
  for (const car of cars) {
    const cleanId = car.id.trim().slice(0, 32);
    batch.set(doc(db, 'inventory', cleanId), {
      id: cleanId,
      make: car.make.trim().slice(0, 80),
      model: car.model.trim().slice(0, 120),
      year: Math.round(car.year),
      bodyType: car.bodyType,
      price: Number(car.price),
      mileage: Number(car.mileage),
      fuel: car.fuel,
      transmission: car.transmission,
      color: car.color.trim().slice(0, 80),
      status: car.status,
      imageUrl: (car.imageUrl ?? '').trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    return cars.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'inventory');
  }
}

export async function updateInventoryVehicleStatus(
  carId: string,
  status: StoredInventoryItem['status'],
): Promise<void> {
  const cleanId = carId.trim().slice(0, 32);
  const path = `inventory/${cleanId}`;
  try {
    await updateDoc(doc(db, 'inventory', cleanId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveInventoryVehicle(
  item: Omit<StoredInventoryItem, 'updatedAt'>,
): Promise<StoredInventoryItem> {
  const cleanId = item.id.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  if (cleanId.length < 2) {
    throw new Error('Car ID must be at least 2 characters (letters, numbers, hyphen).');
  }
  const cleanImage = (item.imageUrl ?? '').trim().slice(0, 500);
  if (cleanImage && !isValidCarImageUrl(cleanImage)) {
    throw new Error('Image URL must start with https:// (or leave blank for a silhouette).');
  }
  const payload: Omit<StoredInventoryItem, 'updatedAt'> = {
    id: cleanId,
    make: item.make.trim().slice(0, 80),
    model: item.model.trim().slice(0, 120),
    year: Math.round(Number(item.year)),
    bodyType: item.bodyType,
    price: Number(item.price),
    mileage: Number(item.mileage),
    fuel: item.fuel,
    transmission: item.transmission,
    color: item.color.trim().slice(0, 80),
    status: item.status,
    imageUrl: cleanImage,
  };
  const path = `inventory/${cleanId}`;
  try {
    await setDoc(doc(db, 'inventory', cleanId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInventoryVehicle(carId: string): Promise<void> {
  const cleanId = carId.trim().slice(0, 32);
  const path = `inventory/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'inventory', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface StoredShowroomInfo {
  id: string;
  name: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  hoursWeekday: string;
  hoursSunday: string;
  financingSummary: string;
  returnPolicy: string;
  inspectionSummary: string;
  deliveryPolicy: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SHOWROOM_INFO: Omit<StoredShowroomInfo, 'updatedAt'> = {
  id: 'main',
  name: 'AutoVista Motors',
  address: '8420 Sunset Blvd, West Hollywood, CA 90069',
  phone: '+1 (310) 555-0194',
  whatsapp: '+13105550194',
  email: 'concierge@autovistamotors.com',
  hoursWeekday: 'Mon–Sat: 9:00 AM – 8:00 PM',
  hoursSunday: 'Sunday: 11:00 AM – 6:00 PM',
  financingSummary:
    'Prime and near-prime lenders covering 620+ credit scores. Competitive APR starting near 5.49% across 36–60 month terms with zero prepayment penalties and 2-hour soft-pull pre-qualification.',
  returnPolicy:
    '7 calendar days or 400 miles from delivery for a full refund or seamless exchange with zero restocking penalty.',
  inspectionSummary:
    'Every vehicle passes a 210-point certified inspection covering mechanical diagnostics, brake and tire depth, EV/hybrid battery health, paint-meter verification, and a master technician road test.',
  deliveryPolicy:
    'Complimentary enclosed delivery within 150 miles of West Hollywood, with insured nationwide transport available.',
};

export async function fetchShowroomInfo(): Promise<Omit<StoredShowroomInfo, 'updatedAt'>> {
  try {
    const snap = await getDoc(doc(db, 'showroom_info', 'main'));
    if (!snap.exists()) return DEFAULT_SHOWROOM_INFO;
    const data = snap.data() as Partial<StoredShowroomInfo>;
    return {
      id: 'main',
      name: data.name || DEFAULT_SHOWROOM_INFO.name,
      address: data.address || DEFAULT_SHOWROOM_INFO.address,
      phone: data.phone || DEFAULT_SHOWROOM_INFO.phone,
      whatsapp: data.whatsapp ?? DEFAULT_SHOWROOM_INFO.whatsapp,
      email: data.email || DEFAULT_SHOWROOM_INFO.email,
      hoursWeekday: data.hoursWeekday || DEFAULT_SHOWROOM_INFO.hoursWeekday,
      hoursSunday: data.hoursSunday || DEFAULT_SHOWROOM_INFO.hoursSunday,
      financingSummary: data.financingSummary ?? DEFAULT_SHOWROOM_INFO.financingSummary,
      returnPolicy: data.returnPolicy ?? DEFAULT_SHOWROOM_INFO.returnPolicy,
      inspectionSummary: data.inspectionSummary ?? DEFAULT_SHOWROOM_INFO.inspectionSummary,
      deliveryPolicy: data.deliveryPolicy ?? DEFAULT_SHOWROOM_INFO.deliveryPolicy,
    };
  } catch (error) {
    console.warn(
      'Could not load showroom_info from Firestore:',
      error instanceof Error ? error.message : String(error),
    );
    return DEFAULT_SHOWROOM_INFO;
  }
}

export async function saveShowroomInfo(
  info: Omit<StoredShowroomInfo, 'updatedAt'>,
): Promise<Omit<StoredShowroomInfo, 'updatedAt'>> {
  const payload: Omit<StoredShowroomInfo, 'updatedAt'> = {
    id: 'main',
    name: info.name.trim().slice(0, 120),
    address: info.address.trim().slice(0, 240),
    phone: info.phone.trim().slice(0, 40),
    whatsapp: info.whatsapp.trim().slice(0, 30),
    email: info.email.trim().slice(0, 160),
    hoursWeekday: info.hoursWeekday.trim().slice(0, 120),
    hoursSunday: info.hoursSunday.trim().slice(0, 120),
    financingSummary: info.financingSummary.trim().slice(0, 600),
    returnPolicy: info.returnPolicy.trim().slice(0, 600),
    inspectionSummary: info.inspectionSummary.trim().slice(0, 600),
    deliveryPolicy: info.deliveryPolicy.trim().slice(0, 600),
  };
  const path = 'showroom_info/main';
  try {
    await setDoc(doc(db, 'showroom_info', 'main'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
