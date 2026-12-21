import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_ISSUE_TYPES,
  DEFAULT_LOCATIONS,
  DEFAULT_SUPPORT_SETTINGS,
  FIELD_LIMITS,
  getCurrentMonthKey,
  getTodayDateKey,
  sanitizeId,
  TICKET_PREFIX,
  TICKET_START_NUMBER,
} from './constants';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  CallLog,
  MasterOption,
  RoleType,
  SubAdminInvite,
  SupportSettings,
  TicketStatus,
  UserProfile,
  UserRole,
} from '../types';

export function validateProfileInput(input: {
  employeeId: string;
  name: string;
  phone: string;
  department: string;
  location: string;
}): string | null {
  if (!input.employeeId.trim() || input.employeeId.trim().length > FIELD_LIMITS.employeeIdMax) {
    return 'Please enter a valid Employee ID (max 40 characters).';
  }
  const name = input.name.trim();
  if (name.length < FIELD_LIMITS.nameMin || name.length > FIELD_LIMITS.nameMax) {
    return 'Please enter a valid full name (2 to 100 characters).';
  }
  const phone = input.phone.trim();
  if (!FIELD_LIMITS.phonePattern.test(phone)) {
    return 'Please enter a valid phone number (6 to 24 digits, +, -, or spaces).';
  }
  if (!input.department.trim() || input.department.trim().length > FIELD_LIMITS.optionMax) {
    return 'Please select a department.';
  }
  if (!input.location.trim() || input.location.trim().length > FIELD_LIMITS.optionMax) {
    return 'Please select a location.';
  }
  return null;
}

export function validateCallLogInput(input: {
  employeeId: string;
  employeeName: string;
  phone: string;
  department: string;
  location: string;
  issueType: string;
  comment: string;
}): string | null {
  const baseErr = validateProfileInput({
    employeeId: input.employeeId,
    name: input.employeeName,
    phone: input.phone,
    department: input.department,
    location: input.location,
  });
  if (baseErr) return baseErr;
  if (!input.issueType.trim() || input.issueType.trim().length > FIELD_LIMITS.optionMax) {
    return 'Please select an issue category.';
  }
  const comment = input.comment.trim();
  if (!comment || comment.length > FIELD_LIMITS.commentMax) {
    return 'Please describe the issue in comments (max 1000 characters).';
  }
  return null;
}

