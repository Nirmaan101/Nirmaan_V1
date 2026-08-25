import { getAllRecords, putRecord, getRecord } from '../lib/database.js';
import { getCurrentUser, hasRole } from '../lib/auth.js';
import { recordAudit } from '../lib/audit.js';
import { APPROVAL_STEPS, ROLES, DEMO_USERS } from '../lib/constants.js';
import { showToast, formatRelativeTime, stringToColor } from '../lib/utils.js';

/**
 * Merge seed step data with the APPROVAL_STEPS schema.
 * Seed data has: { id, label, status, signedBy, signedAt }
 * Schema has:    { id, label, requiredRoles, quorum }
 * We need both merged together.
 */
function enrichSteps(rawSteps) {
  if (!rawSteps || rawSteps.length === 0) {
    return APPROVAL_STEPS.map(s => ({ ...s, status: 'pending', signers: [] }));
  }
  return rawSteps.map(step => {
    const schema = APPROVAL_STEPS.find(s => s.id === step.id) || {};
    const signers = [];
    // Convert seed's signedBy/signedAt to the signers array format
    if (step.signedBy) {
      const signer = DEMO_USERS[step.signedBy] || { name: step.signedBy, role: 'Unknown' };
      signers.push({
        userId: step.signedBy,
        name: signer.name || step.signedBy,
        role: signer.role || 'Unknown',
        decision: step.status === 'approved' || step.status === 'completed' ? 'APPROVED' : 'PENDING',
        timestamp: step.signedAt || new Date().toISOString()
      });
    }
    // Also keep any existing signers array
    if (step.signers && step.signers.length > 0) {
      signers.push(...step.signers);
    }
    return {
      ...schema,
      ...step,
      requiredRoles: schema.requiredRoles || [],
      quorum: schema.quorum || 1,
      signers
    };
  });
}

