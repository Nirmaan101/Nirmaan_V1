// ============================================================
// Nirmaan — Cryptographic Audit Trail
// SHA-256 hash-chained immutable audit ledger
// ============================================================

import { getDB, generateId } from './database.js';

/**
 * Calculate SHA-256 hash of a string using the Web Crypto API
 * @param {string} message - The string to hash
 * @returns {Promise<string>} - Hex-encoded hash
 */
export async function sha256(message) {
  const msgUint8 = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Calculate a file's SHA-256 hash from its ArrayBuffer
 * @param {ArrayBuffer} buffer - File content
 * @returns {Promise<string>} - Hex-encoded file hash
 */
export async function hashFile(buffer) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Calculate the hash for an audit block
 * @param {number} index - Block index
 * @param {string} timestamp - ISO timestamp
 * @param {string} previousHash - Previous block's hash
 * @param {string} action - Action type
 * @param {object} actor - Actor details
 * @param {string} entityId - Entity ID
 * @param {object} payload - Block payload
 * @returns {Promise<string>} - Block hash
 */
export async function calculateBlockHash(index, timestamp, previousHash, action, actor, entityId, payload) {
  const content = `${index}|${timestamp}|${previousHash}|${action}|${JSON.stringify(actor)}|${entityId}|${JSON.stringify(payload)}`;
  return sha256(content);
}

// Genesis block hash (all zeros)
const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Record an audit event, appending it as a new block in the hash chain
 * @param {string} action - The action type (from AUDIT_ACTIONS)
 * @param {object} actor - { userId, userName, role, organization }
 * @param {string} entityId - The ID of the entity being acted on
 * @param {string} entityType - Type of entity (PROJECT, DOCUMENT, REVIEW, etc.)
 * @param {object} payload - Additional data about the action
 * @returns {Promise<object>} - The created audit block
 */
export async function recordAudit(action, actor, entityId, entityType, payload = {}) {
  const database = await getDB();

  // Get the last block to chain from
  const lastBlock = await new Promise((resolve, reject) => {
    const tx = database.transaction('auditTrail', 'readonly');
    const store = tx.objectStore('auditTrail');
    const request = store.openCursor(null, 'prev');
    request.onsuccess = (e) => resolve(e.target.result ? e.target.result.value : null);
    request.onerror = () => reject(request.error);
  });

  const index = lastBlock ? lastBlock.index + 1 : 0;
  const previousHash = lastBlock ? lastBlock.hash : GENESIS_HASH;
  const timestamp = new Date().toISOString();

  const hash = await calculateBlockHash(index, timestamp, previousHash, action, actor, entityId, payload);

  const block = {
    index,
    timestamp,
    previousHash,
    action,
    actor: {
      userId: actor.userId || actor.id,
      userName: actor.userName || actor.name,
      role: actor.role,
      organization: actor.organization || actor.org
    },
    entityId,
    entityType,
    payload,
    hash
  };

  // Append to the audit ledger
  await new Promise((resolve, reject) => {
    const tx = database.transaction('auditTrail', 'readwrite');
    const store = tx.objectStore('auditTrail');
    const request = store.add(block);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

  return block;
}

/**
 * Verify the integrity of the entire audit chain
 * @returns {Promise<{isValid: boolean, totalBlocks: number, message: string, corruptedBlockIndex?: number}>}
 */
export async function verifyLedgerIntegrity() {
  const database = await getDB();

  const blocks = await new Promise((resolve, reject) => {
    const tx = database.transaction('auditTrail', 'readonly');
    const store = tx.objectStore('auditTrail');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });

  if (blocks.length === 0) {
    return { isValid: true, totalBlocks: 0, message: 'Audit ledger is empty.' };
  }

  // Sort by index
  blocks.sort((a, b) => a.index - b.index);

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    // 1. Verify chain linkage
    const expectedPrevHash = i === 0 ? GENESIS_HASH : blocks[i - 1].hash;
    if (block.previousHash !== expectedPrevHash) {
      return {
        isValid: false,
        totalBlocks: blocks.length,
        corruptedBlockIndex: block.index,
        message: `Broken hash chain at block #${block.index}: previousHash mismatch.`
      };
    }

    // 2. Verify block hash integrity
    const recalculatedHash = await calculateBlockHash(
      block.index,
      block.timestamp,
      block.previousHash,
      block.action,
      block.actor,
      block.entityId,
      block.payload
    );

    if (recalculatedHash !== block.hash) {
      return {
        isValid: false,
        totalBlocks: blocks.length,
        corruptedBlockIndex: block.index,
        message: `Tampered data detected at block #${block.index}: hash does not match content.`
      };
    }
  }

  return {
    isValid: true,
    totalBlocks: blocks.length,
    message: `All ${blocks.length} audit blocks cryptographically verified. Chain integrity confirmed.`
  };
}

/**
 * Get all audit blocks, optionally filtered
 * @param {object} filters - { action, entityId, actorId }
 * @returns {Promise<Array>}
 */
export async function getAuditTrail(filters = {}) {
  const database = await getDB();

  const blocks = await new Promise((resolve, reject) => {
    const tx = database.transaction('auditTrail', 'readonly');
    const store = tx.objectStore('auditTrail');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });

  let filtered = blocks.sort((a, b) => b.index - a.index); // newest first

  if (filters.action) {
    filtered = filtered.filter(b => b.action === filters.action);
  }
  if (filters.entityId) {
    filtered = filtered.filter(b => b.entityId === filters.entityId);
  }
  if (filters.actorId) {
    filtered = filtered.filter(b => b.actor.userId === filters.actorId);
  }

  return filtered;
}

/**
 * Export the audit trail as JSON for legal/compliance purposes
 * @returns {Promise<string>}
 */
export async function exportAuditTrail() {
  const database = await getDB();

  const blocks = await new Promise((resolve, reject) => {
    const tx = database.transaction('auditTrail', 'readonly');
    const store = tx.objectStore('auditTrail');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });

  blocks.sort((a, b) => a.index - b.index);

  const exportData = {
    exportedAt: new Date().toISOString(),
    totalBlocks: blocks.length,
    genesisHash: GENESIS_HASH,
    latestHash: blocks.length > 0 ? blocks[blocks.length - 1].hash : GENESIS_HASH,
    blocks
  };

  return JSON.stringify(exportData, null, 2);
}
