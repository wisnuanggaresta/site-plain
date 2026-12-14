import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  isRenovationUnit,
  normalizeRenovationStatus,
  SiteElement,
  SiteplanProject,
  VALID_ID_REGEX,
} from '../types/siteplan';

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

function clampNumber(val: unknown, min: number, max: number, fallback = 0): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, num));
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  const raw = `${prefix}_${ts}_${rand}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

function sanitizeProjectFields(
  project: Omit<SiteplanProject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string
) {
  return {
    ownerId: uid,
    name: clampString(project.name.trim() || 'Proyek Siteplan', FIELD_LIMITS.projectNameMax),
    location: clampString(project.location.trim(), FIELD_LIMITS.projectLocationMax),
    scaleMetersPerGrid: clampNumber(project.scaleMetersPerGrid, 0.5, 50, 1),
    canvasWidthMeters: clampNumber(project.canvasWidthMeters, 10, 1000, 100),
    canvasHeightMeters: clampNumber(project.canvasHeightMeters, 10, 1000, 70),
  };
}

function sanitizeElementFields(el: SiteElement, projectId: string, uid: string) {
  return {
    projectId,
    ownerId: uid,
    category: el.category,
    code: clampString(el.code.trim() || 'EL-01', FIELD_LIMITS.codeMax),
    label: clampString(el.label, FIELD_LIMITS.labelMax),
    block: clampString(el.block, FIELD_LIMITS.blockMax),
    x: clampNumber(el.x, -100, 2000, 0),
    y: clampNumber(el.y, -100, 2000, 0),
    width: clampNumber(el.width, 0.5, 1000, 6),
    height: clampNumber(el.height, 0.5, 1000, 12),
    rotation: clampNumber(el.rotation, -360, 360, 0),
    landArea: clampNumber(el.landArea, 0, 1000000, 0),
    buildingArea: clampNumber(el.buildingArea, 0, 1000000, 0),
    unitType: clampString(el.unitType, FIELD_LIMITS.unitTypeMax),
    facing: el.facing,
    status: normalizeRenovationStatus(String(el.status ?? 'Belum Dimulai')),
    buildingCondition:
      el.buildingCondition ?? (isRenovationUnit(el.category) ? 'Baik' : '-'),
    price: clampNumber(el.price, 0, 1000000000000, 0),
    downPayment: clampNumber(el.downPayment, 0, 1000000000000, 0),
    buyerName: clampString(el.buyerName, FIELD_LIMITS.buyerNameMax),
    buyerPhone: clampString(el.buyerPhone, FIELD_LIMITS.buyerPhoneMax),
    notes: clampString(el.notes, FIELD_LIMITS.notesMax),
    zIndex: clampNumber(Math.round(el.zIndex), 0, 10000, 1),
  };
}

export async function fetchUserProjects(uid: string): Promise<SiteplanProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        name: String(data.name ?? 'Proyek Tanpa Nama'),
        location: String(data.location ?? ''),
        scaleMetersPerGrid: Number(data.scaleMetersPerGrid ?? 1),
        canvasWidthMeters: Number(data.canvasWidthMeters ?? 100),
        canvasHeightMeters: Number(data.canvasHeightMeters ?? 70),
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? undefined,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProjectElements(
  projectId: string,
  uid: string
): Promise<SiteElement[]> {
  if (!VALID_ID_REGEX.test(projectId)) return [];
  const path = `projects/${projectId}/elements`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        projectId: String(data.projectId ?? projectId),
        ownerId: String(data.ownerId ?? uid),
        category: data.category ?? 'gedung_kelas',
        code: String(data.code ?? 'GDG-01'),
        label: String(data.label ?? ''),
        block: String(data.block ?? ''),
        x: Number(data.x ?? 0),
        y: Number(data.y ?? 0),
        width: Number(data.width ?? 12),
        height: Number(data.height ?? 8),
        rotation: Number(data.rotation ?? 0),
        landArea: Number(data.landArea ?? 0),
        buildingArea: Number(data.buildingArea ?? 0),
        unitType: String(data.unitType ?? ''),
        facing: data.facing ?? '-',
        status: normalizeRenovationStatus(String(data.status ?? 'Belum Dimulai')),
        buildingCondition:
          data.buildingCondition ??
          (isRenovationUnit(data.category ?? 'gedung_kelas') ? 'Baik' : '-'),
        price: Number(data.price ?? 0),
        downPayment: Number(data.downPayment ?? 0),
        buyerName: String(data.buyerName ?? ''),
        buyerPhone: String(data.buyerPhone ?? ''),
        notes: String(data.notes ?? ''),
        zIndex: Number(data.zIndex ?? 1),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProjectWithElements(
  uid: string,
  project: Omit<SiteplanProject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  elements: SiteElement[]
): Promise<{ project: SiteplanProject; elements: SiteElement[] }> {
  const projectId = generateSafeId('proj');
  const projectPath = `projects/${projectId}`;
  try {
    const batch = writeBatch(db);
    const projectRef = doc(db, 'projects', projectId);
    const cleanProject = sanitizeProjectFields(project, uid);

    batch.set(projectRef, {
      ...cleanProject,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const savedElements: SiteElement[] = [];
    for (const el of elements.slice(0, 300)) {
      const elId = VALID_ID_REGEX.test(el.id) ? el.id : generateSafeId('el');
      const elRef = doc(db, 'projects', projectId, 'elements', elId);
      const cleanEl = sanitizeElementFields(el, projectId, uid);
      batch.set(elRef, {
        ...cleanEl,
        updatedAt: serverTimestamp(),
      });
      savedElements.push({ ...cleanEl, id: elId });
    }

    await batch.commit();

    return {
      project: { ...cleanProject, id: projectId },
      elements: savedElements,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, projectPath);
  }
}

export async function updateProjectMeta(
  projectId: string,
  uid: string,
  updates: Pick<
    SiteplanProject,
    'name' | 'location' | 'scaleMetersPerGrid' | 'canvasWidthMeters' | 'canvasHeightMeters'
  >
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const ref = doc(db, 'projects', projectId);
    const clean = sanitizeProjectFields(updates, uid);
    await updateDoc(ref, {
      name: clean.name,
      location: clean.location,
      scaleMetersPerGrid: clean.scaleMetersPerGrid,
      canvasWidthMeters: clean.canvasWidthMeters,
      canvasHeightMeters: clean.canvasHeightMeters,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveElementToCloud(
  projectId: string,
  uid: string,
  element: SiteElement,
  isNew: boolean
): Promise<void> {
  const elId = VALID_ID_REGEX.test(element.id) ? element.id : generateSafeId('el');
  const path = `projects/${projectId}/elements/${elId}`;
  try {
    const ref = doc(db, 'projects', projectId, 'elements', elId);
    const clean = sanitizeElementFields(element, projectId, uid);
    if (isNew) {
      await setDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        category: clean.category,
        code: clean.code,
        label: clean.label,
        block: clean.block,
        x: clean.x,
        y: clean.y,
        width: clean.width,
        height: clean.height,
        rotation: clean.rotation,
        landArea: clean.landArea,
        buildingArea: clean.buildingArea,
        unitType: clean.unitType,
        facing: clean.facing,
        status: clean.status,
        buildingCondition: clean.buildingCondition,
        price: clean.price,
        downPayment: clean.downPayment,
        buyerName: clean.buyerName,
        buyerPhone: clean.buyerPhone,
        notes: clean.notes,
        zIndex: clean.zIndex,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function batchSaveElementsToCloud(
  projectId: string,
  uid: string,
  elements: SiteElement[]
): Promise<void> {
  const path = `projects/${projectId}/elements`;
  try {
    const batch = writeBatch(db);
    for (const el of elements) {
      const elId = VALID_ID_REGEX.test(el.id) ? el.id : generateSafeId('el');
      const ref = doc(db, 'projects', projectId, 'elements', elId);
      const clean = sanitizeElementFields(el, projectId, uid);
      batch.set(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteElementFromCloud(
  projectId: string,
  elementId: string
): Promise<void> {
  const path = `projects/${projectId}/elements/${elementId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'elements', elementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteProjectCascade(
  projectId: string,
  elementIds: string[]
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const batch = writeBatch(db);
    for (const elId of elementIds) {
      batch.delete(doc(db, 'projects', projectId, 'elements', elId));
    }
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
