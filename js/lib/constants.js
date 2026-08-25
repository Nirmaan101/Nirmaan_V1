// ============================================================
// Nirmaan — Constants & Configuration
// All roles, statuses, disciplines, and workflow definitions
// ============================================================

export const APP_NAME = 'Nirmaan';
export const APP_VERSION = '1.0.0';

// ---- Stakeholder Roles ----
export const ROLES = {
  OWNER: {
    id: 'OWNER',
    label: 'Owner / Client',
    icon: '🏢',
    color: '#f59e0b',
    permissions: ['read', 'comment', 'approve_final', 'issue_ifc', 'admin', 'view_audit']
  },
  DESIGN_CONSULTANT: {
    id: 'DESIGN_CONSULTANT',
    label: 'Design Consultant Firm',
    icon: '🎨',
    color: '#ec4899',
    isParent: true,
    subRoles: ['ARCHITECT', 'STRUCTURAL_ENGINEER', 'MEP_ENGINEER'],
    permissions: ['read', 'create', 'submit', 'comment', 'approve_design', 'approve_structural', 'approve_mep', 'view_audit']
  },
  ARCHITECT: {
    id: 'ARCHITECT',
    label: 'Lead Architect',
    icon: '📐',
    color: '#8b5cf6',
    parentRole: 'DESIGN_CONSULTANT',
    permissions: ['read', 'create', 'submit', 'comment', 'approve_design', 'view_audit']
  },
  STRUCTURAL_ENGINEER: {
    id: 'STRUCTURAL_ENGINEER',
    label: 'Structural Engineer',
    icon: '🏗️',
    color: '#3b82f6',
    parentRole: 'DESIGN_CONSULTANT',
    permissions: ['read', 'create', 'submit', 'comment', 'approve_structural', 'view_audit']
  },
  MEP_ENGINEER: {
    id: 'MEP_ENGINEER',
    label: 'MEP Engineer',
    icon: '⚡',
    color: '#f97316',
    parentRole: 'DESIGN_CONSULTANT',
    permissions: ['read', 'create', 'submit', 'comment', 'approve_mep', 'view_audit']
  },
  PMC: {
    id: 'PMC',
    label: 'Project Management Consultant',
    icon: '🔧',
    color: '#06b6d4',
    permissions: ['read', 'comment', 'approve_process', 'issue_ifc', 'admin', 'view_audit']
  },
  CONTRACTOR: {
    id: 'CONTRACTOR',
    label: 'Contractor / GC',
    icon: '👷',
    color: '#10b981',
    permissions: ['read', 'submit_shop', 'comment', 'approve_constructability', 'view_audit']
  },
  AUTHORITY: {
    id: 'AUTHORITY',
    label: 'Authority (Regulatory)',
    icon: '🏛️',
    color: '#ef4444',
    permissions: ['read', 'comment', 'approve_regulatory', 'view_audit']
  },
  AUTHORITY_ENGINEER: {
    id: 'AUTHORITY_ENGINEER',
    label: 'Authority Engineer',
    icon: '🛡️',
    color: '#14b8a6',
    permissions: ['read', 'comment', 'view_audit']
  },
  SITE_SUPERVISOR: {
    id: 'SITE_SUPERVISOR',
    label: 'Site Supervisor',
    icon: '🥾',
    color: '#10b981',
    permissions: ['read', 'comment', 'inspect_site', 'view_audit']
  },
  QUALITY_AUDITOR: {
    id: 'QUALITY_AUDITOR',
    label: 'Quality Auditor',
    icon: '🔍',
    color: '#8b5cf6',
    permissions: ['read', 'comment', 'audit_quality', 'view_audit']
  },
  SAFETY_OFFICER: {
    id: 'SAFETY_OFFICER',
    label: 'Safety Officer',
    icon: '🦺',
    color: '#ef4444',
    permissions: ['read', 'comment', 'audit_safety', 'view_audit']
  },
  PROCUREMENT_MANAGER: {
    id: 'PROCUREMENT_MANAGER',
    label: 'Procurement Manager',
    icon: '📦',
    color: '#f59e0b',
    permissions: ['read', 'comment', 'manage_procurement', 'view_audit']
  },
  BILLING_ENGINEER: {
    id: 'BILLING_ENGINEER',
    label: 'Billing Engineer',
    icon: '💳',
    color: '#06b6d4',
    permissions: ['read', 'comment', 'manage_billing', 'view_audit']
  }
};

