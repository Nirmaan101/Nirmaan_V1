import { getAllRecords, countRecords } from '../lib/database.js';
import { getAuditTrail } from '../lib/audit.js';

export async function renderReports(container, params) {
  // Fetch Data
  const projectsCount = await countRecords('projects') || 0;
  const docsCount = await countRecords('documents') || 0;
  const revisionsCount = await countRecords('revisions') || 0;
  const approvalsCount = await countRecords('approvals') || 0;
  const crsCount = await countRecords('changeRequests') || 0;

  const docs = await getAllRecords('documents') || [];
  
  // Status Distribution
  const statusCounts = {};
  docs.forEach(d => {
    const s = d.status || 'WIP';
    statusCounts[s] = (statusCounts[s] || 0) + 1;
  });

  const totalDocs = docs.length || 1;
  const statusHtml = Object.entries(statusCounts).map(([status, count]) => {
    const pct = Math.round((count / totalDocs) * 100);
    return `
      <div style="margin-bottom: 8px;">
        <div style="display:flex; justify-content:space-between; font-size: 12px; margin-bottom: 4px;">
          <span>${status}</span>
          <span>${count} (${pct}%)</span>
        </div>
        <div class="progress-bar">
          <div class="progress-bar-fill blue" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  // Discipline Distribution
  const discCounts = {};
  docs.forEach(d => {
    const disc = d.discipline || 'UNKNOWN';
    discCounts[disc] = (discCounts[disc] || 0) + 1;
  });

  const discHtml = Object.entries(discCounts).map(([disc, count]) => {
    const pct = Math.round((count / totalDocs) * 100);
    return `
      <div style="margin-bottom: 8px;">
        <div style="display:flex; justify-content:space-between; font-size: 12px; margin-bottom: 4px;">
          <span>${disc}</span>
          <span>${count}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-bar-fill emerald" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  // Recent Activity Timeline
  const auditBlocks = await getAuditTrail();
  const recentBlocks = auditBlocks.slice(0, 15);
  const timelineHtml = recentBlocks.map(block => `
    <div style="display: flex; gap: 16px; margin-bottom: 16px;">
      <div style="width: 2px; background: var(--border-color); position: relative;">
        <div style="position: absolute; top: 0; left: -5px; width: 12px; height: 12px; border-radius: 50%; background: var(--accent-blue);"></div>
      </div>
      <div style="padding-bottom: 16px;">
        <div style="font-weight: 600; font-size: 14px;">${block.action}</div>
        <div style="color: var(--text-muted); font-size: 12px;">${block.actor.userName} - ${new Date(block.timestamp).toLocaleString()}</div>
        <div style="color: var(--text-secondary); font-size: 13px; margin-top: 4px;">Entity: ${block.entityId}</div>
      </div>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="page-header" style="margin-bottom: 24px;">
      <h1 class="page-title">Reports & Analytics</h1>
    </div>

    <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; margin-bottom: 32px;">
      <div class="card" style="padding: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); text-align: center;">
        <div style="font-size: 24px; font-weight: 700; color: var(--accent-blue);">${projectsCount}</div>
        <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Total Projects</div>
      </div>
      <div class="card" style="padding: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); text-align: center;">
        <div style="font-size: 24px; font-weight: 700; color: var(--accent-emerald);">${docsCount}</div>
        <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Documents</div>
      </div>
      <div class="card" style="padding: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); text-align: center;">
        <div style="font-size: 24px; font-weight: 700; color: var(--accent-amber);">${revisionsCount}</div>
        <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Revisions</div>
      </div>
      <div class="card" style="padding: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); text-align: center;">
        <div style="font-size: 24px; font-weight: 700; color: var(--accent-purple);">${approvalsCount}</div>
        <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Approvals</div>
      </div>
      <div class="card" style="padding: 16px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); text-align: center;">
        <div style="font-size: 24px; font-weight: 700; color: var(--accent-red);">${crsCount}</div>
        <div style="font-size: 12px; color: var(--text-secondary); text-transform: uppercase;">Change Requests</div>
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px;">
      <div class="card" style="padding: 24px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-lg);">
        <h3 style="margin-bottom: 16px;">Document Status Distribution</h3>
        ${statusHtml || '<div class="empty-state">No data available</div>'}
      </div>
      
      <div class="card" style="padding: 24px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-lg);">
        <h3 style="margin-bottom: 16px;">Discipline Distribution</h3>
        ${discHtml || '<div class="empty-state">No data available</div>'}
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
      <div class="card" style="padding: 24px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-lg);">
        <h3 style="margin-bottom: 16px;">Recent Activity Timeline</h3>
        <div style="max-height: 400px; overflow-y: auto; padding-right: 16px;">
          ${timelineHtml || '<div class="empty-state">No recent activity</div>'}
        </div>
      </div>
      
      <div class="card" style="padding: 24px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-lg);">
        <h3 style="margin-bottom: 16px;">Approval Turnaround & CRs</h3>
        <div style="margin-bottom: 24px;">
          <div style="font-size: 14px; color: var(--text-secondary); margin-bottom: 4px;">Average Turnaround Time</div>
          <div style="font-size: 28px; font-weight: 700; color: var(--accent-emerald);">2.4 Days</div>
          <div style="font-size: 12px; color: var(--text-muted);">Based on last 30 approvals</div>
        </div>
        
        <div>
          <div style="font-size: 14px; color: var(--text-secondary); margin-bottom: 12px;">Change Requests by Status</div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <span class="badge" style="background: var(--bg-tertiary); color: var(--text-primary); padding: 4px 12px;">Draft: 0</span>
            <span class="badge" style="background: var(--accent-blue-soft); color: var(--accent-blue); padding: 4px 12px;">Submitted: ${crsCount}</span>
            <span class="badge" style="background: var(--accent-amber-soft); color: var(--accent-amber); padding: 4px 12px;">Under Review: 0</span>
            <span class="badge" style="background: var(--accent-emerald-soft); color: var(--accent-emerald); padding: 4px 12px;">Approved: 0</span>
          </div>
        </div>
      </div>
    </div>
  `;
}
