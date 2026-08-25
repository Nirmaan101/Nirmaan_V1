// ============================================================
// Nirmaan — Client-Side Router
// Hash-based SPA routing
// ============================================================

const routes = {};
let currentRoute = null;
let beforeNavigateHook = null;

/**
 * Register a route handler
 * @param {string} path - Route path (e.g., 'dashboard', 'projects/:id')
 * @param {Function} handler - Async function(params) that returns HTML or renders to container
 */
export function registerRoute(path, handler) {
  routes[path] = handler;
}

/**
 * Set a hook that runs before navigation
 * @param {Function} fn - Function that receives (newRoute, params)
 */
export function setBeforeNavigate(fn) {
  beforeNavigateHook = fn;
}

/**
 * Parse the current hash into a route and params
 */
function parseHash() {
  let hash = window.location.hash.slice(1) || 'dashboard';
  const queryIndex = hash.indexOf('?');
  let queryString = '';
  if (queryIndex !== -1) {
    queryString = hash.slice(queryIndex + 1);
    hash = hash.slice(0, queryIndex);
  }
  const parts = hash.split('/');
  
  const queryParams = {};
  if (queryString) {
    queryString.split('&').forEach(pair => {
      const [key, val] = pair.split('=');
      if (key) queryParams[key] = decodeURIComponent(val || '');
    });
  }

  // Try to match routes from most specific to least
  // e.g., 'projects/abc123/documents/doc1' should match 'projects/:id/documents/:docId'
  for (const [pattern, handler] of Object.entries(routes)) {
    const patternParts = pattern.split('/');
    
    if (patternParts.length !== parts.length) continue;
    
    const params = { ...queryParams };
    let match = true;
    
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(':')) {
        params[patternParts[i].slice(1)] = parts[i];
      } else if (patternParts[i] !== parts[i]) {
        match = false;
        break;
      }
    }
    
    if (match) {
      return { route: pattern, handler, params };
    }
  }
  
  return null;
}

/**
 * Navigate to a route
 * @param {string} path - Route path (e.g., 'projects/abc123')
 */
export function navigate(path) {
  window.location.hash = path;
}

/**
 * Initialize the router
 * @param {HTMLElement} container - The element to render routes into
 */
export function initRouter(container) {
  async function handleRoute() {
    const match = parseHash();
    
    if (!match) {
      container.innerHTML = `
        <div class="page-content">
          <div class="empty-state">
            <div class="empty-state-icon">🔍</div>
            <h2 class="empty-state-title">Page Not Found</h2>
            <p class="empty-state-text">The page you're looking for doesn't exist.</p>
            <button class="btn btn-primary" onclick="window.location.hash='dashboard'">Go to Dashboard</button>
          </div>
        </div>
      `;
      return;
    }
    
    // Update sidebar active state
    document.querySelectorAll('.sidebar-link').forEach(link => {
      link.classList.remove('active');
      const linkRoute = link.dataset.route;
      if (linkRoute) {
        const hash = window.location.hash.slice(1) || 'dashboard';
        if (hash === linkRoute || hash.startsWith(linkRoute + '/')) {
          link.classList.add('active');
        }
      }
    });
    
    if (beforeNavigateHook) {
      beforeNavigateHook(match.route, match.params);
    }
    
    currentRoute = match.route;
    
    try {
      await match.handler(container, match.params);
    } catch (error) {
      console.error('Route handler error:', error);
      container.innerHTML = `
        <div class="page-content">
          <div class="empty-state">
            <div class="empty-state-icon">⚠️</div>
            <h2 class="empty-state-title">Something went wrong</h2>
            <p class="empty-state-text">${error.message}</p>
            <button class="btn btn-primary" onclick="window.location.hash='dashboard'">Go to Dashboard</button>
          </div>
        </div>
      `;
    }
  }
  
  window.addEventListener('hashchange', handleRoute);
  handleRoute(); // Handle initial route
}

/**
 * Get the current route
 */
export function getCurrentRoute() {
  return currentRoute;
}