// --- Users ---
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  email: string,
  input: {
    employeeId: string;
    name: string;
    phone: string;
    department: string;
    location: string;
  },
  isExisting: boolean
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const payload = {
    employeeId: input.employeeId.trim(),
    name: input.name.trim(),
    phone: input.phone.trim(),
    department: input.department.trim(),
    location: input.location.trim(),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'users', uid), payload);
    } else {
      await setDoc(doc(db, 'users', uid), {
        uid,
        email: email.trim(),
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    const updated = await getDoc(doc(db, 'users', uid));
    return updated.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('name', 'asc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Roles ---
export async function fetchUserRole(uid: string): Promise<UserRole | null> {
  const path = `roles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'roles', uid));
    return snap.exists() ? (snap.data() as UserRole) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllRoles(): Promise<UserRole[]> {
  const path = 'roles';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserRole);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setUserRole(input: {
  uid: string;
  email: string;
  name: string;
  role: RoleType;
  canViewAllLogs: boolean;
}): Promise<void> {
  const path = `roles/${input.uid}`;
  try {
    const ref = doc(db, 'roles', input.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        email: input.email.trim(),
        name: input.name.trim(),
        role: input.role,
        canViewAllLogs: input.canViewAllLogs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: input.uid,
        email: input.email.trim(),
        name: input.name.trim(),
        role: input.role,
        canViewAllLogs: input.canViewAllLogs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserRole(uid: string): Promise<void> {
  const path = `roles/${uid}`;
  try {
    await deleteDoc(doc(db, 'roles', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Sub-Admin Invites ---
export async function fetchSubAdminInvites(): Promise<SubAdminInvite[]> {
  const path = 'subAdminInvites';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubAdminInvite, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSubAdminInvite(input: {
  email: string;
  employeeId: string;
  name: string;
  phone: string;
  department: string;
  location: string;
  canViewAllLogs: boolean;
}): Promise<void> {
  const id = sanitizeId(input.email);
  const path = `subAdminInvites/${id}`;
  try {
    await setDoc(doc(db, 'subAdminInvites', id), {
      email: input.email.trim().toLowerCase(),
      employeeId: input.employeeId.trim(),
      name: input.name.trim(),
      phone: input.phone.trim(),
      department: input.department.trim(),
      location: input.location.trim(),
      canViewAllLogs: input.canViewAllLogs,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubAdminInvite(
  inviteId: string,
  input: {
    email: string;
    employeeId: string;
    name: string;
    phone: string;
    department: string;
    location: string;
    canViewAllLogs: boolean;
    status: 'pending' | 'activated';
  }
): Promise<void> {
  const path = `subAdminInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'subAdminInvites', inviteId), {
      email: input.email.trim().toLowerCase(),
      employeeId: input.employeeId.trim(),
      name: input.name.trim(),
      phone: input.phone.trim(),
      department: input.department.trim(),
      location: input.location.trim(),
      canViewAllLogs: input.canViewAllLogs,
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markInviteActivated(inviteId: string): Promise<void> {
  const path = `subAdminInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'subAdminInvites', inviteId), {
      status: 'activated',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubAdminInvite(inviteId: string): Promise<void> {
  const path = `subAdminInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'subAdminInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Master Dropdown Lists ---
type MasterCollection = 'departments' | 'locations' | 'issueTypes';

export async function fetchMasterOptions(colName: MasterCollection): Promise<MasterOption[]> {
  try {
    const q = query(collection(db, colName), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MasterOption, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function addMasterOption(colName: MasterCollection, name: string, sortOrder: number): Promise<void> {
  const id = `${sanitizeId(name)}_${Date.now().toString(36).slice(-4)}`;
  const path = `${colName}/${id}`;
  try {
    await setDoc(doc(db, colName, id), {
      name: name.trim(),
      sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMasterOption(colName: MasterCollection, id: string, name: string): Promise<void> {
  const path = `${colName}/${id}`;
  try {
    await updateDoc(doc(db, colName, id), {
      name: name.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMasterOption(colName: MasterCollection, id: string): Promise<void> {
  const path = `${colName}/${id}`;
  try {
    await deleteDoc(doc(db, colName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultMasterLists(): Promise<void> {
  try {
    const batch = writeBatch(db);
    DEFAULT_DEPARTMENTS.forEach((name, idx) => {
      const ref = doc(db, 'departments', sanitizeId(name));
      batch.set(ref, {
        name,
        sortOrder: idx + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEFAULT_LOCATIONS.forEach((name, idx) => {
      const ref = doc(db, 'locations', sanitizeId(name));
      batch.set(ref, {
        name,
        sortOrder: idx + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    DEFAULT_ISSUE_TYPES.forEach((name, idx) => {
      const ref = doc(db, 'issueTypes', sanitizeId(name));
      batch.set(ref, {
        name,
        sortOrder: idx + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'departments/locations/issueTypes');
  }
}

// --- Support Settings ---
export async function fetchSupportSettings(): Promise<SupportSettings> {
  const path = 'settings/support';
  try {
    const snap = await getDoc(doc(db, 'settings', 'support'));
    if (snap.exists()) {
      return snap.data() as SupportSettings;
    }
    return DEFAULT_SUPPORT_SETTINGS;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSupportSettings(input: {
  companyName: string;
  supportName: string;
  supportPhone: string;
}): Promise<void> {
  const path = 'settings/support';
  try {
    await setDoc(doc(db, 'settings', 'support'), {
      companyName: input.companyName.trim(),
      supportName: input.supportName.trim(),
      supportPhone: input.supportPhone.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Call Logs / Tickets ---
export async function createCallLog(input: {
  employeeId: string;
  employeeName: string;
  phone: string;
  department: string;
  location: string;
  issueType: string;
  comment: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Please sign in first to submit a call log.');
  }

  const counterRef = doc(db, 'counters', 'tickets');
  const dateKey = getTodayDateKey();
  const monthKey = getCurrentMonthKey();

  try {
    const createdTicketNumber = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const nextSeq = counterSnap.exists()
        ? Number(counterSnap.data().nextNumber || TICKET_START_NUMBER)
        : TICKET_START_NUMBER;
      const ticketNumber = `${TICKET_PREFIX}${nextSeq}`;
      const logRef = doc(db, 'callLogs', ticketNumber);

      tx.set(counterRef, {
        nextNumber: nextSeq + 1,
        updatedAt: serverTimestamp(),
      });

      tx.set(logRef, {
        ticketNumber,
        ticketSeq: nextSeq,
        userId: user.uid,
        userEmail: user.email,
        employeeId: input.employeeId.trim(),
        employeeName: input.employeeName.trim(),
        phone: input.phone.trim(),
        department: input.department.trim(),
        location: input.location.trim(),
        issueType: input.issueType.trim(),
        comment: input.comment.trim(),
        status: 'Pending',
        resolutionNote: '',
        dateKey,
        monthKey,
        resolvedByUid: '',
        resolvedByName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return ticketNumber;
    });
    return createdTicketNumber;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'callLogs');
  }
}

export async function updateCallLogStatus(
  ticketNumber: string,
  status: TicketStatus,
  resolutionNote: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const path = `callLogs/${ticketNumber}`;
  try {
    const isCleared = status === 'Pending';
    await updateDoc(doc(db, 'callLogs', ticketNumber), {
      status,
      resolutionNote: resolutionNote.trim().slice(0, FIELD_LIMITS.resolutionNoteMax),
      resolvedByUid: isCleared ? '' : actorUid,
      resolvedByName: isCleared ? '' : actorName.trim().slice(0, FIELD_LIMITS.nameMax),
      resolvedAt: isCleared ? null : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminEditCallLog(
  ticketNumber: string,
  updates: {
    employeeId: string;
    employeeName: string;
    phone: string;
    department: string;
    location: string;
    issueType: string;
    comment: string;
    status: TicketStatus;
    resolutionNote: string;
  },
  actorUid: string,
  actorName: string
): Promise<void> {
  const path = `callLogs/${ticketNumber}`;
  try {
    const isCleared = updates.status === 'Pending';
    await updateDoc(doc(db, 'callLogs', ticketNumber), {
      employeeId: updates.employeeId.trim(),
      employeeName: updates.employeeName.trim(),
      phone: updates.phone.trim(),
      department: updates.department.trim(),
      location: updates.location.trim(),
      issueType: updates.issueType.trim(),
      comment: updates.comment.trim(),
      status: updates.status,
      resolutionNote: updates.resolutionNote.trim().slice(0, FIELD_LIMITS.resolutionNoteMax),
      resolvedByUid: isCleared ? '' : actorUid,
      resolvedByName: isCleared ? '' : actorName.trim().slice(0, FIELD_LIMITS.nameMax),
      resolvedAt: isCleared ? null : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCallLog(ticketNumber: string): Promise<void> {
  const path = `callLogs/${ticketNumber}`;
  try {
    await deleteDoc(doc(db, 'callLogs', ticketNumber));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchScopedCallLogs(canSeeAll: boolean, uid: string): Promise<CallLog[]> {
  const path = 'callLogs';
  try {
    const q = canSeeAll
      ? query(collection(db, path), orderBy('ticketSeq', 'desc'), limit(500))
      : query(collection(db, path), where('userId', '==', uid), limit(200));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CallLog, 'id'>) }));
    return items.sort((a, b) => b.ticketSeq - a.ticketSeq);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