// ---- Predefined User Accounts ----
export const PREDEFINED_ACCOUNTS = {
  'aditya': { id: 'usr_aditya', username: 'Aditya', password: 'Aditya!', name: 'Aditya', email: 'aditya@nirmaan.com', org: 'Nirmaan Project Management', role: 'PMC', avatar: 'AD' },
  'devansh': { id: 'usr_devansh', username: 'Devansh', password: 'Devansh!', name: 'Devansh', email: 'devansh@authority.gov', org: 'Municipal Authority', role: 'AUTHORITY_ENGINEER', avatar: 'DV' },
  'shree': { id: 'usr_shree', username: 'Shree', password: 'Shree!', name: 'Shree', email: 'shree@designstudio.com', org: 'Studio Arc Design', role: 'ARCHITECT', avatar: 'SH' },
  'aarav': { id: 'usr_aarav', username: 'Aarav', password: 'Aarav!', name: 'Aarav', email: 'aarav@structeng.com', org: 'StrongBuild Engineers', role: 'STRUCTURAL_ENGINEER', avatar: 'AR' },
  'abhijeet': { id: 'usr_abhijeet', username: 'Abhijeet', password: 'Abhijeet!', name: 'Abhijeet', email: 'abhijeet@mepworks.com', org: 'MEP Solutions Pvt Ltd', role: 'MEP_ENGINEER', avatar: 'AB' },
  'siddharth': { id: 'usr_siddharth', username: 'Siddharth', password: 'Siddharth!', name: 'Siddharth', email: 'siddharth@buildcorp.com', org: 'BuildCorp Construction', role: 'CONTRACTOR', avatar: 'SI' },
  'sandeep': { id: 'usr_sandeep', username: 'Sandeep', password: 'Sandeep!', name: 'Sandeep', email: 'sandeep@meridian.com', org: 'Meridian Properties Ltd.', role: 'OWNER', avatar: 'SA' },
  'sarika': { id: 'usr_sarika', username: 'Sarika', password: 'Sarika!', name: 'Sarika', email: 'sarika@siteops.com', org: 'BuildCorp Site Operations', role: 'SITE_SUPERVISOR', avatar: 'SR' },
  'arnav': { id: 'usr_arnav', username: 'Arnav', password: 'Arnav!', name: 'Arnav', email: 'arnav@qualityaudit.com', org: 'Apex Quality Control', role: 'QUALITY_AUDITOR', avatar: 'RN' },
  'sharvil': { id: 'usr_sharvil', username: 'Sharvil', password: 'Sharvil!', name: 'Sharvil', email: 'sharvil@safetyfirst.com', org: 'SafetyFirst Shield Corp', role: 'SAFETY_OFFICER', avatar: 'SV' },
  'ritvik': { id: 'usr_ritvik', username: 'Ritvik', password: 'Ritvik!', name: 'Ritvik', email: 'ritvik@procureplus.com', org: 'ProcurePlus Supply', role: 'PROCUREMENT_MANAGER', avatar: 'RT' },
  'daksh': { id: 'usr_daksh', username: 'Daksh', password: 'Daksh!', name: 'Daksh', email: 'daksh@finances.com', org: 'InfraBilling Consultants', role: 'BILLING_ENGINEER', avatar: 'DK' }
};

