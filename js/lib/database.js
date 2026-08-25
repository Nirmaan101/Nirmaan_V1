// ============================================================
// Nirmaan — Database Layer (Dexie.js / IndexedDB)
// All table schemas, CRUD operations, and seed data
// ============================================================

// We'll use a lightweight IndexedDB wrapper since we can't use npm
// This is a simplified but fully functional database layer

const DB_NAME = 'NirmaanDB';
const DB_VERSION = 2;

let db = null;

/**
 * Open the IndexedDB database and create object stores if needed
 */
export function openDatabase() {
  return new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // Projects
      if (!database.objectStoreNames.contains('projects')) {
        const projects = database.createObjectStore('projects', { keyPath: 'id' });
        projects.createIndex('status', 'status');
        projects.createIndex('createdAt', 'createdAt');
      }

      // Documents (Design sheets/drawings)
      if (!database.objectStoreNames.contains('documents')) {
        const docs = database.createObjectStore('documents', { keyPath: 'id' });
        docs.createIndex('projectId', 'projectId');
        docs.createIndex('discipline', 'discipline');
        docs.createIndex('status', 'status');
        docs.createIndex('sheetNumber', 'sheetNumber');
      }

      // Revisions (Version history for documents)
      if (!database.objectStoreNames.contains('revisions')) {
        const revs = database.createObjectStore('revisions', { keyPath: 'id' });
        revs.createIndex('documentId', 'documentId');
        revs.createIndex('version', 'version');
        revs.createIndex('createdAt', 'createdAt');
      }

      // Reviews
      if (!database.objectStoreNames.contains('reviews')) {
        const reviews = database.createObjectStore('reviews', { keyPath: 'id' });
        reviews.createIndex('documentId', 'documentId');
        reviews.createIndex('projectId', 'projectId');
        reviews.createIndex('status', 'status');
        reviews.createIndex('reviewerId', 'reviewerId');
      }

      // Comments
      if (!database.objectStoreNames.contains('comments')) {
        const comments = database.createObjectStore('comments', { keyPath: 'id' });
        comments.createIndex('reviewId', 'reviewId');
        comments.createIndex('documentId', 'documentId');
        comments.createIndex('authorId', 'authorId');
      }

      // Approvals
      if (!database.objectStoreNames.contains('approvals')) {
        const approvals = database.createObjectStore('approvals', { keyPath: 'id' });
        approvals.createIndex('documentId', 'documentId');
        approvals.createIndex('projectId', 'projectId');
        approvals.createIndex('status', 'status');
      }

      // Change Requests
      if (!database.objectStoreNames.contains('changeRequests')) {
        const crs = database.createObjectStore('changeRequests', { keyPath: 'id' });
        crs.createIndex('projectId', 'projectId');
        crs.createIndex('status', 'status');
      }

      // RFIs
      if (!database.objectStoreNames.contains('rfis')) {
        const rfis = database.createObjectStore('rfis', { keyPath: 'id' });
        rfis.createIndex('projectId', 'projectId');
        rfis.createIndex('status', 'status');
      }

      // Audit Trail (Hash-chained blocks)
      if (!database.objectStoreNames.contains('auditTrail')) {
        const audit = database.createObjectStore('auditTrail', { keyPath: 'index' });
        audit.createIndex('timestamp', 'timestamp');
        audit.createIndex('action', 'action');
        audit.createIndex('entityId', 'entityId');
        audit.createIndex('actorId', 'actor.userId');
      }

      // Construction Stages
      if (!database.objectStoreNames.contains('constructionStages')) {
        const stages = database.createObjectStore('constructionStages', { keyPath: 'id' });
        stages.createIndex('projectId', 'projectId');
        stages.createIndex('stageId', 'stageId');
      }

      // File Blobs (stored separately for performance)
      if (!database.objectStoreNames.contains('fileBlobs')) {
        database.createObjectStore('fileBlobs', { keyPath: 'id' });
      }

      // Stage Completion Proofs (Photos uploaded by Contractor)
      if (!database.objectStoreNames.contains('completionProofs')) {
        const proofs = database.createObjectStore('completionProofs', { keyPath: 'id' });
        proofs.createIndex('projectId', 'projectId');
        proofs.createIndex('stageId', 'stageId');
        proofs.createIndex('uploadedBy', 'uploadedBy');
        proofs.createIndex('createdAt', 'createdAt');
      }

      // Government Statutory Clearances & NOC Certificates
      if (!database.objectStoreNames.contains('clearances')) {
        const clearances = database.createObjectStore('clearances', { keyPath: 'id' });
        clearances.createIndex('projectId', 'projectId');
        clearances.createIndex('status', 'status');
      }
    };

    request.onsuccess = (event) => {
      db = event.target.result;
      resolve(db);
    };

    request.onerror = (event) => {
      console.error('Database error:', event.target.error);
      reject(event.target.error);
    };
  });
}

