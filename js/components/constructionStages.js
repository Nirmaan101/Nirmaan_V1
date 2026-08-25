import { escapeHtml, formatShortDate, showToast, readFileAsDataURL, formatFileSize } from '../lib/utils.js';
import { getCurrentUser, hasRole } from '../lib/auth.js';
import { putRecord } from '../lib/database.js';
import { recordAudit } from '../lib/audit.js';
import { AUDIT_ACTIONS } from '../lib/constants.js';

/**
 * Render Non-Destructive Construction Stages (P1 / P2 / P3) Progress Card
 * With Inline Expandable Proof Drawers and Photo Replacement
 */
export function renderConstructionStagesCard(project, activeDrawerStageId = null) {
  const user = getCurrentUser();
  const canUpload = user && (
    user.role === 'CONTRACTOR' || 
    user.role === 'SITE_SUPERVISOR' || 
    hasRole('CONTRACTOR', user) || 
    hasRole('SITE_SUPERVISOR', user) ||
    user.role === 'PMC' ||
    user.role === 'OWNER'
  );

  const stages = project.constructionStages || [
    { stageId: "P1", name: "Site Preparation", progress: 100, status: "COMPLETED", evidence: [] },
    { stageId: "P2", name: "Foundation", progress: 35, status: "IN PROGRESS", evidence: [] },
    { stageId: "P3", name: "Superstructure", progress: 0, status: "NOT STARTED", evidence: [] }
  ];

  return `
    <div class="card cs-stage-card" style="padding:20px;margin-bottom:24px;border:1px solid var(--border-color);background:var(--bg-card);border-radius:var(--radius-lg);box-shadow:var(--shadow-sm);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <h3 style="font-size:16px;font-weight:700;margin:0;color:var(--text-primary);display:flex;align-items:center;gap:8px;">
          <span>🚧 Construction Stages (P1 / P2 / P3)</span>
        </h3>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">
        ${stages.map(s => {
          let badgeStyle = '';
          let badgeText = s.status || 'NOT STARTED';
          if (s.status === 'COMPLETED') {
            badgeStyle = 'background:rgba(16,185,129,0.15);color:var(--accent-emerald, #10b981);border:1px solid rgba(16,185,129,0.3);';
          } else if (s.status === 'IN PROGRESS') {
            badgeStyle = 'background:rgba(59,130,246,0.15);color:var(--accent-blue, #3b82f6);border:1px solid rgba(59,130,246,0.3);';
          } else {
            badgeStyle = 'background:rgba(148,163,184,0.15);color:var(--text-muted, #94a3b8);border:1px solid rgba(148,163,184,0.3);';
          }

          const fillWidth = Math.min(100, Math.max(0, s.progress || 0));
          const evidenceList = s.evidence || [];
          const isOpen = activeDrawerStageId === s.stageId;

          return `
            <div class="cs-stage-container" data-stage-id="${s.stageId}">
              <!-- Stage Header Row -->
              <div class="cs-stage-row" data-stage-id="${s.stageId}"
                   style="padding:12px 14px;background:var(--bg-input);border-radius:var(--radius-md);border:1px solid var(--border-color);cursor:pointer;transition:all 0.2s ease;"
                   onmouseover="this.style.borderColor='var(--accent-teal, #0d9488)';this.style.background='var(--bg-tertiary)'"
                   onmouseout="this.style.borderColor='var(--border-color)';this.style.background='var(--bg-input)'">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <strong style="color:var(--text-primary);font-weight:700;">${s.stageId} ${escapeHtml(s.name)}</strong>
                    <span style="font-size:11px;color:var(--text-muted);font-weight:600;">(${evidenceList.length} Proofs)</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span style="font-weight:700;color:var(--text-primary);margin-right:4px;">${fillWidth}%</span>
                    <span class="badge" style="font-size:10px;font-weight:700;padding:3px 8px;border-radius:var(--radius-full);${badgeStyle}">${badgeText}</span>
                    <button class="cs-toggle-btn" data-stage-id="${s.stageId}" title="Toggle Proofs" style="background:none;border:none;color:var(--text-muted);font-size:12px;cursor:pointer;padding:2px 4px;display:flex;align-items:center;gap:2px;">
                      <span class="cs-arrow-icon" id="cs-arrow-${s.stageId}" style="transition:transform 0.2s ease;transform:${isOpen ? 'rotate(180deg)' : 'rotate(0deg)'}">▼</span>
                    </button>
                  </div>
                </div>

                <!-- Progress Bar -->
                <div style="width:100%;height:8px;background:var(--bg-tertiary);border-radius:4px;overflow:hidden;border:1px solid var(--border-color);">
                  <div style="width:${fillWidth}%;height:100%;background:linear-gradient(90deg, #0d9488, #14b8a6);border-radius:4px;transition:width 0.4s ease;"></div>
                </div>
              </div>

              <!-- Inline Proofs Drawer -->
              <div class="cs-stage-evidence-drawer" id="cs-drawer-${s.stageId}" style="display:${isOpen ? 'block' : 'none'};margin-top:8px;padding:14px;background:var(--bg-tertiary);border-radius:var(--radius-md);border:1px solid var(--border-color);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:6px;border-bottom:1px solid var(--border-color);">
                  <div style="font-size:11px;color:var(--text-muted);">
                    ${s.verifier ? `✔️ Verified by: <strong style="color:var(--text-primary);">${escapeHtml(s.verifier)}</strong> on ${formatShortDate(s.verifiedAt)}` : '⚠️ Awaiting Stage Quality Verification'}
                  </div>
                  ${canUpload ? `
                    <button class="btn btn-primary btn-sm cs-btn-upload-stage" data-stage-id="${s.stageId}" style="padding:3px 8px;font-size:11px;">
                      ➕ Add Evidence
                    </button>
                  ` : ''}
                </div>

                <!-- Evidence Items Gallery -->
                ${evidenceList.length === 0 ? `
                  <div style="text-align:center;padding:14px;color:var(--text-muted);font-size:11px;background:var(--bg-card);border-radius:var(--radius-sm);border:1px dashed var(--border-color);">
                    <span>📷 No site evidence or certificates uploaded for ${s.stageId} yet.</span>
                  </div>
                ` : `
                  <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));gap:10px;">
                    ${evidenceList.map(ev => `
                      <div style="background:var(--bg-card);padding:8px;border-radius:var(--radius-sm);border:1px solid var(--border-color);display:flex;flex-direction:column;gap:6px;position:relative;">
                        <div style="width:100%;height:100px;border-radius:var(--radius-sm);overflow:hidden;background:var(--bg-input);position:relative;cursor:pointer;" class="cs-ev-thumb" data-url="${escapeHtml(ev.fileDataUrl)}" data-title="${escapeHtml(ev.title)}" data-type="${ev.type}">
                          ${ev.type === 'IMAGE' || (ev.fileDataUrl && ev.fileDataUrl.startsWith('data:image/')) ? `
                            <img src="${ev.fileDataUrl}" alt="${escapeHtml(ev.title)}" style="width:100%;height:100%;object-fit:cover;">
                          ` : `
                            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:var(--accent-blue);">
                              <div style="font-size:26px;">📄</div>
                              <div style="font-size:9px;margin-top:2px;font-weight:700;">PDF Certificate</div>
                            </div>
                          `}
                        </div>
                        <div style="font-size:11px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(ev.title)}">
                          ${escapeHtml(ev.title)}
                        </div>
                        <div style="font-size:10px;color:var(--text-muted);display:flex;justify-content:space-between;align-items:center;">
                          <span>👷 ${escapeHtml(ev.uploaderName || 'Staff')}</span>
                          <button class="btn btn-secondary btn-sm cs-btn-change-evidence-photo" data-stage-id="${s.stageId}" data-evidence-id="${ev.id}" style="padding:2px 6px;font-size:10px;line-height:1;" title="Replace photo/document for this evidence">
                            📷 Replace
                          </button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Attach Event Handlers for Inline Accordions, Photo Replacement, and Proofs Upload
 */
export function setupConstructionStagesHandlers(container, project, onRefresh) {
  if (!container || !project) return;

  // Toggle Inline Proofs Drawer on Stage Row / Arrow Click
  container.querySelectorAll('.cs-stage-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.cs-btn-upload-stage') || e.target.closest('.cs-btn-change-evidence-photo')) return;

      const stageId = row.dataset.stageId;
      const drawer = container.querySelector(`#cs-drawer-${stageId}`);
      const arrow = container.querySelector(`#cs-arrow-${stageId}`);

      if (drawer) {
        const isHidden = drawer.style.display === 'none';
        drawer.style.display = isHidden ? 'block' : 'none';
        if (arrow) {
          arrow.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
        }
      }
    });
  });

  // Handle Thumbnail clicks for lightbox/PDF preview
  container.querySelectorAll('.cs-ev-thumb').forEach(thumb => {
    thumb.addEventListener('click', (e) => {
      e.stopPropagation();
      const url = thumb.dataset.url;
      const title = thumb.dataset.title;
      const type = thumb.dataset.type;

      if (type === 'PDF' || (url && url.startsWith('data:application/pdf'))) {
        const pdfWin = window.open();
        if (pdfWin) pdfWin.document.write(`<iframe src="${url}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
      } else {
        const lightOverlay = document.createElement('div');
        lightOverlay.className = 'modal-backdrop active';
        lightOverlay.innerHTML = `
          <div class="modal" style="max-width:800px;width:90vw;padding:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h4 style="margin:0;font-size:14px;font-weight:700;color:var(--text-primary);">${escapeHtml(title)}</h4>
              <button class="modal-close" onclick="this.closest('.modal-backdrop').remove()">✕</button>
            </div>
            <div style="max-height:70vh;overflow:hidden;display:flex;align-items:center;justify-content:center;background:var(--bg-input);border-radius:var(--radius-md);">
              <img src="${url}" alt="${escapeHtml(title)}" style="max-width:100%;max-height:65vh;object-fit:contain;">
            </div>
          </div>
        `;
        document.body.appendChild(lightOverlay);
      }
    });
  });

  // Handle Replace Photo Button on Evidence Items
  container.querySelectorAll('.cs-btn-change-evidence-photo').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const stageId = btn.dataset.stageId;
      const evidenceId = btn.dataset.evidenceId;

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*,.pdf';
      fileInput.onchange = async () => {
        if (!fileInput.files || !fileInput.files[0]) return;
        const file = fileInput.files[0];
        const dataUrl = await readFileAsDataURL(file);

        const stages = project.constructionStages || [];
        const stageObj = stages.find(s => s.stageId === stageId);
        if (stageObj && stageObj.evidence) {
          const evItem = stageObj.evidence.find(ev => ev.id === evidenceId);
          if (evItem) {
            evItem.fileDataUrl = dataUrl;
            evItem.fileName = file.name;
            evItem.fileSize = formatFileSize(file.size);
            evItem.type = file.type.startsWith('image/') ? 'IMAGE' : 'PDF';

            const user = getCurrentUser() || { id: 'usr_staff', name: 'Site Staff', role: 'SITE_SUPERVISOR' };
            evItem.uploaderName = user.name;
            evItem.date = new Date().toISOString().split('T')[0];

            await putRecord('projects', project);
            await recordAudit(AUDIT_ACTIONS.DOCUMENT_UPLOADED, { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' }, evItem.id, 'PROOF_REPLACED', { stageName: stageId, fileName: file.name });

            showToast(`Replaced photo for "${evItem.title}" successfully!`, 'success');
            if (onRefresh) onRefresh(stageId);
          }
        }
      };
      fileInput.click();
    });
  });

  // Handle Upload Buttons
  container.querySelectorAll('.cs-btn-upload-stage').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const stageId = btn.dataset.stageId;
      openUploadStageEvidenceModal(project, stageId, onRefresh);
    });
  });
}

/**
 * Upload Stage Evidence Action Modal
 */
export function openUploadStageEvidenceModal(project, defaultStageId = 'P1', onSuccess) {
  const user = getCurrentUser() || { id: 'usr_sarika', name: 'Sarika', role: 'SITE_SUPERVISOR' };

  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'modal-backdrop active';
  modalOverlay.innerHTML = `
    <div class="modal" style="max-width:520px;">
      <div class="modal-header">
        <h3 class="modal-title">📷 Upload Construction Stage Evidence</h3>
        <button class="modal-close" id="cs-btn-close-upload-modal">✕</button>
      </div>
      <form id="cs-upload-evidence-form">
        <div style="display:flex;flex-direction:column;gap:14px;padding:20px;">
          <div>
            <label class="form-label">Target Stage *</label>
            <select id="cs-upload-stage-id" class="form-input" required>
              ${(project.constructionStages || []).map(s => `
                <option value="${s.stageId}" ${s.stageId === defaultStageId ? 'selected' : ''}>
                  ${s.stageId} — ${s.name} (${s.progress}%)
                </option>
              `).join('')}
            </select>
          </div>

          <div>
            <label class="form-label">Evidence Title / Description *</label>
            <input type="text" id="cs-upload-title" class="form-input" placeholder="e.g. Soil Compaction Test Certificate" required>
          </div>

          <div>
            <label class="form-label">Document Type *</label>
            <select id="cs-upload-type" class="form-input" required>
              <option value="IMAGE">📷 Site Photo / Image Proof</option>
              <option value="PDF">📄 PDF Certificate / Geotechnical Test</option>
            </select>
          </div>

          <div>
            <label class="form-label">Select Evidence File *</label>
            <input type="file" id="cs-upload-file" class="form-input" accept="image/*,.pdf" required>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-ghost" id="cs-btn-cancel-upload">Cancel</button>
          <button type="submit" class="btn btn-primary" id="cs-btn-submit-upload">Upload Evidence →</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modalOverlay);

  const closeModal = () => modalOverlay.remove();
  modalOverlay.querySelector('#cs-btn-close-upload-modal').addEventListener('click', closeModal);
  modalOverlay.querySelector('#cs-btn-cancel-upload').addEventListener('click', closeModal);

  const form = modalOverlay.querySelector('#cs-upload-evidence-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const stageId = modalOverlay.querySelector('#cs-upload-stage-id').value;
    const title = modalOverlay.querySelector('#cs-upload-title').value;
    const type = modalOverlay.querySelector('#cs-upload-type').value;
    const fileInput = modalOverlay.querySelector('#cs-upload-file');

    if (!fileInput.files || !fileInput.files[0]) {
      showToast('Please select a file to upload.', 'warning');
      return;
    }

    const file = fileInput.files[0];
    const dataUrl = await readFileAsDataURL(file);

    const newEvidence = {
      id: 'ev_' + Date.now(),
      title,
      type,
      fileName: file.name,
      fileSize: formatFileSize(file.size),
      fileDataUrl: dataUrl,
      uploadedBy: user.id,
      uploaderName: user.name,
      uploaderRole: user.role,
      date: new Date().toISOString().split('T')[0]
    };

    // Update project object
    const stages = project.constructionStages || [];
    const targetStage = stages.find(s => s.stageId === stageId);
    if (targetStage) {
      if (!targetStage.evidence) targetStage.evidence = [];
      targetStage.evidence.push(newEvidence);
      targetStage.verifier = `${user.name} (${user.role || 'Staff'})`;
      targetStage.verifiedAt = new Date().toISOString();
    }

    await putRecord('projects', project);
    await recordAudit(AUDIT_ACTIONS.DOCUMENT_UPLOADED, { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' }, newEvidence.id, 'PROOF', { stageName: stageId, fileName: file.name });

    showToast(`Uploaded evidence for stage ${stageId}!`, 'success');
    closeModal();
    if (onSuccess) onSuccess(stageId);
  });
}