// ---- Demo Users ----
export const DEMO_USERS = {
  OWNER: { id: 'usr_001', name: 'Rajesh Kapoor', email: 'rajesh@meridian.com', org: 'Meridian Properties Ltd.', role: 'OWNER', avatar: 'RK' },
  DESIGN_CONSULTANT: { id: 'usr_003', name: 'Arjun Mehta', email: 'arjun@interiors.com', org: 'Vaastu Interiors & Design Firm', role: 'DESIGN_CONSULTANT', avatar: 'AM' },
  ARCHITECT: { id: 'usr_002', name: 'Priya Sharma', email: 'priya@designstudio.com', org: 'Studio Arc Design', role: 'ARCHITECT', avatar: 'PS' },
  STRUCTURAL_ENGINEER: { id: 'usr_004', name: 'Vikram Singh', email: 'vikram@structeng.com', org: 'StrongBuild Engineers', role: 'STRUCTURAL_ENGINEER', avatar: 'VS' },
  MEP_ENGINEER: { id: 'usr_005', name: 'Neha Patel', email: 'neha@mepworks.com', org: 'MEP Solutions Pvt Ltd', role: 'MEP_ENGINEER', avatar: 'NP' },
  PMC: { id: 'usr_006', name: 'Suresh Kumar', email: 'suresh@pmc.com', org: 'ProManage Consultants', role: 'PMC', avatar: 'SK' },
  CONTRACTOR: { id: 'usr_007', name: 'Mohammed Ali', email: 'ali@buildcorp.com', org: 'BuildCorp Construction', role: 'CONTRACTOR', avatar: 'MA' },
  AUTHORITY: { id: 'usr_008', name: 'Dr. Anita Desai', email: 'anita@municipality.gov', org: 'Municipal Building Authority', role: 'AUTHORITY', avatar: 'AD' },
  AUTHORITY_ENGINEER: { id: 'usr_009', name: 'Rohan Verma', email: 'rohan@authority.gov', org: 'Municipal Building Authority', role: 'AUTHORITY_ENGINEER', avatar: 'RV' }
};

// ---- Document Statuses ----
// ---- Document Statuses (Construction Drawing Lifecycle) ----
export const DOC_STATUS = {
  DRAFT: { id: 'DRAFT', label: 'Draft (Internal)', color: 'gray', icon: '✏️', badgeClass: 'badge-gray' },
  UNDER_REVIEW: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', icon: '🔍', badgeClass: 'badge-blue' },
  COMMENTS_RAISED: { id: 'COMMENTS_RAISED', label: 'Comments Raised', color: 'amber', icon: '💬', badgeClass: 'badge-amber' },
  REVISE_RESUBMIT: { id: 'REVISE_RESUBMIT', label: 'Revise & Resubmit', color: 'orange', icon: '🔄', badgeClass: 'badge-amber' },
  APPROVED: { id: 'APPROVED', label: 'Approved', color: 'cyan', icon: '👍', badgeClass: 'badge-blue' },
  IFC: { id: 'IFC', label: 'Issued For Construction', color: 'emerald', icon: '✅', badgeClass: 'badge-emerald' },
  SUPERSEDED: { id: 'SUPERSEDED', label: 'Superseded', color: 'gray', icon: '📦', badgeClass: 'badge-gray' },
  
  // Backward-compatibility aliases
  WIP: { id: 'DRAFT', label: 'Draft (Internal)', color: 'gray', icon: '✏️', badgeClass: 'badge-gray' },
  INTERNAL_REVIEW: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', icon: '🔍', badgeClass: 'badge-blue' },
  SHARED: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', icon: '🔍', badgeClass: 'badge-blue' },
  MULTI_REVIEW: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', icon: '🔍', badgeClass: 'badge-blue' },
  CONSTRUCTABILITY: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', icon: '🔍', badgeClass: 'badge-blue' },
  OWNER_APPROVAL: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', icon: '🔍', badgeClass: 'badge-blue' },
  ARCHIVED: { id: 'SUPERSEDED', label: 'Superseded', color: 'gray', icon: '📦', badgeClass: 'badge-gray' }
};

