// ============================================================
// Nirmaan — Main Application
// Entry point: auth, layout, routing
// ============================================================

import { openDatabase } from './lib/database.js';
import { seedDatabase } from './lib/seed.js';
import { getCurrentUser, loginAs, logout, isAuthenticated } from './lib/auth.js';
import { ROLES } from './lib/constants.js';
import { initRouter, registerRoute } from './lib/router.js';
import { stringToColor } from './lib/utils.js';

// Page modules — loaded dynamically to prevent one broken module from killing everything
let renderDashboard, renderProjects, renderNewProject, renderProjectDetail, renderDocumentDetail;
let renderApprovals, renderAudit, renderReports;
const moduleErrors = {};

const V = '?v=' + Date.now();

async function loadPageModules() {
  try {
    const dash = await import('./pages/dashboard.js' + V);
    renderDashboard = dash.renderDashboard;
  } catch (e) { console.error('Failed to load dashboard module:', e); moduleErrors['Dashboard'] = e; }

  try {
    const proj = await import('./pages/projects.js' + V);
    renderProjects = proj.renderProjects;
    renderNewProject = proj.renderNewProject;
    renderProjectDetail = proj.renderProjectDetail;
    renderDocumentDetail = proj.renderDocumentDetail;
  } catch (e) {
    console.error('Failed to load projects module:', e);
    moduleErrors['Projects'] = e;
    moduleErrors['New Project'] = e;
    moduleErrors['Project Detail'] = e;
    moduleErrors['Document Detail'] = e;
  }

  try {
    const appr = await import('./pages/approvals.js' + V);
    renderApprovals = appr.renderApprovals;
  } catch (e) { console.error('Failed to load approvals module:', e); moduleErrors['Approvals'] = e; }

  try {
    const aud = await import('./pages/audit.js' + V);
    renderAudit = aud.renderAudit;
  } catch (e) { console.error('Failed to load audit module:', e); moduleErrors['Audit Trail'] = e; }

  try {
    const rep = await import('./pages/reports.js' + V);
    renderReports = rep.renderReports;
  } catch (e) { console.error('Failed to load reports module:', e); moduleErrors['Reports'] = e; }
}

/**
 * Main init — called from index.html
 */
export async function init() {
  // Page Auth Guard: redirect unauthenticated visitors to dedicated login page
  if (!isAuthenticated()) {
    window.location.href = 'login.html';
    return;
  }

  // 1. Initialize DB
  await openDatabase();
  await seedDatabase();

  // 2. Load page modules (graceful — won't crash if one fails)
  await loadPageModules();

  // 3. Render app layout
  renderAppLayout();
}

/**
 * Renders the login screen with role selection grid
 */
