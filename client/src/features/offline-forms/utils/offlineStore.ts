const DB_NAME = "formbuilder_offline_db";
const DB_VERSION = 1;
const STORE_FORMS = "cachedForms";
const STORE_SUBMISSIONS = "pendingSubmissions";

export interface CachedFormRecord {
  slug: string;
  schema: any;
  formMeta: any;
  themeConfig: any;
  cachedAt: string;
}

export interface OfflineSubmissionRecord {
  clientSubmissionId: string;
  slug: string;
  formId?: string;
  formTitle?: string;
  values: Record<string, unknown>;
  pendingFiles?: {
    fieldId: string;
    name: string;
    type: string;
    size: number;
  }[];
  status: "pending" | "synced" | "failed";
  retryCount: number;
  lastError?: string;
  referenceNumber?: string;
  createdAt: string;
  syncedAt?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FORMS)) {
        db.createObjectStore(STORE_FORMS, { keyPath: "slug" });
      }
      if (!db.objectStoreNames.contains(STORE_SUBMISSIONS)) {
        const subStore = db.createObjectStore(STORE_SUBMISSIONS, {
          keyPath: "clientSubmissionId",
        });
        subStore.createIndex("status", "status", { unique: false });
        subStore.createIndex("slug", "slug", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheFormSchema(record: CachedFormRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FORMS, "readwrite");
      tx.objectStore(STORE_FORMS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore IndexedDB unavailable
  }
}

export async function getCachedFormSchema(
  slug: string,
): Promise<CachedFormRecord | null> {
  try {
    const db = await openDb();
    return await new Promise<CachedFormRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_FORMS, "readonly");
      const req = tx.objectStore(STORE_FORMS).get(slug);
      req.onsuccess = () => resolve((req.result as CachedFormRecord) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function queueOfflineSubmission(
  record: OfflineSubmissionRecord,
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SUBMISSIONS, "readwrite");
    tx.objectStore(STORE_SUBMISSIONS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllOfflineSubmissions(): Promise<
  OfflineSubmissionRecord[]
> {
  try {
    const db = await openDb();
    return await new Promise<OfflineSubmissionRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SUBMISSIONS, "readonly");
      const req = tx.objectStore(STORE_SUBMISSIONS).getAll();
      req.onsuccess = () => {
        const list = (req.result as OfflineSubmissionRecord[]) || [];
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function updateOfflineSubmission(
  clientSubmissionId: string,
  patch: Partial<OfflineSubmissionRecord>,
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SUBMISSIONS, "readwrite");
    const store = tx.objectStore(STORE_SUBMISSIONS);
    const getReq = store.get(clientSubmissionId);
    getReq.onsuccess = () => {
      const existing = getReq.result;
      if (existing) {
        store.put({ ...existing, ...patch });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineSubmission(
  clientSubmissionId: string,
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SUBMISSIONS, "readwrite");
    tx.objectStore(STORE_SUBMISSIONS).delete(clientSubmissionId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearSyncedOfflineSubmissions(): Promise<void> {
  const all = await getAllOfflineSubmissions();
  for (const item of all) {
    if (item.status === "synced") {
      await deleteOfflineSubmission(item.clientSubmissionId);
    }
  }
}