/**
 * Get the database instance, opening it if necessary
 */
export async function getDB() {
  if (!db) await openDatabase();
  return db;
}

// ---- Generic CRUD Operations ----

/**
 * Put (upsert) a record
 */
export async function putRecord(storeName, record) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    try {
      if (!database.objectStoreNames.contains(storeName)) {
        resolve(record);
        return;
      }
      const tx = database.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error);
    } catch (e) {
      console.warn(`putRecord error for ${storeName}:`, e);
      resolve(record);
    }
  });
}

/**
 * Add or update a record to a store (upsert)
 */
export async function addRecord(storeName, record) {
  return putRecord(storeName, record);
}

/**
 * Get a record by key
 */
export async function getRecord(storeName, key) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get all records from a store
 */
export async function getAllRecords(storeName) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    try {
      if (!database.objectStoreNames.contains(storeName)) {
        resolve([]);
        return;
      }
      const tx = database.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => resolve([]);
    } catch (e) {
      console.warn(`getAllRecords error for ${storeName}:`, e);
      resolve([]);
    }
  });
}

/**
 * Get records by index value
 */
export async function getByIndex(storeName, indexName, value) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    try {
      if (!database.objectStoreNames.contains(storeName)) {
        resolve([]);
        return;
      }
      const tx = database.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const request = index.getAll(value);
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => resolve([]);
    } catch (e) {
      console.warn(`getByIndex error for ${storeName}:`, e);
      resolve([]);
    }
  });
}

/**
 * Delete a record by key
 */
export async function deleteRecord(storeName, key) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    try {
      if (!database.objectStoreNames.contains(storeName)) {
        resolve();
        return;
      }
      const tx = database.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    } catch (e) {
      console.warn(`deleteRecord error for ${storeName}:`, e);
      resolve();
    }
  });
}

/**
 * Clear all records from a store
 */
export async function clearStore(storeName) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    try {
      if (!database.objectStoreNames.contains(storeName)) {
        resolve();
        return;
      }
      const tx = database.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    } catch (e) {
      console.warn(`clearStore error for ${storeName}:`, e);
      resolve();
    }
  });
}

/**
 * Count records in a store
 */
export async function countRecords(storeName) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Count records matching an index value
 */
export async function countByIndex(storeName, indexName, value) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const request = index.count(value);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get the last record from a store (by key order)
 */
export async function getLastRecord(storeName) {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.openCursor(null, 'prev');
    request.onsuccess = (event) => {
      const cursor = event.target.result;
      resolve(cursor ? cursor.value : null);
    };
    request.onerror = () => reject(request.error);
  });
}

// ---- Utility ----

/**
 * Generate a unique ID
 */
export function generateId(prefix = '') {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 9);
  return prefix ? `${prefix}_${timestamp}_${random}` : `${timestamp}_${random}`;
}

/**
 * Reset the entire database (for demo purposes)
 */
export async function resetDatabase() {
  const database = await getDB();
  const storeNames = Array.from(database.objectStoreNames);
  const tx = database.transaction(storeNames, 'readwrite');
  for (const name of storeNames) {
    tx.objectStore(name).clear();
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