function renderLoginScreen() {
  const app = document.getElementById('app');
  
  const rolesHtml = Object.values(ROLES).map(role => {
    const isSub = !!role.parentRole;
    const parentLabel = role.parentRole && ROLES[role.parentRole] ? ROLES[role.parentRole].label : '';
    return `
      <div class="role-card ${isSub ? 'sub-role-card' : ''}" data-role="${role.id}" style="${isSub ? 'border-left: 3px solid ' + role.color + '; margin-left: 12px;' : ''}">
        <div class="role-icon">${role.icon}</div>
        <div>
          <div style="font-weight: 600; color: var(--text-primary); margin-bottom: 2px;">${role.label}</div>
          <div style="font-size: 11px; color: var(--text-muted); display: flex; align-items: center; gap: 4px;">
            <span>${role.id.replace(/_/g, ' ')}</span>
            ${isSub ? `<span class="badge" style="font-size: 9px; padding: 1px 4px; background: var(--bg-tertiary); color: ${role.color};">Sub-role</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  app.innerHTML = `
    <div class="login-screen">
      <div class="login-card animate-scale-in" style="max-width: 720px;">
        <div class="login-logo">
          <div class="login-logo-icon">🏗️</div>
          <h1>Nirmaan</h1>
        </div>
        <p class="login-subtitle">Secure, version-controlled construction design governance platform.<br>Select a role or sub-role to explore the demo.</p>
        <div class="login-form">
          <div class="login-role-grid">
            ${rolesHtml}
          </div>
        </div>
      </div>
    </div>
  `;

  // Attach click handlers
  app.querySelectorAll('.role-card').forEach(card => {
    card.addEventListener('click', () => {
      const roleId = card.dataset.role;
      loginAs(roleId);
      renderAppLayout();
    });
  });
}

/**
 * Renders the main application shell (Sidebar, Header, Content Area)
 */
function renderAppLayout() {
  const user = getCurrentUser();
  const app = document.getElementById('app');
  const roleInfo = ROLES[user.role] || { label: user.role, icon: '👤' };

  app.innerHTML = `
    <div class="app-layout">
      <!-- Sidebar Navigation -->
      <aside class="sidebar">
        <a class="sidebar-header" href="#dashboard" title="Return to Dashboard">
          <div class="sidebar-logo">🏗️</div>
          <div class="sidebar-brand">Nirmaan</div>
        </a>
        
        <nav class="sidebar-nav">
          <div class="sidebar-section-title">Main Menu</div>
          <a class="sidebar-link active" data-route="dashboard" href="#dashboard">
            <span class="sidebar-link-icon">📊</span>
            Dashboard
          </a>
          <a class="sidebar-link" data-route="projects" href="#projects">
            <span class="sidebar-link-icon">📁</span>
            Projects
          </a>
          <a class="sidebar-link" data-route="approvals" href="#approvals">
            <span class="sidebar-link-icon">✅</span>
            Approvals
          </a>
          
          <div class="sidebar-section-title">System</div>
          <a class="sidebar-link" data-route="audit" href="#audit">
            <span class="sidebar-link-icon">🛡️</span>
            Audit Trail
          </a>
          <a class="sidebar-link" data-route="reports" href="#reports">
            <span class="sidebar-link-icon">📈</span>
            Reports
          </a>
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user" id="sidebar-user-btn">
            <div class="sidebar-avatar" style="background: ${stringToColor(user.name)}">${user.avatar || user.name.substring(0, 2).toUpperCase()}</div>
            <div class="sidebar-user-info">
              <div class="sidebar-user-name">${user.name}</div>
              <div class="sidebar-user-role">${roleInfo.label}</div>
            </div>
          </div>
        </div>
      </aside>

      <!-- Main Content Area -->
      <main class="main-content">
        <!-- Top Header -->
        <header class="header">
          <div class="header-left">
            <div class="header-breadcrumbs" id="breadcrumbs">
              <span class="crumb current">Dashboard</span>
            </div>
          </div>
          
          <div class="header-right">
            <div class="header-search">
              <span class="search-icon">🔍</span>
              <input type="text" placeholder="Search projects, documents...">
            </div>
            
            <!-- Theme Switcher Toggle (immediately left of notification bell) -->
            <button class="theme-toggle-btn" id="theme-toggle-btn" title="Toggle Light / Dark Mode">
              <span id="theme-toggle-icon">🌙</span>
            </button>

            <!-- Notification Bell with Interactive Dropdown -->
            <div class="notification-container" id="notification-container">
              <button class="notification-btn" id="notification-bell-btn" title="Notifications">
                🔔
                <span class="notification-badge" id="notification-badge-count">3</span>
              </button>

              <div class="notification-dropdown" id="notification-dropdown" style="display:none;">
                <div class="notification-header">
                  <div class="notification-title">
                    <span>🔔 Notifications</span>
                  </div>
                  <button class="notification-mark-read" id="btn-mark-all-read">Mark all as read</button>
                </div>
                <div class="notification-list" id="notification-list"></div>
              </div>
            </div>
            
            <!-- Logout Button -->
            <button class="btn btn-ghost" id="btn-header-logout" style="color: var(--accent-red); display: flex; align-items: center; gap: 6px; border: 1px solid rgba(239,68,68,0.2);">
              <span>🚪</span>
              <span>Logout</span>
            </button>
          </div>
        </header>

        <!-- Dynamic Route Content -->
        <div id="route-container" class="page-content"></div>
      </main>
    </div>
  `;

  // Setup interactivity
  setupHeaderActions();
  setupRoutes();
}

/**
 * Manage header buttons (Logout, Theme Switcher & Interactive Notifications)
 */
function setupHeaderActions() {
  const logoutBtn = document.getElementById('btn-header-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      logout();
    });
  }

  const themeBtn = document.getElementById('theme-toggle-btn');
  const themeIcon = document.getElementById('theme-toggle-icon');

  const syncThemeUI = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    if (themeIcon) {
      themeIcon.textContent = currentTheme === 'light' ? '☀️' : '🌙';
    }
  };

  syncThemeUI();

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const nextTheme = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', nextTheme);
      if (document.body) document.body.setAttribute('data-theme', nextTheme);
      localStorage.setItem('nirmaan_theme', nextTheme);
      syncThemeUI();
    });
  }

  // ---- Notifications Interactivity ----
  const initialNotifications = [
    {
      id: 'notif_001',
      projectName: 'Marina Bay Tower',
      title: 'New RFI Raised on Lobby Ceiling Void Depth',
      sender: 'Siddharth',
      role: 'Contractor',
      time: '12 mins ago',
      unread: true,
      route: 'projects/proj_001'
    },
    {
      id: 'notif_002',
      projectName: 'Metro Station Line 4',
      title: 'Ventilation Shaft Relocation CR Approved',
      sender: 'Devansh',
      role: 'Authority Engineer',
      time: '2 hours ago',
      unread: true,
      route: 'projects/proj_003'
    },
    {
      id: 'notif_003',
      projectName: 'Greenfield Residences',
      title: 'Solar Assessment Environmental Clearance Uploaded',
      sender: 'Suresh Kumar',
      role: 'PMC',
      time: '4 hours ago',
      unread: true,
      route: 'projects/proj_002'
    },
    {
      id: 'notif_004',
      projectName: 'Heritage Hotel Restoration',
      title: 'Lime Mortar Mix Ratio RFI Answered & Resolved',
      sender: 'Shree',
      role: 'Lead Architect',
      time: 'Yesterday',
      unread: false,
      route: 'projects/proj_004'
    }
  ];

  let notifications = [...initialNotifications];

  const bellBtn = document.getElementById('notification-bell-btn');
  const dropdown = document.getElementById('notification-dropdown');
  const badge = document.getElementById('notification-badge-count');
  const list = document.getElementById('notification-list');
  const markReadBtn = document.getElementById('btn-mark-all-read');

  function renderNotificationsUI() {
    const unreadCount = notifications.filter(n => n.unread).length;
    if (badge) {
      if (unreadCount > 0) {
        badge.textContent = unreadCount;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    if (list) {
      if (notifications.length === 0) {
        list.innerHTML = `<div class="notification-empty">🎉 No notifications at this time!</div>`;
        return;
      }

      list.innerHTML = notifications.map(n => `
        <div class="notification-item ${n.unread ? 'unread' : ''}" data-id="${n.id}" data-route="${n.route}">
          ${n.unread ? '<div class="notification-dot"></div>' : '<div style="width:8px;"></div>'}
          <div class="notification-content">
            <div class="notification-project-tag">${n.projectName}</div>
            <div class="notification-item-title">${n.title}</div>
            <div class="notification-meta">
              <span>👤 ${n.sender} (${n.role})</span>
              <span>${n.time}</span>
            </div>
          </div>
        </div>
      `).join('');

      list.querySelectorAll('.notification-item').forEach(item => {
        item.addEventListener('click', () => {
          const id = item.dataset.id;
          const route = item.dataset.route;
          const target = notifications.find(n => n.id === id);
          if (target) target.unread = false;
          renderNotificationsUI();
          if (dropdown) dropdown.style.display = 'none';
          if (route) window.location.hash = route;
        });
      });
    }
  }

  if (bellBtn && dropdown) {
    renderNotificationsUI();

    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
    });

    if (markReadBtn) {
      markReadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        notifications.forEach(n => n.unread = false);
        renderNotificationsUI();
      });
    }

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target) && !bellBtn.contains(e.target)) {
        dropdown.style.display = 'none';
      }
    });
  }
}

