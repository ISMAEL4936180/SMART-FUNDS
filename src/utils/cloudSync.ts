import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserAccount, Check, Funding, SchoolSettings, AccessLog } from '../types';
import { INITIAL_USERS, INITIAL_CHECKS, INITIAL_FUNDINGS, INITIAL_SCHOOL_SETTINGS } from '../data/initialData';
import { saveUsers, saveChecks, saveFundings, saveSettings, loadAllUserSchoolSettings, saveAllUserSchoolSettings } from './storage';

function sanitizeForFirestore<T extends object>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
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

// =========================================================================
// USERS SYNC: Allows all devices to log in with shared credentials
// =========================================================================

export async function fetchUsersFromCloud(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, path));
    if (snap.empty) {
      // Seed default initial users into cloud so any device can immediately log in
      console.log('Seeding initial users to Cloud database for cross-device authentication...');
      for (const u of INITIAL_USERS) {
        await setDoc(doc(db, path, u.id), sanitizeForFirestore(u));
      }
      return INITIAL_USERS;
    }
    const cloudUsers: UserAccount[] = [];
    snap.forEach((d) => {
      cloudUsers.push(d.data() as UserAccount);
    });
    // Ensure all 3 default role accounts exist even if earlier users were created
    for (const initU of INITIAL_USERS) {
      if (!cloudUsers.some((cu) => cu.username.toLowerCase() === initU.username.toLowerCase())) {
        await setDoc(doc(db, path, initU.id), sanitizeForFirestore(initU));
        cloudUsers.push(initU);
      }
    }
    saveUsers(cloudUsers);
    return cloudUsers;
  } catch (error) {
    console.warn('Could not fetch cloud users (network or permissions), using local copy:', error);
    return [];
  }
}

export function subscribeToUsers(onUpdate: (users: UserAccount[]) => void) {
  const path = 'users';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      if (!snap.empty) {
        const users: UserAccount[] = [];
        snap.forEach((d) => users.push(d.data() as UserAccount));
        saveUsers(users);
        onUpdate(users);
      }
    },
    (err) => {
      console.warn('Users live subscription paused:', err.message);
    }
  );
}

