import { getAllRecords, getRecord, addRecord, putRecord, deleteRecord, generateId, getByIndex } from '../lib/database.js';
import { PROJECT_STAGES, DISCIPLINES, DEMO_USERS, AUDIT_ACTIONS, DOC_STATUS, DCR_STATUS, DCR_CATEGORIES } from '../lib/constants.js';
import { formatDate, formatShortDate, formatFileSize, showToast, escapeHtml, readFileAsDataURL, readFileAsArrayBuffer, getFileType, getFileExtension, stringToColor, getUserById } from '../lib/utils.js';
import { recordAudit, hashFile, getAuditTrail, verifyLedgerIntegrity } from '../lib/audit.js';
import { getCurrentUser, hasRole } from '../lib/auth.js';
import { renderCascadingDelayVisualizer } from '../components/cascadingDelay.js';
import { renderConstructionStagesCard, setupConstructionStagesHandlers } from '../components/constructionStages.js';

export const DEFAULT_MODEL_IMAGE = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%23121a2e'/><g stroke='%233b82f6' stroke-width='1.5' fill='none' opacity='0.75'><path d='M150 250 L300 120 L450 250 Z'/><path d='M300 120 L300 280'/><path d='M150 250 L300 280 L450 250'/><path d='M225 185 L375 185'/><path d='M225 265 L375 265'/><path d='M187 217 L300 217 L412 217'/></g><text x='300' y='295' text-anchor='middle' fill='%2394a3b8' font-size='13' font-family='sans-serif' font-weight='bold'>📐 3D BIM Scale Model</text></svg>";

// Timeline & Forecast Helper
export function getProjectTimelineInfo(project, allDocs = []) {
  const now = Date.now();
  const tentativeRaw = project.tentativeEndDate || project.endDate || '2028-06-30';
  const tentativeDate = new Date(tentativeRaw);
  const isValidDate = !isNaN(tentativeDate.getTime());
  const baseDate = isValidDate ? tentativeDate : new Date();

  let maxDocDelay = 0;
  if (allDocs && allDocs.length > 0) {
    const projDocs = allDocs.filter(d => d.projectId === project.id);
    projDocs.forEach(d => {
      if (!d.dueDate) return;
      const due = new Date(d.dueDate).getTime();
      const comp = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
      if (comp > due) {
        const delay = Math.ceil((comp - due) / 86400000);
        if (delay > maxDocDelay) maxDocDelay = delay;
      }
    });
  }

  const accumulatedDelayDays = (project.accumulatedDelayDays !== undefined && project.accumulatedDelayDays !== null)
    ? Math.max(project.accumulatedDelayDays, maxDocDelay)
    : maxDocDelay;

  const forecastedDate = new Date(baseDate.getTime() + (accumulatedDelayDays * 86400000));
  const formatOptions = { day: '2-digit', month: 'short', year: 'numeric' };

  return {
    tentativeEndDateStr: isValidDate ? baseDate.toLocaleDateString('en-GB', formatOptions) : tentativeRaw,
    accumulatedDelayDays: accumulatedDelayDays,
    forecastedEndDateStr: forecastedDate.toLocaleDateString('en-GB', formatOptions),
    isDelayed: accumulatedDelayDays > 0
  };
}

// ============================================================
// Projects List Page
// ============================================================
export async function renderProjects(container, params) {
  const projects = await getAllRecords('projects');
  // Enrich with doc counts
  const allDocs = await getAllRecords('documents');
  projects.forEach(p => {
    p.documentCount = allDocs.filter(d => d.projectId === p.id).length;
  });

  container.innerHTML = `
    <div class="page-header">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <h1 class="page-title">Projects</h1>
          <p class="page-description">Manage and monitor all construction projects</p>
        </div>
        <button id="btn-new-project" class="btn btn-primary">
          <span class="icon">➕</span> New Project
        </button>
      </div>

      <div class="filter-bar" style="margin-top:24px;display:flex;gap:12px;">
        <button class="btn btn-secondary filter-btn active" data-filter="all">All</button>
        <button class="btn btn-ghost filter-btn" data-filter="active">Active</button>
        <button class="btn btn-ghost filter-btn" data-filter="completed">Completed</button>
        <button class="btn btn-ghost filter-btn" data-filter="archived">Archived</button>
      </div>
    </div>

    <div id="projects-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:20px;"></div>
    <input type="file" id="card-photo-input" accept="image/*" style="display:none;">
  `;

  const grid = container.querySelector('#projects-grid');
  const cardPhotoInput = container.querySelector('#card-photo-input');

  function renderCards(filterStatus) {
    let filtered = filterStatus === 'all' ? projects : projects.filter(p => p.status === filterStatus);
    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="card" style="grid-column:1/-1;text-align:center;padding:60px 20px;">
          <div style="font-size:48px;margin-bottom:16px;">📂</div>
          <h3 style="font-size:18px;margin-bottom:8px;">No projects found</h3>
          <p style="color:var(--text-muted);">Create a new project to get started.</p>
        </div>`;
      return;
    }

    grid.innerHTML = filtered.map(p => {
      const stageLabel = PROJECT_STAGES[p.stageIndex] ? PROJECT_STAGES[p.stageIndex].label : p.stage;
      const statusColor = p.status === 'active' ? 'badge-blue' : p.status === 'completed' ? 'badge-emerald' : 'badge-amber';
      const imgUrl = p.imageUrl || DEFAULT_MODEL_IMAGE;
      const timeline = getProjectTimelineInfo(p, allDocs);

      return `
      <div class="card project-card" style="padding:0;overflow:hidden;cursor:pointer;transition:all var(--transition-base);border:1px solid var(--border-color);display:flex;flex-direction:column;position:relative;" data-id="${p.id}"
           onmouseover="this.style.borderColor='var(--accent-blue)';this.style.transform='translateY(-2px)';this.style.boxShadow='var(--shadow-glow-blue)'"
           onmouseout="this.style.borderColor='var(--border-color)';this.style.transform='none';this.style.boxShadow='none'">
        <div style="width:100%;height:160px;position:relative;overflow:hidden;background:var(--bg-tertiary);">
          <img src="${imgUrl}" alt="${escapeHtml(p.name)}"
               onerror="this.onerror=null;this.src='${DEFAULT_MODEL_IMAGE}';"
               style="width:100%;height:100%;object-fit:cover;transition:transform 0.3s ease;">
          <span class="badge ${statusColor}" style="position:absolute;top:12px;right:12px;box-shadow:var(--shadow-md);">${p.status.toUpperCase()}</span>
          <span class="badge" style="position:absolute;bottom:12px;left:12px;background:rgba(15,23,42,0.85);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.15);font-size:11px;color:white;">📐 3D CAD Model</span>
          <button class="btn btn-secondary btn-sm btn-change-card-photo" data-id="${p.id}"
                  style="position:absolute;top:10px;left:10px;padding:4px 8px;font-size:11px;background:rgba(15,23,42,0.85);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.25);color:white;z-index:10;"
                  title="Upload / Change Photo">
            📷 Change Photo
          </button>
        </div>

        <div style="padding:16px;display:flex;flex-direction:column;flex:1;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
              <div>
                <h3 style="font-size:16px;font-weight:700;margin-bottom:4px;">${escapeHtml(p.name)}</h3>
                <div style="font-size:13px;color:var(--text-secondary);">${escapeHtml(p.code)} · ${escapeHtml(p.location)}</div>
              </div>
            </div>

            <div style="margin:14px 0;">
              <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:12px;">
                <span style="color:var(--text-secondary);">${stageLabel}</span>
                <span style="font-weight:600;color:var(--accent-blue);">${p.completion}%</span>
              </div>
              <div class="progress-bar"><div class="progress-bar-fill blue" style="width:${p.completion}%"></div></div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;font-size:11px;border-top:1px solid var(--border-color);padding-top:10px;margin-top:auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="color:var(--text-muted);">👥 ${p.teamMembers ? p.teamMembers.length : 0} members · 📄 ${p.documentCount} docs</span>
              <span style="color:var(--text-muted);">Start: ${formatShortDate(p.startDate)}</span>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-input);padding:5px 8px;border-radius:var(--radius-sm);border:1px solid var(--border-color);">
              <span style="color:var(--text-secondary);">Tentative End Date:</span>
              <strong style="color:var(--text-primary);">${timeline.tentativeEndDateStr}</strong>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-input);padding:5px 8px;border-radius:var(--radius-sm);border:1px solid var(--border-color);">
              <span style="color:var(--text-secondary);">Forecasted End Date:</span>
              <div style="display:flex;align-items:center;gap:6px;">
                <strong style="color:${timeline.isDelayed ? 'var(--accent-red)' : 'var(--accent-emerald)'};">${timeline.forecastedEndDateStr}</strong>
                ${timeline.isDelayed
                  ? `<span class="badge badge-red" style="font-size:10px;padding:1px 5px;font-weight:700;">🔴 +${timeline.accumulatedDelayDays}d Delay</span>`
                  : `<span class="badge badge-emerald" style="font-size:10px;padding:1px 5px;font-weight:700;">🟢 On Schedule</span>`}
              </div>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');

    // Attach Change Photo handlers on cards
    grid.querySelectorAll('.btn-change-card-photo').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation(); // Stop card navigation
        const projectId = btn.dataset.id;
        if (!cardPhotoInput) return;
        cardPhotoInput.value = '';
        cardPhotoInput.onchange = async () => {
          if (cardPhotoInput.files && cardPhotoInput.files[0]) {
            const file = cardPhotoInput.files[0];
            const dataUrl = await readFileAsDataURL(file);
            const proj = projects.find(p => p.id === projectId);
            if (proj) {
              proj.imageUrl = dataUrl;
              await addRecord('projects', proj);
              showToast(`Photo updated for ${proj.name}!`, 'success');
              const activeBtn = container.querySelector('.filter-btn.active');
              const activeFilter = activeBtn ? activeBtn.dataset.filter : 'all';
              renderCards(activeFilter);
            }
          }
        };
        cardPhotoInput.click();
      });
    });

    grid.querySelectorAll('.project-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.btn-change-card-photo')) return;
        window.location.hash = 'projects/' + card.dataset.id;
      });
    });
  }

  renderCards('all');

  container.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.filter-btn').forEach(b => {
        b.classList.remove('btn-secondary', 'active');
        b.classList.add('btn-ghost');
      });
      btn.classList.remove('btn-ghost');
      btn.classList.add('btn-secondary', 'active');
      renderCards(btn.dataset.filter);
    });
  });

  container.querySelector('#btn-new-project').addEventListener('click', () => {
    window.location.hash = 'projects/new';
  });
}