// ---- Disciplines ----
export const DISCIPLINES = {
  ARCHITECTURAL: { id: 'ARCHITECTURAL', label: 'Architectural', abbr: 'ARCH', color: '#a78bfa', cssClass: 'discipline-arch' },
  STRUCTURAL: { id: 'STRUCTURAL', label: 'Structural', abbr: 'STRUCT', color: '#60a5fa', cssClass: 'discipline-struct' },
  MEP: { id: 'MEP', label: 'MEP', abbr: 'MEP', color: '#fb923c', cssClass: 'discipline-mep' },
  LANDSCAPE: { id: 'LANDSCAPE', label: 'Landscape', abbr: 'LAND', color: '#34d399', cssClass: 'discipline-landscape' },
  CIVIL: { id: 'CIVIL', label: 'Civil', abbr: 'CIVIL', color: '#fbbf24', cssClass: 'discipline-civil' },
  ENVIRONMENTAL: { id: 'ENVIRONMENTAL', label: 'Environmental', abbr: 'ENV', color: '#10b981', cssClass: 'discipline-landscape' },
  REGULATORY: { id: 'REGULATORY', label: 'Regulatory', abbr: 'REG', color: '#ef4444', cssClass: 'discipline-civil' },
  INTERIOR: { id: 'INTERIOR', label: 'Interior', abbr: 'INT', color: '#f472b6', cssClass: 'discipline-arch' }
};

// ---- Project Stages ----
export const PROJECT_STAGES = [
  { id: 'CONCEPT', label: 'Concept', abbr: 'CON' },
  { id: 'SCHEMATIC', label: 'Schematic Design', abbr: 'SD' },
  { id: 'DESIGN_DEV', label: 'Design Development', abbr: 'DD' },
  { id: 'CONSTRUCTION_DOCS', label: 'Construction Documents', abbr: 'CD' },
  { id: 'TENDER', label: 'Tender / Bid', abbr: 'TD' },
  { id: 'CONSTRUCTION', label: 'Construction', abbr: 'CN' },
  { id: 'HANDOVER', label: 'Handover', abbr: 'HO' }
];

// ---- Suitability Codes (ISO 19650) ----
export const SUITABILITY_CODES = {
  S0: { id: 'S0', label: 'WIP – Work in Progress' },
  S1: { id: 'S1', label: 'S1 – For Coordination' },
  S2: { id: 'S2', label: 'S2 – For Information' },
  S3: { id: 'S3', label: 'S3 – For Review & Comment' },
  S4: { id: 'S4', label: 'S4 – For Stage Approval' },
  S6: { id: 'S6', label: 'S6 – For PIM Authorization' },
  S7: { id: 'S7', label: 'S7 – For AIM Authorization' },
  D1: { id: 'D1', label: 'D1 – Costing' },
  D2: { id: 'D2', label: 'D2 – Tender' },
  D3: { id: 'D3', label: 'D3 – Contractor Design' },
  D4: { id: 'D4', label: 'D4 – Manufacture / Procure' }
};

// ---- Design Change Request (DCR) Statuses ----
export const DCR_STATUS = {
  DRAFT: { id: 'DRAFT', label: 'Draft', color: 'gray', badgeClass: 'badge-gray' },
  IMPACT_ASSESSMENT: { id: 'IMPACT_ASSESSMENT', label: 'Impact Assessment', color: 'amber', badgeClass: 'badge-amber' },
  UNDER_REVIEW: { id: 'UNDER_REVIEW', label: 'Under Review', color: 'blue', badgeClass: 'badge-blue' },
  APPROVED: { id: 'APPROVED', label: 'Approved', color: 'emerald', badgeClass: 'badge-emerald' },
  REJECTED: { id: 'REJECTED', label: 'Rejected', color: 'red', badgeClass: 'badge-red' },
  IMPLEMENTED: { id: 'IMPLEMENTED', label: 'Implemented', color: 'purple', badgeClass: 'badge-purple' }
};

export const CR_STATUS = DCR_STATUS;

// ---- DCR Trigger Categories ----
export const DCR_CATEGORIES = [
  { id: 'SITE_CONDITIONS', label: 'Site Conditions & Survey' },
  { id: 'CLASH_DETECTION', label: 'Clash Detection & Coordination' },
  { id: 'MATERIAL_AVAILABILITY', label: 'Material Availability & Lead Time' },
  { id: 'CONSTRUCTABILITY', label: 'Constructability & Method Change' },
  { id: 'SAFETY_COMPLIANCE', label: 'Safety & Regulatory Mandate' },
  { id: 'COST_OPTIMIZATION', label: 'Cost Optimization & Value Engineering' }
];