export async function renderApprovals(container, params) {
  const user = getCurrentUser();
  if (!user) {
    container.innerHTML = `<div class="empty-state">Please log in to view approvals.</div>`;
    return;
  }

  const allApprovals = await getAllRecords('approvals') || [];
  const allDocuments = await getAllRecords('documents') || [];
  const allProjects = await getAllRecords('projects') || [];

  const approvals = allApprovals.map(app => {
    const doc = allDocuments.find(d => d.id === app.documentId) || {};
    const proj = allProjects.find(p => p.id === app.projectId) || {};
    return {
      ...app,
      docName: doc.title || 'Unknown Document',
      sheetNumber: doc.sheetNumber || 'N/A',
      projName: proj.name || 'Unknown Project',
      enrichedSteps: enrichSteps(app.steps)
    };
  });

  container.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px;">
        <h1 class="page-title">Approval Queue</h1>
        <span class="badge badge-blue">${approvals.length} Items</span>
      </div>
      <p class="page-description">Review and sign off on design approvals across all projects</p>
    </div>
    
    <div style="display:flex;gap:12px;margin-bottom:24px;">
      <button class="btn btn-secondary active filter-tab" data-filter="all">All</button>
      <button class="btn btn-ghost filter-tab" data-filter="in_progress">In Progress</button>
      <button class="btn btn-ghost filter-tab" data-filter="approved">Completed</button>
    </div>

    <div id="approvals-list" style="display:flex;flex-direction:column;gap:20px;">
      ${approvals.map(app => renderApprovalCard(app, user)).join('')}
    </div>
  `;

  // Filter tabs
  container.querySelectorAll('.filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.filter-tab').forEach(b => {
        b.classList.remove('btn-secondary', 'active');
        b.classList.add('btn-ghost');
      });
      btn.classList.remove('btn-ghost');
      btn.classList.add('btn-secondary', 'active');
      
      const filter = btn.dataset.filter;
      const filtered = filter === 'all' ? approvals : approvals.filter(a => a.status === filter);
      container.querySelector('#approvals-list').innerHTML = filtered.map(app => renderApprovalCard(app, user)).join('');
      attachApprovalHandlers(container, params);
    });
  });

  attachApprovalHandlers(container, params);
}

function attachApprovalHandlers(container, params) {
  container.querySelectorAll('.btn-approve').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await handleApprove(e.target.dataset.appid, e.target.dataset.stepid);
      renderApprovals(container, params);
    });
  });
  container.querySelectorAll('.btn-reject').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await handleReject(e.target.dataset.appid, e.target.dataset.stepid);
      renderApprovals(container, params);
    });
  });
}

function renderApprovalCard(app, user) {
  const steps = app.enrichedSteps;

  const pipelineHtml = steps.map((step, idx) => {
    const isApproved = step.status === 'approved' || step.status === 'completed';
    const isActive = step.status === 'active';
    
    let circleStyle, labelColor;
    if (isApproved) {
      circleStyle = 'background:var(--accent-emerald);color:#fff;border-color:var(--accent-emerald);';
      labelColor = 'var(--accent-emerald)';
    } else if (isActive) {
      circleStyle = 'background:var(--accent-blue);color:#fff;border-color:var(--accent-blue);box-shadow:0 0 12px var(--accent-blue-soft);animation:pulse 2s infinite;';
      labelColor = 'var(--accent-blue)';
    } else {
      circleStyle = 'background:var(--bg-input);color:var(--text-muted);border-color:var(--border-color);';
      labelColor = 'var(--text-muted)';
    }

    const icon = isApproved ? '✓' : (isActive ? '●' : '○');
    
    // Can current user approve this step (supports sub-role inheritance)
    const canApprove = isActive && hasRole(step.requiredRoles || [], user);

    // Signer info
    let signerHtml = '';
    if (step.signers && step.signers.length > 0) {
      signerHtml = step.signers.map(s => `
        <div style="margin-top:6px;font-size:11px;padding:4px 8px;border-radius:4px;background:${s.decision === 'APPROVED' ? 'var(--accent-emerald-soft)' : 'var(--accent-red-soft)'};color:${s.decision === 'APPROVED' ? 'var(--accent-emerald)' : 'var(--accent-red)'};">
          ${s.decision} — ${s.name}
        </div>
      `).join('');
    }

    let actionsHtml = '';
    if (canApprove) {
      actionsHtml = `
        <div style="margin-top:10px;display:flex;gap:6px;">
          <button class="btn btn-primary btn-sm btn-approve" data-appid="${app.id}" data-stepid="${step.id}">✓ Approve</button>
          <button class="btn btn-ghost btn-sm btn-reject" data-appid="${app.id}" data-stepid="${step.id}" style="color:var(--accent-red);">✕ Reject</button>
        </div>
      `;
    }

    // Connector line between steps
    const connectorHtml = idx < steps.length - 1 ? `<div style="flex:1;height:2px;background:${isApproved ? 'var(--accent-emerald)' : 'var(--border-color)'};align-self:center;min-width:20px;"></div>` : '';

    return `
      <div style="display:flex;align-items:flex-start;gap:0;flex:0 0 auto;">
        <div style="display:flex;flex-direction:column;align-items:center;min-width:110px;">
          <div style="width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;border:2px solid;${circleStyle}">${icon}</div>
          <div style="font-size:11px;font-weight:600;color:${labelColor};margin-top:6px;text-align:center;line-height:1.3;">${step.label}</div>
          ${signerHtml}
          ${actionsHtml}
        </div>
        ${connectorHtml}
      </div>
    `;
  }).join('');

  // Status badge
  let statusBadge;
  if (app.status === 'approved') {
    statusBadge = '<span class="badge badge-emerald">✓ Fully Approved</span>';
  } else if (app.status === 'in_progress') {
    statusBadge = `<span class="badge badge-blue">Step ${app.currentStep + 1} of ${steps.length}</span>`;
  } else {
    statusBadge = `<span class="badge badge-amber">${app.status}</span>`;
  }

  return `
    <div class="card" style="padding:24px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;">
        <div>
          <h3 style="font-size:16px;font-weight:700;margin-bottom:4px;">${app.title || app.docName}</h3>
          <div style="font-size:13px;color:var(--text-secondary);">
            <span>${app.sheetNumber}</span> · <span>${app.projName}</span>
          </div>
        </div>
        ${statusBadge}
      </div>
      
      <div style="display:flex;align-items:flex-start;gap:0;overflow-x:auto;padding:12px 0;">
        ${pipelineHtml}
      </div>
    </div>
  `;
}

async function handleApprove(appId, stepId) {
  const app = await getRecord('approvals', appId);
  if (!app) return;
  const user = getCurrentUser();
  
  const stepIndex = app.steps.findIndex(s => s.id === stepId);
  if (stepIndex === -1) return;
  
  const step = app.steps[stepIndex];
  if (!step.signers) step.signers = [];
  
  step.signers.push({
    userId: user.id,
    name: user.name,
    role: user.role,
    decision: 'APPROVED',
    timestamp: new Date().toISOString()
  });

  // Mark step completed and advance
  step.status = 'approved';
  step.signedBy = user.id;
  step.signedAt = new Date().toISOString();
  
  if (stepIndex + 1 < app.steps.length) {
    app.steps[stepIndex + 1].status = 'active';
    app.currentStep = stepIndex + 1;
  } else {
    app.status = 'approved';
  }

  await putRecord('approvals', app);
  await recordAudit('APPROVAL_SIGNED', { userId: user.id, userName: user.name, role: user.role, organization: '' }, app.documentId, 'DOCUMENT', { step: stepId, decision: 'approved' });
  
  showToast(`Approved: ${step.label}`, 'success');
}

async function handleReject(appId, stepId) {
  const app = await getRecord('approvals', appId);
  if (!app) return;
  const user = getCurrentUser();
  
  const stepIndex = app.steps.findIndex(s => s.id === stepId);
  if (stepIndex === -1) return;
  
  const step = app.steps[stepIndex];
  if (!step.signers) step.signers = [];
  
  step.signers.push({
    userId: user.id,
    name: user.name,
    role: user.role,
    decision: 'REJECTED',
    timestamp: new Date().toISOString()
  });

  step.status = 'rejected';
  app.status = 'rejected';

  await putRecord('approvals', app);
  await recordAudit('APPROVAL_REJECTED', { userId: user.id, userName: user.name, role: user.role, organization: '' }, app.documentId, 'DOCUMENT', { step: stepId, decision: 'rejected' });
  
  showToast(`Rejected: ${step.label}`, 'error');
}