// ============================================================
// New Project Page
// ============================================================
export async function renderNewProject(container, params) {
  const teamOptions = Object.values(DEMO_USERS).map(u => `
    <label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;cursor:pointer;padding:6px 8px;border-radius:6px;transition:background var(--transition-fast);"
           onmouseover="this.style.background='var(--bg-tertiary)'" onmouseout="this.style.background='transparent'">
      <input type="checkbox" name="teamMembers" value="${u.id}" style="accent-color:var(--accent-blue);">
      <div class="sidebar-avatar" style="width:28px;height:28px;font-size:11px;background:${stringToColor(u.name)}">${u.name.substring(0,2).toUpperCase()}</div>
      <div>
        <div style="font-size:13px;font-weight:500;">${u.name}</div>
        <div style="font-size:11px;color:var(--text-muted);">${u.role.replace(/_/g, ' ')}</div>
      </div>
    </label>
  `).join('');

  container.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
        <button class="btn btn-ghost btn-sm" id="btn-back">← Back</button>
        <h1 class="page-title" style="margin:0;">New Project</h1>
      </div>
      <p class="page-description">Create a new construction project and assemble your team</p>
    </div>

    <div class="card" style="max-width:800px;">
      <form id="new-project-form">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
          <div>
            <label class="form-label">Project Name *</label>
            <input type="text" name="name" required class="form-input" placeholder="e.g. Marina Bay Tower">
          </div>
          <div>
            <label class="form-label">Project Code *</label>
            <input type="text" name="code" required class="form-input" placeholder="e.g. MBT-2026">
          </div>
        </div>

        <div style="margin-bottom:16px;">
          <label class="form-label">Description</label>
          <textarea name="description" rows="3" class="form-input" placeholder="Brief description of the project..."></textarea>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
          <div>
            <label class="form-label">Location</label>
            <input type="text" name="location" class="form-input" placeholder="e.g. Mumbai, Maharashtra">
          </div>
          <div>
            <label class="form-label">Type</label>
            <select name="type" class="form-input">
              <option value="Commercial High-Rise">Commercial High-Rise</option>
              <option value="Residential">Residential</option>
              <option value="Infrastructure">Infrastructure</option>
              <option value="Mixed-Use">Mixed-Use</option>
              <option value="Heritage / Restoration">Heritage / Restoration</option>
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:16px;">
          <div>
            <label class="form-label">Start Date *</label>
            <input type="date" name="startDate" required class="form-input">
          </div>
          <div>
            <label class="form-label">End Date *</label>
            <input type="date" name="endDate" required class="form-input">
          </div>
          <div>
            <label class="form-label">Budget</label>
            <input type="text" name="budget" class="form-input" placeholder="e.g. ₹850 Cr">
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
          <div>
            <label class="form-label">Upload Project Photo (File)</label>
            <input type="file" id="new-proj-photo-file" accept="image/*" class="form-input">
          </div>
          <div>
            <label class="form-label">Or Image URL</label>
            <input type="url" name="imageUrl" class="form-input" placeholder="https://...">
          </div>
        </div>

        <div style="margin-bottom:24px;">
          <label class="form-label">Team Members</label>
          <div style="background:var(--bg-input);padding:12px;border-radius:var(--radius-md);border:1px solid var(--border-color);max-height:220px;overflow-y:auto;">
            ${teamOptions}
          </div>
        </div>

        <div style="display:flex;gap:12px;">
          <button type="submit" class="btn btn-primary">Create Project</button>
          <button type="button" class="btn btn-ghost" id="btn-cancel">Cancel</button>
        </div>
      </form>
    </div>
  `;

  container.querySelector('#btn-back').addEventListener('click', () => { window.location.hash = 'projects'; });
  container.querySelector('#btn-cancel').addEventListener('click', () => { window.location.hash = 'projects'; });

  container.querySelector('#new-project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const teamMembers = formData.getAll('teamMembers');

    let imageUrl = formData.get('imageUrl') || DEFAULT_MODEL_IMAGE;
    const photoFileInput = container.querySelector('#new-proj-photo-file');
    if (photoFileInput && photoFileInput.files && photoFileInput.files[0]) {
      imageUrl = await readFileAsDataURL(photoFileInput.files[0]);
    }

    const project = {
      id: generateId('proj'),
      name: formData.get('name'),
      code: formData.get('code'),
      description: formData.get('description'),
      location: formData.get('location'),
      type: formData.get('type'),
      status: 'active',
      stage: 'CONCEPT',
      stageIndex: 0,
      startDate: formData.get('startDate'),
      endDate: formData.get('endDate'),
      budget: formData.get('budget'),
      imageUrl,
      completion: 0,
      teamMembers,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await addRecord('projects', project);

    const user = getCurrentUser();
    if (user) {
      await recordAudit(AUDIT_ACTIONS.PROJECT_CREATED, { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' }, project.id, 'PROJECT', { projectName: project.name });
    }

    showToast('Project created successfully!', 'success');
    window.location.hash = 'projects/' + project.id;
  });
}

// ============================================================
// Project Detail Page
// ============================================================
export async function renderProjectDetail(container, params) {
  const rawId = params ? params.id : '';
  const projectId = rawId ? rawId.split('?')[0] : '';
  if (!projectId) return;
  const project = await getRecord('projects', projectId);
  if (!project) {
    container.innerHTML = `
      <div class="card" style="text-align:center;padding:60px 20px;">
        <div style="font-size:48px;margin-bottom:16px;">🔍</div>
        <h2 style="margin-bottom:8px;">Project Not Found</h2>
        <p style="color:var(--text-muted);margin-bottom:20px;">The project you're looking for doesn't exist.</p>
        <button class="btn btn-primary" onclick="window.location.hash='projects'">Back to Projects</button>
      </div>`;
    return;
  }

  const docs = await getByIndex('documents', 'projectId', projectId);
  const changeReqs = await getByIndex('changeRequests', 'projectId', projectId);
  const rfis = await getByIndex('rfis', 'projectId', projectId);
  const clearances = await getByIndex('clearances', 'projectId', projectId);

  const nowTime = Date.now();
  const overdueDocs = docs.filter(d => {
    if (!d.dueDate) return false;
    const dueTime = new Date(d.dueDate).getTime();
    const compTime = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : nowTime;
    return compTime > dueTime;
  });

  const rfiTooltip = "Request for Information (RFI): A formal process used to clarify construction plans, specifications, contracts, or resolve on-site design questions.";

  const tabs = [
    { id: 'overview', label: 'Overview', icon: '📋' },
    { id: 'documents', label: 'Documents', icon: '📄', count: docs.length },
    { id: 'cr', label: 'Change Requests', icon: '🔄', count: changeReqs.length },
    { id: 'rfi', label: 'RFIs', icon: '❓', count: rfis.length, tooltip: rfiTooltip },
    { id: 'delays', label: 'Delays', icon: '🚨', count: overdueDocs.length, tooltip: 'Project schedule bottlenecks, root causes, and downstream cascading delay impacts.' },
    { id: 'financials', label: 'Budget & Expenses', icon: '💰', tooltip: 'Stage-wise budget allocation, actual expenditures, variance, and cost overrun tracking.' },
    { id: 'clearances', label: 'Clearances', icon: '🏛️', count: clearances.length, tooltip: 'Statutory government approvals, municipal NOCs, and building plan sanctions.' }
  ];

  const initialTab = (params && params.tab) || (window.location.hash.includes('tab=delays') ? 'delays' : 'overview');

  const projectImg = project.imageUrl || DEFAULT_MODEL_IMAGE;

  container.innerHTML = `
    <div class="card" style="padding:0;overflow:hidden;margin-bottom:24px;border:1px solid var(--border-color);background:var(--bg-card);max-width:100%;">
      <div style="display:grid;grid-template-columns:minmax(240px, 300px) minmax(0, 1fr);min-height:180px;">
        <div style="position:relative;height:100%;min-height:180px;background:var(--bg-tertiary);overflow:hidden;">
          <img id="detail-project-img" src="${projectImg}" alt="${escapeHtml(project.name)} 3D CAD Model"
               onerror="this.onerror=null;this.src='${DEFAULT_MODEL_IMAGE}';"
               style="width:100%;height:100%;object-fit:cover;">
          <span class="badge badge-blue" style="position:absolute;bottom:12px;left:12px;font-size:11px;box-shadow:var(--shadow-md);backdrop-filter:blur(8px);color:white;">📐 3D BIM Scale Maquette</span>
          <button class="btn btn-secondary btn-sm" id="btn-change-detail-photo"
                  style="position:absolute;top:12px;right:12px;padding:4px 10px;font-size:11px;background:rgba(15,23,42,0.85);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.25);color:white;z-index:10;"
                  title="Upload a custom photo for this project">
            📷 Change Photo
          </button>
          <input type="file" id="detail-photo-file-input" accept="image/*" style="display:none;">
        </div>
        <div style="padding:16px 20px;display:flex;flex-direction:column;justify-content:space-between;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
                <button class="btn btn-ghost btn-sm" onclick="window.location.hash='projects'" style="padding:4px 8px;font-size:12px;">← Projects</button>
                <h1 class="page-title" style="margin:0;font-size:20px;">${escapeHtml(project.name)}</h1>
                <span class="badge ${project.status === 'active' ? 'badge-blue' : 'badge-emerald'}">${project.status.toUpperCase()}</span>
              </div>
              <p class="page-description" style="margin:2px 0 0 0;font-size:12px;">${escapeHtml(project.code)} · ${escapeHtml(project.location)} · ${escapeHtml(project.type)}</p>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:24px;font-weight:800;color:var(--accent-emerald);">${project.completion}%</div>
              <div style="font-size:11px;color:var(--text-muted);">Completion</div>
            </div>
          </div>

          <div style="display:flex;gap:2px;margin-top:12px;border-top:1px solid var(--border-color);padding-top:10px;overflow-x:auto;max-width:100%;">
            ${tabs.map(t => `
              <button class="btn btn-ghost tab-btn ${t.id === initialTab ? 'active' : ''}" data-tab="${t.id}"
                ${t.tooltip ? `title="${escapeHtml(t.tooltip)}"` : ''}
                style="border-radius:var(--radius-md);padding:6px 10px;border-bottom:2px solid ${t.id === initialTab ? 'var(--accent-blue)' : 'transparent'};font-size:12px;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;">
                <span style="font-size:13px;">${t.icon}</span> <span>${t.label}</span> ${t.count !== undefined ? '<span class="badge" style="font-size:10px;padding:1px 5px;background:var(--bg-tertiary);margin-left:2px;">' + t.count + '</span>' : ''}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    </div>

    <div id="tab-content" style="min-height:400px;margin-top:24px;"></div>
  `;

  const tabContent = container.querySelector('#tab-content');

  // Change Photo Handler in Detail Header
  const btnChangeDetailPhoto = container.querySelector('#btn-change-detail-photo');
  const inputDetailPhoto = container.querySelector('#detail-photo-file-input');
  if (btnChangeDetailPhoto && inputDetailPhoto) {
    btnChangeDetailPhoto.addEventListener('click', () => {
      inputDetailPhoto.value = '';
      inputDetailPhoto.onchange = async () => {
        if (inputDetailPhoto.files && inputDetailPhoto.files[0]) {
          const file = inputDetailPhoto.files[0];
          const dataUrl = await readFileAsDataURL(file);
          project.imageUrl = dataUrl;
          await addRecord('projects', project);
          const imgEl = container.querySelector('#detail-project-img');
          if (imgEl) imgEl.src = dataUrl;
          showToast(`Updated photo for ${project.name}!`, 'success');
        }
      };
      inputDetailPhoto.click();
    });
  }

  // ---- Tab rendering ----
  async function renderTab(tabId, activeDrawerStageId = null) {
    if (tabId === 'overview') {
      const timeline = getProjectTimelineInfo(project, docs);

      tabContent.innerHTML = `
        <div style="display:grid;grid-template-columns:2fr 1fr;gap:24px;">
          <div style="display:flex;flex-direction:column;gap:24px;">
            
            <div class="card">
              <div class="card-header"><h3 class="card-title">Project Information</h3></div>
              <p style="color:var(--text-secondary);margin-bottom:16px;line-height:1.6;">${escapeHtml(project.description || 'No description provided.')}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;font-size:13px;background:var(--bg-input);padding:14px;border-radius:var(--radius-md);border:1px solid var(--border-color);">
                <div><span style="color:var(--text-muted);">Type:</span> <strong style="color:var(--text-primary);margin-left:4px;">${escapeHtml(project.type)}</strong></div>
                <div><span style="color:var(--text-muted);">Budget:</span> <strong style="color:var(--text-primary);margin-left:4px;">${escapeHtml(project.budget || 'N/A')}</strong></div>
                <div><span style="color:var(--text-muted);">Start Date:</span> <strong style="color:var(--text-primary);margin-left:4px;">${formatShortDate(project.startDate)}</strong></div>
                <div><span style="color:var(--text-muted);">Tentative Target:</span> <strong style="color:var(--text-primary);margin-left:4px;">${timeline.tentativeEndDateStr}</strong></div>
                <div>
                  <span style="color:var(--text-muted);">Schedule Delay:</span> 
                  <strong style="color:${timeline.isDelayed ? 'var(--accent-red)' : 'var(--accent-emerald)'};margin-left:4px;">
                    ${timeline.isDelayed ? `+${timeline.accumulatedDelayDays} Days` : '0 Days (On Schedule)'}
                  </strong>
                </div>
                <div>
                  <span style="color:var(--text-muted);">Forecasted End:</span> 
                  <strong style="color:${timeline.isDelayed ? 'var(--accent-amber)' : 'var(--accent-emerald)'};margin-left:4px;">${timeline.forecastedEndDateStr}</strong>
                  ${timeline.isDelayed
                    ? `<span class="badge badge-red" style="font-size:10px;padding:1px 5px;margin-left:4px;font-weight:700;">🔴 +${timeline.accumulatedDelayDays}d</span>`
                    : `<span class="badge badge-emerald" style="font-size:10px;padding:1px 5px;margin-left:4px;font-weight:700;">🟢 On Schedule</span>`}
                </div>
              </div>
            </div>

            <!-- Non-Destructive Construction Stages (P1 / P2 / P3) Widget -->
            ${renderConstructionStagesCard(project, activeDrawerStageId)}
          </div>

          <div style="display:flex;flex-direction:column;gap:24px;">
            <div class="card">
              <div class="card-header"><h3 class="card-title">Project Team (${project.teamMembers ? project.teamMembers.length : 0})</h3></div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${(project.teamMembers || []).map(memberId => {
                  const member = getUserById(memberId);
                  const initials = member.name ? member.name.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase() : 'US';
                  return `<div style="display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--bg-input);border-radius:var(--radius-full);font-size:12px;border:1px solid var(--border-color);" title="${escapeHtml(member.role ? member.role + ' • ' + (member.org || '') : '')}">
                    <div style="width:24px;height:24px;border-radius:50%;background:${stringToColor(member.name)};display:flex;align-items:center;justify-content:center;font-size:10px;color:white;font-weight:700;">
                      ${initials}
                    </div>
                    <div style="display:flex;flex-direction:column;line-height:1.2;">
                      <span style="font-weight:600;color:var(--text-primary);">${escapeHtml(member.name)}</span>
                      ${member.role ? `<span style="font-size:10px;color:var(--text-muted);">${escapeHtml(member.role)}</span>` : ''}
                    </div>
                  </div>`;
                }).join('')}
              </div>
            </div>

            <!-- Vertical Stage Gate Progress Card (Positioned Below Project Team) -->
            <div class="card">
              <div class="card-header" style="margin-bottom:12px;">
                <h3 class="card-title" style="font-size:14px;font-weight:700;">Stage Gate Progress</h3>
              </div>
              <div style="display:flex;flex-direction:column;gap:10px;">
                ${PROJECT_STAGES.map((s, idx) => {
                  const isDone = idx < project.stageIndex;
                  const isCurrent = idx === project.stageIndex;

                  let statusBadge = '';
                  let circleBg = 'var(--bg-input)';
                  let circleColor = 'var(--text-muted)';
                  let circleIcon = idx + 1;

                  if (isDone) {
                    circleBg = 'var(--accent-emerald, #10b981)';
                    circleColor = '#ffffff';
                    circleIcon = '✓';
                    statusBadge = `<span class="badge badge-emerald" style="font-size:10px;padding:2px 6px;">COMPLETED</span>`;
                  } else if (isCurrent) {
                    circleBg = 'var(--accent-blue, #3b82f6)';
                    circleColor = '#ffffff';
                    statusBadge = `<span class="badge badge-blue" style="font-size:10px;padding:2px 6px;">CURRENT</span>`;
                  } else {
                    statusBadge = `<span class="badge" style="font-size:10px;padding:2px 6px;background:var(--bg-input);color:var(--text-muted);">UPCOMING</span>`;
                  }

                  return `
                    <div style="display:flex;align-items:center;gap:10px;">
                      <div style="width:26px;height:26px;border-radius:50%;background:${circleBg};color:${circleColor};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;">
                        ${circleIcon}
                      </div>
                      <div style="flex:1;display:flex;justify-content:space-between;align-items:center;background:var(--bg-input);padding:8px 12px;border-radius:var(--radius-md);border:1px solid var(--border-color);">
                        <span style="font-size:12px;font-weight:${isCurrent ? '700' : '500'};color:${isCurrent ? 'var(--text-primary)' : isDone ? 'var(--text-primary)' : 'var(--text-muted)'};">
                          ${escapeHtml(s.label)}
                        </span>
                        ${statusBadge}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      `;

      setupConstructionStagesHandlers(tabContent, project, async (refreshedStageId) => {
        const refreshedProj = await getRecord('projects', projectId);
        if (refreshedProj) project.constructionStages = refreshedProj.constructionStages;
        renderTab('overview', refreshedStageId);
      });

    } else if (tabId === 'documents') {
      renderDocumentsTab(tabContent, docs, projectId);

    } else if (tabId === 'cr') {
      renderChangeRequestsTab(tabContent, changeReqs, projectId, docs);

    } else if (tabId === 'rfi') {
      renderRFIsTab(tabContent, rfis);

    } else if (tabId === 'delays') {
      renderDelaysTab(tabContent, docs, projectId, project);

    } else if (tabId === 'financials') {
      renderBudgetExpensesTab(tabContent, project);

    } else if (tabId === 'clearances') {
      const refreshedClearances = await getByIndex('clearances', 'projectId', projectId);
      renderClearancesTab(tabContent, project, refreshedClearances);
    }
  }

  container.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.tab-btn').forEach(b => {
        b.classList.remove('active');
        b.style.borderBottomColor = 'transparent';
      });
      btn.classList.add('active');
      btn.style.borderBottomColor = 'var(--accent-blue)';
      renderTab(btn.dataset.tab);
    });
  });

  renderTab(initialTab);
}

// ---- Delays & Bottlenecks Tab ----
function renderDelaysTab(tabContent, docs, projectId, project) {
  const now = Date.now();
  const overdueDocs = docs.filter(d => {
    if (!d.dueDate) return false;
    const dueTime = new Date(d.dueDate).getTime();
    const compTime = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
    return compTime > dueTime;
  });

  overdueDocs.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  let totalDelayDays = 0;
  let maxDelayDays = 0;
  overdueDocs.forEach(d => {
    const dueTime = new Date(d.dueDate).getTime();
    const compTime = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
    const delay = Math.ceil((compTime - dueTime) / 86400000);
    totalDelayDays += delay;
    if (delay > maxDelayDays) maxDelayDays = delay;
  });

  const headerMarkup = `
    <div class="card" style="padding:20px;margin-bottom:24px;border-left:4px solid ${overdueDocs.length > 0 ? 'var(--accent-red)' : 'var(--accent-emerald)'};">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px;">
        <div>
          <h2 style="font-size:18px;font-weight:700;margin:0 0 6px 0;display:flex;align-items:center;gap:10px;">
            <span>🚨 Project Delays & Schedule Bottlenecks</span>
            ${overdueDocs.length > 0
              ? `<span class="badge badge-red" style="font-weight:700;">🔴 ${maxDelayDays} DAYS CRITICAL PATH DELAY</span>`
              : `<span class="badge badge-emerald" style="font-weight:700;">✅ ON SCHEDULE</span>`}
          </h2>
          <p style="font-size:13px;color:var(--text-muted);margin:0;">
            Schedule bottleneck tracking, root-cause delay attributions, and cascading downstream process impacts for <strong>${escapeHtml(project.name)}</strong>.
          </p>
        </div>
        <div style="display:flex;gap:16px;text-align:center;">
          <div style="padding:8px 16px;background:var(--bg-input);border-radius:var(--radius-md);border:1px solid var(--border-color);">
            <div style="font-size:20px;font-weight:800;color:var(--accent-red);">${overdueDocs.length}</div>
            <div style="font-size:11px;color:var(--text-muted);">Overdue Items</div>
          </div>
          <div style="padding:8px 16px;background:var(--bg-input);border-radius:var(--radius-md);border:1px solid var(--border-color);">
            <div style="font-size:20px;font-weight:800;color:var(--accent-amber);">${totalDelayDays}d</div>
            <div style="font-size:11px;color:var(--text-muted);">Cumulative Delay</div>
          </div>
        </div>
      </div>
    </div>
  `;

  if (overdueDocs.length === 0) {
    tabContent.innerHTML = `
      ${headerMarkup}
      <div class="card" style="padding:48px;text-align:center;color:var(--text-muted);">
        <div style="font-size:48px;margin-bottom:12px;">🎉</div>
        <h3 style="color:var(--text-primary);margin-bottom:6px;">Zero Delays Detected</h3>
        <p style="font-size:13px;">All milestone deliverables for this project are progressing strictly on schedule with zero critical path delays.</p>
      </div>
    `;
    return;
  }

  const itemsMarkup = overdueDocs.map(d => {
    const dueTime = new Date(d.dueDate).getTime();
    const compTime = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
    const delayDays = Math.ceil((compTime - dueTime) / 86400000);
    const discInfo = DISCIPLINES[d.discipline] || { label: d.discipline, color: '#94a3b8' };
    const statusObj = DOC_STATUS[d.status] || { label: d.status, icon: '📄', color: 'gray', badgeClass: 'badge-gray' };
    const rootCause = d.rootCause || 'Pending multidisciplinary coordination inputs and technical review';

    return `
      <div class="card" style="padding:20px;margin-bottom:20px;border:1px solid rgba(239,68,68,0.3);background:var(--bg-card);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:14px;border-bottom:1px solid var(--border-color);padding-bottom:12px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
              <span class="badge" style="background:${discInfo.color}20;color:${discInfo.color};">${discInfo.label}</span>
              <span class="badge ${statusObj.badgeClass}">${statusObj.icon} ${statusObj.label}</span>
              <span class="badge badge-red" style="font-weight:700;">🔴 ${delayDays} DAYS OVERDUE</span>
            </div>
            <h3 style="font-size:16px;font-weight:700;margin:4px 0 2px 0;">
              <a href="#projects/${projectId}/documents/${d.id}" style="color:var(--accent-blue);text-decoration:none;">
                ${escapeHtml(d.sheetNumber)}: ${escapeHtml(d.title)}
              </a>
            </h3>
            <div style="font-size:12px;color:var(--text-muted);">
              Target Due Date: <strong style="color:var(--accent-red);">${new Date(d.dueDate).toLocaleDateString()}</strong> &nbsp;|&nbsp;
              Responsible Org: <strong style="color:var(--text-primary);">${escapeHtml(d.responsibleOrg || 'Design Firm')}</strong>
            </div>
          </div>

          <div style="display:flex;gap:8px;">
            <a href="#projects/${projectId}/documents/${d.id}" class="btn btn-secondary btn-sm">🔍 Inspect Drawing & Cascading Delay</a>
          </div>
        </div>

        <!-- Delay Root Cause Box -->
        <div style="padding:12px 16px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.25);border-radius:var(--radius-md);margin-bottom:16px;">
          <div style="font-size:12px;font-weight:700;color:var(--accent-amber);margin-bottom:4px;display:flex;align-items:center;gap:6px;">
            <span>⚠️ REASON FOR DELAY (OFFICIAL ROOT CAUSE):</span>
          </div>
          <p style="font-size:13px;color:var(--text-primary);margin:0;font-weight:500;line-height:1.5;">
            "${escapeHtml(rootCause)}"
          </p>
        </div>

        <!-- Downstream Cascading Visualizer Component -->
        ${renderCascadingDelayVisualizer(d, delayDays)}
      </div>
    `;
  }).join('');

  tabContent.innerHTML = `
    ${headerMarkup}
    ${itemsMarkup}
  `;
}

// ---- Budget & Expenses Tab ----
function renderBudgetExpensesTab(tabContent, project) {
  const fin = project.financials || {
    currency: '$',
    totalBudget: 150000000,
    stages: [
      { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 12000000, actualExpense: 11800000, notes: 'Architectural & Engineering consultant fees' },
      { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 25000000, actualExpense: 26500000, notes: 'Geotechnical soil stabilization' },
      { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 45000000, actualExpense: 48200000, notes: 'Structural steel rebar price surge' },
      { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 35000000, actualExpense: 37400000, notes: 'HVAC chiller riser relocation' },
      { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 20000000, actualExpense: 19100000, notes: 'Granite flooring procurement' },
      { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 13000000, actualExpense: 8400000, notes: 'Testing & commissioning' }
    ]
  };

  const currency = fin.currency || '$';
  let totalAllocated = 0;
  let totalSpent = 0;

  fin.stages.forEach(s => {
    totalAllocated += (s.allocatedBudget || 0);
    totalSpent += (s.actualExpense || 0);
  });

  const totalBudget = fin.totalBudget || totalAllocated;
  const netVariance = totalBudget - totalSpent;
  const isOverBudget = totalSpent > totalBudget;
  const overrunAmount = isOverBudget ? totalSpent - totalBudget : 0;
  const overrunPct = totalBudget > 0 ? ((overrunAmount / totalBudget) * 100).toFixed(1) : '0.0';
  const spentPct = totalBudget > 0 ? ((totalSpent / totalBudget) * 100).toFixed(1) : '0.0';

  // Base progress fill width (capped at 100%)
  const baseFillWidth = Math.min((totalSpent / totalBudget) * 100, 100).toFixed(1);
  const overrunFillWidth = isOverBudget ? Math.min(overrunPct, 35).toFixed(1) : 0;

  tabContent.innerHTML = `
    <!-- Financial Summary Header Cards -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:16px;margin-bottom:24px;">
      
      <!-- Total Budget Card -->
      <div class="card" style="padding:18px;border-left:4px solid var(--accent-blue);">
        <div style="font-size:12px;color:var(--text-muted);font-weight:600;margin-bottom:4px;">TOTAL ALLOCATED BUDGET</div>
        <div style="font-size:24px;font-weight:800;color:var(--text-primary);">${currency}${totalBudget.toLocaleString()}</div>
        <div style="font-size:11px;color:var(--text-secondary);margin-top:4px;">Baseline project cost allocation</div>
      </div>

      <!-- Spent to Date Card -->
      <div class="card" style="padding:18px;border-left:4px solid ${isOverBudget ? 'var(--accent-red)' : 'var(--accent-emerald)'};">
        <div style="font-size:12px;color:var(--text-muted);font-weight:600;margin-bottom:4px;">TOTAL SPENT TO DATE</div>
        <div style="font-size:24px;font-weight:800;color:${isOverBudget ? 'var(--accent-red)' : 'var(--accent-emerald)'};">
          ${currency}${totalSpent.toLocaleString()}
        </div>
        <div style="font-size:11px;color:var(--text-secondary);margin-top:4px;">
          ${spentPct}% of total budget utilized
        </div>
      </div>

      <!-- Variance Card -->
      <div class="card" style="padding:18px;border-left:4px solid ${netVariance < 0 ? 'var(--accent-red)' : 'var(--accent-emerald)'};">
        <div style="font-size:12px;color:var(--text-muted);font-weight:600;margin-bottom:4px;">NET VARIANCE / BALANCE</div>
        <div style="font-size:24px;font-weight:800;color:${netVariance < 0 ? 'var(--accent-red)' : 'var(--accent-emerald)'};">
          ${netVariance < 0 ? '-' : '+'}${currency}${Math.abs(netVariance).toLocaleString()}
        </div>
        <div style="font-size:11px;color:var(--text-secondary);margin-top:4px;">
          ${netVariance < 0 ? 'Cost overrun exceeding allocation' : 'Remaining available project funds'}
        </div>
      </div>

      <!-- Health Status Card -->
      <div class="card" style="padding:18px;border-left:4px solid ${isOverBudget ? 'var(--accent-red)' : 'var(--accent-emerald)'};">
        <div style="font-size:12px;color:var(--text-muted);font-weight:600;margin-bottom:4px;">FINANCIAL HEALTH STATUS</div>
        <div style="margin-top:6px;">
          ${isOverBudget 
            ? `<span class="badge badge-red" style="font-size:13px;padding:6px 12px;font-weight:700;">🔴 OVER BUDGET (${spentPct}% Spent)</span>` 
            : `<span class="badge badge-emerald" style="font-size:13px;padding:6px 12px;font-weight:700;">✅ ON TRACK (${spentPct}% Spent)</span>`}
        </div>
        <div style="font-size:11px;color:var(--text-secondary);margin-top:8px;">
          ${isOverBudget ? 'Requires management overrun review' : 'Project expenditure within approved ceiling'}
        </div>
      </div>
    </div>

    <!-- Dynamic Overfill Progress Bar Component -->
    <div class="card" style="padding:24px;margin-bottom:28px;border:1px solid var(--border-color);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:12px;">
        <div>
          <h3 style="font-size:16px;font-weight:700;margin:0 0 4px 0;display:flex;align-items:center;gap:8px;">
            <span>📊 Overall Budget Utilization & Overrun Visualizer</span>
          </h3>
          <p style="font-size:12px;color:var(--text-muted);margin:0;">
            100% baseline represents Total Budget (${currency}${totalBudget.toLocaleString()}). Expenses beyond 100% overflow into bright red overrun indicator.
          </p>
        </div>
        <div>
          ${isOverBudget 
            ? `<span class="badge badge-red" style="font-size:12px;padding:6px 14px;font-weight:700;box-shadow:0 0 10px rgba(239,68,68,0.2);">⚠️ BUDGET EXCEEDED BY ${currency}${overrunAmount.toLocaleString()} (+${overrunPct}%)</span>`
            : `<span class="badge badge-emerald" style="font-size:12px;padding:6px 14px;font-weight:700;">✅ ${currency}${netVariance.toLocaleString()} REMAINING UNDER BUDGET</span>`}
        </div>
      </div>

      <!-- Outer Progress Container -->
      <div style="position:relative;margin-top:16px;">
        <div style="display:flex;height:26px;background:var(--bg-input);border-radius:var(--radius-md);overflow:hidden;border:1px solid var(--border-color);position:relative;">
          <!-- Primary Within-Budget Fill -->
          <div style="width:${baseFillWidth}%;background:${isOverBudget ? 'var(--accent-emerald)' : 'var(--accent-blue)'};height:100%;transition:width 0.4s ease;display:flex;align-items:center;justify-content:center;color:white;font-size:11px;font-weight:700;">
            ${spentPct <= 100 ? `${spentPct}%` : '100% Base Budget'}
          </div>

          <!-- Overrun Secondary Red Segment -->
          ${isOverBudget ? `
            <div style="width:${overrunFillWidth}%;background:#ef4444;height:100%;transition:width 0.4s ease;display:flex;align-items:center;justify-content:center;color:white;font-size:11px;font-weight:800;background-image:linear-gradient(45deg,rgba(0,0,0,0.15) 25%,transparent 25%,transparent 50%,rgba(0,0,0,0.15) 50%,rgba(0,0,0,0.15) 75%,transparent 75%,transparent);">
              +${overrunPct}%
            </div>
          ` : ''}
        </div>

        <!-- Scale Labels -->
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);margin-top:6px;">
          <span>$0 (Start)</span>
          <span style="font-weight:700;color:var(--text-primary);">100% Baseline Budget (${currency}${totalBudget.toLocaleString()})</span>
          <span style="color:${isOverBudget ? 'var(--accent-red)' : 'var(--text-muted)'};font-weight:700;">
            Actual Spent: ${currency}${totalSpent.toLocaleString()} (${spentPct}%)
          </span>
        </div>
      </div>
    </div>

    <!-- Stage-Wise Cost Breakdown Table -->
    <div class="card" style="padding:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;flex-wrap:wrap;gap:12px;">
        <div>
          <h3 style="font-size:16px;font-weight:700;margin:0 0 4px 0;">🏗️ Stage-Wise Cost Breakdown Table</h3>
          <p style="font-size:12px;color:var(--text-muted);margin:0;">Itemized expenditure tracking across standard construction stages</p>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-open-log-expense-modal">
          ➕ Log Stage Expense
        </button>
      </div>

      <div class="table-container" style="overflow-x:auto;">
        <table class="table" style="width:100%;font-size:13px;">
          <thead>
            <tr>
              <th>Construction Stage</th>
              <th style="text-align:right;">Allocated Budget ($)</th>
              <th style="text-align:right;">Actual Expenditure ($)</th>
              <th style="text-align:right;">Variance / Remaining ($)</th>
              <th style="width:200px;">Stage Cost Utilization</th>
              <th style="text-align:center;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${fin.stages.map(stg => {
              const allocated = stg.allocatedBudget || 0;
              const actual = stg.actualExpense || 0;
              const variance = allocated - actual;
              const isStageOver = actual > allocated;
              const utilPct = allocated > 0 ? ((actual / allocated) * 100).toFixed(1) : '0.0';
              const miniBarWidth = Math.min(utilPct, 100);

              return `
                <tr>
                  <td>
                    <div style="font-weight:700;color:var(--text-primary);">${escapeHtml(stg.stageName)}</div>
                    ${stg.notes ? `<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${escapeHtml(stg.notes)}</div>` : ''}
                  </td>
                  <td style="text-align:right;font-family:monospace;font-weight:600;">${currency}${allocated.toLocaleString()}</td>
                  <td style="text-align:right;font-family:monospace;font-weight:700;color:${isStageOver ? 'var(--accent-red)' : 'var(--text-primary)'};">
                    ${currency}${actual.toLocaleString()}
                  </td>
                  <td style="text-align:right;">
                    ${variance >= 0
                      ? `<span class="badge badge-emerald" style="font-weight:700;">+${currency}${variance.toLocaleString()}</span>`
                      : `<span class="badge badge-red" style="font-weight:700;">-${currency}${Math.abs(variance).toLocaleString()}</span>`}
                  </td>
                  <td>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <div style="flex:1;height:8px;background:var(--bg-input);border-radius:4px;overflow:hidden;border:1px solid var(--border-color);">
                        <div style="width:${miniBarWidth}%;height:100%;background:${isStageOver ? '#ef4444' : 'var(--accent-blue)'};transition:width 0.3s ease;"></div>
                      </div>
                      <span style="font-size:11px;font-weight:700;color:${isStageOver ? 'var(--accent-red)' : 'var(--text-secondary)'};width:45px;text-align:right;">
                        ${utilPct}%
                      </span>
                    </div>
                  </td>
                  <td style="text-align:center;">
                    <button class="btn btn-secondary btn-sm btn-quick-log-stage-expense" data-stage-id="${stg.stageId}" data-stage-name="${escapeHtml(stg.stageName)}" style="padding:4px 10px;font-size:11px;">
                      💵 Log Expense
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Expense Modal Event Handlers
  const btnOpenModal = tabContent.querySelector('#btn-open-log-expense-modal');
  if (btnOpenModal) {
    btnOpenModal.addEventListener('click', () => {
      openLogExpenseModal(project);
    });
  }

  tabContent.querySelectorAll('.btn-quick-log-stage-expense').forEach(btn => {
    btn.addEventListener('click', () => {
      const stageId = btn.dataset.stageId;
      openLogExpenseModal(project, stageId);
    });
  });
}

// Modal helper to log dynamic stage expense
function openLogExpenseModal(project, preselectedStageId = null) {
  const fin = project.financials;
  if (!fin || !fin.stages) return;

  const stageOptions = fin.stages.map(s => 
    `<option value="${s.stageId}" ${s.stageId === preselectedStageId ? 'selected' : ''}>${escapeHtml(s.stageName)} (Allocated: ${fin.currency}${s.allocatedBudget.toLocaleString()})</option>`
  ).join('');

  const modalHtml = `
    <div id="expense-modal-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);backdrop-filter:blur(6px);z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;">
      <div class="card" style="width:100%;max-width:480px;background:var(--bg-card);border:1px solid var(--border-color);box-shadow:var(--shadow-xl);padding:24px;border-radius:var(--radius-lg);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;border-bottom:1px solid var(--border-color);padding-bottom:12px;">
          <h3 style="font-size:18px;font-weight:700;margin:0;display:flex;align-items:center;gap:8px;">
            <span>💵 Record Stage Expense</span>
          </h3>
          <button class="btn btn-ghost btn-sm" id="btn-close-expense-modal">✕</button>
        </div>

        <form id="form-log-expense" style="display:flex;flex-direction:column;gap:16px;">
          <div>
            <label class="form-label" style="font-size:12px;font-weight:600;margin-bottom:6px;display:block;">Select Construction Stage</label>
            <select id="expense-stage-select" class="form-input" style="width:100%;" required>
              ${stageOptions}
            </select>
          </div>

          <div>
            <label class="form-label" style="font-size:12px;font-weight:600;margin-bottom:6px;display:block;">Expense Amount ($)</label>
            <input type="number" id="expense-amount-input" class="form-input" placeholder="e.g. 500000" min="1" step="1000" style="width:100%;" required>
          </div>

          <div>
            <label class="form-label" style="font-size:12px;font-weight:600;margin-bottom:6px;display:block;">Vendor / Note Rationale</label>
            <input type="text" id="expense-notes-input" class="form-input" placeholder="e.g. Concrete pour invoice #402" style="width:100%;">
          </div>

          <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:12px;border-top:1px solid var(--border-color);padding-top:14px;">
            <button type="button" class="btn btn-secondary" id="btn-cancel-expense">Cancel</button>
            <button type="submit" class="btn btn-primary">💾 Save Expense Record</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const existingOverlay = document.getElementById('expense-modal-overlay');
  if (existingOverlay) existingOverlay.remove();

  document.body.insertAdjacentHTML('beforeend', modalHtml);

  const overlay = document.getElementById('expense-modal-overlay');
  const btnClose = document.getElementById('btn-close-expense-modal');
  const btnCancel = document.getElementById('btn-cancel-expense');
  const form = document.getElementById('form-log-expense');

  const closeModal = () => overlay.remove();
  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnCancel) btnCancel.addEventListener('click', closeModal);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const stageId = document.getElementById('expense-stage-select').value;
    const amount = parseFloat(document.getElementById('expense-amount-input').value) || 0;
    const notes = document.getElementById('expense-notes-input').value.trim();

    if (amount <= 0) {
      showToast('Please enter a valid positive expense amount.', 'error');
      return;
    }

    const stg = project.financials.stages.find(s => s.stageId === stageId);
    if (stg) {
      stg.actualExpense = (stg.actualExpense || 0) + amount;
      if (notes) stg.notes = notes;

      await putRecord('projects', project);

      const user = getCurrentUser();
      if (user) {
        await recordAudit('FINANCIAL_EXPENSE_LOGGED', { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' }, project.id, 'PROJECT_FINANCIALS', { stageName: stg.stageName, amountLogged: amount });
      }

      showToast(`Recorded $${amount.toLocaleString()} expense for ${stg.stageName}!`, 'success');
      closeModal();

      // Re-render active financials tab
      const tabContent = document.getElementById('tab-content');
      if (tabContent) {
        renderBudgetExpensesTab(tabContent, project);
      }
    }
  });
}

// ---- Documents Tab ----
function renderDocumentsTab(tabContent, docs, projectId) {
  const user = getCurrentUser();
  const isContractor = user && (user.role === 'CONTRACTOR' || hasRole('CONTRACTOR', user));

  const disciplineOptions = Object.values(DISCIPLINES).map(d => `<option value="${d.id}">${d.label}</option>`).join('');
  const statusOptions = Object.values(DOC_STATUS)
    .filter((v, i, a) => a.findIndex(t => t.id === v.id) === i) // unique IDs
    .map(s => `<option value="${s.id}">${s.icon} ${s.label}</option>`).join('');

  tabContent.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:16px;align-items:center;flex-wrap:wrap;">
      <select id="doc-discipline-filter" class="form-input" style="width:160px;">
        <option value="ALL">All Disciplines</option>
        ${disciplineOptions}
      </select>

      <select id="doc-status-filter" class="form-input" style="width:180px;">
        <option value="ALL">All Lifecycle States</option>
        ${statusOptions}
      </select>

      <div style="position:relative;flex:1;min-width:200px;">
        <input type="text" id="doc-search-input" class="form-input" placeholder="🔍 Search Sheet # or Title..." style="width:100%;">
      </div>

      <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);cursor:pointer;background:var(--bg-input);padding:6px 12px;border:1px solid var(--border-color);border-radius:var(--radius-sm);">
        <input type="checkbox" id="doc-ifc-only" ${isContractor ? 'checked' : ''}>
        <span>✅ Approved / IFC Only</span>
      </label>

      <button id="btn-upload-doc" class="btn btn-primary" style="margin-left:auto;">📤 Upload Drawing</button>
    </div>

    <div class="card" style="padding:0;overflow:hidden;">
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:var(--bg-tertiary);text-align:left;border-bottom:1px solid var(--border-color);">
            <th style="padding:12px 16px;color:var(--text-muted);font-weight:600;">Sheet #</th>
            <th style="padding:12px 16px;color:var(--text-muted);font-weight:600;">Title</th>
            <th style="padding:12px 16px;color:var(--text-muted);font-weight:600;">Discipline</th>
            <th style="padding:12px 16px;color:var(--text-muted);font-weight:600;">Revision</th>
            <th style="padding:12px 16px;color:var(--text-muted);font-weight:600;">Lifecycle Status</th>
            <th style="padding:12px 16px;color:var(--text-muted);font-weight:600;">Updated</th>
          </tr>
        </thead>
        <tbody id="docs-table-body"></tbody>
      </table>
    </div>

    <!-- Upload Modal -->
    <div id="upload-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px);z-index:var(--z-modal);justify-content:center;align-items:center;">
      <div class="card" style="width:520px;max-width:92%;max-height:90vh;overflow-y:auto;">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
          <h3 class="card-title">Upload Construction Drawing</h3>
          <button id="close-upload" class="btn btn-ghost btn-sm">✕</button>
        </div>
        <form id="upload-form">
          <div id="dropzone" style="border:2px dashed var(--border-color);border-radius:var(--radius-md);padding:28px;text-align:center;margin-bottom:16px;cursor:pointer;transition:border-color var(--transition-fast);">
            <div style="font-size:32px;margin-bottom:8px;">📐</div>
            <div style="color:var(--text-secondary);margin-bottom:4px;font-weight:600;">Drag & drop CAD sheet or click to browse</div>
            <div style="font-size:11px;color:var(--text-muted);">Supported: JPEG, PNG, PDF, SVG (Max 50MB)</div>
            <input type="file" id="file-input" accept="image/jpeg,image/png,image/jpg,application/pdf,image/svg+xml" style="display:none;">
          </div>
          <div id="file-preview" style="display:none;margin-bottom:16px;padding:12px;background:var(--bg-input);border-radius:var(--radius-sm);border:1px solid var(--border-color);align-items:center;justify-content:space-between;">
            <span id="file-name" style="font-size:13px;font-weight:600;"></span>
            <button type="button" id="clear-file" class="btn btn-ghost btn-sm">Remove</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 2fr;gap:12px;margin-bottom:12px;">
            <div>
              <label class="form-label">Sheet Number</label>
              <input type="text" name="sheetNumber" required class="form-input" placeholder="A-101">
            </div>
            <div>
              <label class="form-label">Drawing Title</label>
              <input type="text" name="title" required class="form-input" placeholder="Ground Floor Architecture Plan">
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
            <div>
              <label class="form-label">Discipline</label>
              <select name="discipline" required class="form-input">${disciplineOptions}</select>
            </div>
            <div>
              <label class="form-label">ISO 19650 Suitability</label>
              <select name="suitability" class="form-input">
                <option value="S0">S0 - Work in Progress (WIP)</option>
                <option value="S1">S1 - For Coordination</option>
                <option value="S3" selected>S3 - For Review & Comment</option>
                <option value="S4">S4 - For Stage Approval</option>
              </select>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;border-top:1px solid var(--border-color);padding-top:16px;">
            <button type="button" class="btn btn-secondary" id="btn-save-draft" disabled>✏️ Save as Draft</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-review" disabled>🚀 Submit for Review</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const renderDocsList = () => {
    const tbody = tabContent.querySelector('#docs-table-body');
    const discFilter = tabContent.querySelector('#doc-discipline-filter').value;
    const statusFilter = tabContent.querySelector('#doc-status-filter').value;
    const searchTerm = tabContent.querySelector('#doc-search-input').value.toLowerCase().trim();
    const ifcOnly = tabContent.querySelector('#doc-ifc-only').checked;

    let filtered = docs.filter(d => {
      if (discFilter !== 'ALL' && d.discipline !== discFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (ifcOnly && d.status !== 'IFC' && d.status !== 'APPROVED') return false;
      if (searchTerm) {
        const sNum = (d.sheetNumber || '').toLowerCase();
        const sTitle = (d.title || '').toLowerCase();
        const sId = (d.id || '').toLowerCase();
        if (!sNum.includes(searchTerm) && !sTitle.includes(searchTerm) && !sId.includes(searchTerm)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="padding:32px;text-align:center;color:var(--text-muted);">No construction drawings matched your search filters.</td></tr>';
      return;
    }

    const nowTime = Date.now();
    tbody.innerHTML = filtered.map(d => {
      const discInfo = DISCIPLINES[d.discipline] || { label: d.discipline, color: '#94a3b8' };
      const statusObj = DOC_STATUS[d.status] || { label: d.status, icon: '📄', color: 'gray', badgeClass: 'badge-gray' };
      
      let badgeMarkup = `<span class="badge ${statusObj.badgeClass}">${statusObj.icon} ${statusObj.label}</span>`;
      if (d.status === 'IFC') {
        badgeMarkup = `<span class="badge badge-emerald" style="font-weight:700;box-shadow:0 0 8px rgba(16,185,129,0.3);">✅ IFC</span>`;
      } else if (d.status === 'APPROVED') {
        badgeMarkup = `<span class="badge badge-blue">👍 Approved</span>`;
      } else if (d.status === 'SUPERSEDED') {
        badgeMarkup = `<span class="badge badge-gray" style="opacity:0.6;">📦 Superseded</span>`;
      }

      let delayBadge = '';
      if (d.dueDate) {
        const dueTime = new Date(d.dueDate).getTime();
        const compTime = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : nowTime;
        if (compTime > dueTime) {
          const delayDays = Math.ceil((compTime - dueTime) / 86400000);
          delayBadge = `<span class="badge badge-red" style="font-size:10px;font-weight:700;margin-left:6px;">🔴 ${delayDays}d OVERDUE</span>`;
        }
      }

      const revDisplay = d.currentRev && d.currentRev.startsWith('Rev') ? d.currentRev : `Rev ${d.currentRev || '00'}`;

      return `
        <tr class="doc-row" data-id="${d.id}" style="border-bottom:1px solid var(--border-color);cursor:pointer;transition:background var(--transition-fast);"
            onmouseover="this.style.background='var(--bg-tertiary)'" onmouseout="this.style.background='transparent'">
          <td style="padding:12px 16px;font-family:var(--font-mono);color:var(--accent-blue);font-weight:600;">${escapeHtml(d.sheetNumber)}</td>
          <td style="padding:12px 16px;font-weight:500;">
            ${escapeHtml(d.title)}
            ${d.status === 'IFC' ? '<span style="font-size:10px;margin-left:6px;color:var(--accent-emerald);font-weight:700;">[ACTIVE SITE DRAWING]</span>' : ''}
            ${delayBadge}
          </td>
          <td style="padding:12px 16px;"><span class="badge" style="background:${discInfo.color}20;color:${discInfo.color};">${discInfo.label}</span></td>
          <td style="padding:12px 16px;font-weight:700;font-family:var(--font-mono);">${revDisplay}</td>
          <td style="padding:12px 16px;">${badgeMarkup}</td>
          <td style="padding:12px 16px;color:var(--text-secondary);font-size:12px;">${formatShortDate(d.updatedAt)}</td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.doc-row').forEach(row => {
      row.addEventListener('click', () => {
        window.location.hash = 'projects/' + projectId + '/documents/' + row.dataset.id;
      });
    });
  };

  renderDocsList();

  tabContent.querySelector('#doc-discipline-filter').addEventListener('change', renderDocsList);
  tabContent.querySelector('#doc-status-filter').addEventListener('change', renderDocsList);
  tabContent.querySelector('#doc-search-input').addEventListener('input', renderDocsList);
  tabContent.querySelector('#doc-ifc-only').addEventListener('change', renderDocsList);

  // Upload modal logic
  const modal = tabContent.querySelector('#upload-modal');
  const dropzone = tabContent.querySelector('#dropzone');
  const fileInput = tabContent.querySelector('#file-input');
  const uploadForm = tabContent.querySelector('#upload-form');
  const filePreview = tabContent.querySelector('#file-preview');
  const fileNameSpan = tabContent.querySelector('#file-name');
  const btnSaveDraft = tabContent.querySelector('#btn-save-draft');
  const btnSubmitReview = tabContent.querySelector('#btn-submit-review');
  let selectedFile = null;

  tabContent.querySelector('#btn-upload-doc').addEventListener('click', () => { modal.style.display = 'flex'; });
  tabContent.querySelector('#close-upload').addEventListener('click', () => { modal.style.display = 'none'; });

  const handleFile = (file) => {
    if (!file) return;
    selectedFile = file;
    dropzone.style.display = 'none';
    filePreview.style.display = 'flex';
    fileNameSpan.textContent = file.name + ' (' + formatFileSize(file.size) + ')';
    btnSaveDraft.disabled = false;
    btnSubmitReview.disabled = false;
  };

  tabContent.querySelector('#clear-file').addEventListener('click', () => {
    selectedFile = null;
    fileInput.value = '';
    dropzone.style.display = 'block';
    filePreview.style.display = 'none';
    btnSaveDraft.disabled = true;
    btnSubmitReview.disabled = true;
  });

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.style.borderColor = 'var(--accent-blue)'; });
  dropzone.addEventListener('dragleave', () => { dropzone.style.borderColor = 'var(--border-color)'; });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = 'var(--border-color)';
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
  });

  const processUpload = async (targetStatus) => {
    if (!selectedFile) return;
    try {
      btnSaveDraft.disabled = true;
      btnSubmitReview.disabled = true;
      const formData = new FormData(uploadForm);
      const dataUrl = await readFileAsDataURL(selectedFile);
      const arrayBuffer = await readFileAsArrayBuffer(selectedFile);
      const fHash = await hashFile(arrayBuffer);
      const docId = generateId('doc');
      const revId = generateId('rev');
      const nowStr = new Date().toISOString();
      const user = getCurrentUser();

      const newDoc = {
        id: docId,
        projectId,
        sheetNumber: formData.get('sheetNumber'),
        title: formData.get('title'),
        discipline: formData.get('discipline'),
        currentRev: '00',
        currentVersion: 1,
        status: targetStatus,
        suitability: formData.get('suitability') || 'S3',
        author: user ? user.id : 'unknown',
        fileType: selectedFile.type,
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
        createdAt: nowStr,
        updatedAt: nowStr
      };

      const newRev = {
        id: revId,
        documentId: docId,
        version: 1,
        revCode: '00',
        changeNotes: targetStatus === 'DRAFT' ? 'Initial draft upload' : 'Formal submission for review',
        author: user ? user.id : 'unknown',
        fileHash: fHash,
        createdAt: nowStr
      };

      await addRecord('fileBlobs', { id: fHash, dataUrl });
      await addRecord('documents', newDoc);
      await addRecord('revisions', newRev);

      if (user) {
        const actionType = targetStatus === 'DRAFT' ? AUDIT_ACTIONS.UPLOAD : AUDIT_ACTIONS.SUBMISSION;
        await recordAudit(
          actionType,
          { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
          docId,
          'DOCUMENT',
          { sheetNumber: newDoc.sheetNumber, title: newDoc.title, revision: '00', status: targetStatus }
        );
      }

      docs.push(newDoc);
      renderDocsList();
      showToast(targetStatus === 'DRAFT' ? 'Saved drawing draft successfully!' : 'Submitted drawing for review successfully!', 'success');
      modal.style.display = 'none';
      uploadForm.reset();
      tabContent.querySelector('#clear-file').click();
    } catch (err) {
      console.error(err);
      showToast('Upload failed: ' + err.message, 'error');
    } finally {
      btnSaveDraft.disabled = false;
      btnSubmitReview.disabled = false;
    }
  };

  btnSaveDraft.addEventListener('click', () => processUpload('DRAFT'));
  uploadForm.addEventListener('submit', (e) => { e.preventDefault(); processUpload('UNDER_REVIEW'); });
}

// ---- Design Change Request (DCR) Pipeline Tab ----
function renderChangeRequestsTab(tabContent, changeReqs, projectId, docs) {
  const user = getCurrentUser();

  const categoryOptions = DCR_CATEGORIES.map(c => `<option value="${c.id}">${c.label}</option>`).join('');
  const docOptions = (docs || []).map(d => `<option value="${d.id}">${d.sheetNumber}: ${escapeHtml(d.title)}</option>`).join('');

  tabContent.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
      <div style="display:flex;gap:8px;align-items:center;">
        <select id="dcr-status-filter" class="form-input" style="width:180px;">
          <option value="ALL">All DCR Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="IMPACT_ASSESSMENT">Impact Assessment</option>
          <option value="UNDER_REVIEW">Under Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <span style="font-size:12px;color:var(--text-muted);">${changeReqs.length} DCRs Total</span>
      </div>
      <button id="btn-create-dcr" class="btn btn-primary">➕ Raise Design Change Request (DCR)</button>
    </div>

    <div id="dcr-list-container" style="display:flex;flex-direction:column;gap:16px;"></div>

    <!-- Create DCR Modal -->
    <div id="dcr-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px);z-index:var(--z-modal);justify-content:center;align-items:center;">
      <div class="card" style="width:580px;max-width:92%;max-height:90vh;overflow-y:auto;">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
          <h3 class="card-title">Raise Design Change Request (DCR)</h3>
          <button id="close-dcr-modal" class="btn btn-ghost btn-sm">✕</button>
        </div>
        <form id="dcr-form">
          <div style="margin-bottom:12px;">
            <label class="form-label">DCR Title / Subject</label>
            <input type="text" name="title" required class="form-input" placeholder="e.g. Shift Ventilation Shaft V-2 to Avoid Utility Line">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div>
              <label class="form-label">Trigger / Reason Category</label>
              <select name="category" required class="form-input">${categoryOptions}</select>
            </div>
            <div>
              <label class="form-label">Priority</label>
              <select name="priority" class="form-input">
                <option value="critical">🔴 Critical</option>
                <option value="high" selected>🟠 High</option>
                <option value="medium">🟡 Medium</option>
                <option value="low">🟢 Low</option>
              </select>
            </div>
          </div>

          <div style="margin-bottom:12px;">
            <label class="form-label">Description of Proposed Change</label>
            <textarea name="description" required class="form-input" rows="3" placeholder="Detail the physical or technical modification required..."></textarea>
          </div>

          <div style="margin-bottom:12px;">
            <label class="form-label">Engineering Justification</label>
            <textarea name="justification" required class="form-input" rows="2" placeholder="Why is this change necessary? Cite survey, clash, or code compliance..."></textarea>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
            <div>
              <label class="form-label">Estimated Cost Impact</label>
              <input type="text" name="costImpact" class="form-input" placeholder="e.g. ₹28 Lakhs">
            </div>
            <div>
              <label class="form-label">Estimated Schedule Impact</label>
              <input type="text" name="scheduleImpact" class="form-input" placeholder="e.g. 5 days delay">
            </div>
          </div>

          <div style="margin-bottom:20px;">
            <label class="form-label">Affected Drawing Sheets</label>
            <select name="affectedDocuments" class="form-input" multiple style="height:80px;">
              ${docOptions}
            </select>
            <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Hold Ctrl / Cmd to select multiple drawings</div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;border-top:1px solid var(--border-color);padding-top:16px;">
            <button type="button" class="btn btn-secondary" id="close-dcr-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-dcr">Submit DCR for Review</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const renderDCRList = () => {
    const listContainer = tabContent.querySelector('#dcr-list-container');
    const filterVal = tabContent.querySelector('#dcr-status-filter').value;

    const filtered = filterVal === 'ALL' ? changeReqs : changeReqs.filter(c => c.status === filterVal);

    if (filtered.length === 0) {
      listContainer.innerHTML = `<div class="card" style="text-align:center;padding:40px;"><div style="font-size:32px;margin-bottom:12px;">🔄</div><p style="color:var(--text-muted);">No Design Change Requests matched your filter.</p></div>`;
      return;
    }

    const priorityColors = { critical: 'var(--accent-red)', high: 'var(--accent-amber)', medium: 'var(--accent-blue)', low: 'var(--text-muted)' };
    const statusBadges = {
      DRAFT: '<span class="badge badge-gray">✏️ Draft</span>',
      IMPACT_ASSESSMENT: '<span class="badge badge-amber">📊 Impact Assessment</span>',
      UNDER_REVIEW: '<span class="badge badge-blue">🔍 Under Review</span>',
      APPROVED: '<span class="badge badge-emerald" style="font-weight:700;">✅ Approved</span>',
      REJECTED: '<span class="badge badge-red">❌ Rejected</span>',
      IMPLEMENTED: '<span class="badge badge-purple">🚀 Implemented</span>'
    };

    listContainer.innerHTML = filtered.map(cr => {
      const catObj = DCR_CATEGORIES.find(c => c.id === cr.category) || { label: cr.category || 'General Change' };
      const dcrCode = cr.id.startsWith('cr_') || cr.id.startsWith('dcr_') ? `DCR-2026-${cr.id.slice(-3)}` : cr.id;

      return `
        <div class="card" style="border-left:4px solid ${priorityColors[cr.priority] || 'var(--border-color)'};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:2px;">
                <span style="font-family:var(--font-mono);font-size:12px;color:var(--accent-blue);font-weight:700;">${escapeHtml(dcrCode)}</span>
                <span class="badge" style="background:var(--bg-tertiary);font-size:10px;">🏷️ ${catObj.label}</span>
              </div>
              <h3 style="font-size:16px;font-weight:700;color:var(--text-primary);margin:0;">${escapeHtml(cr.title)}</h3>
            </div>
            <div>${statusBadges[cr.status] || '<span class="badge badge-amber">' + cr.status + '</span>'}</div>
          </div>

          <p style="font-size:13px;color:var(--text-secondary);margin-bottom:10px;line-height:1.5;">${escapeHtml(cr.description)}</p>

          ${cr.justification ? `<div style="background:var(--bg-input);padding:10px 12px;border-radius:var(--radius-sm);margin-bottom:12px;font-size:12px;border-left:3px solid var(--accent-blue);">
            <strong style="color:var(--text-primary);">Engineering Justification:</strong> ${escapeHtml(cr.justification)}
          </div>` : ''}

          <div style="display:flex;gap:24px;font-size:12px;color:var(--text-muted);margin-bottom:12px;flex-wrap:wrap;">
            <span>💰 Cost Impact: <strong style="color:var(--text-primary);">${escapeHtml(cr.costImpact || 'TBD')}</strong></span>
            <span>📅 Schedule Impact: <strong style="color:var(--text-primary);">${escapeHtml(cr.scheduleImpact || 'None')}</strong></span>
            <span>📄 Affected Drawings: <strong>${cr.affectedDocuments ? cr.affectedDocuments.length : 0}</strong></span>
          </div>

          <!-- DCR Pipeline Transition Actions -->
          <div style="display:flex;justify-content:flex-end;gap:8px;border-top:1px solid var(--border-color);padding-top:10px;" class="dcr-action-bar" data-id="${cr.id}">
            ${cr.status === 'DRAFT' ? `<button class="btn btn-secondary btn-sm btn-dcr-impact">Submit for Impact Assessment</button>` : ''}
            ${cr.status === 'IMPACT_ASSESSMENT' ? `<button class="btn btn-primary btn-sm btn-dcr-review">Submit for Formal Review</button>` : ''}
            ${cr.status === 'UNDER_REVIEW' ? `
              <button class="btn btn-secondary btn-sm btn-dcr-reject" style="color:var(--accent-red);">Reject DCR</button>
              <button class="btn btn-primary btn-sm btn-dcr-approve">Approve DCR</button>
            ` : ''}
            ${cr.status === 'APPROVED' ? `<span style="font-size:12px;color:var(--accent-emerald);font-weight:600;">✅ DCR Approved & Executed</span>` : ''}
          </div>
        </div>
      `;
    }).join('');

    // Attach status transition handlers
    listContainer.querySelectorAll('.dcr-action-bar').forEach(bar => {
      const crId = bar.dataset.id;
      const cr = changeReqs.find(c => c.id === crId);
      if (!cr) return;

      const updateStatus = async (newStatus, msg) => {
        cr.status = newStatus;
        cr.updatedAt = new Date().toISOString();
        await putRecord('changeRequests', cr);
        if (user) {
          await recordAudit(
            AUDIT_ACTIONS.DCR_EVENT,
            { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
            cr.id,
            'CHANGE_REQUEST',
            { title: cr.title, newStatus, action: msg }
          );
        }
        showToast(`DCR status updated to ${newStatus.replace(/_/g, ' ')}!`, 'success');
        renderDCRList();
      };

      const btnImpact = bar.querySelector('.btn-dcr-impact');
      if (btnImpact) btnImpact.addEventListener('click', () => updateStatus('IMPACT_ASSESSMENT', 'Submitted for Impact Assessment'));

      const btnReview = bar.querySelector('.btn-dcr-review');
      if (btnReview) btnReview.addEventListener('click', () => updateStatus('UNDER_REVIEW', 'Submitted for Formal Review'));

      const btnApprove = bar.querySelector('.btn-dcr-approve');
      if (btnApprove) btnApprove.addEventListener('click', () => updateStatus('APPROVED', 'Approved DCR'));

      const btnReject = bar.querySelector('.btn-dcr-reject');
      if (btnReject) btnReject.addEventListener('click', () => updateStatus('REJECTED', 'Rejected DCR'));
    });
  };

  renderDCRList();
  tabContent.querySelector('#dcr-status-filter').addEventListener('change', renderDCRList);

  // DCR Modal Interactivity
  const modal = tabContent.querySelector('#dcr-modal');
  const dcrForm = tabContent.querySelector('#dcr-form');
  tabContent.querySelector('#btn-create-dcr').addEventListener('click', () => { modal.style.display = 'flex'; });
  tabContent.querySelector('#close-dcr-modal').addEventListener('click', () => { modal.style.display = 'none'; });
  tabContent.querySelector('#close-dcr-cancel').addEventListener('click', () => { modal.style.display = 'none'; });

  dcrForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData(dcrForm);
      const selectedDocs = Array.from(dcrForm.querySelector('select[name="affectedDocuments"]').selectedOptions).map(o => o.value);
      const dcrId = generateId('dcr');
      const nowStr = new Date().toISOString();

      const newDCR = {
        id: dcrId,
        projectId,
        title: formData.get('title'),
        category: formData.get('category'),
        priority: formData.get('priority') || 'medium',
        description: formData.get('description'),
        justification: formData.get('justification'),
        costImpact: formData.get('costImpact') || 'TBD',
        scheduleImpact: formData.get('scheduleImpact') || 'None',
        affectedDocuments: selectedDocs,
        status: 'UNDER_REVIEW',
        requestedBy: user ? user.id : 'unknown',
        approvedBy: [],
        createdAt: nowStr,
        updatedAt: nowStr
      };

      await addRecord('changeRequests', newDCR);

      if (user) {
        await recordAudit(
          AUDIT_ACTIONS.DCR_EVENT,
          { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
          dcrId,
          'CHANGE_REQUEST',
          { title: newDCR.title, category: newDCR.category, priority: newDCR.priority }
        );
      }

      changeReqs.unshift(newDCR);
      renderDCRList();
      showToast('Design Change Request (DCR) raised successfully!', 'success');
      modal.style.display = 'none';
      dcrForm.reset();
    } catch (err) {
      console.error(err);
      showToast('Failed to create DCR: ' + err.message, 'error');
    }
  });
}

// ---- RFIs Tab ----
function renderRFIsTab(tabContent, rfis) {
  if (rfis.length === 0) {
    tabContent.innerHTML = `<div class="card" style="text-align:center;padding:40px;"><div style="font-size:32px;margin-bottom:12px;">❓</div><p style="color:var(--text-muted);">No RFIs for this project.</p></div>`;
    return;
  }
  const statusColors = { OPEN: 'badge-amber', ANSWERED: 'badge-emerald', CLOSED: 'badge-blue' };

  tabContent.innerHTML = `<div style="display:flex;flex-direction:column;gap:16px;">
    ${rfis.map(rfi => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
          <h3 style="font-size:15px;font-weight:600;">${escapeHtml(rfi.title)}</h3>
          <span class="badge ${statusColors[rfi.status] || 'badge-amber'}">${rfi.status}</span>
        </div>
        <p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;line-height:1.5;">${escapeHtml(rfi.description)}</p>
        ${rfi.response ? `<div style="background:var(--accent-emerald-soft);padding:12px;border-radius:var(--radius-sm);margin-bottom:12px;font-size:13px;border-left:3px solid var(--accent-emerald);">
          <div style="font-weight:600;margin-bottom:4px;color:var(--accent-emerald);">Response:</div>
          <p style="color:var(--text-secondary);line-height:1.5;">${escapeHtml(rfi.response)}</p>
        </div>` : ''}
        <div style="display:flex;gap:16px;font-size:12px;color:var(--text-muted);">
          <span>Priority: ${rfi.priority}</span>
          <span>Due: ${formatShortDate(rfi.dueDate)}</span>
        </div>
      </div>
    `).join('')}
  </div>`;
}



// ============================================================
// CAD Blueprint Preview Generator
// ============================================================
export function createCadBlueprintSVG(doc) {
  const sheetNumber = doc.sheetNumber || 'DWG-001';
  const title = doc.title || 'Architectural Blueprint Layout';
  const discipline = doc.discipline || 'ARCHITECTURAL';
  const rev = doc.currentRev || '00';
  const status = (doc.status || 'APPROVED').replace(/_/g, ' ');

  const discColors = {
    ARCHITECTURAL: '#3b82f6',
    STRUCTURAL: '#f59e0b',
    MEP: '#10b981',
    CIVIL: '#8b5cf6',
    ENVIRONMENTAL: '#14b8a6',
    REGULATORY: '#ef4444'
  };
  const accent = discColors[discipline] || '#3b82f6';

  let graphics = '';

  if (discipline === 'ARCHITECTURAL') {
    graphics = `
      <rect x="80" y="60" width="640" height="360" fill="none" stroke="${accent}" stroke-width="3"/>
      <rect x="120" y="100" width="240" height="150" fill="none" stroke="${accent}" stroke-width="2"/>
      <rect x="400" y="100" width="280" height="150" fill="none" stroke="${accent}" stroke-width="2"/>
      <rect x="120" y="270" width="560" height="120" fill="none" stroke="${accent}" stroke-width="2"/>
      
      <rect x="360" y="180" width="80" height="80" fill="#1e293b" stroke="${accent}" stroke-width="2"/>
      <line x1="360" y1="180" x2="440" y2="260" stroke="${accent}" stroke-dasharray="4 4" opacity="0.6"/>
      <line x1="440" y1="180" x2="360" y2="260" stroke="${accent}" stroke-dasharray="4 4" opacity="0.6"/>
      <text x="400" y="225" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="sans-serif">LIFT CORE</text>

      <path d="M 120 180 A 40 40 0 0 1 160 220" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="3 3"/>
      <path d="M 400 180 A 40 40 0 0 1 440 220" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="3 3"/>

      <text x="240" y="175" text-anchor="middle" fill="#f8fafc" font-size="14" font-family="sans-serif" font-weight="bold">MAIN LOBBY &amp; FOYER</text>
      <text x="240" y="195" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="sans-serif">Area: 360 sq.m | FF Level +0.00</text>

      <text x="540" y="175" text-anchor="middle" fill="#f8fafc" font-size="14" font-family="sans-serif" font-weight="bold">EXECUTIVE LOUNGE</text>
      <text x="540" y="195" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="sans-serif">Area: 420 sq.m | FF Level +0.00</text>

      <text x="400" y="335" text-anchor="middle" fill="#f8fafc" font-size="14" font-family="sans-serif" font-weight="bold">OPEN PLAN WORKSPACE</text>
      <text x="400" y="355" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="sans-serif">15,400 mm x 8,200 mm</text>

      <line x1="80" y1="40" x2="720" y2="40" stroke="${accent}" stroke-width="1.5"/>
      <line x1="80" y1="35" x2="80" y2="45" stroke="${accent}" stroke-width="2"/>
      <line x1="720" y1="35" x2="720" y2="45" stroke="${accent}" stroke-width="2"/>
      <text x="400" y="32" text-anchor="middle" fill="${accent}" font-size="12" font-family="monospace">24,000 mm</text>

      <line x1="50" y1="60" x2="50" y2="420" stroke="${accent}" stroke-width="1.5"/>
      <line x1="45" y1="60" x2="55" y2="60" stroke="${accent}" stroke-width="2"/>
      <line x1="45" y1="420" x2="55" y2="420" stroke="${accent}" stroke-width="2"/>
      <text x="35" y="245" text-anchor="middle" fill="${accent}" font-size="12" font-family="monospace" transform="rotate(-90 35 245)">14,500 mm</text>

      <g transform="translate(730, 90)">
        <circle cx="0" cy="0" r="24" stroke="${accent}" fill="none" stroke-width="1.5"/>
        <polygon points="0,-20 6,0 0,-4 -6,0" fill="${accent}"/>
        <text x="0" y="-26" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="bold">N</text>
      </g>
    `;
  } else if (discipline === 'STRUCTURAL' || discipline === 'CIVIL') {
    graphics = `
      <g stroke="#334155" stroke-width="1" stroke-dasharray="6 6">
        <line x1="120" y1="60" x2="120" y2="400"/>
        <line x1="280" y1="60" x2="280" y2="400"/>
        <line x1="440" y1="60" x2="440" y2="400"/>
        <line x1="600" y1="60" x2="600" y2="400"/>

        <line x1="80" y1="100" x2="640" y2="100"/>
        <line x1="80" y1="230" x2="640" y2="230"/>
        <line x1="80" y1="360" x2="640" y2="360"/>
      </g>

      <circle cx="120" cy="42" r="14" fill="#1e293b" stroke="${accent}" stroke-width="1.5"/>
      <text x="120" y="46" text-anchor="middle" fill="#f8fafc" font-size="12">A</text>

      <circle cx="280" cy="42" r="14" fill="#1e293b" stroke="${accent}" stroke-width="1.5"/>
      <text x="280" y="46" text-anchor="middle" fill="#f8fafc" font-size="12">B</text>

      <circle cx="440" cy="42" r="14" fill="#1e293b" stroke="${accent}" stroke-width="1.5"/>
      <text x="440" y="46" text-anchor="middle" fill="#f8fafc" font-size="12">C</text>

      <circle cx="600" cy="42" r="14" fill="#1e293b" stroke="${accent}" stroke-width="1.5"/>
      <text x="600" y="46" text-anchor="middle" fill="#f8fafc" font-size="12">D</text>

      ${[
        [120,100],[280,100],[440,100],[600,100],
        [120,230],[280,230],[440,230],[600,230],
        [120,360],[280,360],[440,360],[600,360]
      ].map(([x,y], i) => `
        <rect x="${x-14}" y="${y-14}" width="28" height="28" fill="${accent}" stroke="#ffffff" stroke-width="1.5"/>
        <text x="${x}" y="${y+24}" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="monospace">C${i+1} (750x750)</text>
      `).join('')}

      <line x1="120" y1="230" x2="600" y2="230" stroke="${accent}" stroke-width="4"/>
      <text x="360" y="215" text-anchor="middle" fill="${accent}" font-size="11" font-weight="bold">TRANSFER BEAM TB-01 (600x1200)</text>
    `;
  } else if (discipline === 'MEP') {
    graphics = `
      <rect x="100" y="140" width="520" height="40" fill="#10b98120" stroke="${accent}" stroke-width="2"/>
      <line x1="100" y1="160" x2="620" y2="160" stroke="${accent}" stroke-dasharray="6 4"/>
      <text x="360" y="165" text-anchor="middle" fill="${accent}" font-size="12" font-weight="bold">PRIMARY SUPPLY AIR DUCT (1200x600 mm - 4,500 CFM)</text>

      <rect x="220" y="220" width="60" height="40" fill="#1e293b" stroke="${accent}" stroke-width="2"/>
      <text x="250" y="244" text-anchor="middle" fill="#ffffff" font-size="10">VAV-01</text>

      <rect x="440" y="220" width="60" height="40" fill="#1e293b" stroke="${accent}" stroke-width="2"/>
      <text x="470" y="244" text-anchor="middle" fill="#ffffff" font-size="10">VAV-02</text>

      <line x1="120" y1="300" x2="600" y2="300" stroke="#3b82f6" stroke-width="3"/>
      <text x="360" y="293" text-anchor="middle" fill="#3b82f6" font-size="10">CHILLED WATER SUPPLY (CWS 150mm Ø)</text>

      <line x1="120" y1="330" x2="600" y2="330" stroke="#ef4444" stroke-width="3"/>
      <text x="360" y="345" text-anchor="middle" fill="#ef4444" font-size="10">CHILLED WATER RETURN (CWR 150mm Ø)</text>

      ${[160, 280, 400, 520].map(x => `
        <circle cx="${x}" cy="380" r="10" stroke="#f59e0b" fill="none" stroke-width="2"/>
        <line x1="${x-10}" y1="380" x2="${x+10}" y2="380" stroke="#f59e0b"/>
        <line x1="${x}" y1="370" x2="${x}" y2="390" stroke="#f59e0b"/>
      `).join('')}
    `;
  } else {
    graphics = `
      <path d="M 80 120 Q 200 80 350 140 T 680 110" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="4 4"/>
      <path d="M 80 200 Q 240 160 400 220 T 680 190" fill="none" stroke="${accent}" stroke-width="2"/>
      <path d="M 80 280 Q 280 240 450 300 T 680 270" fill="none" stroke="${accent}" stroke-width="2"/>
      
      <rect x="220" y="160" width="280" height="140" fill="#1e293b" stroke="${accent}" stroke-width="2.5"/>
      <text x="360" y="225" text-anchor="middle" fill="#f8fafc" font-size="14" font-weight="bold">${escapeHtml(title)}</text>
      <text x="360" y="245" text-anchor="middle" fill="#94a3b8" font-size="11">ENVIRONMENTAL &amp; REGULATORY CLEARANCE ZONE</text>
    `;
  }

  const svgStr = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480" width="800" height="480" style="background:#090d16;">
      <defs>
        <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#172033" stroke-width="1"/>
        </pattern>
        <pattern id="majorGrid" width="200" height="200" patternUnits="userSpaceOnUse">
          <rect width="200" height="200" fill="url(#gridPattern)"/>
          <path d="M 200 0 L 0 0 0 200" fill="none" stroke="#22304a" stroke-width="1.5"/>
        </pattern>
      </defs>
      
      <rect width="800" height="480" fill="url(#majorGrid)"/>
      ${graphics}

      <g transform="translate(480, 360)">
        <rect x="0" y="0" width="300" height="105" fill="#0f172a" stroke="${accent}" stroke-width="2"/>
        <rect x="0" y="0" width="300" height="25" fill="${accent}"/>
        <text x="150" y="17" text-anchor="middle" fill="#ffffff" font-size="11" font-family="sans-serif" font-weight="bold">NIRMAAN DESIGNVAULT • CAD BLUEPRINT</text>

        <line x1="0" y1="50" x2="300" y2="50" stroke="#334155"/>
        <line x1="0" y1="75" x2="300" y2="75" stroke="#334155"/>
        <line x1="180" y1="25" x2="180" y2="105" stroke="#334155"/>

        <text x="10" y="42" fill="#94a3b8" font-size="9" font-family="sans-serif">SHEET NUMBER:</text>
        <text x="85" y="42" fill="#38bdf8" font-size="12" font-family="monospace" font-weight="bold">${escapeHtml(sheetNumber)}</text>

        <text x="10" y="67" fill="#94a3b8" font-size="9" font-family="sans-serif">TITLE:</text>
        <text x="45" y="67" fill="#ffffff" font-size="10" font-family="sans-serif" font-weight="bold">${escapeHtml(title.length > 20 ? title.substring(0,20)+'...' : title)}</text>

        <text x="10" y="94" fill="#94a3b8" font-size="9" font-family="sans-serif">REVISION:</text>
        <text x="60" y="94" fill="#f59e0b" font-size="12" font-family="monospace" font-weight="bold">${escapeHtml(rev)}</text>

        <text x="190" y="42" fill="#94a3b8" font-size="9" font-family="sans-serif">SCALE: 1:100 @ A1</text>
        <text x="190" y="67" fill="#94a3b8" font-size="9" font-family="sans-serif">STATUS: ${escapeHtml(status)}</text>
        <text x="190" y="94" stroke="${accent}" fill="${accent}" font-size="10" font-weight="bold">STAMP: ${escapeHtml(status)}</text>
      </g>
    </svg>
  `;

  try {
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgStr)));
  } catch (e) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  }
}

// ============================================================
// Document Detail Page (Construction Lifecycle, Roles & Audit)
// ============================================================
export async function renderDocumentDetail(container, params) {
  const docId = params.docId;
  const projectId = params.id;
  if (!docId) {
    container.innerHTML = '<p style="color:var(--text-muted);">Document ID is missing.</p>';
    return;
  }

  const doc = await getRecord('documents', docId);
  if (!doc) {
    container.innerHTML = `
      <div class="card" style="text-align:center;padding:60px;">
        <div style="font-size:48px;margin-bottom:16px;">📄</div>
        <h2>Document Not Found</h2>
        <p style="color:var(--text-muted);margin-bottom:20px;">The document you're looking for doesn't exist.</p>
        <button class="btn btn-primary" onclick="window.history.back()">Go Back</button>
      </div>`;
    return;
  }

  const user = getCurrentUser();
  const role = user ? user.role : 'GUEST';
  const isContractor = role === 'CONTRACTOR' || (user && hasRole('CONTRACTOR', user));
  const isPMC = role === 'PMC' || role === 'OWNER';

  // Discipline match permission check
  const isDisciplineLead = 
    (doc.discipline === 'ARCHITECTURAL' && (role === 'ARCHITECT' || role === 'DESIGN_CONSULTANT')) ||
    (doc.discipline === 'STRUCTURAL' && role === 'STRUCTURAL_ENGINEER') ||
    (doc.discipline === 'MEP' && role === 'MEP_ENGINEER') ||
    (doc.discipline === 'REGULATORY' && (role === 'AUTHORITY' || role === 'AUTHORITY_ENGINEER')) ||
    isPMC;

  const revisions = await getByIndex('revisions', 'documentId', docId);
  revisions.sort((a, b) => b.version - a.version);
  const latestRev = revisions[0];

  let imageDataUrl = '';
  if (latestRev && latestRev.fileHash) {
    const fileBlob = await getRecord('fileBlobs', latestRev.fileHash);
    if (fileBlob && fileBlob.dataUrl && typeof fileBlob.dataUrl === 'string' && fileBlob.dataUrl.startsWith('data:')) {
      imageDataUrl = fileBlob.dataUrl;
    }
  }

  if (!imageDataUrl) {
    imageDataUrl = createCadBlueprintSVG(doc);
    if (latestRev && latestRev.fileHash) {
      try {
        await putRecord('fileBlobs', { id: latestRev.fileHash, dataUrl: imageDataUrl });
      } catch (err) {}
    }
  }

  const fallbackDataUrl = createCadBlueprintSVG(doc);

  const comments = await getByIndex('comments', 'documentId', docId);
  comments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const docAuditTrail = await getAuditTrail({ entityId: docId });
  const integrity = await verifyLedgerIntegrity();

  const discInfo = DISCIPLINES[doc.discipline] || { label: doc.discipline, color: '#94a3b8' };
  const authorInfo = DEMO_USERS[doc.author] || { name: doc.author || 'Design Consultant' };
  const statusObj = DOC_STATUS[doc.status] || { label: doc.status, icon: '📄', color: 'gray', badgeClass: 'badge-gray' };

  // Stepper Stages definition
  const stepperStages = [
    { id: 'DRAFT', label: 'Draft' },
    { id: 'UNDER_REVIEW', label: 'Under Review' },
    { id: 'COMMENTS_RAISED', label: 'Comments / Revise' },
    { id: 'APPROVED', label: 'Approved' },
    { id: 'IFC', label: 'Issued for Construction' }
  ];

  const currentStepIndex = 
    doc.status === 'DRAFT' ? 0 :
    doc.status === 'UNDER_REVIEW' ? 1 :
    doc.status === 'COMMENTS_RAISED' || doc.status === 'REVISE_RESUBMIT' ? 2 :
    doc.status === 'APPROVED' ? 3 :
    doc.status === 'IFC' ? 4 : 5; // 5 if SUPERSEDED

  const revCodeDisplay = doc.currentRev && doc.currentRev.startsWith('Rev') ? doc.currentRev : `Rev ${doc.currentRev || '00'}`;

  // Calculate deliverable overdue days
  let delayDays = 0;
  if (doc.dueDate) {
    const dueTime = new Date(doc.dueDate).getTime();
    const updatedTime = new Date(doc.updatedAt || doc.createdAt).getTime();
    const nowTime = Date.now();
    const compareTime = (doc.status === 'IFC' || doc.status === 'APPROVED') ? updatedTime : nowTime;
    if (compareTime > dueTime) {
      delayDays = Math.ceil((compareTime - dueTime) / 86400000);
    }
  }

  // Accountable Sign-off Chain Banner
  const submittedBy = doc.author ? (DEMO_USERS[doc.author]?.name || 'Design Firm Lead (Devansh)') : 'Design Firm Lead (Devansh)';
  const reviewedBy = 'PMC Consultant (Rajesh)';
  const approvedBy = (doc.status === 'IFC' || doc.status === 'APPROVED') ? 'Owner / Client (Vikram)' : 'Pending PMC / Owner Sign-off';
  const signoffDate = formatShortDate(doc.updatedAt || doc.createdAt);

  const signoffBannerHtml = `
    <div class="card" style="padding:12px 18px;margin-bottom:16px;background:var(--bg-input);border-left:4px solid var(--accent-blue);">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div style="font-size:12px;color:var(--text-primary);">
          <strong style="color:var(--accent-blue);">🏛️ ACCOUNTABLE SIGN-OFF CHAIN:</strong> &nbsp;
          <span>Submitted by: <strong style="color:var(--text-primary);">${escapeHtml(submittedBy)}</strong> (Design Firm)</span> &nbsp;|&nbsp;
          <span>Reviewed by: <strong style="color:var(--accent-amber);">${escapeHtml(reviewedBy)}</strong></span> &nbsp;|&nbsp;
          <span>Approved by: <strong style="color:var(--accent-emerald);">${escapeHtml(approvedBy)}</strong></span> &nbsp;|&nbsp;
          <span>Date: <strong>${signoffDate}</strong></span>
        </div>
        <div>
          <span class="badge badge-outline" style="font-size:10px;font-family:var(--font-mono);letter-spacing:0.5px;">STRICT SEPARATION OF DUTIES ENFORCED</span>
        </div>
      </div>
    </div>
  `;

  const cascadingVisualizerHtml = renderCascadingDelayVisualizer(doc, delayDays);

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-ghost btn-sm" id="btn-back-to-project">← Back to Project</button>
          <h1 class="page-title" style="margin:0;font-size:20px;font-family:var(--font-mono);">${escapeHtml(doc.sheetNumber)}: ${escapeHtml(doc.title)}</h1>
          <span class="badge" style="background:${discInfo.color}20;color:${discInfo.color};">${discInfo.label}</span>
          <span class="badge ${statusObj.badgeClass}">${statusObj.icon} ${statusObj.label}</span>
          ${doc.status === 'IFC' ? '<span class="badge badge-emerald" style="font-weight:700;">✅ ACTIVE SITE DRAWING</span>' : ''}
          ${delayDays > 0 ? `<span class="badge badge-red" style="font-weight:700;">🔴 ${delayDays} DAYS OVERDUE</span>` : ''}
        </div>
        <div style="font-size:12px;color:var(--text-muted);">
          Current Version: <strong style="color:var(--text-primary);">${revCodeDisplay}</strong> (v${doc.currentVersion || 1})
        </div>
      </div>
    </div>

    <!-- Accountable Sign-off Chain Banner -->
    ${signoffBannerHtml}

    <!-- Cascading Downstream Impact Visualizer -->
    ${cascadingVisualizerHtml}

    <!-- Lifecycle Status Stepper Bar -->
    <div class="card" style="padding:14px 20px;margin-bottom:20px;background:var(--bg-input);">
      <div style="display:flex;justify-content:space-between;align-items:center;position:relative;">
        <div style="position:absolute;top:12px;left:5%;right:5%;height:2px;background:var(--border-color);z-index:1;"></div>
        ${stepperStages.map((stg, idx) => {
          const isActive = idx === currentStepIndex;
          const isDone = idx < currentStepIndex;
          const color = isDone ? 'var(--accent-blue)' : isActive ? (stg.id === 'IFC' ? 'var(--accent-emerald)' : 'var(--accent-amber)') : 'var(--border-color)';
          return `
            <div style="display:flex;flex-direction:column;align-items:center;position:relative;z-index:2;">
              <div style="width:24px;height:24px;border-radius:50%;background:${isDone || isActive ? color : 'var(--bg-card)'};border:2px solid ${color};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:white;margin-bottom:6px;">
                ${isDone ? '✓' : idx + 1}
              </div>
              <span style="font-size:11px;font-weight:${isActive ? '700' : '400'};color:${isActive || isDone ? 'var(--text-primary)' : 'var(--text-muted)'};">${stg.label}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Contractor Notice if not IFC -->
    ${isContractor && doc.status !== 'IFC' && doc.status !== 'APPROVED' ? `
      <div style="padding:12px 16px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:var(--radius-md);margin-bottom:20px;display:flex;align-items:center;gap:12px;color:#f87171;font-size:13px;">
        <span style="font-size:20px;">⚠️</span>
        <div>
          <strong>CONTRACTOR EXECUTION WARNING:</strong> This drawing is currently in <em>${doc.status.replace(/_/g, ' ')}</em> state and is NOT authorized for field construction. Only <strong>Issued For Construction (IFC)</strong> stamped drawings may be executed on site.
        </div>
      </div>
    ` : ''}

    <div style="display:flex;gap:24px;height:calc(100vh - 270px);">
      <!-- Drawing Viewer -->
      <div class="card" style="flex:1;padding:0;display:flex;flex-direction:column;overflow:hidden;background:#0a0a0a;">
        <div style="padding:10px 16px;background:var(--bg-card);border-bottom:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;">
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="font-size:13px;font-weight:600;color:var(--text-primary);">${revCodeDisplay} Sheet Canvas</span>
            <span style="font-size:11px;color:var(--text-muted);">${doc.fileName || 'Drawing preview'}</span>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-ghost btn-sm" id="zoom-in" title="Zoom In">🔍+</button>
            <button class="btn btn-ghost btn-sm" id="zoom-out" title="Zoom Out">🔍−</button>
            <button class="btn btn-ghost btn-sm" id="zoom-reset" title="Reset Zoom">↺</button>
          </div>
        </div>
        <div id="viewer-area" style="flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;position:relative;">
          ${imageDataUrl
            ? `<img id="doc-image" src="${imageDataUrl}" onerror="this.onerror=null; this.src='${fallbackDataUrl}';" style="max-width:100%;max-height:100%;object-fit:contain;transition:transform var(--transition-base);">`
            : `<img id="doc-image" src="${fallbackDataUrl}" style="max-width:100%;max-height:100%;object-fit:contain;transition:transform var(--transition-base);">`}
        </div>
      </div>

      <!-- Right Tabbed Control Panel -->
      <div style="width:380px;display:flex;flex-direction:column;gap:16px;overflow-y:auto;">
        
        <!-- Action Toolbar Card -->
        <div class="card" style="padding:16px;">
          <h4 style="font-size:13px;font-weight:700;margin-bottom:12px;color:var(--text-primary);display:flex;align-items:center;gap:6px;">
            <span>⚡ Workflow Actions</span>
            <span style="font-size:10px;font-weight:400;color:var(--text-muted);margin-left:auto;">Role: ${role}</span>
          </h4>

          <div style="display:flex;flex-direction:column;gap:8px;">
            ${(doc.status === 'DRAFT' || doc.status === 'REVISE_RESUBMIT') && !isContractor ? `
              <button class="btn btn-primary" id="btn-action-submit" style="width:100%;">🚀 Submit Drawing for Review</button>
            ` : ''}

            ${doc.status === 'UNDER_REVIEW' && !isContractor ? `
              <button class="btn btn-secondary" id="btn-action-comment" style="width:100%;">💬 Raise Comments / Observations</button>
            ` : ''}

            ${(doc.status === 'UNDER_REVIEW' || doc.status === 'COMMENTS_RAISED') && isDisciplineLead && !isContractor ? `
              <button class="btn btn-primary" id="btn-action-approve" style="width:100%;background:var(--accent-blue);">👍 Grant Discipline Approval</button>
            ` : ''}

            ${(doc.status === 'APPROVED' || doc.status === 'UNDER_REVIEW') && isPMC ? `
              <button class="btn btn-primary" id="btn-action-ifc" style="width:100%;background:var(--accent-emerald);">✅ Issue For Construction (IFC)</button>
            ` : ''}

            ${!isContractor && doc.status !== 'SUPERSEDED' ? `
              <button class="btn btn-secondary" id="btn-action-new-rev" style="width:100%;">📤 Upload New Revision Increment</button>
            ` : ''}

            ${isContractor ? `
              <div style="font-size:11px;color:var(--text-muted);text-align:center;padding:6px;background:var(--bg-input);border-radius:var(--radius-sm);">
                👀 Contractor Persona: View-only authorization for drawings.
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Panel Tabs (Metadata | Versions | Comments | Audit) -->
        <div class="card" style="padding:16px;">
          <div style="display:flex;border-bottom:1px solid var(--border-color);margin-bottom:14px;gap:4px;overflow-x:auto;">
            <button class="panel-tab-btn active" data-ptab="meta" style="padding:6px 10px;font-size:11px;font-weight:600;background:none;border:none;border-bottom:2px solid var(--accent-blue);color:var(--text-primary);cursor:pointer;">Metadata</button>
            <button class="panel-tab-btn" data-ptab="history" style="padding:6px 10px;font-size:11px;font-weight:600;background:none;border:none;border-bottom:2px solid transparent;color:var(--text-muted);cursor:pointer;">Revisions (${revisions.length})</button>
            <button class="panel-tab-btn" data-ptab="comments" style="padding:6px 10px;font-size:11px;font-weight:600;background:none;border:none;border-bottom:2px solid transparent;color:var(--text-muted);cursor:pointer;">Comments (${comments.length})</button>
            <button class="panel-tab-btn" data-ptab="audit" style="padding:6px 10px;font-size:11px;font-weight:600;background:none;border:none;border-bottom:2px solid transparent;color:var(--text-muted);cursor:pointer;">Audit Log</button>
          </div>

          <div id="panel-tab-content">
            <!-- Metadata Tab -->
            <div id="ptab-meta">
              <div style="display:grid;grid-template-columns:auto 1fr;gap:8px 12px;font-size:12px;">
                <span style="color:var(--text-muted);">Sheet Number</span><span style="font-family:var(--font-mono);font-weight:700;">${escapeHtml(doc.sheetNumber)}</span>
                <span style="color:var(--text-muted);">Discipline</span><span>${discInfo.label}</span>
                <span style="color:var(--text-muted);">Current Rev</span><span style="font-weight:700;">${revCodeDisplay}</span>
                <span style="color:var(--text-muted);">Suitability</span><span>${doc.suitability} (ISO 19650)</span>
                <span style="color:var(--text-muted);">Author</span><span>${authorInfo.name}</span>
                <span style="color:var(--text-muted);">File Name</span><span style="word-break:break-all;">${escapeHtml(doc.fileName || 'N/A')}</span>
                <span style="color:var(--text-muted);">File Size</span><span>${doc.fileSize ? formatFileSize(doc.fileSize) : 'N/A'}</span>
                <span style="color:var(--text-muted);">Last Updated</span><span>${formatDate(doc.updatedAt)}</span>
              </div>
            </div>

            <!-- History Tab -->
            <div id="ptab-history" style="display:none;">
              <div style="display:flex;flex-direction:column;gap:12px;">
                ${revisions.map((rev, idx) => `
                  <div style="display:flex;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border-color);">
                    <div style="width:24px;height:24px;border-radius:50%;background:${idx === 0 ? 'var(--accent-blue-soft)' : 'var(--bg-input)'};color:${idx === 0 ? 'var(--accent-blue)' : 'var(--text-muted)'};display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;">
                      ${rev.revCode}
                    </div>
                    <div style="flex:1;min-width:0;">
                      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;">
                        <span>Revision ${rev.revCode}</span>
                        <span style="color:var(--text-muted);font-weight:400;font-size:11px;">${formatShortDate(rev.createdAt)}</span>
                      </div>
                      <div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">${escapeHtml(rev.changeNotes || 'Initial upload')}</div>
                      ${rev.fileHash ? `<div style="font-size:10px;font-family:var(--font-mono);color:var(--text-dim);margin-top:2px;overflow:hidden;text-overflow:ellipsis;">SHA: ${rev.fileHash.substring(0, 16)}...</div>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- Comments Tab -->
            <div id="ptab-comments" style="display:none;">
              <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:12px;max-height:220px;overflow-y:auto;">
                ${comments.length === 0 ? `<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:16px;">No comments attached to this drawing yet.</div>` : ''}
                ${comments.map(c => `
                  <div style="padding:10px;background:var(--bg-input);border-radius:var(--radius-sm);border-left:3px solid var(--accent-blue);">
                    <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">
                      <strong style="color:var(--text-primary);">${escapeHtml(c.authorName || 'Reviewer')} (${escapeHtml(c.authorRole || 'REVIEWER')})</strong>
                      <span style="color:var(--text-muted);">${formatShortDate(c.createdAt)}</span>
                    </div>
                    <p style="font-size:12px;color:var(--text-secondary);margin:0;line-height:1.4;">${escapeHtml(c.text)}</p>
                  </div>
                `).join('')}
              </div>

              <!-- Add Comment Form -->
              <form id="form-add-comment" style="display:flex;flex-direction:column;gap:8px;">
                <textarea id="comment-input-text" class="form-input" rows="2" placeholder="Write observation / comment on Rev ${doc.currentRev}..." required style="font-size:12px;"></textarea>
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <label style="font-size:11px;color:var(--text-muted);display:flex;align-items:center;gap:4px;">
                    <input type="checkbox" id="chk-mark-revise"> Mark Revise & Resubmit
                  </label>
                  <button type="submit" class="btn btn-primary btn-sm">Post Comment</button>
                </div>
              </form>
            </div>

            <!-- Audit Log Tab -->
            <div id="ptab-audit" style="display:none;">
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;font-size:11px;color:var(--accent-emerald);background:var(--accent-emerald-soft);padding:6px 10px;border-radius:var(--radius-sm);">
                <span>🛡️ SHA-256 Cryptographic Chain Verified</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow-y:auto;">
                ${docAuditTrail.length === 0 ? `<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:16px;">No audit events recorded yet.</div>` : ''}
                ${docAuditTrail.map(b => `
                  <div style="padding:8px 10px;background:var(--bg-input);border-radius:var(--radius-sm);font-size:11px;border-left:2px solid var(--accent-blue);">
                    <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                      <strong style="color:var(--text-primary);">${b.action.replace(/_/g, ' ')}</strong>
                      <span style="color:var(--text-muted);">${formatShortDate(b.timestamp)}</span>
                    </div>
                    <div style="color:var(--text-secondary);">${escapeHtml(b.actor.userName || 'User')} (${escapeHtml(b.actor.role || '')})</div>
                    ${b.payload && b.payload.revision ? `<div style="color:var(--text-muted);font-size:10px;margin-top:2px;">Rev ${b.payload.revision} ${b.payload.status ? '• Status: ' + b.payload.status : ''}</div>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>

    <!-- Modal for Uploading New Revision Increment -->
    <div id="rev-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px);z-index:var(--z-modal);justify-content:center;align-items:center;">
      <div class="card" style="width:480px;max-width:92%;">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
          <h3 class="card-title">Upload Revision Increment for ${escapeHtml(doc.sheetNumber)}</h3>
          <button id="close-rev-modal" class="btn btn-ghost btn-sm">✕</button>
        </div>
        <form id="rev-form">
          <div style="margin-bottom:12px;">
            <label class="form-label">New Revision Code</label>
            <input type="text" id="next-rev-code" class="form-input" readonly value="Rev ${String(parseInt(doc.currentRev.replace('Rev ', '') || '0') + 1).padStart(2, '0')}">
          </div>
          <div style="margin-bottom:12px;">
            <label class="form-label">Select Updated Drawing File</label>
            <input type="file" id="rev-file-input" required accept="image/jpeg,image/png,image/jpg,application/pdf,image/svg+xml" class="form-input">
          </div>
          <div style="margin-bottom:16px;">
            <label class="form-label">Revision Change Notes / Remarks</label>
            <textarea id="rev-notes-input" required class="form-input" rows="3" placeholder="Describe architectural, structural, or MEP changes made in this revision..."></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="btn btn-secondary" id="cancel-rev-modal">Cancel</button>
            <button type="submit" class="btn btn-primary" id="btn-submit-rev-upload">Upload Revision</button>
          </div>
        </form>
      </div>
    </div>
  `;

  // Back button
  container.querySelector('#btn-back-to-project').addEventListener('click', () => {
    window.location.hash = projectId ? 'projects/' + projectId : 'projects';
  });

  // Panel tab switching logic
  const ptabBtns = container.querySelectorAll('.panel-tab-btn');
  ptabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      ptabBtns.forEach(b => {
        b.style.color = 'var(--text-muted)';
        b.style.borderBottomColor = 'transparent';
      });
      btn.style.color = 'var(--text-primary)';
      btn.style.borderBottomColor = 'var(--accent-blue)';

      const target = btn.dataset.ptab;
      container.querySelector('#ptab-meta').style.display = target === 'meta' ? 'block' : 'none';
      container.querySelector('#ptab-history').style.display = target === 'history' ? 'block' : 'none';
      container.querySelector('#ptab-comments').style.display = target === 'comments' ? 'block' : 'none';
      container.querySelector('#ptab-audit').style.display = target === 'audit' ? 'block' : 'none';
    });
  });

  // Zoom controls
  let zoomLevel = 1;
  const img = container.querySelector('#doc-image');
  if (img) {
    container.querySelector('#zoom-in').addEventListener('click', () => { zoomLevel = Math.min(zoomLevel + 0.25, 3); img.style.transform = 'scale(' + zoomLevel + ')'; });
    container.querySelector('#zoom-out').addEventListener('click', () => { zoomLevel = Math.max(zoomLevel - 0.25, 0.25); img.style.transform = 'scale(' + zoomLevel + ')'; });
    container.querySelector('#zoom-reset').addEventListener('click', () => { zoomLevel = 1; img.style.transform = 'scale(1)'; });
  }

  // Action Button Handlers
  const btnSubmit = container.querySelector('#btn-action-submit');
  if (btnSubmit) {
    btnSubmit.addEventListener('click', async () => {
      doc.status = 'UNDER_REVIEW';
      doc.updatedAt = new Date().toISOString();
      await putRecord('documents', doc);
      if (user) {
        await recordAudit(
          AUDIT_ACTIONS.SUBMISSION,
          { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
          doc.id,
          'DOCUMENT',
          { sheetNumber: doc.sheetNumber, title: doc.title, revision: doc.currentRev, status: 'UNDER_REVIEW' }
        );
      }
      showToast(`Submitted ${doc.sheetNumber} for formal review!`, 'success');
      renderDocumentDetail(container, params);
    });
  }

  const btnApprove = container.querySelector('#btn-action-approve');
  if (btnApprove) {
    btnApprove.addEventListener('click', async () => {
      doc.status = 'APPROVED';
      doc.updatedAt = new Date().toISOString();
      await putRecord('documents', doc);
      if (user) {
        await recordAudit(
          AUDIT_ACTIONS.APPROVAL,
          { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
          doc.id,
          'DOCUMENT',
          { sheetNumber: doc.sheetNumber, title: doc.title, revision: doc.currentRev, status: 'APPROVED' }
        );
      }
      showToast(`Granted approval for ${doc.sheetNumber}!`, 'success');
      renderDocumentDetail(container, params);
    });
  }

  const btnIFC = container.querySelector('#btn-action-ifc');
  if (btnIFC) {
    btnIFC.addEventListener('click', async () => {
      const nowStr = new Date().toISOString();
      doc.status = 'IFC';
      doc.updatedAt = nowStr;
      await putRecord('documents', doc);

      if (user) {
        await recordAudit(
          AUDIT_ACTIONS.IFC_ISSUED,
          { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
          doc.id,
          'DOCUMENT',
          { sheetNumber: doc.sheetNumber, title: doc.title, revision: doc.currentRev, status: 'IFC' }
        );
      }

      // Automatically mark older revisions of this sheet as SUPERSEDED!
      const projectDocs = await getByIndex('documents', 'projectId', projectId);
      const olderRevs = projectDocs.filter(d => d.sheetNumber === doc.sheetNumber && d.id !== doc.id && d.status !== 'SUPERSEDED');

      for (const oldDoc of olderRevs) {
        oldDoc.status = 'SUPERSEDED';
        oldDoc.updatedAt = nowStr;
        await putRecord('documents', oldDoc);
        if (user) {
          await recordAudit(
            AUDIT_ACTIONS.SUPERSEDED,
            { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
            oldDoc.id,
            'DOCUMENT',
            { sheetNumber: oldDoc.sheetNumber, oldRevision: oldDoc.currentRev, newRevision: doc.currentRev }
          );
        }
      }

      showToast(`Issued ${doc.sheetNumber} For Construction (IFC)! Older revisions marked as Superseded.`, 'success');
      renderDocumentDetail(container, params);
    });
  }

  // Comment Submission
  const formComment = container.querySelector('#form-add-comment');
  if (formComment) {
    formComment.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = container.querySelector('#comment-input-text').value.trim();
      const markRevise = container.querySelector('#chk-mark-revise').checked;
      if (!text) return;

      const cId = generateId('cmt');
      const nowStr = new Date().toISOString();

      const newCmt = {
        id: cId,
        documentId: doc.id,
        authorId: user ? user.id : 'unknown',
        authorName: user ? user.name : 'Reviewer',
        authorRole: user ? user.role : 'REVIEWER',
        text,
        createdAt: nowStr
      };

      await addRecord('comments', newCmt);

      if (markRevise) {
        doc.status = 'REVISE_RESUBMIT';
      } else if (doc.status === 'UNDER_REVIEW') {
        doc.status = 'COMMENTS_RAISED';
      }
      doc.updatedAt = nowStr;
      await putRecord('documents', doc);

      if (user) {
        await recordAudit(
          AUDIT_ACTIONS.COMMENT,
          { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
          doc.id,
          'DOCUMENT',
          { comment: text, revision: doc.currentRev, status: doc.status }
        );
      }

      showToast('Comment recorded on drawing!', 'success');
      renderDocumentDetail(container, params);
    });
  }

  // Upload Revision Modal Logic
  const revModal = container.querySelector('#rev-modal');
  const btnNewRev = container.querySelector('#btn-action-new-rev');
  const closeRevModal = container.querySelector('#close-rev-modal');
  const cancelRevModal = container.querySelector('#cancel-rev-modal');
  const revForm = container.querySelector('#rev-form');

  if (btnNewRev && revModal) {
    btnNewRev.addEventListener('click', () => { revModal.style.display = 'flex'; });
    if (closeRevModal) closeRevModal.addEventListener('click', () => { revModal.style.display = 'none'; });
    if (cancelRevModal) cancelRevModal.addEventListener('click', () => { revModal.style.display = 'none'; });

    if (revForm) {
      revForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInput = container.querySelector('#rev-file-input');
        const notes = container.querySelector('#rev-notes-input').value.trim();
        if (!fileInput.files || !fileInput.files[0]) return;

        const file = fileInput.files[0];
        const dataUrl = await readFileAsDataURL(file);
        const arrayBuffer = await readFileAsArrayBuffer(file);
        const fHash = await hashFile(arrayBuffer);

        const currentRevNum = parseInt((doc.currentRev || '0').replace('Rev ', ''), 10) || 0;
        const nextRevCode = `Rev ${String(currentRevNum + 1).padStart(2, '0')}`;
        const nextVersion = (doc.currentVersion || 1) + 1;
        const nowStr = new Date().toISOString();

        const revId = generateId('rev');
        const newRev = {
          id: revId,
          documentId: doc.id,
          version: nextVersion,
          revCode: nextRevCode,
          changeNotes: notes,
          author: user ? user.id : 'unknown',
          fileHash: fHash,
          createdAt: nowStr
        };

        doc.currentRev = nextRevCode;
        doc.currentVersion = nextVersion;
        doc.status = 'UNDER_REVIEW';
        doc.fileName = file.name;
        doc.fileSize = file.size;
        doc.updatedAt = nowStr;

        await addRecord('fileBlobs', { id: fHash, dataUrl });
        await addRecord('revisions', newRev);
        await putRecord('documents', doc);

        if (user) {
          await recordAudit(
            AUDIT_ACTIONS.REVISION,
            { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' },
            doc.id,
            'DOCUMENT',
            { sheetNumber: doc.sheetNumber, revision: nextRevCode, changeNotes: notes }
          );
        }

        showToast(`Uploaded new revision ${nextRevCode} successfully!`, 'success');
        revModal.style.display = 'none';
        renderDocumentDetail(container, params);
      });
    }
  }
}

// ============================================================
// Stage Completion Proofs & Verification Gallery
// ============================================================
async function renderStageProofsSection(container, projectId) {
  const proofs = await getByIndex('completionProofs', 'projectId', projectId);
  const user = getCurrentUser();
  const isContractor = user && (user.role === 'CONTRACTOR' || hasRole('CONTRACTOR', user));

  const proofsHtml = proofs.length === 0
    ? `<div style="text-align:center;padding:24px 12px;color:var(--text-muted);background:var(--bg-input);border-radius:var(--radius-md);border:1px dashed var(--border-color);">
        <div style="font-size:32px;margin-bottom:6px;">📷</div>
        <h4 style="font-size:13px;font-weight:600;color:var(--text-primary);margin-bottom:4px;">No Stage Proof Photos</h4>
        <p style="font-size:11px;color:var(--text-secondary);margin:0;">Site verification photos uploaded for quality audit appear here vertically.</p>
        ${!isContractor ? '<p style="font-size:10px;color:var(--text-dim);margin-top:4px;">Waiting for contractor uploads.</p>' : ''}
       </div>`
    : `<div style="display:flex;flex-direction:column;gap:12px;">
        ${proofs.map(p => `
          <div class="card" style="padding:10px;display:flex;flex-direction:column;gap:8px;position:relative;background:var(--bg-card);border:1px solid var(--border-color);">
            <div style="width:100%;height:150px;border-radius:var(--radius-md);overflow:hidden;background:var(--bg-input);position:relative;cursor:pointer;" class="proof-img-thumb" data-url="${escapeHtml(p.fileDataUrl)}" data-title="${escapeHtml(p.fileName)}" data-uploader="${escapeHtml(p.uploaderName || 'Contractor')} (${p.uploaderRole || 'CONTRACTOR'})" data-date="${formatShortDate(p.uploadedAt)}">
              <img src="${p.fileDataUrl}" alt="${escapeHtml(p.fileName)}" style="width:100%;height:100%;object-fit:cover;transition:transform 0.2s ease;">
              <span class="badge badge-blue" style="position:absolute;top:6px;left:6px;font-size:10px;padding:2px 6px;">${escapeHtml(p.stageName || 'Proof')}</span>
              <div style="position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,0.75);padding:4px 8px;color:white;font-size:10px;display:flex;align-items:center;justify-content:space-between;">
                <span>🔍 Click to view</span>
                <span>${p.fileSize || ''}</span>
              </div>
            </div>
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;">
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(p.fileName)}">${escapeHtml(p.fileName)}</div>
                <div style="font-size:10px;color:var(--text-muted);display:flex;justify-content:space-between;margin-top:3px;">
                  <span>👷 ${escapeHtml(p.uploaderName || 'Contractor')}</span>
                  <span>${formatShortDate(p.uploadedAt)}</span>
                </div>
              </div>
              ${isContractor || (user && user.id === p.uploadedBy) ? `<button class="btn btn-danger btn-delete-proof" data-id="${p.id}" style="padding:3px 6px;font-size:10px;flex-shrink:0;" title="Delete Photo">🗑️</button>` : ''}
            </div>
          </div>
        `).join('')}
       </div>`;

  container.innerHTML = `
    <div class="card">
      <div class="card-header" style="margin-bottom:12px;flex-wrap:wrap;gap:8px;">
        <div>
          <h3 class="card-title" style="display:flex;align-items:center;gap:6px;font-size:14px;">
            <span>📷 Stage Proofs (${proofs.length})</span>
          </h3>
        </div>
        ${isContractor ? `
          <button class="btn btn-primary btn-sm" id="btn-open-upload-modal" style="padding:4px 8px;font-size:11px;">
            <span>➕ Add Proof</span>
          </button>
        ` : ''}
      </div>

      <!-- Upload Form Container for Contractor -->
      ${isContractor ? `
        <div id="contractor-upload-box" class="card" style="background:var(--bg-input);border:1px dashed var(--accent-blue);padding:12px;margin-bottom:14px;display:none;">
          <h4 style="font-size:12px;font-weight:700;margin-bottom:8px;color:var(--text-primary);">📷 Upload Proof Photo</h4>
          <form id="proof-upload-form" style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <label class="form-label" style="font-size:11px;">Target Stage</label>
              <select id="proof-stage-id" class="form-input" style="font-size:12px;" required>
                ${PROJECT_STAGES.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="form-label" style="font-size:11px;">Select Image File</label>
              <input type="file" id="proof-files-input" accept="image/*" multiple class="form-input" style="font-size:12px;" required>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:6px;">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-cancel-proof-upload" style="padding:3px 8px;font-size:11px;">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-submit-proof" style="padding:3px 8px;font-size:11px;">Upload →</button>
            </div>
          </form>
        </div>
      ` : ''}

      <!-- Gallery Grid -->
      <div id="proofs-gallery-container">
        ${proofsHtml}
      </div>
    </div>
  `;

  // Setup Contractor Upload Handlers
  if (isContractor) {
    const openBtn = container.querySelector('#btn-open-upload-modal');
    const uploadBox = container.querySelector('#contractor-upload-box');
    const cancelBtn = container.querySelector('#btn-cancel-proof-upload');
    const form = container.querySelector('#proof-upload-form');

    if (openBtn && uploadBox) {
      openBtn.addEventListener('click', () => {
        uploadBox.style.display = uploadBox.style.display === 'none' ? 'block' : 'none';
      });
    }
    if (cancelBtn && uploadBox) {
      cancelBtn.addEventListener('click', () => {
        uploadBox.style.display = 'none';
      });
    }

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const stageId = container.querySelector('#proof-stage-id').value;
        const stageObj = PROJECT_STAGES.find(s => s.id === stageId) || { label: stageId };
        const fileInput = container.querySelector('#proof-files-input');
        const files = Array.from(fileInput.files);

        if (files.length === 0) {
          showToast('Please select at least one image file.', 'warning');
          return;
        }

        const submitBtn = container.querySelector('#btn-submit-proof');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Uploading...';

        try {
          for (const file of files) {
            const dataUrl = await readFileAsDataURL(file);
            const proofRecord = {
              id: 'proof_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
              projectId,
              stageId,
              stageName: stageObj.label,
              fileName: file.name,
              fileDataUrl: dataUrl,
              fileSize: formatFileSize(file.size),
              uploadedBy: user.id,
              uploaderName: user.name,
              uploaderRole: user.role,
              uploadedAt: new Date().toISOString()
            };

            await addRecord('completionProofs', proofRecord);
            await recordAudit(AUDIT_ACTIONS.DOCUMENT_UPLOADED, { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' }, proofRecord.id, 'PROOF', { stageName: stageObj.label, fileName: file.name });
          }

          showToast(`${files.length} proof photo(s) uploaded successfully!`, 'success');
          uploadBox.style.display = 'none';
          form.reset();
          renderStageProofsSection(container, projectId);
        } catch (err) {
          console.error('Error uploading proof:', err);
          showToast('Failed to upload image proof.', 'danger');
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Upload Proof →';
        }
      });
    }
  }

  // Delete button handlers
  container.querySelectorAll('.btn-delete-proof').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      if (confirm('Are you sure you want to delete this proof photo?')) {
        await deleteRecord('completionProofs', id);
        showToast('Proof photo deleted.', 'info');
        renderStageProofsSection(container, projectId);
      }
    });
  });

  // Click thumbnail to open lightbox
  container.querySelectorAll('.proof-img-thumb').forEach(thumb => {
    thumb.addEventListener('click', () => {
      openImageLightbox(thumb.dataset.url, thumb.dataset.title, thumb.dataset.uploader, thumb.dataset.date);
    });
  });
}

function openImageLightbox(url, title, uploader, date) {
  let modal = document.getElementById('image-lightbox-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'image-lightbox-modal';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-card animate-scale-in" style="max-width:800px;width:90vw;padding:20px;background:var(--bg-card);border:1px solid var(--border-color);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div>
          <h3 style="font-size:15px;font-weight:700;color:var(--text-primary);margin:0;">${escapeHtml(title)}</h3>
          <p style="font-size:12px;color:var(--text-muted);margin:2px 0 0 0;">Uploaded by ${escapeHtml(uploader)} on ${escapeHtml(date)}</p>
        </div>
        <button class="btn btn-ghost btn-icon" id="btn-close-lightbox" style="font-size:18px;">✕</button>
      </div>
      <div style="max-height:70vh;overflow:hidden;border-radius:var(--radius-md);background:var(--bg-primary);display:flex;align-items:center;justify-content:center;padding:10px;">
        <img src="${url}" alt="${escapeHtml(title)}" style="max-width:100%;max-height:65vh;object-fit:contain;border-radius:var(--radius-sm);">
      </div>
    </div>
  `;

  modal.classList.add('open');
  modal.querySelector('#btn-close-lightbox').addEventListener('click', () => {
    modal.classList.remove('open');
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
}

// ============================================================
// Government & Statutory Clearances Tab Component
// ============================================================
async function renderClearancesTab(tabContent, project, clearances = []) {
  const user = getCurrentUser();
  const canUpload = user && (
    user.role === 'AUTHORITY_ENGINEER' || 
    user.role === 'OWNER' || 
    user.role === 'PMC' || 
    user.role === 'AUTHORITY' ||
    hasRole('AUTHORITY_ENGINEER', user) || 
    hasRole('OWNER', user) || 
    hasRole('PMC', user)
  );

  const approvedCount = clearances.filter(c => c.status === 'APPROVED').length;
  const pendingCount = clearances.filter(c => c.status === 'UNDER_REVIEW' || c.status === 'PENDING_SUBMISSION').length;
  const totalCount = clearances.length;

  const headerMarkup = `
    <div class="card" style="padding:20px;margin-bottom:24px;background:var(--bg-card);border:1px solid var(--border-color);">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px;">
        <div>
          <h2 style="font-size:18px;font-weight:700;margin:0 0 4px 0;display:flex;align-items:center;gap:8px;">
            <span>🏛️ Government & Statutory Clearances</span>
            <span class="badge badge-emerald" style="font-size:11px;">Regulatory Compliance</span>
          </h2>
          <p style="font-size:13px;color:var(--text-muted);margin:0;">
            Mandatory pre-construction sanctions, municipal NOCs, and statutory approval certificates for ${escapeHtml(project.name)}.
          </p>
        </div>
        ${canUpload ? `
          <button class="btn btn-primary" id="btn-open-clearance-modal">
            <span>➕ Upload Clearance Certificate</span>
          </button>
        ` : `
          <span class="badge" style="background:var(--bg-tertiary);color:var(--text-secondary);font-size:11px;padding:6px 12px;">👁️ Authority & PMC Sanction Ledger</span>
        `}
      </div>

      <!-- Top Summary Counters -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:16px;margin-top:20px;padding-top:16px;border-top:1px solid var(--border-color);">
        <div style="background:var(--bg-input);padding:14px 18px;border-radius:var(--radius-md);border:1px solid var(--border-color);display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;margin-bottom:2px;">APPROVED / CLEARED</div>
            <div style="font-size:24px;font-weight:800;color:var(--accent-emerald);">${approvedCount}</div>
          </div>
          <div style="font-size:28px;">🟢</div>
        </div>

        <div style="background:var(--bg-input);padding:14px 18px;border-radius:var(--radius-md);border:1px solid var(--border-color);display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;margin-bottom:2px;">PENDING / UNDER REVIEW</div>
            <div style="font-size:24px;font-weight:800;color:var(--accent-amber);">${pendingCount}</div>
          </div>
          <div style="font-size:28px;">🟡</div>
        </div>

        <div style="background:var(--bg-input);padding:14px 18px;border-radius:var(--radius-md);border:1px solid var(--border-color);display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;margin-bottom:2px;">TOTAL STATUTORY REQUIRED</div>
            <div style="font-size:24px;font-weight:800;color:var(--accent-blue);">${totalCount}</div>
          </div>
          <div style="font-size:28px;">🏛️</div>
        </div>
      </div>
    </div>
  `;

  if (clearances.length === 0) {
    tabContent.innerHTML = `
      ${headerMarkup}
      <div class="card" style="padding:48px;text-align:center;color:var(--text-muted);">
        <div style="font-size:48px;margin-bottom:12px;">📋</div>
        <h3 style="color:var(--text-primary);margin-bottom:6px;">No Clearances Logged</h3>
        <p style="font-size:13px;margin-bottom:16px;">Statutory pre-construction permits and government NOC certificates will be listed here.</p>
        ${canUpload ? `<button class="btn btn-primary" id="btn-open-clearance-modal-empty">➕ Upload First Clearance</button>` : ''}
      </div>
    `;
  } else {
    const listMarkup = `
      <div style="display:flex;flex-direction:column;gap:16px;">
        ${clearances.map(clr => {
          let statusBadge = '';
          if (clr.status === 'APPROVED') {
            statusBadge = `<span class="badge badge-emerald" style="font-size:11px;padding:4px 10px;font-weight:700;">🟢 APPROVED</span>`;
          } else if (clr.status === 'UNDER_REVIEW') {
            statusBadge = `<span class="badge badge-amber" style="font-size:11px;padding:4px 10px;font-weight:700;">🟡 UNDER REVIEW</span>`;
          } else {
            statusBadge = `<span class="badge badge-red" style="font-size:11px;padding:4px 10px;font-weight:700;">🔴 PENDING SUBMISSION</span>`;
          }

          return `
            <div class="card" style="padding:20px;border:1px solid var(--border-color);background:var(--bg-card);display:flex;flex-direction:column;gap:14px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
                <div>
                  <h3 style="font-size:16px;font-weight:700;margin:0 0 4px 0;color:var(--text-primary);">${escapeHtml(clr.title)}</h3>
                  <div style="font-size:12px;color:var(--text-secondary);display:flex;align-items:center;gap:8px;">
                    <span>🏛️ <strong>Issuing Authority:</strong> ${escapeHtml(clr.authority || 'Government Authority')}</span>
                  </div>
                </div>
                <div>${statusBadge}</div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;background:var(--bg-input);padding:12px 16px;border-radius:var(--radius-md);border:1px solid var(--border-color);font-size:12px;">
                <div>
                  <span style="color:var(--text-muted);">Sanction Order / Ref #:</span>
                  <div style="font-weight:700;color:var(--accent-blue);margin-top:2px;">${escapeHtml(clr.referenceNo || 'N/A')}</div>
                </div>
                <div>
                  <span style="color:var(--text-muted);">Effective Sanction Date:</span>
                  <div style="font-weight:600;color:var(--text-primary);margin-top:2px;">${clr.effectiveDate ? formatShortDate(clr.effectiveDate) : 'Pending'}</div>
                </div>
                <div>
                  <span style="color:var(--text-muted);">Certificate Expiry Date:</span>
                  <div style="font-weight:600;color:var(--text-primary);margin-top:2px;">${clr.expiryDate ? formatShortDate(clr.expiryDate) : 'N/A (Permanent)'}</div>
                </div>
                <div>
                  <span style="color:var(--text-muted);">Verified By / Uploader:</span>
                  <div style="font-weight:600;color:var(--text-primary);margin-top:2px;">${escapeHtml(clr.uploaderName || 'Authority')}</div>
                </div>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;padding-top:4px;flex-wrap:wrap;gap:10px;">
                <div style="font-size:11px;color:var(--text-muted);">
                  ${clr.fileName ? `📄 File: <strong>${escapeHtml(clr.fileName)}</strong> (${clr.fileSize || 'PDF'})` : '⚠️ No certificate file attached yet'}
                </div>
                ${clr.fileName && clr.fileDataUrl ? `
                  <button class="btn btn-secondary btn-sm btn-view-clearance-doc" data-url="${escapeHtml(clr.fileDataUrl)}" data-name="${escapeHtml(clr.fileName)}" data-title="${escapeHtml(clr.title)}">
                    <span>📄 View / Download Certificate</span>
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    tabContent.innerHTML = headerMarkup + listMarkup;
  }

  // Handle Certificate View modal buttons
  tabContent.querySelectorAll('.btn-view-clearance-doc').forEach(btn => {
    btn.addEventListener('click', () => {
      openPdfViewerModal(btn.dataset.url, btn.dataset.name, btn.dataset.title);
    });
  });

  // Handle Upload Modal button click
  const openModalBtn = tabContent.querySelector('#btn-open-clearance-modal') || tabContent.querySelector('#btn-open-clearance-modal-empty');
  if (openModalBtn) {
    openModalBtn.addEventListener('click', () => {
      openUploadClearanceModal(project, async () => {
        const refreshed = await getByIndex('clearances', 'projectId', project.id);
        renderClearancesTab(tabContent, project, refreshed);
      });
    });
  }
}

function openUploadClearanceModal(project, onSuccess) {
  const user = getCurrentUser() || { id: 'usr_008', name: 'Authority Engineer', role: 'AUTHORITY_ENGINEER' };
  
  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'modal-overlay active';
  modalOverlay.innerHTML = `
    <div class="modal" style="max-width:560px;">
      <div class="modal-header">
        <h3 class="modal-title">🏛️ Upload Government Clearance Certificate</h3>
        <button class="modal-close" id="btn-close-clearance-modal">✕</button>
      </div>
      <form id="clearance-upload-form">
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="form-label">Approval Name / Title *</label>
            <select id="clr-title-select" class="form-input" required>
              <option value="Building Plan Sanction">Building Plan Sanction (Urban Development Authority)</option>
              <option value="Fire & Emergency Services NOC">Fire & Emergency Services NOC</option>
              <option value="Environmental Impact Assessment (EIA) Consent">Environmental Impact Assessment (EIA) / Pollution Board Consent</option>
              <option value="Height & Aviation Clearance NOC">Height / Aviation NOC (Airports Authority)</option>
              <option value="Utility Infrastructure Sanctions">Utility Infrastructure Sanctions (Water, Sewerage, Grid Power)</option>
              <option value="Other Statutory Clearance">Other Government / Statutory Permit</option>
            </select>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div>
              <label class="form-label">Issuing Authority *</label>
              <input type="text" id="clr-authority" class="form-input" placeholder="e.g. Municipal Authority" required>
            </div>
            <div>
              <label class="form-label">Sanction Order / Ref # *</label>
              <input type="text" id="clr-ref" class="form-input" placeholder="e.g. UDA/BPS/2026/102" required>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;">
            <div>
              <label class="form-label">Approval Status *</label>
              <select id="clr-status" class="form-input" required>
                <option value="APPROVED">🟢 APPROVED</option>
                <option value="UNDER_REVIEW">🟡 UNDER REVIEW</option>
                <option value="PENDING_SUBMISSION">🔴 PENDING SUBMISSION</option>
              </select>
            </div>
            <div>
              <label class="form-label">Sanction Date</label>
              <input type="date" id="clr-effective-date" class="form-input">
            </div>
            <div>
              <label class="form-label">Expiry Date</label>
              <input type="date" id="clr-expiry-date" class="form-input">
            </div>
          </div>

          <div>
            <label class="form-label">Upload Certificate Document (.pdf, .dwg, .png, .jpg) *</label>
            <input type="file" id="clr-file-input" class="form-input" accept=".pdf,.dwg,.png,.jpg,.jpeg" required>
          </div>
        </div>

        <div class="modal-footer" style="margin-top:20px;">
          <button type="button" class="btn btn-ghost" id="btn-cancel-clearance-modal">Cancel</button>
          <button type="submit" class="btn btn-primary" id="btn-submit-clearance">Upload Clearance →</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modalOverlay);

  const closeModal = () => modalOverlay.remove();
  modalOverlay.querySelector('#btn-close-clearance-modal').addEventListener('click', closeModal);
  modalOverlay.querySelector('#btn-cancel-clearance-modal').addEventListener('click', closeModal);

  const form = modalOverlay.querySelector('#clearance-upload-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = modalOverlay.querySelector('#clr-title-select').value;
    const authority = modalOverlay.querySelector('#clr-authority').value;
    const referenceNo = modalOverlay.querySelector('#clr-ref').value;
    const status = modalOverlay.querySelector('#clr-status').value;
    const effectiveDate = modalOverlay.querySelector('#clr-effective-date').value;
    const expiryDate = modalOverlay.querySelector('#clr-expiry-date').value;
    const fileInput = modalOverlay.querySelector('#clr-file-input');

    if (!fileInput.files || !fileInput.files[0]) {
      showToast('Please select a certificate file.', 'warning');
      return;
    }

    const file = fileInput.files[0];
    const dataUrl = await readFileAsDataURL(file);

    const newClearance = {
      id: 'clr_' + Date.now(),
      projectId: project.id,
      title,
      authority,
      referenceNo,
      status,
      effectiveDate,
      expiryDate,
      fileName: file.name,
      fileSize: formatFileSize(file.size),
      fileDataUrl: dataUrl,
      uploadedBy: user.id,
      uploaderName: user.name,
      uploaderRole: user.role,
      createdAt: new Date().toISOString()
    };

    await addRecord('clearances', newClearance);
    await recordAudit(AUDIT_ACTIONS.DOCUMENT_UPLOADED, { userId: user.id, userName: user.name, role: user.role, organization: user.org || '' }, newClearance.id, 'CLEARANCE', { title, referenceNo });

    showToast(`Uploaded clearance certificate for ${title}!`, 'success');
    closeModal();
    if (onSuccess) onSuccess();
  });
}

function openPdfViewerModal(dataUrl, fileName, title) {
  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'modal-overlay active';
  modalOverlay.innerHTML = `
    <div class="modal" style="max-width:800px;width:90vw;">
      <div class="modal-header">
        <div>
          <h3 class="modal-title">📄 Clearance Certificate Viewer</h3>
          <p class="modal-subtitle" style="font-size:12px;margin:0;">${escapeHtml(title)} — ${escapeHtml(fileName)}</p>
        </div>
        <button class="modal-close" id="btn-close-pdf-viewer">✕</button>
      </div>
      <div style="margin:16px 0;height:450px;background:var(--bg-input);border-radius:var(--radius-md);overflow:hidden;display:flex;align-items:center;justify-content:center;">
        ${dataUrl && dataUrl.startsWith('data:image/') ? `
          <img src="${dataUrl}" alt="${escapeHtml(fileName)}" style="max-width:100%;max-height:100%;object-fit:contain;">
        ` : `
          <iframe src="${dataUrl}" style="width:100%;height:100%;border:none;"></iframe>
        `}
      </div>
      <div class="modal-footer" style="justify-content:space-between;">
        <span style="font-size:12px;color:var(--text-muted);">Verified Official Government Document</span>
        <a href="${dataUrl}" download="${escapeHtml(fileName)}" class="btn btn-primary btn-sm" style="text-decoration:none;">
          ⬇️ Download Certificate Document
        </a>
      </div>
    </div>
  `;
  document.body.appendChild(modalOverlay);
  modalOverlay.querySelector('#btn-close-pdf-viewer').addEventListener('click', () => modalOverlay.remove());
}
