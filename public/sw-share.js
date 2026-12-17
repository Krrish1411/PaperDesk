// PaperDesk Service Worker Share Target Handler
// Intercepts POST ?share-target=1 from OS share sheets, stores shared file in IndexedDB,
// and redirects to ./?shared=1 where the main app pops it into FileOpenWithModal.

const SHARE_DB_NAME = 'paperdesk-share-inbox-v1';
const SHARE_STORE_NAME = 'inbox';

function openShareInboxDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function storeSharedFile(file) {
  const db = await openShareInboxDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
    tx.objectStore(SHARE_STORE_NAME).put({
      id: 'latest',
      file,
      name: file.name || 'shared-file',
      type: file.type || 'application/octet-stream',
      savedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'POST') return;
  const url = new URL(req.url);
  if (!url.searchParams.has('share-target')) return;

  event.respondWith(
    (async () => {
      try {
        const formData = await req.formData();
        const files = formData.getAll('shared_files');
        let sharedFile = files.find((item) => item && typeof item.arrayBuffer === 'function');
        if (!sharedFile) {
          for (const [, val] of formData.entries()) {
            if (val && typeof val.arrayBuffer === 'function') {
              sharedFile = val;
              break;
            }
          }
        }
        if (sharedFile) {
          await storeSharedFile(sharedFile);
        }
      } catch {
        // Always redirect cleanly into the app even if formData parsing fails
      }
      return Response.redirect('./?shared=1', 303);
    })(),
  );
});
