const SHARE_DB_NAME = 'paperdesk-share-inbox-v1';
const SHARE_STORE_NAME = 'inbox';

interface StoredShareRecord {
  id: string;
  file?: Blob;
  name?: string;
  type?: string;
  savedAt?: number;
}

export async function popSharedInboxFile(): Promise<File | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(SHARE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(SHARE_STORE_NAME)) {
          database.createObjectStore(SHARE_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    const record = await new Promise<StoredShareRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readonly');
      const req = tx.objectStore(SHARE_STORE_NAME).get('latest');
      req.onsuccess = () => resolve(req.result as StoredShareRecord | undefined);
      req.onerror = () => reject(req.error);
    });

    if (!record || !record.file) return null;

    await new Promise<void>((resolve) => {
      const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
      tx.objectStore(SHARE_STORE_NAME).delete('latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });

    if (record.file instanceof File) {
      return record.file;
    }
    return new File([record.file], record.name || 'shared-file', {
      type: record.type || record.file.type || 'application/octet-stream',
      lastModified: record.savedAt || Date.now(),
    });
  } catch {
    return null;
  }
}
