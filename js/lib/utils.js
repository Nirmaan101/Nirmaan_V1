// ============================================================
// Nirmaan — Utility Functions
// Common helpers for formatting, file handling, etc.
// ============================================================

/**
 * Format a date string relative to now
 * @param {string|Date} date - ISO date string or Date object
 * @returns {string}
 */
export function formatRelativeTime(date) {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now - then;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return then.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Format a date string for display
 * @param {string|Date} date
 * @returns {string}
 */
export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Format a short date
 */
export function formatShortDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

/**
 * Format file size
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

/**
 * Read a file as base64 data URL
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Read a file as ArrayBuffer (for hashing)
 * @param {File} file
 * @returns {Promise<ArrayBuffer>}
 */
export function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Truncate text to a max length
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export function truncate(text, maxLength = 60) {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '…';
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/**
 * Get a deterministic color from a string (for avatars)
 * @param {string} str
 * @returns {string}
 */
export function stringToColor(str) {
  const colors = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444', '#f97316',
    '#f59e0b', '#10b981', '#06b6d4', '#6366f1', '#14b8a6'
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

/**
 * Debounce a function
 */
export function debounce(fn, delay = 300) {
  let timer;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Show a toast notification
 */
export function showToast(message, type = 'info', duration = 4000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span style="font-size:18px">${icons[type] || icons.info}</span>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/**
 * Create a version string from a number
 */
export function formatVersion(major, minor = 0) {
  return `v${major}.${minor}`;
}

/**
 * Generate a sheet number
 */
export function generateSheetNumber(discipline, index) {
  const prefixes = {
    ARCHITECTURAL: 'A',
    STRUCTURAL: 'S',
    MEP: 'M',
    LANDSCAPE: 'L',
    CIVIL: 'C',
    INTERIOR: 'I'
  };
  const prefix = prefixes[discipline] || 'X';
  return `${prefix}-${String(index).padStart(3, '0')}`;
}

/**
 * Get file type from MIME type
 */
export function getFileType(mimeType) {
  if (!mimeType) return 'unknown';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf') return 'pdf';
  return 'other';
}

/**
 * Get file extension from name
 */
export function getFileExtension(filename) {
  return filename.split('.').pop().toLowerCase();
}

/**
 * Get user information by user ID or username
 */
export function getUserById(userId) {
  if (!userId) return { id: '', name: 'Unknown User', role: 'Team Member' };

  const userMap = {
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

  return userMap[userId] || { id: userId, name: userId.replace(/^usr_/, 'User '), role: 'Team Member' };
}
