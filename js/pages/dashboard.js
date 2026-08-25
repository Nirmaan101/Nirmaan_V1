import { getDB, openDatabase } from '../lib/database.js';
import { getAllRecords, countRecords } from '../lib/database.js';
import { getCurrentUser } from '../lib/auth.js';
import { verifyLedgerIntegrity, getAuditTrail } from '../lib/audit.js';
import { formatRelativeTime, stringToColor, escapeHtml } from '../lib/utils.js';
import { PROJECT_STAGES, DISCIPLINES } from '../lib/constants.js';

/**
 * Render the Governance-Focused Dashboard Page
 * @param {HTMLElement} container The container to render into
 * @param {Object} params Route parameters
 */
export async function renderDashboard(container, params) {
  try {
    const user = getCurrentUser();
    const now = Date.now();
    
    // Fetch DB records
    const projectsList = await getAllRecords('projects');
    const documents = await getAllRecords('documents');
    const changeRequests = await getAllRecords('changeRequests');
    const reviews = await getAllRecords('reviews');
    const allAudit = await getAuditTrail();
    const integrity = await verifyLedgerIntegrity();

    // 1. Governance Metric Computations
    const ifcApprovedDocs = documents.filter(d => d.status === 'IFC' || d.status === 'APPROVED');
    const pendingReviewDocs = documents.filter(d => d.status === 'UNDER_REVIEW' || d.status === 'COMMENTS_RAISED' || d.status === 'REVISE_RESUBMIT');
    const openDCRs = changeRequests.filter(cr => cr.status === 'SUBMITTED' || cr.status === 'UNDER_REVIEW');

    // Discipline Distribution for Approved / IFC Designs
    const discCounts = { ARCHITECTURAL: 0, STRUCTURAL: 0, MEP: 0, CIVIL: 0, REGULATORY: 0 };
    ifcApprovedDocs.forEach(d => {
      const disc = d.discipline || 'ARCHITECTURAL';
      discCounts[disc] = (discCounts[disc] || 0) + 1;
    });

    // Overdue Deliverables calculation
    const overdueDocs = documents.filter(d => {
      if (!d.dueDate) return false;
      const due = new Date(d.dueDate).getTime();
      const comp = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
      return comp > due;
    });

    // Action Required: Who needs to do something right now?
    const actionByRole = {
      'Design Firm (Architect / Lead)': documents.filter(d => d.status === 'COMMENTS_RAISED' || d.status === 'REVISE_RESUBMIT' || d.status === 'DRAFT'),
      'PMC Reviewer (Rajesh)': documents.filter(d => d.status === 'UNDER_REVIEW'),
      'Owner / Client (Vikram)': documents.filter(d => d.status === 'APPROVED'), // Pending final IFC stamp
      'Contractor (Ramesh)': changeRequests.filter(cr => cr.status === 'SUBMITTED')
    };

    // Project Delays Summary per project
    const projectDelaySummaries = projectsList.map(proj => {
      const projDocs = documents.filter(d => d.projectId === proj.id);
      const overdue = projDocs.filter(d => {
        if (!d.dueDate) return false;
        const due = new Date(d.dueDate).getTime();
        const comp = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
        return comp > due;
      });

      let totalDelay = 0;
      let maxDelay = 0;
      overdue.forEach(d => {
        const due = new Date(d.dueDate).getTime();
        const comp = (d.status === 'IFC' || d.status === 'APPROVED') ? new Date(d.updatedAt || d.createdAt).getTime() : now;
        const delay = Math.ceil((comp - due) / 86400000);
        totalDelay += delay;
        if (delay > maxDelay) maxDelay = delay;
      });

      return {
        project: proj,
        overdueCount: overdue.length,
        maxDelayDays: maxDelay,
        totalDelayDays: totalDelay,
        overdueItems: overdue
      };
    });

    const activeProject = projectsList.find(p => p.status === 'active') || projectsList[0];

    // Stage Gate Html
    let stageHtml = '';
    if (activeProject) {
      stageHtml = PROJECT_STAGES.map((stage, i) => `
        <div style="flex: 1; text-align: center; position: relative; padding: 12px 0;">
          ${i < PROJECT_STAGES.length - 1 ? `<div style="position: absolute; top: 20px; left: 50%; width: 100%; height: 2px; background: ${i < (activeProject.stageIndex || 2) ? 'var(--accent-blue)' : 'var(--border-color)'}; z-index: 1; transition: background var(--transition-slow);"></div>` : ''}
          <div style="width: 18px; height: 18px; border-radius: 50%; background: ${i <= (activeProject.stageIndex || 2) ? 'var(--accent-blue)' : 'var(--bg-input)'}; border: 2px solid ${i <= (activeProject.stageIndex || 2) ? 'var(--accent-blue)' : 'var(--border-color)'}; margin: 0 auto 10px auto; position: relative; z-index: 2; box-shadow: ${i === (activeProject.stageIndex || 2) ? '0 0 12px var(--accent-blue-soft)' : 'none'};"></div>
          <div style="font-size: 11px; font-weight: 600; color: ${i <= (activeProject.stageIndex || 2) ? 'var(--text-primary)' : 'var(--text-muted)'};">${stage.label}</div>
        </div>
      `).join('');
    }

    container.innerHTML = `
      <div class="page-header" style="margin-bottom:24px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div>
            <h1 class="page-title" style="margin:0;font-size:24px;">Project Governance Dashboard 🏛️</h1>
            <p class="page-description" style="margin-top:4px;">Real-time governance clarity: Submit → Review → Change → Approve → Build → Evidence</p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="badge badge-emerald" style="font-size:12px;padding:6px 12px;font-weight:700;">
              ${integrity.isValid ? '🛡️ LEDGER INTEGRITY: VERIFIED' : '⚠️ LEDGER WARNING'}
            </span>
          </div>
        </div>
      </div>

      <!-- Governance High-Level Status Cards (5 Top Cards) -->
      <div class="metric-grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 24px;">
        
        <!-- Card 1: Latest Approved / IFC Designs -->
        <div class="metric-card emerald" style="padding:16px;">
          <div class="metric-card-header">
            <div class="metric-card-label">Approved & IFC Designs</div>
            <div class="metric-card-icon">✅</div>
          </div>
          <div class="metric-card-value">${ifcApprovedDocs.length}</div>
          <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:4px;">
            <span class="badge" style="font-size:10px;background:rgba(59,130,246,0.2);color:#60a5fa;">Arch: ${discCounts.ARCHITECTURAL}</span>
            <span class="badge" style="font-size:10px;background:rgba(245,158,11,0.2);color:#fbbf24;">Struct: ${discCounts.STRUCTURAL}</span>
            <span class="badge" style="font-size:10px;background:rgba(16,185,129,0.2);color:#34d399;">MEP: ${discCounts.MEP}</span>
          </div>
        </div>
        
        <!-- Card 2: Items Waiting for Approval -->
        <div class="metric-card amber" style="padding:16px;">
          <div class="metric-card-header">
            <div class="metric-card-label">Waiting for Approval</div>
            <div class="metric-card-icon">⏳</div>
          </div>
          <div class="metric-card-value">${pendingReviewDocs.length}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">
            <span>PMC Review: ${documents.filter(d=>d.status==='UNDER_REVIEW').length}</span> &nbsp;|&nbsp;
            <span>Comments: ${documents.filter(d=>d.status==='COMMENTS_RAISED'||d.status==='REVISE_RESUBMIT').length}</span>
          </div>
        </div>

        <!-- Card 3: Action Required -->
        <div class="metric-card blue" style="padding:16px;">
          <div class="metric-card-header">
            <div class="metric-card-label">Action Required</div>
            <div class="metric-card-icon">⚡</div>
          </div>
          <div class="metric-card-value">${pendingReviewDocs.length + openDCRs.length}</div>
          <div style="font-size:12px;color:var(--accent-blue);margin-top:6px;font-weight:600;">
            Requires immediate persona sign-off
          </div>
        </div>

        <!-- Card 4: Overdue Deliverables -->
        <div class="metric-card red" style="padding:16px;">
          <div class="metric-card-header">
            <div class="metric-card-label">Overdue Deliverables</div>
            <div class="metric-card-icon">🔴</div>
          </div>
          <div class="metric-card-value" style="color:var(--accent-red);">${overdueDocs.length}</div>
          <div style="font-size:11px;color:var(--accent-red);margin-top:6px;font-weight:700;">
            ${overdueDocs.length > 0 ? '🔴 Critical schedule delay risk' : '✅ All on schedule'}
          </div>
        </div>

        <!-- Card 5: Recent Changes (DCRs) -->
        <div class="metric-card purple" style="padding:16px;">
          <div class="metric-card-header">
            <div class="metric-card-label">Open Change Requests</div>
            <div class="metric-card-icon">⚠️</div>
          </div>
          <div class="metric-card-value">${openDCRs.length}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">
            Formal DCRs under evaluation
          </div>
        </div>
      </div>

      <!-- Main Governance Split Grid -->
      <div style="display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 24px; margin-bottom: 32px;">
        
        <!-- Left Column -->
        <div style="display: flex; flex-direction: column; gap: 24px;">
          
          <!-- "Action Required: Who Needs to Do Something Right Now?" Widget -->
          <div class="card">
            <div class="card-header" style="border-bottom:1px solid var(--border-color);padding-bottom:12px;">
              <div>
                <h2 class="card-title" style="font-size:16px;display:flex;align-items:center;gap:8px;">
                  <span>⚡ Action Required: Who Needs to Act Right Now?</span>
                </h2>
                <div class="card-subtitle">Separation of duties persona responsibility breakdown</div>
              </div>
            </div>
            
            <div style="display:flex;flex-direction:column;gap:12px;padding-top:12px;">
              ${Object.entries(actionByRole).map(([roleTitle, items]) => `
                <div style="padding:14px;background:var(--bg-input);border-left:4px solid ${items.length > 0 ? 'var(--accent-amber)' : 'var(--accent-emerald)'};border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:space-between;gap:12px;">
                  <div>
                    <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-bottom:2px;">
                      ${escapeHtml(roleTitle)}
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);">
                      ${items.length > 0 ? items.map(i => `<span style="color:var(--text-secondary);">${escapeHtml(i.sheetNumber || i.title)}</span>`).join(', ') : 'No pending actions 🎉'}
                    </div>
                  </div>
                  <div>
                    <span class="badge ${items.length > 0 ? 'badge-amber' : 'badge-emerald'}" style="font-weight:700;">
                      ${items.length} Pending
                    </span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Project Delays Overview Widget -->
          <div class="card">
            <div class="card-header" style="border-bottom:1px solid var(--border-color);padding-bottom:12px;">
              <div>
                <h2 class="card-title" style="font-size:16px;display:flex;align-items:center;gap:8px;">
                  <span>🚨 Project Delays Overview</span>
                </h2>
                <div class="card-subtitle">Schedule bottleneck summary per project — click to open project delays tab</div>
              </div>
            </div>
            
            <div style="display:flex;flex-direction:column;gap:10px;padding-top:12px;">
              ${projectDelaySummaries.map(pSummary => `
                <div style="padding:12px 16px;background:var(--bg-input);border-left:4px solid ${pSummary.overdueCount > 0 ? 'var(--accent-red)' : 'var(--accent-emerald)'};border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                  <div>
                    <div style="font-size:14px;font-weight:700;color:var(--text-primary);">
                      <a href="#projects/${pSummary.project.id}?tab=delays" style="color:var(--accent-blue);text-decoration:none;">
                        ${escapeHtml(pSummary.project.name)}
                      </a>
                      <span style="font-size:12px;font-weight:400;color:var(--text-muted);"> (${escapeHtml(pSummary.project.code)})</span>
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                      ${pSummary.overdueCount > 0
                        ? `Overdue deliverables: ${pSummary.overdueItems.map(i => `<strong style="color:var(--accent-red);">${escapeHtml(i.sheetNumber)}</strong>`).join(', ')}`
                        : 'No active schedule delays'}
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    ${pSummary.overdueCount > 0 ? `
                      <span class="badge badge-red" style="font-weight:700;">🔴 ${pSummary.maxDelayDays}d Max Delay (${pSummary.overdueCount} items)</span>
                      <a href="#projects/${pSummary.project.id}?tab=delays" class="btn btn-secondary btn-sm" style="font-size:12px;white-space:nowrap;">
                        Inspect Delays →
                      </a>
                    ` : `
                      <span class="badge badge-emerald" style="font-weight:700;">✅ On Schedule</span>
                      <a href="#projects/${pSummary.project.id}?tab=delays" class="btn btn-ghost btn-sm" style="font-size:12px;white-space:nowrap;">
                        View Tab →
                      </a>
                    `}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Project Stage Gate Visualizer -->
          ${activeProject ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title" style="font-size:16px;">Project Stage Gate Pipeline</h2>
                <div class="card-subtitle">${escapeHtml(activeProject.name)} (${escapeHtml(activeProject.code)})</div>
              </div>
            </div>
            <div style="display: flex; justify-content: space-between; position: relative; padding: 10px 20px;">
              ${stageHtml}
            </div>
          </div>
          ` : ''}
        </div>

        <!-- Right Column -->
        <div style="display: flex; flex-direction: column; gap: 24px;">
          
          <!-- Separation of Duties Governance Rule Box -->
          <div class="card" style="background:var(--bg-input);border-left:4px solid var(--accent-blue);padding:18px;">
            <h3 style="font-size:14px;font-weight:700;color:var(--text-primary);margin:0 0 8px 0;display:flex;align-items:center;gap:6px;">
              <span>🛡️ Governance Authority Matrix</span>
            </h3>
            <ul style="font-size:12px;color:var(--text-secondary);margin:0;padding-left:16px;line-height:1.6;">
              <li style="margin-bottom:6px;"><strong>Design Firm:</strong> Submits designs; <em>strictly blocked</em> from self-approving.</li>
              <li style="margin-bottom:6px;"><strong>PMC:</strong> Reviews designs, raises comments, issues coordination clearance.</li>
              <li style="margin-bottom:6px;"><strong>Owner / Client:</strong> Authorizes IFC release & major budget DCRs.</li>
              <li><strong>Contractor:</strong> Executes IFC designs; <em>strictly blocked</em> from self-approving DCRs.</li>
            </ul>
          </div>

          <!-- Governance Activity Stream (Audit Ledger) -->
          <div class="card" style="flex: 1; display: flex; flex-direction: column;">
            <div class="card-header" style="border-bottom:1px solid var(--border-color);padding-bottom:12px;">
              <h2 class="card-title" style="font-size:16px;">Governance Audit Stream</h2>
            </div>
            <div class="activity-feed" style="overflow-y: auto; padding-top:12px; display: flex; flex-direction: column; gap:10px;">
              ${allAudit.slice(0, 7).map(item => `
                <div style="padding:10px 12px;background:var(--bg-input);border-radius:var(--radius-sm);font-size:12px;">
                  <div style="color:var(--text-primary);margin-bottom:2px;">
                    <strong>${escapeHtml(item.actor.userName)}</strong> (${escapeHtml(item.actor.role)}) logged <strong>${escapeHtml(item.action.replace(/_/g, ' '))}</strong>
                  </div>
                  <div style="color:var(--text-muted);font-size:11px;">${formatRelativeTime(item.timestamp)}</div>
                </div>
              `).join('')}
            </div>
          </div>

        </div>
      </div>
    `;
  } catch (error) {
    console.error('Error rendering dashboard:', error);
    container.innerHTML = `
      <div class="page-content">
        <div class="card">
          <div class="card-header"><h2 class="card-title" style="color: var(--accent-red);">Error Loading Dashboard</h2></div>
          <p>${error.message}</p>
        </div>
      </div>
    `;
  }
}
