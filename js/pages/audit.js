import { getAuditTrail, verifyLedgerIntegrity } from '../lib/audit.js';

export async function renderAudit(container, params) {
  container.innerHTML = `
    <div class="page-header" style="margin-bottom: 24px;">
      <h1 class="page-title">Audit Trail — Immutable Ledger</h1>
      <div id="integrity-badge-container" style="margin-top: 12px;">
        <span class="integrity-badge" style="background: var(--bg-tertiary); color: var(--text-muted);">
          Verifying ledger...
        </span>
      </div>
    </div>
    
    <div class="filter-bar" style="display: flex; gap: 16px; margin-bottom: 24px; padding: 16px; background: var(--bg-card); border-radius: var(--radius-md); border: 1px solid var(--border-color);">
      <select id="audit-action-filter" class="form-control" style="background: var(--bg-input); color: var(--text-primary); border: 1px solid var(--border-color); padding: 8px; border-radius: var(--radius-sm);">
        <option value="">All Actions</option>
        <option value="DOCUMENT_UPLOADED">Document Uploaded</option>
        <option value="APPROVAL_SIGNED">Approval Signed</option>
        <option value="STATUS_CHANGED">Status Changed</option>
      </select>
      <input type="text" id="audit-entity-filter" placeholder="Filter by Entity ID..." class="form-control" style="background: var(--bg-input); color: var(--text-primary); border: 1px solid var(--border-color); padding: 8px; border-radius: var(--radius-sm);">
      <button id="btn-export-audit" class="btn btn-outline" style="margin-left: auto;">Export JSON</button>
    </div>

    <div id="audit-list" style="display: flex; flex-direction: column; gap: 8px;">
      <div style="text-align: center; color: var(--text-muted); padding: 24px;">Loading audit trail...</div>
    </div>

    <div id="audit-modal" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.8); z-index: 1000; align-items: center; justify-content: center;">
      <div class="card" style="width: 600px; max-width: 90%; background: var(--bg-card); padding: 24px; border-radius: var(--radius-lg); border: 1px solid var(--border-color);">
        <h3 style="margin-bottom: 16px;">Block Details</h3>
        <pre id="audit-modal-content" class="font-mono" style="background: var(--bg-input); padding: 16px; border-radius: var(--radius-md); font-size: 12px; overflow-x: auto; color: var(--text-primary);"></pre>
        <button id="btn-close-modal" class="btn btn-primary" style="margin-top: 16px; width: 100%;">Close</button>
      </div>
    </div>
  `;

  // Run integrity check
  const integrity = await verifyLedgerIntegrity();
  const badgeContainer = container.querySelector('#integrity-badge-container');
  if (integrity.isValid) {
    badgeContainer.innerHTML = `
      <span class="integrity-badge verified">
        🔒 LEDGER VERIFIED — ${integrity.totalBlocks} blocks cryptographically intact
      </span>
      <button class="btn btn-sm btn-outline" style="margin-left: 12px;" onclick="window.location.reload()">Verify Now</button>
    `;
  } else {
    badgeContainer.innerHTML = `
      <span class="integrity-badge compromised">
        ⚠️ INTEGRITY COMPROMISED — Tampered at block #${integrity.corruptedBlockIndex || '?'}
      </span>
      <button class="btn btn-sm btn-outline" style="margin-left: 12px;" onclick="window.location.reload()">Verify Now</button>
    `;
  }

  // Load and render trail
  await loadAndRenderTrail(container);

  // Setup filters
  container.querySelector('#audit-action-filter').addEventListener('change', () => loadAndRenderTrail(container));
  container.querySelector('#audit-entity-filter').addEventListener('input', () => loadAndRenderTrail(container));

  // Export
  container.querySelector('#btn-export-audit').addEventListener('click', async () => {
    const blocks = await getAuditTrail();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(blocks, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", "nirmaan_audit_trail.json");
    dlAnchorElem.click();
  });
}

async function loadAndRenderTrail(container) {
  const actionFilter = container.querySelector('#audit-action-filter').value;
  const entityFilter = container.querySelector('#audit-entity-filter').value;

  const filters = {};
  if (actionFilter) filters.action = actionFilter;
  if (entityFilter) filters.entityId = entityFilter;

  const blocks = await getAuditTrail(filters);
  const listContainer = container.querySelector('#audit-list');

  if (blocks.length === 0) {
    listContainer.innerHTML = `<div class="empty-state">No audit blocks found.</div>`;
    return;
  }

  listContainer.innerHTML = blocks.map(block => `
    <div class="audit-block" data-block='${JSON.stringify(block).replace(/'/g, "&#39;")}'>
      <div class="audit-block-header">
        <span class="audit-block-index">#${block.index}</span>
        <span class="audit-block-action">${block.action}</span>
      </div>
      <div class="font-mono" style="font-size: 11px; color: var(--text-muted); margin-bottom: 8px;">
        Hash: ${block.hash.substring(0, 16)}... 
        <button class="btn-copy-hash" data-hash="${block.hash}" style="background:none; border:none; color:var(--accent-blue); cursor:pointer;">[Copy]</button>
      </div>
      <div class="audit-block-meta">
        <span>Actor: ${block.actor.userName} (${block.actor.organization})</span>
        <span>Entity: ${block.entityId}</span>
        <span>${new Date(block.timestamp).toLocaleString()}</span>
      </div>
    </div>
  `).join('');

  // Attach click events
  listContainer.querySelectorAll('.audit-block').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-copy-hash')) {
        navigator.clipboard.writeText(e.target.dataset.hash);
        e.stopPropagation();
        return;
      }
      const block = JSON.parse(el.dataset.block);
      showBlockModal(container, block);
    });
  });
}

function showBlockModal(container, block) {
  const modal = container.querySelector('#audit-modal');
  const content = container.querySelector('#audit-modal-content');
  
  content.innerHTML = JSON.stringify(block, null, 2);
  modal.style.display = 'flex';

  container.querySelector('#btn-close-modal').onclick = () => {
    modal.style.display = 'none';
  };
}