// ---- RFI Statuses ----
export const RFI_STATUS = {
  OPEN: { id: 'OPEN', label: 'Open', color: 'blue' },
  ASSIGNED: { id: 'ASSIGNED', label: 'Assigned', color: 'amber' },
  ANSWERED: { id: 'ANSWERED', label: 'Answered', color: 'emerald' },
  CLOSED: { id: 'CLOSED', label: 'Closed', color: 'gray' }
};

// ---- Audit Actions ----
export const AUDIT_ACTIONS = {
  PROJECT_CREATED: 'PROJECT_CREATED',
  DOCUMENT_UPLOADED: 'DOCUMENT_UPLOADED',
  UPLOAD: 'DOCUMENT_UPLOADED',
  SUBMISSION: 'SUBMISSION',
  REVISION_CREATED: 'REVISION_CREATED',
  REVISION: 'REVISION_CREATED',
  STATUS_CHANGED: 'STATUS_CHANGED',
  REVIEW_SUBMITTED: 'REVIEW_SUBMITTED',
  COMMENT_ADDED: 'COMMENT_ADDED',
  COMMENT: 'COMMENT_ADDED',
  APPROVAL_SIGNED: 'APPROVAL_SIGNED',
  APPROVAL: 'APPROVAL_SIGNED',
  APPROVAL_REJECTED: 'APPROVAL_REJECTED',
  CR_CREATED: 'CR_CREATED',
  DCR_EVENT: 'DCR_EVENT',
  CR_STATUS_CHANGED: 'CR_STATUS_CHANGED',
  RFI_CREATED: 'RFI_CREATED',
  RFI_RESPONDED: 'RFI_RESPONDED',
  STAGE_COMPLETED: 'STAGE_COMPLETED',
  MEMBER_ADDED: 'MEMBER_ADDED',
  IFC_ISSUED: 'IFC_ISSUED',
  SUPERSEDED: 'SUPERSEDED'
};

// ---- Approval Workflow Steps ----
export const APPROVAL_STEPS = [
  { id: 'internal_review', label: 'Internal Review', requiredRoles: ['ARCHITECT', 'DESIGN_CONSULTANT'], quorum: 1 },
  { id: 'shared_coordination', label: 'Shared Coordination', requiredRoles: ['STRUCTURAL_ENGINEER', 'MEP_ENGINEER'], quorum: 2 },
  { id: 'constructability', label: 'Constructability Review', requiredRoles: ['CONTRACTOR'], quorum: 1 },
  { id: 'owner_approval', label: 'Owner Approval', requiredRoles: ['OWNER', 'PMC'], quorum: 1 },
  { id: 'ifc_release', label: 'Issued for Construction', requiredRoles: ['OWNER', 'PMC'], quorum: 1 }
];

// ---- Construction Stages ----
export const CONSTRUCTION_STAGES = [
  { id: 'excavation', label: 'Excavation & Foundation', order: 1 },
  { id: 'substructure', label: 'Substructure', order: 2 },
  { id: 'superstructure', label: 'Superstructure', order: 3 },
  { id: 'roofing', label: 'Roofing', order: 4 },
  { id: 'mep_roughin', label: 'MEP Rough-in', order: 5 },
  { id: 'facade', label: 'Façade & Cladding', order: 6 },
  { id: 'interiors', label: 'Interior Fit-out', order: 7 },
  { id: 'mep_finishing', label: 'MEP Finishing', order: 8 },
  { id: 'landscaping', label: 'Landscaping', order: 9 },
  { id: 'handover', label: 'Final Inspection & Handover', order: 10 }
];

// ---- Allowed file types ----
export const ALLOWED_FILE_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif',
  'application/pdf', 'image/svg+xml'
];

export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
