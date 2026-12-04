import type {
  ActivityLogRecord,
  ChatMessageRecord,
  DocumentRecord,
  EvaluationRunSummary,
  ExtractedPage,
  FileFormat,
} from '../types/api.ts';

export interface BrowserStoredChunk {
  id: string;
  documentId: string;
  filename: string;
  fileFormat: FileFormat;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  content: string;
  preprocessedTokens: string[];
  tfVector: Record<string, number>;
  charStart: number;
  charEnd: number;
}

export interface BrowserDocumentPagesRecord {
  documentId: string;
  pages: ExtractedPage[];
}

const DB_NAME = 'documind-static-db';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('documents')) {
        db.createObjectStore('documents', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('pages')) {
        db.createObjectStore('pages', { keyPath: 'documentId' });
      }
      if (!db.objectStoreNames.contains('chunks')) {
        const store = db.createObjectStore('chunks', { keyPath: 'id' });
        store.createIndex('documentId', 'documentId', { unique: false });
      }
      if (!db.objectStoreNames.contains('chat')) {
        db.createObjectStore('chat', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('activity')) {
        db.createObjectStore('activity', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('evaluation')) {
        db.createObjectStore('evaluation', { keyPath: 'runId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbListDocuments(): Promise<DocumentRecord[]> {
  const docs = await getAllFromStore<DocumentRecord>('documents');
  return docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function idbGetDocument(id: string): Promise<DocumentRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('documents', 'readonly');
    const req = tx.objectStore('documents').get(id);
    req.onsuccess = () => resolve((req.result as DocumentRecord) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetDocumentPages(documentId: string): Promise<ExtractedPage[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pages', 'readonly');
    const req = tx.objectStore('pages').get(documentId);
    req.onsuccess = () => {
      const rec = req.result as BrowserDocumentPagesRecord | undefined;
      resolve(rec?.pages ?? []);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function idbSaveIndexedDocument(params: {
  document: DocumentRecord;
  pages: ExtractedPage[];
  chunks: BrowserStoredChunk[];
}): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['documents', 'pages', 'chunks'], 'readwrite');
    tx.objectStore('documents').put(params.document);
    tx.objectStore('pages').put({
      documentId: params.document.id,
      pages: params.pages,
    });
    const chunkStore = tx.objectStore('chunks');
    for (const chunk of params.chunks) {
      chunkStore.put(chunk);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDeleteDocument(documentId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['documents', 'pages', 'chunks'], 'readwrite');
    tx.objectStore('documents').delete(documentId);
    tx.objectStore('pages').delete(documentId);
    const chunkStore = tx.objectStore('chunks');
    const idx = chunkStore.index('documentId');
    const cursorReq = idx.openCursor(IDBKeyRange.only(documentId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbGetChunks(documentIds?: string[]): Promise<BrowserStoredChunk[]> {
  const all = await getAllFromStore<BrowserStoredChunk>('chunks');
  const filtered =
    documentIds && documentIds.length > 0
      ? all.filter((c) => documentIds.includes(c.documentId))
      : all;
  return filtered.sort((a, b) =>
    a.documentId === b.documentId
      ? a.chunkIndex - b.chunkIndex
      : a.documentId.localeCompare(b.documentId)
  );
}

export async function idbGetChatHistory(): Promise<ChatMessageRecord[]> {
  const msgs = await getAllFromStore<ChatMessageRecord>('chat');
  return msgs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function idbSaveChatMessage(msg: ChatMessageRecord): Promise<void> {
  await putInStore('chat', msg);
}

export async function idbClearChatHistory(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('chat', 'readwrite');
    tx.objectStore('chat').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbLogActivity(action: string, detail: string): Promise<void> {
  const record: ActivityLogRecord = {
    id: crypto.randomUUID(),
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  await putInStore('activity', record);
}

export async function idbGetRecentActivity(limit = 10): Promise<ActivityLogRecord[]> {
  const all = await getAllFromStore<ActivityLogRecord>('activity');
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export async function idbSaveEvaluation(run: EvaluationRunSummary): Promise<void> {
  await putInStore('evaluation', run);
}

export async function idbGetLatestEvaluation(): Promise<EvaluationRunSummary | null> {
  const all = await getAllFromStore<EvaluationRunSummary>('evaluation');
  if (all.length === 0) return null;
  all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return all[0];
}