/**
 * Coming Soon placeholder for unloaded modules
 */
function comingSoon(container, params, name) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">${name}</h1>
    </div>
    <div class="card" style="text-align: center; padding: 80px 20px;">
      <div style="font-size: 64px; margin-bottom: 24px;">🚧</div>
      <h2 style="font-size: 24px; font-weight: 700; margin-bottom: 12px;">Coming Soon</h2>
      <p style="color: var(--text-secondary); max-width: 400px; margin: 0 auto 20px;">This module is under development.</p>
      <button class="btn btn-primary" onclick="window.location.hash='dashboard'">Return to Dashboard</button>
    </div>
  `;
}

/**
 * Safely call a page renderer, falling back to comingSoon
 */
function safePage(fn, name) {
  return async (container, params) => {
    if (fn) {
      try {
        await fn(container, params);
      } catch (err) {
        console.error(`Error rendering ${name}:`, err);
        container.innerHTML = `
          <div class="page-header"><h1 class="page-title">${name}</h1></div>
          <div class="card" style="padding: 40px; text-align: center;">
            <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
            <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 8px;">Error Loading Page</h2>
            <p style="color: var(--text-secondary);">${err.message}</p>
            <pre style="margin-top: 16px; font-size: 12px; color: var(--text-muted); text-align: left; max-width: 600px; margin-left: auto; margin-right: auto; overflow: auto; padding: 16px; background: var(--bg-input); border-radius: 8px;">${err.stack || ''}</pre>
          </div>
        `;
      }
    } else if (moduleErrors[name]) {
      const err = moduleErrors[name];
      container.innerHTML = `
        <div class="page-header"><h1 class="page-title">${name}</h1></div>
        <div class="card" style="padding: 40px; text-align: center;">
          <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
          <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 8px;">Module Import Error</h2>
          <p style="color: var(--text-secondary);">${err.message}</p>
          <pre style="margin-top: 16px; font-size: 12px; color: var(--text-muted); text-align: left; max-width: 600px; margin-left: auto; margin-right: auto; overflow: auto; padding: 16px; background: var(--bg-input); border-radius: 8px;">${err.stack || ''}</pre>
        </div>
      `;
    } else {
      comingSoon(container, params, name);
    }
  };
}

/**
 * Configure app routing
 */
function setupRoutes() {
  const container = document.getElementById('route-container');

  // Register all routes with safe wrappers
  registerRoute('dashboard', safePage(renderDashboard, 'Dashboard'));
  registerRoute('projects', safePage(renderProjects, 'Projects'));
  registerRoute('projects/new', safePage(renderNewProject, 'New Project'));
  registerRoute('projects/:id', safePage(renderProjectDetail, 'Project Detail'));
  registerRoute('projects/:id/documents', safePage((c, p) => renderProjectDetail(c, { ...p, tab: 'documents' }), 'Project Documents'));
  registerRoute('projects/:id/cr', safePage((c, p) => renderProjectDetail(c, { ...p, tab: 'cr' }), 'Project Change Requests'));
  registerRoute('projects/:id/rfi', safePage((c, p) => renderProjectDetail(c, { ...p, tab: 'rfi' }), 'Project RFIs'));
  registerRoute('projects/:id/delays', safePage((c, p) => renderProjectDetail(c, { ...p, tab: 'delays' }), 'Project Delays'));
  registerRoute('projects/:id/financials', safePage((c, p) => renderProjectDetail(c, { ...p, tab: 'financials' }), 'Project Financials'));
  registerRoute('projects/:id/clearances', safePage((c, p) => renderProjectDetail(c, { ...p, tab: 'clearances' }), 'Project Clearances'));
  registerRoute('projects/:id/documents/:docId', safePage(renderDocumentDetail, 'Document Detail'));
  registerRoute('documents', safePage((c) => { window.location.hash = 'projects'; }, 'Documents'));
  registerRoute('documents/:id', safePage(renderDocumentDetail, 'Document Detail'));
  registerRoute('approvals', safePage(renderApprovals, 'Approvals'));
  registerRoute('audit', safePage(renderAudit, 'Audit Trail'));
  registerRoute('reports', safePage(renderReports, 'Reports'));
  
  // Breadcrumb updater
  import('./lib/router.js').then(module => {
    module.setBeforeNavigate((route, params) => {
      const breadcrumbs = document.getElementById('breadcrumbs');
      if (!breadcrumbs) return;
      
      const rawHash = window.location.hash.slice(1) || 'dashboard';
      const cleanHash = rawHash.split('?')[0];
      const parts = cleanHash.split('/');
      
      let html = '';
      let currentPath = '';
      
      parts.forEach((part, index) => {
        if (!part) return;
        currentPath += (index > 0 ? '/' : '') + part;
        let label = part.charAt(0).toUpperCase() + part.slice(1).replace(/-/g, ' ');
        
        if (index > 0) html += '<span class="separator"> / </span>';
        if (index === parts.length - 1) {
          html += `<span class="crumb current">${escapeHtml(label)}</span>`;
        } else {
          html += `<span class="crumb" style="cursor:pointer;" onclick="window.location.hash='${currentPath}'">${escapeHtml(label)}</span>`;
        }
      });
      
      breadcrumbs.innerHTML = html || '<span class="crumb current">Dashboard</span>';

      // Update sidebar active state
      document.querySelectorAll('.sidebar-link').forEach(link => {
        link.classList.remove('active');
        const linkRoute = link.dataset.route;
        if (linkRoute && (cleanHash === linkRoute || cleanHash.startsWith(linkRoute + '/'))) {
          link.classList.add('active');
        }
      });
    });
    
    module.initRouter(container);
  });
}
