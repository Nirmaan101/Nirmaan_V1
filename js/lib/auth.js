import { ROLES, DEMO_USERS, PREDEFINED_ACCOUNTS } from './constants.js';

const AUTH_KEY = 'nirmaan_auth';

/**
 * Get the current authenticated user from sessionStorage or localStorage
 * @returns {object|null} - Current user or null
 */
export function getCurrentUser() {
  try {
    const stored = sessionStorage.getItem(AUTH_KEY) || localStorage.getItem(AUTH_KEY) || localStorage.getItem('designvault_auth');
    if (stored) return JSON.parse(stored);
  } catch (e) {
    console.error('Error reading auth:', e);
  }
  return null;
}

/**
 * Get user information by user ID or username
 * @param {string} userId
 * @returns {object} User details object
 */
export function getUserById(userId) {
  if (!userId) return { id: '', name: 'Unknown User', role: 'Team Member' };

  // Check PREDEFINED_ACCOUNTS values
  const predefinedMatch = Object.values(PREDEFINED_ACCOUNTS).find(a => a.id === userId || a.username.toLowerCase() === userId.toLowerCase());
  if (predefinedMatch) return predefinedMatch;

  // Check DEMO_USERS values
  const demoMatch = Object.values(DEMO_USERS).find(u => u.id === userId);
  if (demoMatch) return demoMatch;

  const fallbackMap = {
    'usr_001': { id: 'usr_001', name: 'Rajesh Kapoor', role: 'Owner / Client', org: 'Meridian Properties Ltd.' },
    'usr_002': { id: 'usr_002', name: 'Priya Sharma', role: 'Lead Architect', org: 'Studio Arc Design' },
    'usr_003': { id: 'usr_003', name: 'Arjun Mehta', role: 'Design Consultant', org: 'Vaastu Interiors' },
    'usr_004': { id: 'usr_004', name: 'Vikram Singh', role: 'Structural Engineer', org: 'StrongBuild Engineers' },
    'usr_005': { id: 'usr_005', name: 'Neha Patel', role: 'MEP Engineer', org: 'MEP Solutions Pvt Ltd' },
    'usr_006': { id: 'usr_006', name: 'Suresh Kumar', role: 'PMC Lead', org: 'ProManage Consultants' },
    'usr_007': { id: 'usr_007', name: 'Mohammed Ali', role: 'General Contractor', org: 'BuildCorp Construction' },
    'usr_008': { id: 'usr_008', name: 'Dr. Anita Desai', role: 'Regulatory Officer', org: 'Municipal Building Authority' },
    'usr_009': { id: 'usr_009', name: 'Rohan Verma', role: 'Authority Engineer', org: 'Municipal Authority' }
  };

  return fallbackMap[userId] || { id: userId, name: userId.replace(/^usr_/, 'User '), role: 'Team Member' };
}

/**
 * Login with username and password against predefined accounts
 * @param {string} username
 * @param {string} password
 * @returns {object} { success: boolean, user?: object, message?: string }
 */
export function loginWithCredentials(username, password) {
  if (!username || !password) {
    return { success: false, message: 'Please enter both username and password.' };
  }

  const key = username.trim().toLowerCase();
  const account = PREDEFINED_ACCOUNTS[key];

  if (!account || account.password !== password) {
    return { success: false, message: 'Invalid username or password.' };
  }

  const session = {
    ...account,
    loginAt: new Date().toISOString()
  };

  sessionStorage.setItem(AUTH_KEY, JSON.stringify(session));
  localStorage.setItem(AUTH_KEY, JSON.stringify(session));
  return { success: true, user: session };
}

/**
 * Login as a specific role (for demo switcher)
 * @param {string} roleId - The role ID (e.g., 'OWNER', 'ARCHITECT')
 * @returns {object} - The logged-in user
 */
export function loginAs(roleId) {
  const user = DEMO_USERS[roleId] || Object.values(PREDEFINED_ACCOUNTS).find(a => a.role === roleId);
  if (!user) throw new Error(`Unknown role: ${roleId}`);
  
  const session = {
    ...user,
    loginAt: new Date().toISOString()
  };
  
  sessionStorage.setItem(AUTH_KEY, JSON.stringify(session));
  localStorage.setItem(AUTH_KEY, JSON.stringify(session));
  return session;
}

/**
 * Page auth guard for index.html
 * Redirects to login.html if user is not authenticated.
 */
export function checkAuthGuard() {
  if (!isAuthenticated()) {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

/**
 * Logout the current user and redirect to login page
 */
export function logout() {
  sessionStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem('designvault_auth');
  window.location.href = 'login.html';
}

/**
 * Get all effective role IDs for a user (including direct role, parent role, or sub-roles)
 * @param {object|string} userOrRole - User object or role ID string
 * @returns {string[]}
 */
export function getEffectiveRoles(userOrRole = null) {
  const roleId = typeof userOrRole === 'string' ? userOrRole : (userOrRole ? userOrRole.role : getCurrentUser()?.role);
  if (!roleId || !ROLES[roleId]) return [];

  const roleConfig = ROLES[roleId];
  const effective = [roleId];

  // If sub-role, inherit parent role
  if (roleConfig.parentRole) {
    effective.push(roleConfig.parentRole);
  }

  // If parent role, include all sub-roles
  if (roleConfig.subRoles) {
    effective.push(...roleConfig.subRoles);
  }

  return effective;
}

/**
 * Check if a user's role matches target role (considering sub-role and parent-role hierarchy)
 * @param {string|string[]} targetRoles - Role ID or array of Role IDs
 * @param {object} user - User object (defaults to current user)
 * @returns {boolean}
 */
export function hasRole(targetRoles, user = null) {
  const userEffective = getEffectiveRoles(user);
  const targets = Array.isArray(targetRoles) ? targetRoles : [targetRoles];
  return targets.some(t => userEffective.includes(t));
}

/**
 * Check if user has a specific permission (with parent-role inheritance)
 * @param {string} permission - Permission string
 * @param {object} user - User object (defaults to current user)
 * @returns {boolean}
 */
export function hasPermission(permission, user = null) {
  const currentUser = user || getCurrentUser();
  if (!currentUser) return false;
  
  const role = ROLES[currentUser.role];
  if (!role) return false;
  
  if (role.permissions.includes(permission)) return true;

  // Inherit permissions from parent role if available
  if (role.parentRole && ROLES[role.parentRole]) {
    return ROLES[role.parentRole].permissions.includes(permission);
  }

  return false;
}

/**
 * Check if user can create documents
 */
export function canCreate(user = null) {
  return hasPermission('create', user);
}

/**
 * Check if user can approve at any level
 */
export function canApprove(user = null) {
  const currentUser = user || getCurrentUser();
  if (!currentUser) return false;
  const role = ROLES[currentUser.role];
  if (!role) return false;
  
  if (role.permissions.some(p => p.startsWith('approve'))) return true;

  if (role.parentRole && ROLES[role.parentRole]) {
    return ROLES[role.parentRole].permissions.some(p => p.startsWith('approve'));
  }

  return false;
}

/**
 * Check if user can issue for construction
 */
export function canIssueIFC(user = null) {
  return hasPermission('issue_ifc', user);
}

/**
 * Check if user is an admin
 */
export function isAdmin(user = null) {
  return hasPermission('admin', user);
}

/**
 * Get the role configuration for a user
 */
export function getUserRole(user = null) {
  const currentUser = user || getCurrentUser();
  if (!currentUser) return null;
  return ROLES[currentUser.role] || null;
}

/**
 * Check if user has been authenticated
 */
export function isAuthenticated() {
  return getCurrentUser() !== null;
}
