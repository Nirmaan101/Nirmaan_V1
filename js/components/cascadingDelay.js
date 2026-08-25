// ============================================================
// Nirmaan — Cascading Downstream Impact Visualizer
// Shows how upstream deliverable delays propagate through PMC, Owner, and Site Execution
// ============================================================

import { escapeHtml } from '../lib/utils.js';

/**
 * Render the Cascading Downstream Impact Visualizer Component
 * @param {Object} doc Document record
 * @param {number} delayDays Delay in days
 * @returns {string} HTML markup
 */
export function renderCascadingDelayVisualizer(doc, delayDays = 0) {
  if (!delayDays || delayDays <= 0) {
    return `
      <div class="card" style="padding:16px;background:var(--accent-emerald-soft);border:1px solid var(--accent-emerald);margin-bottom:20px;">
        <div style="display:flex;align-items:center;gap:12px;color:var(--accent-emerald);">
          <span style="font-size:24px;">✅</span>
          <div>
            <strong style="font-size:14px;">ON SCHEDULE — NO CASCADING DELAY DETECTED</strong>
            <p style="font-size:12px;margin:2px 0 0 0;opacity:0.9;">Deliverable is progressing on time with zero downstream schedule impact.</p>
          </div>
        </div>
      </div>
    `;
  }

  const rootCause = doc.rootCause || 'Pending multidisciplinary coordination inputs';
  const impacts = doc.downstreamImpacts || [
    `PMC Review start postponed (+${delayDays} days)`,
    `Owner Stage Sign-off delayed (+${delayDays} days)`,
    `Downstream Site Construction Pour postponed (+${delayDays} days)`
  ];

  const steps = [
    {
      num: 1,
      title: 'Design Submission Delayed',
      org: doc.responsibleOrg || 'Design Firm',
      badge: `🔴 +${delayDays} DAYS LATE`,
      detail: `Root Cause: "${escapeHtml(rootCause)}"`,
      active: true,
      color: 'var(--accent-red)'
    },
    {
      num: 2,
      title: 'PMC Coordination Review Postponed',
      org: 'PMC Consultant',
      badge: `⏳ +${delayDays} DAYS IMPACT`,
      detail: `PMC review queue start shifted per schedule buffer loss`,
      active: true,
      color: 'var(--accent-amber)'
    },
    {
      num: 3,
      title: 'Owner Stage Approval Delayed',
      org: 'Owner / Client',
      badge: `⚠️ +${delayDays} DAYS IMPACT`,
      detail: `Final IFC sign-off & financial clearance postponed`,
      active: true,
      color: 'var(--accent-amber)'
    },
    {
      num: 4,
      title: 'Site Execution / Construction Impact',
      org: 'Contractor',
      badge: `🏗️ +${delayDays} DAYS CRITICAL PATH`,
      detail: `Site foundation / rebar shuttering pour postponed`,
      active: true,
      color: 'var(--accent-red)'
    }
  ];

  return `
    <div class="card" style="padding:20px;margin-bottom:24px;border:1px solid rgba(239,68,68,0.3);background:var(--bg-card);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;border-bottom:1px solid var(--border-color);padding-bottom:12px;">
        <div>
          <h3 style="font-size:15px;font-weight:700;color:var(--accent-red);margin:0 0 4px 0;display:flex;align-items:center;gap:8px;">
            <span>⛓️ Cascading Downstream Delay Impact Visualizer</span>
            <span class="badge badge-red" style="font-weight:700;">🔴 ${delayDays} DAYS OVERDUE</span>
          </h3>
          <p style="font-size:12px;color:var(--text-muted);margin:0;">Upstream deliverable delay propagation chain across project stakeholders</p>
        </div>
        <div style="text-align:right;">
          <span style="font-size:11px;color:var(--text-muted);">Responsible Org:</span>
          <strong style="font-size:12px;color:var(--text-primary);display:block;">${escapeHtml(doc.responsibleOrg || 'Design Firm')}</strong>
        </div>
      </div>

      <!-- Step-by-step Cascading Flow -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px;margin-bottom:16px;position:relative;">
        ${steps.map((stg) => `
          <div style="padding:14px;background:var(--bg-input);border-left:4px solid ${stg.color};border-radius:var(--radius-sm);position:relative;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
              <span style="font-size:11px;font-weight:700;color:${stg.color};">STEP ${stg.num} • ${escapeHtml(stg.org)}</span>
              <span style="font-size:10px;font-weight:700;padding:2px 6px;border-radius:10px;background:rgba(239,68,68,0.15);color:var(--accent-red);">${stg.badge}</span>
            </div>
            <h4 style="font-size:13px;font-weight:700;color:var(--text-primary);margin:0 0 6px 0;">${escapeHtml(stg.title)}</h4>
            <p style="font-size:11px;color:var(--text-secondary);margin:0;line-height:1.4;">${stg.detail}</p>
          </div>
        `).join('')}
      </div>

      <!-- Governance Delay Summary Banner -->
      <div style="padding:14px 16px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.2);border-radius:var(--radius-md);">
        <div style="font-size:12px;font-weight:700;color:var(--accent-red);margin-bottom:6px;display:flex;align-items:center;gap:6px;">
          <span>📋 DELAY GOVERNANCE SUMMARY</span>
        </div>
        <div style="font-size:12px;color:var(--text-primary);line-height:1.6;">
          <strong>[Deliverable]:</strong> ${escapeHtml(doc.sheetNumber)} ${escapeHtml(doc.title)} &nbsp;|&nbsp;
          <strong>[Responsible Org]:</strong> ${escapeHtml(doc.responsibleOrg || 'Design Firm')} &nbsp;|&nbsp;
          <strong>[Root Cause]:</strong> <em style="color:var(--accent-amber);">${escapeHtml(rootCause)}</em>
        </div>
        <div style="margin-top:8px;font-size:12px;color:var(--text-secondary);">
          <strong>[Downstream Affected Processes]:</strong>
          <ul style="margin:4px 0 0 16px;padding:0;">
            ${impacts.map(imp => `<li style="margin-bottom:2px;">${escapeHtml(imp)}</li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  `;
}