export async function saveUserToCloud(user: UserAccount): Promise<void> {
  const path = `users/${user.id}`;
  try {
    await setDoc(doc(db, 'users', user.id), sanitizeForFirestore(user));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserFromCloud(userId: string): Promise<void> {
  const path = `users/${userId}`;
  try {
    await deleteDoc(doc(db, 'users', userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// CHECKS SYNC: Allows all devices to view and issue checks in real time
// =========================================================================

export async function fetchChecksFromCloud(): Promise<Check[]> {
  const path = 'checks';
  try {
    const snap = await getDocs(collection(db, path));
    const cloudChecks: Check[] = [];
    snap.forEach((d) => cloudChecks.push(d.data() as Check));
    saveChecks(cloudChecks);
    return cloudChecks;
  } catch (error) {
    console.warn('Could not fetch cloud checks:', error);
    return [];
  }
}

export function subscribeToChecks(onUpdate: (checks: Check[]) => void) {
  const path = 'checks';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const checks: Check[] = [];
      snap.forEach((d) => checks.push(d.data() as Check));
      saveChecks(checks);
      onUpdate(checks);
    },
    (err) => {
      console.warn('Checks live subscription paused:', err.message);
    }
  );
}

export async function saveCheckToCloud(check: Check): Promise<void> {
  const path = `checks/${check.id}`;
  try {
    await setDoc(doc(db, 'checks', check.id), sanitizeForFirestore(check));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCheckFromCloud(checkId: string): Promise<void> {
  const path = `checks/${checkId}`;
  try {
    await deleteDoc(doc(db, 'checks', checkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// FUNDINGS SYNC
// =========================================================================

export async function fetchFundingsFromCloud(): Promise<Funding[]> {
  const path = 'fundings';
  try {
    const snap = await getDocs(collection(db, path));
    const cloudFundings: Funding[] = [];
    snap.forEach((d) => cloudFundings.push(d.data() as Funding));
    saveFundings(cloudFundings);
    return cloudFundings;
  } catch (error) {
    console.warn('Could not fetch cloud fundings:', error);
    return [];
  }
}

export function subscribeToFundings(onUpdate: (fundings: Funding[]) => void) {
  const path = 'fundings';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const fundings: Funding[] = [];
      snap.forEach((d) => fundings.push(d.data() as Funding));
      saveFundings(fundings);
      onUpdate(fundings);
    },
    (err) => {
      console.warn('Fundings live subscription paused:', err.message);
    }
  );
}

// Clears all sample financial records (checks, fundings) from the cloud database
// CRITICAL: USER MANAGEMENT DATA (users) IS EXPLICITLY PRESERVED AND NOT TOUCHED
export async function purgeCloudSampleFinancialData(): Promise<void> {
  try {
    const checksSnap = await getDocs(collection(db, 'checks'));
    for (const d of checksSnap.docs) {
      await deleteDoc(doc(db, 'checks', d.id));
    }
    const fundingsSnap = await getDocs(collection(db, 'fundings'));
    for (const d of fundingsSnap.docs) {
      await deleteDoc(doc(db, 'fundings', d.id));
    }
  } catch (error) {
    console.warn('Notice: purgeCloudSampleFinancialData completed or skipped:', error);
  }
}

export async function saveFundingToCloud(funding: Funding): Promise<void> {
  const path = `fundings/${funding.id}`;
  try {
    await setDoc(doc(db, 'fundings', funding.id), sanitizeForFirestore(funding));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFundingFromCloud(fundingId: string): Promise<void> {
  const path = `fundings/${fundingId}`;
  try {
    await deleteDoc(doc(db, 'fundings', fundingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// SETTINGS SYNC (Division & Per-School-User Settings)
// =========================================================================

export async function fetchSettingsFromCloud(): Promise<SchoolSettings | null> {
  const path = 'settings/school';
  try {
    const snap = await getDoc(doc(db, 'settings', 'school'));
    if (snap.exists()) {
      const data = snap.data() as SchoolSettings;
      saveSettings(data);
      return data;
    } else {
      await setDoc(doc(db, 'settings', 'school'), sanitizeForFirestore(INITIAL_SCHOOL_SETTINGS));
      return INITIAL_SCHOOL_SETTINGS;
    }
  } catch (error) {
    console.warn('Could not fetch cloud settings:', error);
    return null;
  }
}

export async function saveSettingsToCloud(settings: SchoolSettings): Promise<void> {
  const path = 'settings/school';
  try {
    await setDoc(doc(db, 'settings', 'school'), sanitizeForFirestore(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllSchoolSettingsFromCloud(): Promise<Record<string, SchoolSettings>> {
  const path = 'settings';
  try {
    const snap = await getDocs(collection(db, path));
    const localMap = loadAllUserSchoolSettings();
    const merged: Record<string, SchoolSettings> = { ...localMap };

    snap.forEach((d) => {
      const data = d.data() as SchoolSettings;
      if (d.id === 'school') {
        merged['division'] = data;
        saveSettings(data);
      } else if (d.id.startsWith('school_')) {
        const userId = d.id.slice('school_'.length);
        if (userId) {
          merged[userId] = data;
        }
      }
    });

    saveAllUserSchoolSettings(merged);
    return merged;
  } catch (error) {
    console.warn('Could not fetch all school settings from cloud:', error);
    return loadAllUserSchoolSettings();
  }
}

export function subscribeToAllSchoolSettings(onUpdate: (map: Record<string, SchoolSettings>) => void) {
  const path = 'settings';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const current = loadAllUserSchoolSettings();
      const next: Record<string, SchoolSettings> = { ...current };
      snap.forEach((d) => {
        const data = d.data() as SchoolSettings;
        if (d.id === 'school') {
          next['division'] = data;
          saveSettings(data);
        } else if (d.id.startsWith('school_')) {
          const userId = d.id.slice('school_'.length);
          if (userId) {
            next[userId] = data;
          }
        }
      });
      saveAllUserSchoolSettings(next);
      onUpdate(next);
    },
    (err) => {
      console.warn('School settings live subscription paused:', err.message);
    }
  );
}

export async function saveUserSchoolSettingsToCloud(
  userId: string,
  settings: SchoolSettings
): Promise<void> {
  const docId = `school_${userId}`;
  const path = `settings/${docId}`;
  try {
    await setDoc(doc(db, 'settings', docId), sanitizeForFirestore(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// ACCESS LOGS SYNC
// =========================================================================

export async function recordAccessLogToCloud(log: AccessLog): Promise<void> {
  const path = `accessLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'accessLogs', log.id), sanitizeForFirestore(log));
  } catch (error) {
    // Non-blocking for logs
    console.warn('Failed to sync access log to cloud:', error);
  }
}
