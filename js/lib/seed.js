// ============================================================
// Nirmaan — Demo Seed Data
// Realistic construction project data for demo
// ============================================================

import { addRecord, putRecord, getAllRecords, generateId, countRecords } from './database.js';
import { recordAudit } from './audit.js';
import { DEMO_USERS, DISCIPLINES, AUDIT_ACTIONS } from './constants.js';
import { createCadBlueprintSVG } from '../pages/projects.js';

/**
 * Check if seed data already exists
 */
export async function isSeeded() {
  const count = await countRecords('projects');
  return count > 0;
}

const PROJECT_IMAGES = {
  proj_001: 'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b7?q=80&w=800&auto=format&fit=crop', // Marina Bay Tower — Commercial Glass Skyscraper 3D Model
  proj_002: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=800&auto=format&fit=crop', // Greenfield Residences — Residential Township Luxury Villa Model
  proj_003: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?q=80&w=800&auto=format&fit=crop', // Metro Station — Infrastructure CAD Spatial Wireframe Tunnel Model
  proj_004: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?q=80&w=800&auto=format&fit=crop'  // Heritage Hotel — Restoration Arch Scale Maquette Model
};

/**
 * Ensure project records in IndexedDB have their distinct 3D architectural render URLs
 */
export async function syncProjectImages() {
  try {
    const projects = await getAllRecords('projects');
    for (const p of projects) {
      if (!p.imageUrl && PROJECT_IMAGES[p.id]) {
        p.imageUrl = PROJECT_IMAGES[p.id];
        await addRecord('projects', p);
      }
    }
  } catch (e) {
    console.warn('syncProjectImages error:', e);
  }
}

/**
 * Seed the database with demo data
 */
export async function seedDatabase() {
  await cleanupDemoProofs();
  await syncProjectImages();
  await ensureComprehensiveData();
  if (await isSeeded()) return;

  console.log('🌱 Seeding Nirmaan demo data...');

  // ---- Projects ----
  const projects = [
    {
      id: 'proj_001',
      name: 'Marina Bay Tower',
      code: 'MBT-2026',
      description: 'A 42-storey mixed-use commercial tower featuring Grade-A offices, retail podium, and sky garden amenities in the Marina Bay financial district.',
      location: 'Marina Bay, Singapore',
      type: 'Commercial High-Rise',
      status: 'active',
      stage: 'CONSTRUCTION_DOCS',
      stageIndex: 3,
      startDate: '2025-03-15',
      endDate: '2028-06-30',
      tentativeEndDate: '2028-06-30',
      accumulatedDelayDays: 18,
      budget: '$150,000,000',
      completion: 62,
      imageUrl: PROJECT_IMAGES.proj_001,
      teamMembers: ['usr_001', 'usr_002', 'usr_003', 'usr_004', 'usr_005', 'usr_006', 'usr_007', 'usr_008'],
      financials: {
        currency: '$',
        totalBudget: 150000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 12000000, actualExpense: 11800000, notes: 'Architectural & Engineering consultant fees fully reconciled' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 25000000, actualExpense: 26500000, notes: 'Geotechnical soil stabilization caused +$1.5M overrun' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 45000000, actualExpense: 48200000, notes: 'Structural steel rebar price surge caused +$3.2M overrun' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 35000000, actualExpense: 37400000, notes: 'HVAC chiller riser relocation & clash rerouting +$2.4M overrun' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 20000000, actualExpense: 19100000, notes: 'Granite flooring procurement on track' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 13000000, actualExpense: 8400000, notes: 'Testing & commissioning phase in progress' }
        ]
      },
      createdAt: '2025-03-15T09:00:00Z',
      updatedAt: new Date().toISOString()
    },
    {
      id: 'proj_002',
      name: 'Greenfield Residences',
      code: 'GFR-2026',
      description: 'Premium residential township with 4 towers of luxury apartments, a central clubhouse, landscaped gardens, and underground parking.',
      location: 'Whitefield, Bengaluru',
      type: 'Residential Township',
      status: 'active',
      stage: 'SCHEMATIC',
      stageIndex: 1,
      startDate: '2026-01-10',
      endDate: '2029-12-31',
      tentativeEndDate: '2029-12-31',
      accumulatedDelayDays: 8,
      budget: '$85,000,000',
      completion: 25,
      imageUrl: PROJECT_IMAGES.proj_002,
      teamMembers: ['usr_001', 'usr_002', 'usr_004', 'usr_005', 'usr_006', 'usr_007'],
      financials: {
        currency: '$',
        totalBudget: 85000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 8000000, actualExpense: 7500000, notes: 'Schematic layout design completed under budget' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 18000000, actualExpense: 16800000, notes: 'Basement piling completed on schedule' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 28000000, actualExpense: 22100000, notes: 'Tower A & B shuttering under execution' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 15000000, actualExpense: 9400000, notes: 'Clubhouse piping & conduit installation' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 10000000, actualExpense: 3200000, notes: 'Sample flat finishes mockup complete' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 6000000, actualExpense: 1000000, notes: 'Initial clearance documentation' }
        ]
      },
      createdAt: '2026-01-10T09:00:00Z',
      updatedAt: new Date().toISOString()
    },
    {
      id: 'proj_003',
      name: 'Metro Station – Line 4',
      code: 'MTR-L4-07',
      description: 'Underground metro station including platform level, concourse, ventilation shafts, and pedestrian access tunnels.',
      location: 'Andheri, Mumbai',
      type: 'Infrastructure',
      status: 'active',
      stage: 'DESIGN_DEV',
      stageIndex: 2,
      startDate: '2025-08-01',
      endDate: '2028-03-15',
      tentativeEndDate: '2028-03-15',
      accumulatedDelayDays: 14,
      budget: '$220,000,000',
      completion: 45,
      imageUrl: PROJECT_IMAGES.proj_003,
      teamMembers: ['usr_001', 'usr_002', 'usr_004', 'usr_005', 'usr_006', 'usr_007', 'usr_008'],
      financials: {
        currency: '$',
        totalBudget: 220000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 18000000, actualExpense: 19200000, notes: 'Tunneling alignment & BIM clash model overhead (+$1.2M)' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 55000000, actualExpense: 58700000, notes: 'Underground station box diaphragm wall concrete overrun (+$3.7M)' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 60000000, actualExpense: 63100000, notes: 'TBM shaft excavation & steel support trusses (+$3.1M)' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 45000000, actualExpense: 47800000, notes: 'Tunnel ventilation system heavy exhaust fans & ducting (+$2.8M)' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 25000000, actualExpense: 21000000, notes: 'Concourse level tiling & gate turnstiles' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 17000000, actualExpense: 12000000, notes: 'Fire life safety certification in progress' }
        ]
      },
      createdAt: '2025-08-01T09:00:00Z',
      updatedAt: new Date().toISOString()
    },
    {
      id: 'proj_004',
      name: 'Heritage Hotel Restoration',
      code: 'HHR-2025',
      description: 'Careful restoration and adaptive reuse of a 1920s colonial-era hotel into a 120-room luxury heritage property.',
      location: 'Fort Kochi, Kerala',
      type: 'Heritage / Restoration',
      status: 'completed',
      stage: 'HANDOVER',
      stageIndex: 6,
      startDate: '2024-04-01',
      endDate: '2026-06-30',
      tentativeEndDate: '2026-06-30',
      accumulatedDelayDays: 0,
      budget: '$45,000,000',
      completion: 100,
      imageUrl: PROJECT_IMAGES.proj_004,
      teamMembers: ['usr_001', 'usr_002', 'usr_003', 'usr_006'],
      financials: {
        currency: '$',
        totalBudget: 45000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 5000000, actualExpense: 4900000, notes: 'Historical heritage survey & conservation study' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 8000000, actualExpense: 7800000, notes: 'Foundation underpinning & moisture barrier' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 12000000, actualExpense: 11500000, notes: 'Timber truss restoration & roof repair' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 9000000, actualExpense: 8700000, notes: 'Concealed VRF AC units & fire suppression' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 7000000, actualExpense: 6800000, notes: 'Heritage suite wooden flooring & lime plaster' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 4000000, actualExpense: 3500000, notes: 'Hotel operator handover completed' }
        ]
      },
      createdAt: '2024-04-01T09:00:00Z',
      updatedAt: '2026-06-30T09:00:00Z'
    }
  ];

  for (const project of projects) {
    await addRecord('projects', project);
  }

  // ---- Documents for Marina Bay Tower ----
  const now = Date.now();
  const documents = [
    // Architectural
    { id: 'doc_001', projectId: 'proj_001', sheetNumber: 'A-001', title: 'Site Plan & Context', discipline: 'ARCHITECTURAL', currentRev: '02', currentVersion: 3, status: 'IFC', suitability: 'S4', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 10).toISOString(), fileType: 'image/png', fileName: 'A-001_SitePlan_Rev02.png', fileSize: 2400000, createdAt: new Date(now - 86400000 * 30).toISOString(), updatedAt: new Date(now - 86400000 * 2).toISOString() },
    { id: 'doc_002', projectId: 'proj_001', sheetNumber: 'A-101', title: 'Ground Floor Plan', discipline: 'ARCHITECTURAL', currentRev: '03', currentVersion: 4, status: 'APPROVED', suitability: 'S3', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 5).toISOString(), fileType: 'image/png', fileName: 'A-101_GF_Plan_Rev03.png', fileSize: 3200000, createdAt: new Date(now - 86400000 * 25).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },
    { id: 'doc_003', projectId: 'proj_001', sheetNumber: 'A-102', title: 'Typical Floor Plan (Levels 5-35)', discipline: 'ARCHITECTURAL', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S3', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 8).toISOString(), rootCause: 'Waiting for MEP riser & shaft coordination inputs', downstreamImpacts: ['PMC Coordination Review start postponed (+8 days)', 'Owner Stage Sign-off delayed', 'Level 5-35 Floor Slab shuttering postponed'], fileType: 'image/jpeg', fileName: 'A-102_TypicalFloor_Rev01.jpg', fileSize: 2800000, createdAt: new Date(now - 86400000 * 20).toISOString(), updatedAt: new Date(now - 3600000 * 5).toISOString() },
    { id: 'doc_004', projectId: 'proj_001', sheetNumber: 'A-201', title: 'North Elevation', discipline: 'ARCHITECTURAL', currentRev: '00', currentVersion: 1, status: 'DRAFT', suitability: 'S0', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now + 86400000 * 4).toISOString(), fileType: 'image/png', fileName: 'A-201_NorthElev_Rev00.png', fileSize: 1800000, createdAt: new Date(now - 86400000 * 5).toISOString(), updatedAt: new Date(now - 86400000 * 5).toISOString() },
    { id: 'doc_005', projectId: 'proj_001', sheetNumber: 'A-301', title: 'Lobby Detail & Finishes', discipline: 'ARCHITECTURAL', currentRev: '01', currentVersion: 2, status: 'COMMENTS_RAISED', suitability: 'S1', author: 'usr_003', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 4).toISOString(), rootCause: 'Granite material lead time update required', downstreamImpacts: ['Interior Fitout procurement delayed (+4 days)'], fileType: 'image/png', fileName: 'A-301_LobbyDetail_Rev01.png', fileSize: 4100000, createdAt: new Date(now - 86400000 * 15).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },

    // Structural
    { id: 'doc_006', projectId: 'proj_001', sheetNumber: 'S-001', title: 'Foundation Plan', discipline: 'STRUCTURAL', currentRev: '02', currentVersion: 3, status: 'IFC', suitability: 'S4', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 15).toISOString(), fileType: 'image/png', fileName: 'S-001_Foundation_Rev02.png', fileSize: 2900000, createdAt: new Date(now - 86400000 * 40).toISOString(), updatedAt: new Date(now - 86400000 * 10).toISOString() },
    { id: 'doc_007', projectId: 'proj_001', sheetNumber: 'S-101', title: 'Column Grid Layout', discipline: 'STRUCTURAL', currentRev: '03', currentVersion: 4, status: 'APPROVED', suitability: 'S3', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 12).toISOString(), fileType: 'image/png', fileName: 'S-101_ColumnGrid_Rev03.png', fileSize: 2100000, createdAt: new Date(now - 86400000 * 35).toISOString(), updatedAt: new Date(now - 3600000 * 8).toISOString() },
    { id: 'doc_008', projectId: 'proj_001', sheetNumber: 'S-201', title: 'Core Wall Reinforcement', discipline: 'STRUCTURAL', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S2', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 6).toISOString(), rootCause: 'Geotechnical borehole soil re-check required', downstreamImpacts: ['PMC Structural Review start postponed (+6 days)', 'Basement Core Pour delayed'], fileType: 'image/jpeg', fileName: 'S-201_CoreWall_Rev01.jpg', fileSize: 3400000, createdAt: new Date(now - 86400000 * 18).toISOString(), updatedAt: new Date(now - 86400000 * 3).toISOString() },

    // MEP
    { id: 'doc_009', projectId: 'proj_001', sheetNumber: 'M-101', title: 'HVAC Duct Routing – Levels 1-10', discipline: 'MEP', currentRev: '02', currentVersion: 3, status: 'REVISE_RESUBMIT', suitability: 'S3', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 10).toISOString(), rootCause: 'Clash with structural transfer beam TB-01', downstreamImpacts: ['Revise & Resubmit cycle (+10 days)', 'Chilled water riser installation delayed'], fileType: 'image/png', fileName: 'M-101_HVAC_Rev02.png', fileSize: 2700000, createdAt: new Date(now - 86400000 * 22).toISOString(), updatedAt: new Date(now - 3600000 * 2).toISOString() },
    { id: 'doc_010', projectId: 'proj_001', sheetNumber: 'M-201', title: 'Electrical Single Line Diagram', discipline: 'MEP', currentRev: '00', currentVersion: 1, status: 'DRAFT', suitability: 'S0', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now + 86400000 * 2).toISOString(), fileType: 'image/png', fileName: 'M-201_SLD_Rev00.png', fileSize: 1500000, createdAt: new Date(now - 86400000 * 8).toISOString(), updatedAt: new Date(now - 86400000 * 8).toISOString() },
    { id: 'doc_011', projectId: 'proj_001', sheetNumber: 'M-301', title: 'Fire Protection Layout', discipline: 'MEP', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S4', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 3).toISOString(), fileType: 'image/jpeg', fileName: 'M-301_FireProt_Rev01.jpg', fileSize: 2300000, createdAt: new Date(now - 86400000 * 14).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },

    // Landscape
    { id: 'doc_012', projectId: 'proj_001', sheetNumber: 'L-001', title: 'Landscape Masterplan', discipline: 'LANDSCAPE', currentRev: '00', currentVersion: 1, status: 'UNDER_REVIEW', suitability: 'S1', author: 'usr_003', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 2).toISOString(), fileType: 'image/png', fileName: 'L-001_Landscape_Rev00.png', fileSize: 3800000, createdAt: new Date(now - 86400000 * 7).toISOString(), updatedAt: new Date(now - 86400000 * 7).toISOString() },
  ];

  for (const doc of documents) {
    await addRecord('documents', doc);
  }

  // ---- Revisions for some documents ----
  const revisions = [
    // A-001 revisions
    { id: 'rev_001', documentId: 'doc_001', version: 1, revCode: 'A', changeNotes: 'Initial site plan submission', author: 'usr_002', fileHash: 'a1b2c3d4e5f6...', createdAt: new Date(now - 86400000 * 30).toISOString() },
    { id: 'rev_002', documentId: 'doc_001', version: 2, revCode: 'B', changeNotes: 'Updated setbacks per municipal feedback', author: 'usr_002', fileHash: 'f6e5d4c3b2a1...', createdAt: new Date(now - 86400000 * 20).toISOString() },
    { id: 'rev_003', documentId: 'doc_001', version: 3, revCode: 'C', changeNotes: 'Final site plan with approved access roads', author: 'usr_002', fileHash: 'c3d4e5f6a1b2...', createdAt: new Date(now - 86400000 * 2).toISOString() },

    // A-101 revisions
    { id: 'rev_004', documentId: 'doc_002', version: 1, revCode: 'A', changeNotes: 'Initial ground floor layout', author: 'usr_002', fileHash: 'b2c3d4e5f6a1...', createdAt: new Date(now - 86400000 * 25).toISOString() },
    { id: 'rev_005', documentId: 'doc_002', version: 2, revCode: 'B', changeNotes: 'Relocated lobby entrance 3m west', author: 'usr_002', fileHash: 'd4e5f6a1b2c3...', createdAt: new Date(now - 86400000 * 18).toISOString() },
    { id: 'rev_006', documentId: 'doc_002', version: 3, revCode: 'C', changeNotes: 'Added fire staircase per code review', author: 'usr_002', fileHash: 'e5f6a1b2c3d4...', createdAt: new Date(now - 86400000 * 10).toISOString() },
    { id: 'rev_007', documentId: 'doc_002', version: 4, revCode: 'D', changeNotes: 'Revised column grid alignment with structural', author: 'usr_002', fileHash: 'f6a1b2c3d4e5...', createdAt: new Date(now - 86400000 * 1).toISOString() },

    // S-101 revisions
    { id: 'rev_008', documentId: 'doc_007', version: 1, revCode: 'A', changeNotes: 'Initial column grid based on architectural layout', author: 'usr_004', fileHash: 'a1c3e5b2d4f6...', createdAt: new Date(now - 86400000 * 35).toISOString() },
    { id: 'rev_009', documentId: 'doc_007', version: 2, revCode: 'B', changeNotes: 'Shifted elevator core 400mm east', author: 'usr_004', fileHash: 'c3e5a1d4b2f6...', createdAt: new Date(now - 86400000 * 28).toISOString() },
    { id: 'rev_010', documentId: 'doc_007', version: 3, revCode: 'C', changeNotes: 'Added transfer beam at L10 for cantilever', author: 'usr_004', fileHash: 'e5a1c3f6d4b2...', createdAt: new Date(now - 86400000 * 15).toISOString() },
    { id: 'rev_011', documentId: 'doc_007', version: 4, revCode: 'D', changeNotes: 'Updated for MEP coordination clearances', author: 'usr_004', fileHash: 'b2d4f6a1c3e5...', createdAt: new Date(now - 3600000 * 8).toISOString() },
  ];

  for (const rev of revisions) {
    await addRecord('revisions', rev);
  }

  // ---- Reviews ----
  const reviews = [
    {
      id: 'rvw_001',
      projectId: 'proj_001',
      documentId: 'doc_003',
      title: 'Typical Floor Plan — Multi-Discipline Coordination Review',
      status: 'in_progress',
      reviewType: 'multi_discipline',
      requestedBy: 'usr_002',
      reviewers: [
        { userId: 'usr_004', status: 'approved', comment: 'Structural grid alignment verified. Column spacing OK.', timestamp: new Date(now - 3600000 * 4).toISOString() },
        { userId: 'usr_005', status: 'pending', comment: null, timestamp: null },
        { userId: 'usr_007', status: 'pending', comment: null, timestamp: null }
      ],
      dueDate: new Date(now + 86400000 * 3).toISOString(),
      createdAt: new Date(now - 3600000 * 5).toISOString()
    },
    {
      id: 'rvw_002',
      projectId: 'proj_001',
      documentId: 'doc_009',
      title: 'HVAC Duct Routing — Clash Check Review',
      status: 'in_progress',
      reviewType: 'coordination',
      requestedBy: 'usr_005',
      reviewers: [
        { userId: 'usr_002', status: 'changes_requested', comment: 'Duct routing conflicts with lobby ceiling height. Please lower by 150mm.', timestamp: new Date(now - 3600000 * 2).toISOString() },
        { userId: 'usr_004', status: 'approved', comment: 'No structural conflicts detected.', timestamp: new Date(now - 3600000 * 1).toISOString() }
      ],
      dueDate: new Date(now + 86400000 * 5).toISOString(),
      createdAt: new Date(now - 3600000 * 6).toISOString()
    },
    {
      id: 'rvw_003',
      projectId: 'proj_001',
      documentId: 'doc_011',
      title: 'Fire Protection Layout — Owner Review',
      status: 'pending',
      reviewType: 'owner_approval',
      requestedBy: 'usr_005',
      reviewers: [
        { userId: 'usr_001', status: 'pending', comment: null, timestamp: null },
        { userId: 'usr_006', status: 'pending', comment: null, timestamp: null }
      ],
      dueDate: new Date(now + 86400000 * 7).toISOString(),
      createdAt: new Date(now - 86400000 * 1).toISOString()
    }
  ];

  for (const review of reviews) {
    await addRecord('reviews', review);
  }

  // ---- Comments ----
  const comments = [
    { id: 'cmt_001', reviewId: 'rvw_001', documentId: 'doc_003', authorId: 'usr_004', authorName: 'Vikram Singh', authorRole: 'STRUCTURAL_ENGINEER', text: 'Column C-12 spacing looks tight. Verified against structural model — clearance is 2.4m which is within tolerance.', pinX: 45, pinY: 32, resolved: true, createdAt: new Date(now - 3600000 * 4).toISOString() },
    { id: 'cmt_002', reviewId: 'rvw_001', documentId: 'doc_003', authorId: 'usr_002', authorName: 'Priya Sharma', authorRole: 'ARCHITECT', text: 'Confirmed. We can proceed with the current grid. @Neha please check MEP clearances around C-12.', pinX: 45, pinY: 32, resolved: true, parentId: 'cmt_001', createdAt: new Date(now - 3600000 * 3.5).toISOString() },
    { id: 'cmt_003', reviewId: 'rvw_002', documentId: 'doc_009', authorId: 'usr_002', authorName: 'Priya Sharma', authorRole: 'ARCHITECT', text: 'The supply duct near Grid B-7 is showing 2.6m soffit height in the lobby area. Our minimum ceiling height is 3.0m clear. Please re-route or reduce duct size.', pinX: 62, pinY: 48, resolved: false, createdAt: new Date(now - 3600000 * 2).toISOString() },
    { id: 'cmt_004', reviewId: 'rvw_002', documentId: 'doc_009', authorId: 'usr_005', authorName: 'Neha Patel', authorRole: 'MEP_ENGINEER', text: 'Acknowledged. We can use a flat oval duct profile to reduce the height by 200mm. Will update in Rev D.', pinX: 62, pinY: 48, resolved: false, parentId: 'cmt_003', createdAt: new Date(now - 3600000 * 1.5).toISOString() },
  ];

  for (const comment of comments) {
    await addRecord('comments', comment);
  }

  // ---- Change Requests ----
  const changeRequests = [
    {
      id: 'cr_001',
      projectId: 'proj_001',
      title: 'Elevator Core Relocation — 400mm East Shift',
      description: 'Structural analysis revealed the elevator core position conflicts with underground utility routing. Proposing a 400mm eastward shift of the entire core assembly.',
      justification: 'Underground utility survey results (completed 15 Aug) show a high-voltage cable run directly beneath the original core position. Shifting east avoids costly utility diversion.',
      status: 'APPROVED',
      priority: 'high',
      affectedDocuments: ['doc_002', 'doc_007', 'doc_009'],
      costImpact: '₹12 Lakhs (additional formwork)',
      scheduleImpact: '3 days delay on structural phase',
      requestedBy: 'usr_004',
      approvedBy: ['usr_001', 'usr_002', 'usr_006'],
      createdAt: new Date(now - 86400000 * 12).toISOString(),
      updatedAt: new Date(now - 86400000 * 8).toISOString()
    },
    {
      id: 'cr_002',
      projectId: 'proj_001',
      title: 'Façade Material Change — Composite Panel to Terracotta',
      description: 'Proposing a change from aluminium composite panels (ACP) to terracotta rainscreen cladding for the podium levels 1-4.',
      justification: 'Recent fire safety regulations prohibit ACP usage below 15m height. Terracotta offers superior fire rating and aesthetic appeal.',
      status: 'UNDER_REVIEW',
      priority: 'medium',
      affectedDocuments: ['doc_004'],
      costImpact: '₹45 Lakhs increase',
      scheduleImpact: '2 weeks for procurement lead time',
      requestedBy: 'usr_002',
      approvedBy: [],
      createdAt: new Date(now - 86400000 * 3).toISOString(),
      updatedAt: new Date(now - 86400000 * 1).toISOString()
    },
    {
      id: 'cr_003',
      projectId: 'proj_001',
      title: 'Additional Fire Staircase — Level 20',
      description: 'Building code authority requires an additional fire staircase serving levels 15-25 due to revised occupancy load calculations.',
      justification: 'Mandatory compliance with NBC 2026 amended clause 4.4.3.2 for buildings exceeding 45m height with mixed occupancy.',
      status: 'SUBMITTED',
      priority: 'critical',
      affectedDocuments: ['doc_002', 'doc_003', 'doc_006', 'doc_007'],
      costImpact: '₹1.8 Cr (new staircase core + structural modifications)',
      scheduleImpact: '6 weeks overall delay',
      requestedBy: 'usr_008',
      approvedBy: [],
      createdAt: new Date(now - 86400000 * 1).toISOString(),
      updatedAt: new Date(now - 3600000 * 4).toISOString()
    }
  ];

  for (const cr of changeRequests) {
    await addRecord('changeRequests', cr);
  }

  // ---- RFIs ----
  const rfis = [
    {
      id: 'rfi_001',
      projectId: 'proj_001',
      title: 'Ceiling void depth at lobby — clarification needed',
      description: 'Drawings A-101 Rev D shows 600mm ceiling void, but M-101 Rev C shows 800mm duct depth at Grid B-7. Please clarify the coordination solution.',
      status: 'OPEN',
      priority: 'high',
      documentId: 'doc_002',
      assignedTo: 'usr_002',
      requestedBy: 'usr_007',
      response: null,
      dueDate: new Date(now + 86400000 * 5).toISOString(),
      createdAt: new Date(now - 86400000 * 2).toISOString()
    },
    {
      id: 'rfi_002',
      projectId: 'proj_001',
      title: 'Foundation reinforcement bar specification',
      description: 'S-001 Rev C specifies Fe500D TMT bars but supplier availability is limited. Can Fe500 be accepted as an alternative?',
      status: 'ANSWERED',
      priority: 'medium',
      documentId: 'doc_006',
      assignedTo: 'usr_004',
      requestedBy: 'usr_007',
      response: 'Fe500D must be used as specified. It provides the ductility class required for seismic Zone IV. Alternative suppliers have been identified — see attached procurement note.',
      respondedAt: new Date(now - 86400000 * 1).toISOString(),
      dueDate: new Date(now + 86400000 * 2).toISOString(),
      createdAt: new Date(now - 86400000 * 5).toISOString()
    }
  ];

  for (const rfi of rfis) {
    await addRecord('rfis', rfi);
  }

  // ---- Approvals ----
  const approvals = [
    {
      id: 'appr_001',
      projectId: 'proj_001',
      documentId: 'doc_001',
      title: 'Site Plan IFC Approval',
      status: 'approved',
      currentStep: 4,
      steps: [
        { id: 'internal_review', label: 'Internal Review', status: 'approved', signedBy: 'usr_002', signedAt: new Date(now - 86400000 * 25).toISOString() },
        { id: 'shared_coordination', label: 'Multi-Discipline', status: 'approved', signedBy: 'usr_004', signedAt: new Date(now - 86400000 * 20).toISOString() },
        { id: 'constructability', label: 'Constructability', status: 'approved', signedBy: 'usr_007', signedAt: new Date(now - 86400000 * 15).toISOString() },
        { id: 'owner_approval', label: 'Owner Approval', status: 'approved', signedBy: 'usr_001', signedAt: new Date(now - 86400000 * 10).toISOString() },
        { id: 'ifc_release', label: 'IFC Release', status: 'approved', signedBy: 'usr_006', signedAt: new Date(now - 86400000 * 8).toISOString() }
      ],
      createdAt: new Date(now - 86400000 * 25).toISOString()
    },
    {
      id: 'appr_002',
      projectId: 'proj_001',
      documentId: 'doc_007',
      title: 'Column Grid Constructability Review',
      status: 'in_progress',
      currentStep: 2,
      steps: [
        { id: 'internal_review', label: 'Internal Review', status: 'approved', signedBy: 'usr_004', signedAt: new Date(now - 86400000 * 12).toISOString() },
        { id: 'shared_coordination', label: 'Multi-Discipline', status: 'approved', signedBy: 'usr_002', signedAt: new Date(now - 86400000 * 8).toISOString() },
        { id: 'constructability', label: 'Constructability', status: 'active', signedBy: null, signedAt: null },
        { id: 'owner_approval', label: 'Owner Approval', status: 'pending', signedBy: null, signedAt: null },
        { id: 'ifc_release', label: 'IFC Release', status: 'pending', signedBy: null, signedAt: null }
      ],
      createdAt: new Date(now - 86400000 * 12).toISOString()
    },
    {
      id: 'appr_003',
      projectId: 'proj_001',
      documentId: 'doc_011',
      title: 'Fire Protection Owner Approval',
      status: 'in_progress',
      currentStep: 3,
      steps: [
        { id: 'internal_review', label: 'Internal Review', status: 'approved', signedBy: 'usr_005', signedAt: new Date(now - 86400000 * 6).toISOString() },
        { id: 'shared_coordination', label: 'Multi-Discipline', status: 'approved', signedBy: 'usr_004', signedAt: new Date(now - 86400000 * 4).toISOString() },
        { id: 'constructability', label: 'Constructability', status: 'approved', signedBy: 'usr_007', signedAt: new Date(now - 86400000 * 2).toISOString() },
        { id: 'owner_approval', label: 'Owner Approval', status: 'active', signedBy: null, signedAt: null },
        { id: 'ifc_release', label: 'IFC Release', status: 'pending', signedBy: null, signedAt: null }
      ],
      createdAt: new Date(now - 86400000 * 6).toISOString()
    }
  ];

  for (const approval of approvals) {
    await addRecord('approvals', approval);
  }

  // ---- Construction Stages for completed project ----
  const constructionStages = [
    { id: 'cs_001', projectId: 'proj_004', stageId: 'excavation', label: 'Excavation & Foundation', status: 'completed', completedAt: '2024-08-15T09:00:00Z', signedBy: ['usr_001', 'usr_006'], photos: [] },
    { id: 'cs_002', projectId: 'proj_004', stageId: 'substructure', label: 'Substructure', status: 'completed', completedAt: '2024-11-20T09:00:00Z', signedBy: ['usr_001', 'usr_006'], photos: [] },
    { id: 'cs_003', projectId: 'proj_004', stageId: 'superstructure', label: 'Superstructure', status: 'completed', completedAt: '2025-03-10T09:00:00Z', signedBy: ['usr_001', 'usr_006'], photos: [] },
  ];

  for (const stage of constructionStages) {
    await addRecord('constructionStages', stage);
  }

  // ---- Seed a few audit trail entries ----
  const auditActor = { userId: 'usr_002', userName: 'Priya Sharma', role: 'ARCHITECT', organization: 'Studio Arc Design' };
  await recordAudit(AUDIT_ACTIONS.PROJECT_CREATED, { userId: 'usr_001', userName: 'Rajesh Kapoor', role: 'OWNER', organization: 'Meridian Properties Ltd.' }, 'proj_001', 'PROJECT', { projectName: 'Marina Bay Tower' });
  await recordAudit(AUDIT_ACTIONS.DOCUMENT_UPLOADED, auditActor, 'doc_001', 'DOCUMENT', { sheetNumber: 'A-001', title: 'Site Plan & Context', revision: 'A' });
  await recordAudit(AUDIT_ACTIONS.REVISION_CREATED, auditActor, 'doc_001', 'DOCUMENT', { sheetNumber: 'A-001', revision: 'B', changeNotes: 'Updated setbacks per municipal feedback' });
  await recordAudit(AUDIT_ACTIONS.REVISION_CREATED, auditActor, 'doc_001', 'DOCUMENT', { sheetNumber: 'A-001', revision: 'C', changeNotes: 'Final site plan with approved access roads' });
  await recordAudit(AUDIT_ACTIONS.APPROVAL_SIGNED, { userId: 'usr_001', userName: 'Rajesh Kapoor', role: 'OWNER', organization: 'Meridian Properties Ltd.' }, 'doc_001', 'DOCUMENT', { approvalType: 'Owner Approval', sheetNumber: 'A-001' });
  await recordAudit(AUDIT_ACTIONS.IFC_ISSUED, { userId: 'usr_006', userName: 'Suresh Kumar', role: 'PMC', organization: 'ProManage Consultants' }, 'doc_001', 'DOCUMENT', { sheetNumber: 'A-001', title: 'Site Plan & Context' });
  await recordAudit(AUDIT_ACTIONS.CR_CREATED, { userId: 'usr_004', userName: 'Vikram Singh', role: 'STRUCTURAL_ENGINEER', organization: 'StrongBuild Engineers' }, 'cr_001', 'CHANGE_REQUEST', { title: 'Elevator Core Relocation — 400mm East Shift' });
  await recordAudit(AUDIT_ACTIONS.CR_STATUS_CHANGED, { userId: 'usr_001', userName: 'Rajesh Kapoor', role: 'OWNER', organization: 'Meridian Properties Ltd.' }, 'cr_001', 'CHANGE_REQUEST', { title: 'Elevator Core Relocation', newStatus: 'APPROVED' });
  await recordAudit(AUDIT_ACTIONS.COMMENT_ADDED, { userId: 'usr_004', userName: 'Vikram Singh', role: 'STRUCTURAL_ENGINEER', organization: 'StrongBuild Engineers' }, 'doc_003', 'DOCUMENT', { comment: 'Column C-12 spacing verified', sheetNumber: 'A-102' });
  await recordAudit(AUDIT_ACTIONS.RFI_CREATED, { userId: 'usr_007', userName: 'Mohammed Ali', role: 'CONTRACTOR', organization: 'BuildCorp Construction' }, 'rfi_001', 'RFI', { title: 'Ceiling void depth at lobby' });

  console.log('✅ Demo data seeded successfully!');
}

/**
 * Remove pre-seeded demo proof photos so user can upload their own real photos
 */
export async function cleanupDemoProofs() {
  try {
    const proofs = await getAllRecords('completionProofs');
    for (const p of proofs) {
      if (p.id === 'proof_001' || p.id === 'proof_002') {
        await deleteRecord('completionProofs', p.id);
      }
    }
  } catch (e) {}
}

/**
 * Ensure all projects (Greenfield Residences, Metro Station, Heritage Hotel) have full mock documents, CRs, and RFIs
 */
export async function ensureComprehensiveData() {
  try {
    const existingDocs = await getAllRecords('documents');
    const docProjects = new Set(existingDocs.map(d => d.projectId));

    const now = Date.now();

    const extraDocs = [
      // Marina Bay Tower Overdue & Active Documents
      { id: 'doc_001', projectId: 'proj_001', sheetNumber: 'A-001', title: 'Site Plan & Context', discipline: 'ARCHITECTURAL', currentRev: '02', currentVersion: 3, status: 'IFC', suitability: 'S4', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 20).toISOString(), fileType: 'image/png', fileName: 'A-001_SitePlan_Rev02.png', fileSize: 2400000, createdAt: new Date(now - 86400000 * 30).toISOString(), updatedAt: new Date(now - 86400000 * 2).toISOString() },
      { id: 'doc_002', projectId: 'proj_001', sheetNumber: 'A-101', title: 'Ground Floor Plan', discipline: 'ARCHITECTURAL', currentRev: '03', currentVersion: 4, status: 'APPROVED', suitability: 'S3', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 15).toISOString(), fileType: 'image/png', fileName: 'A-101_GF_Plan_Rev03.png', fileSize: 3200000, createdAt: new Date(now - 86400000 * 25).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },
      { id: 'doc_003', projectId: 'proj_001', sheetNumber: 'A-102', title: 'Typical Floor Plan (Levels 5-35)', discipline: 'ARCHITECTURAL', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S3', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 12).toISOString(), rootCause: 'Waiting for MEP riser & shaft coordination inputs', downstreamImpacts: ['PMC Coordination Review start postponed (+12 days)', 'Owner Stage Sign-off delayed (+12 days)', 'Level 5-35 Floor Slab shuttering postponed (+12 days)'], fileType: 'image/jpeg', fileName: 'A-102_TypicalFloor_Rev01.jpg', fileSize: 2800000, createdAt: new Date(now - 86400000 * 20).toISOString(), updatedAt: new Date(now - 3600000 * 5).toISOString() },
      { id: 'doc_004', projectId: 'proj_001', sheetNumber: 'A-201', title: 'North Elevation', discipline: 'ARCHITECTURAL', currentRev: '00', currentVersion: 1, status: 'DRAFT', suitability: 'S0', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now + 86400000 * 4).toISOString(), fileType: 'image/png', fileName: 'A-201_NorthElev_Rev00.png', fileSize: 1800000, createdAt: new Date(now - 86400000 * 5).toISOString(), updatedAt: new Date(now - 86400000 * 5).toISOString() },
      { id: 'doc_005', projectId: 'proj_001', sheetNumber: 'A-301', title: 'Lobby Detail & Finishes', discipline: 'ARCHITECTURAL', currentRev: '01', currentVersion: 2, status: 'COMMENTS_RAISED', suitability: 'S1', author: 'usr_003', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 7).toISOString(), rootCause: 'Granite material lead time specification update required', downstreamImpacts: ['Interior Fitout procurement delayed (+7 days)', 'Lobby flooring pour postponed'], fileType: 'image/png', fileName: 'A-301_LobbyDetail_Rev01.png', fileSize: 4100000, createdAt: new Date(now - 86400000 * 15).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },
      { id: 'doc_006', projectId: 'proj_001', sheetNumber: 'S-001', title: 'Foundation Plan', discipline: 'STRUCTURAL', currentRev: '02', currentVersion: 3, status: 'IFC', suitability: 'S4', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 25).toISOString(), fileType: 'image/png', fileName: 'S-001_Foundation_Rev02.png', fileSize: 2900000, createdAt: new Date(now - 86400000 * 40).toISOString(), updatedAt: new Date(now - 86400000 * 10).toISOString() },
      { id: 'doc_007', projectId: 'proj_001', sheetNumber: 'S-101', title: 'Column Grid Layout', discipline: 'STRUCTURAL', currentRev: '03', currentVersion: 4, status: 'APPROVED', suitability: 'S3', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 18).toISOString(), fileType: 'image/png', fileName: 'S-101_ColumnGrid_Rev03.png', fileSize: 2100000, createdAt: new Date(now - 86400000 * 35).toISOString(), updatedAt: new Date(now - 3600000 * 8).toISOString() },
      { id: 'doc_008', projectId: 'proj_001', sheetNumber: 'S-201', title: 'Core Wall Reinforcement', discipline: 'STRUCTURAL', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S2', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 9).toISOString(), rootCause: 'Geotechnical borehole soil re-check required', downstreamImpacts: ['PMC Structural Review start postponed (+9 days)', 'Basement Core Pour delayed (+9 days)'], fileType: 'image/jpeg', fileName: 'S-201_CoreWall_Rev01.jpg', fileSize: 3400000, createdAt: new Date(now - 86400000 * 18).toISOString(), updatedAt: new Date(now - 86400000 * 3).toISOString() },
      { id: 'doc_009', projectId: 'proj_001', sheetNumber: 'M-101', title: 'HVAC Duct Routing – Levels 1-10', discipline: 'MEP', currentRev: '02', currentVersion: 3, status: 'REVISE_RESUBMIT', suitability: 'S3', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 15).toISOString(), rootCause: 'Clash with structural transfer beam TB-01', downstreamImpacts: ['Revise & Resubmit cycle (+15 days)', 'Chilled water riser installation delayed'], fileType: 'image/png', fileName: 'M-101_HVAC_Rev02.png', fileSize: 2700000, createdAt: new Date(now - 86400000 * 22).toISOString(), updatedAt: new Date(now - 3600000 * 2).toISOString() },
      { id: 'doc_010', projectId: 'proj_001', sheetNumber: 'M-201', title: 'Electrical Single Line Diagram', discipline: 'MEP', currentRev: '00', currentVersion: 1, status: 'DRAFT', suitability: 'S0', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now + 86400000 * 2).toISOString(), fileType: 'image/png', fileName: 'M-201_SLD_Rev00.png', fileSize: 1500000, createdAt: new Date(now - 86400000 * 8).toISOString(), updatedAt: new Date(now - 86400000 * 8).toISOString() },
      { id: 'doc_011', projectId: 'proj_001', sheetNumber: 'M-301', title: 'Fire Protection Layout', discipline: 'MEP', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S4', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 5).toISOString(), rootCause: 'Sprinkler head pressure drop calculation review pending', downstreamImpacts: ['PMC MEP Approval delayed (+5 days)'], fileType: 'image/jpeg', fileName: 'M-301_FireProt_Rev01.jpg', fileSize: 2300000, createdAt: new Date(now - 86400000 * 14).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },
      { id: 'doc_012', projectId: 'proj_001', sheetNumber: 'L-001', title: 'Landscape Masterplan', discipline: 'LANDSCAPE', currentRev: '00', currentVersion: 1, status: 'UNDER_REVIEW', suitability: 'S1', author: 'usr_003', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 3).toISOString(), fileType: 'image/png', fileName: 'L-001_Landscape_Rev00.png', fileSize: 3800000, createdAt: new Date(now - 86400000 * 7).toISOString(), updatedAt: new Date(now - 86400000 * 7).toISOString() },

      // proj_002 Greenfield Residences
      { id: 'doc_020', projectId: 'proj_002', sheetNumber: 'A-001', title: 'Master Township Layout & Zoning', discipline: 'ARCHITECTURAL', currentRev: '01', currentVersion: 2, status: 'IFC', suitability: 'S4', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 20).toISOString(), fileType: 'image/png', fileName: 'A-001_Masterplan_Rev01.png', fileSize: 3600000, createdAt: new Date(now - 86400000 * 20).toISOString(), updatedAt: new Date(now - 86400000 * 5).toISOString() },
      { id: 'doc_021', projectId: 'proj_002', sheetNumber: 'A-101', title: 'Tower A & B Typical Floor Plan', discipline: 'ARCHITECTURAL', currentRev: '02', currentVersion: 3, status: 'APPROVED', suitability: 'S3', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 18).toISOString(), fileType: 'image/png', fileName: 'A-101_TypicalFloor_Rev02.png', fileSize: 4100000, createdAt: new Date(now - 86400000 * 18).toISOString(), updatedAt: new Date(now - 86400000 * 2).toISOString() },
      { id: 'doc_022', projectId: 'proj_002', sheetNumber: 'S-001', title: 'Basement Car Park Foundation Plan', discipline: 'STRUCTURAL', currentRev: '00', currentVersion: 1, status: 'IFC', suitability: 'S4', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 15).toISOString(), fileType: 'image/png', fileName: 'S-001_Basement_Foundation_Rev00.png', fileSize: 3100000, createdAt: new Date(now - 86400000 * 15).toISOString(), updatedAt: new Date(now - 86400000 * 15).toISOString() },
      { id: 'doc_023', projectId: 'proj_002', sheetNumber: 'S-102', title: 'Tower Shear Wall Structural Details', discipline: 'STRUCTURAL', currentRev: '01', currentVersion: 2, status: 'UNDER_REVIEW', suitability: 'S3', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 8).toISOString(), rootCause: 'High-strength concrete grade testing verification pending', downstreamImpacts: ['PMC Structural Approval postponed (+8 days)'], fileType: 'image/jpeg', fileName: 'S-102_ShearWall_Rev01.jpg', fileSize: 2800000, createdAt: new Date(now - 86400000 * 12).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },
      { id: 'doc_024', projectId: 'proj_002', sheetNumber: 'M-101', title: 'Central Clubhouse HVAC & Plumbing', discipline: 'MEP', currentRev: '00', currentVersion: 1, status: 'UNDER_REVIEW', suitability: 'S2', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 10).toISOString(), fileType: 'image/png', fileName: 'M-101_Clubhouse_HVAC_Rev00.png', fileSize: 2300000, createdAt: new Date(now - 86400000 * 10).toISOString(), updatedAt: new Date(now - 86400000 * 10).toISOString() },
      { id: 'doc_025', projectId: 'proj_002', sheetNumber: 'ENV-001', title: 'Environmental Clearance & Solar Assessment', discipline: 'ENVIRONMENTAL', currentRev: '00', currentVersion: 1, status: 'IFC', suitability: 'S4', author: 'usr_006', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 25).toISOString(), fileType: 'application/pdf', fileName: 'ENV-001_Solar_Assessment.pdf', fileSize: 5200000, createdAt: new Date(now - 86400000 * 25).toISOString(), updatedAt: new Date(now - 86400000 * 25).toISOString() },

      // proj_003 Metro Station Line 4
      { id: 'doc_030', projectId: 'proj_003', sheetNumber: 'CIV-101', title: 'Underground Station Box Structural Layout', discipline: 'CIVIL', currentRev: '03', currentVersion: 4, status: 'IFC', suitability: 'S4', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 35).toISOString(), fileType: 'image/png', fileName: 'CIV-101_StationBox_Rev03.png', fileSize: 4900000, createdAt: new Date(now - 86400000 * 35).toISOString(), updatedAt: new Date(now - 86400000 * 4).toISOString() },
      { id: 'doc_031', projectId: 'proj_003', sheetNumber: 'GEO-001', title: 'Geotechnical Borehole & Tunneling Analysis', discipline: 'CIVIL', currentRev: '00', currentVersion: 1, status: 'IFC', suitability: 'S4', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 40).toISOString(), fileType: 'application/pdf', fileName: 'GEO-001_Borehole_Report.pdf', fileSize: 6100000, createdAt: new Date(now - 86400000 * 40).toISOString(), updatedAt: new Date(now - 86400000 * 40).toISOString() },
      { id: 'doc_032', projectId: 'proj_003', sheetNumber: 'A-001', title: 'Concourse Level Passenger Flow & Turnstile Plan', discipline: 'ARCHITECTURAL', currentRev: '01', currentVersion: 2, status: 'APPROVED', suitability: 'S3', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 22).toISOString(), fileType: 'image/png', fileName: 'A-001_Concourse_Rev01.png', fileSize: 3400000, createdAt: new Date(now - 86400000 * 22).toISOString(), updatedAt: new Date(now - 86400000 * 3).toISOString() },
      { id: 'doc_033', projectId: 'proj_003', sheetNumber: 'M-201', title: 'Tunnel Ventilation System (TVS) Exhaust', discipline: 'MEP', currentRev: '02', currentVersion: 3, status: 'UNDER_REVIEW', suitability: 'S3', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 14).toISOString(), rootCause: 'Unmapped 900mm municipal water main collision', downstreamImpacts: ['Tunnel ventilation shaft relocation (+14 days)', 'TBM breakthrough delayed'], fileType: 'image/png', fileName: 'M-201_TVS_Rev02.png', fileSize: 3900000, createdAt: new Date(now - 86400000 * 16).toISOString(), updatedAt: new Date(now - 86400000 * 1).toISOString() },
      { id: 'doc_034', projectId: 'proj_003', sheetNumber: 'SAF-001', title: 'Fire Life Safety & Egress Modeling Report', discipline: 'REGULATORY', currentRev: '00', currentVersion: 1, status: 'IFC', suitability: 'S4', author: 'usr_008', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 30).toISOString(), fileType: 'application/pdf', fileName: 'SAF-001_FireLifeSafety.pdf', fileSize: 4400000, createdAt: new Date(now - 86400000 * 30).toISOString(), updatedAt: new Date(now - 86400000 * 30).toISOString() },

      // proj_004 Heritage Hotel Restoration
      { id: 'doc_040', projectId: 'proj_004', sheetNumber: 'HER-001', title: 'Colonial Facade Historical Conservation Survey', discipline: 'ARCHITECTURAL', currentRev: '00', currentVersion: 1, status: 'IFC', suitability: 'S4', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 50).toISOString(), fileType: 'application/pdf', fileName: 'HER-001_Conservation_Survey.pdf', fileSize: 7800000, createdAt: new Date(now - 86400000 * 50).toISOString(), updatedAt: new Date(now - 86400000 * 50).toISOString() },
      { id: 'doc_041', projectId: 'proj_004', sheetNumber: 'S-001', title: 'Existing Timber Truss Load Assessment & Retrofit', discipline: 'STRUCTURAL', currentRev: '01', currentVersion: 2, status: 'IFC', suitability: 'S4', author: 'usr_004', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 45).toISOString(), fileType: 'image/png', fileName: 'S-001_TimberTruss_Rev01.png', fileSize: 3100000, createdAt: new Date(now - 86400000 * 45).toISOString(), updatedAt: new Date(now - 86400000 * 20).toISOString() },
      { id: 'doc_042', projectId: 'proj_004', sheetNumber: 'A-101', title: 'Suite Layout & Adaptive Reuse Architecture', discipline: 'ARCHITECTURAL', currentRev: '02', currentVersion: 3, status: 'IFC', suitability: 'S4', author: 'usr_002', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 40).toISOString(), fileType: 'image/png', fileName: 'A-101_SuiteLayout_Rev02.png', fileSize: 2900000, createdAt: new Date(now - 86400000 * 40).toISOString(), updatedAt: new Date(now - 86400000 * 15).toISOString() },
      { id: 'doc_043', projectId: 'proj_004', sheetNumber: 'M-101', title: 'Concealed VRF Air Conditioning & Piping', discipline: 'MEP', currentRev: '01', currentVersion: 2, status: 'IFC', suitability: 'S4', author: 'usr_005', responsibleOrg: 'Design Firm', dueDate: new Date(now - 86400000 * 35).toISOString(), fileType: 'image/jpeg', fileName: 'M-101_ConcealedVRF_Rev01.jpg', fileSize: 2600000, createdAt: new Date(now - 86400000 * 35).toISOString(), updatedAt: new Date(now - 86400000 * 10).toISOString() }
    ];

    for (const doc of extraDocs) {
      await putRecord('documents', doc);
    }

    const existingCRs = await getAllRecords('changeRequests');
    const extraCRs = [
      // proj_002
      {
        id: 'cr_010',
        projectId: 'proj_002',
        title: 'Clubhouse Pool Underground Retention Tank Modification',
        description: 'Request to expand the rainwater harvesting retention tank beneath the clubhouse pool to comply with Whitefield municipal green norms.',
        justification: 'Revised municipal rainwater harvesting guidelines require 40L/sqm storage capacity for residential developments exceeding 10,000 sqm plot area.',
        status: 'UNDER_REVIEW',
        priority: 'medium',
        affectedDocuments: ['doc_020', 'doc_024'],
        costImpact: '₹28 Lakhs',
        scheduleImpact: '5 days delay on clubhouse substructure',
        requestedBy: 'usr_006',
        approvedBy: [],
        createdAt: new Date(now - 86400000 * 6).toISOString(),
        updatedAt: new Date(now - 86400000 * 2).toISOString()
      },
      {
        id: 'cr_011',
        projectId: 'proj_002',
        title: 'EV Charging Station Infrastructure Integration for Tower A',
        description: 'Add dedicated 100kW EV charger feeder lines and distribution boards for 40 basement parking bays in Tower A.',
        justification: 'Market demand and resident sustainability commitment require pre-wired EV infrastructure before basement slab pour.',
        status: 'APPROVED',
        priority: 'high',
        affectedDocuments: ['doc_022', 'doc_026'],
        costImpact: '₹15 Lakhs',
        scheduleImpact: '2 days additional conduit laying',
        requestedBy: 'usr_001',
        approvedBy: ['usr_001', 'usr_005', 'usr_006'],
        createdAt: new Date(now - 86400000 * 14).toISOString(),
        updatedAt: new Date(now - 86400000 * 8).toISOString()
      },

      // proj_003
      {
        id: 'cr_020',
        projectId: 'proj_003',
        title: 'Shift Ventilation Shaft V-2 to Avoid Municipal Water Trunk Line',
        description: 'Geotechnical sub-surface survey detected an unmapped 900mm municipal water main running through Shaft V-2 original footprint.',
        justification: 'Diverting the water main would disrupt water supply to 50,000 residents for 2 weeks. Shifting Shaft V-2 by 6m north avoids the pipeline entirely.',
        status: 'APPROVED',
        priority: 'critical',
        affectedDocuments: ['doc_030', 'doc_033'],
        costImpact: '₹85 Lakhs (secant pile wall redesign)',
        scheduleImpact: '12 days delay on shaft excavation',
        requestedBy: 'usr_004',
        approvedBy: ['usr_001', 'usr_004', 'usr_006', 'usr_008'],
        createdAt: new Date(now - 86400000 * 18).toISOString(),
        updatedAt: new Date(now - 86400000 * 10).toISOString()
      },
      {
        id: 'cr_021',
        projectId: 'proj_003',
        title: 'Add Platform Screen Door (PSD) Secondary Mounting Beams',
        description: 'PSD manufacturer specified higher lateral wind/blast load resistance requirement requiring structural embed plates along platform edge.',
        justification: 'Safety compliance upgrade per Mumbai Metro Rail Corporation (MMRC) safety mandate 2026.',
        status: 'UNDER_REVIEW',
        priority: 'high',
        affectedDocuments: ['doc_030', 'doc_034'],
        costImpact: '₹32 Lakhs',
        scheduleImpact: '4 days embed placement',
        requestedBy: 'usr_007',
        approvedBy: [],
        createdAt: new Date(now - 86400000 * 5).toISOString(),
        updatedAt: new Date(now - 86400000 * 1).toISOString()
      },

      // proj_004
      {
        id: 'cr_030',
        projectId: 'proj_004',
        title: 'Replace Rotting Teak Floor Beams with Concealed Steel Flitch Plates',
        description: 'Structural timber audit discovered severe termite damage in 6 primary 1920s teak floor girders supporting Level 1 suites.',
        justification: 'Replacing whole timber beams would destroy heritage lime-plaster ceiling below. Inserting internal steel flitch plates preserves original wood casing while restoring full load capacity.',
        status: 'APPROVED',
        priority: 'critical',
        affectedDocuments: ['doc_040', 'doc_041'],
        costImpact: '₹18 Lakhs',
        scheduleImpact: '6 days precision carpentry',
        requestedBy: 'usr_004',
        approvedBy: ['usr_001', 'usr_002', 'usr_004'],
        createdAt: new Date(now - 86400000 * 40).toISOString(),
        updatedAt: new Date(now - 86400000 * 30).toISOString()
      }
    ];

    for (const cr of extraCRs) {
      if (!existingCRs.some(c => c.id === cr.id)) {
        await addRecord('changeRequests', cr);
      }
    }

    const existingRFIs = await getAllRecords('rfis');
    const extraRFIs = [
      // proj_002
      {
        id: 'rfi_010',
        projectId: 'proj_002',
        title: 'Transformer Vault Clearance at Basement Level 2',
        description: 'Drawings E-201 show 2.4m height clearance for HT transformer, but S-001 drop beam reduces headroom to 2.1m at Axis B-4. Please clarify headroom allowance.',
        status: 'OPEN',
        priority: 'high',
        documentId: 'doc_022',
        assignedTo: 'usr_005',
        requestedBy: 'usr_007',
        response: null,
        dueDate: new Date(now + 86400000 * 4).toISOString(),
        createdAt: new Date(now - 86400000 * 3).toISOString()
      },
      {
        id: 'rfi_011',
        projectId: 'proj_002',
        title: 'Solar Panel Roof Mounting Fixture Specifications',
        description: 'ENV-001 specifies solar array on Tower A roof deck. Require structural anchor bolt depth and waterproofing flashing details for roof slab.',
        status: 'ANSWERED',
        priority: 'medium',
        documentId: 'doc_025',
        assignedTo: 'usr_004',
        requestedBy: 'usr_007',
        response: 'Use M12 stainless steel chemical anchors with 120mm embedment into 250mm RCC roof slab. Flash with double-layer elastomeric membrane per detail S-102 Sheet 4.',
        respondedAt: new Date(now - 86400000 * 2).toISOString(),
        dueDate: new Date(now + 86400000 * 1).toISOString(),
        createdAt: new Date(now - 86400000 * 6).toISOString()
      },

      // proj_003
      {
        id: 'rfi_020',
        projectId: 'proj_003',
        title: 'Waterproofing Membrane Overlap at Tunnel Box Expansion Joint',
        description: 'Drawing CIV-101 Detail 4 shows PVC waterstop at 300mm width, but site specification calls for 400mm combi-waterstop at contraction joints.',
        status: 'OPEN',
        priority: 'critical',
        documentId: 'doc_030',
        assignedTo: 'usr_004',
        requestedBy: 'usr_007',
        response: null,
        dueDate: new Date(now + 86400000 * 2).toISOString(),
        createdAt: new Date(now - 86400000 * 1).toISOString()
      },
      {
        id: 'rfi_021',
        projectId: 'proj_003',
        title: 'Emergency Stairwell 3 Handrail Diameter Clarification',
        description: 'Architectural drawing A-001 shows 50mm SS handrail, while Safety specification SAF-001 mentions 42mm anti-slip textured grip.',
        status: 'ANSWERED',
        priority: 'low',
        documentId: 'doc_034',
        assignedTo: 'usr_008',
        requestedBy: 'usr_007',
        response: 'Provide 42mm anti-slip textured stainless steel handrail in compliance with SAF-001 accessibility and egress code.',
        respondedAt: new Date(now - 86400000 * 3).toISOString(),
        dueDate: new Date(now + 86400000 * 5).toISOString(),
        createdAt: new Date(now - 86400000 * 7).toISOString()
      },

      // proj_004
      {
        id: 'rfi_030',
        projectId: 'proj_004',
        title: 'Original Lime Mortar Mix Ratio for North Facade Repair',
        description: 'Seeking approval for hydraulic lime to coarse river sand mix ratio (1:2.5) for re-pointing 1920s brick masonry on North Facade.',
        status: 'CLOSED',
        priority: 'medium',
        documentId: 'doc_040',
        assignedTo: 'usr_002',
        requestedBy: 'usr_007',
        response: 'Mix ratio 1:2.5 natural hydraulic lime (NHL 3.5) with washed river sand approved. Ensure 7 days wet curing per heritage conservation protocol.',
        respondedAt: new Date(now - 86400000 * 25).toISOString(),
        dueDate: new Date(now - 86400000 * 20).toISOString(),
        createdAt: new Date(now - 86400000 * 30).toISOString()
      }
    ];

    for (const rfi of extraRFIs) {
      if (!existingRFIs.some(r => r.id === rfi.id)) {
        await addRecord('rfis', rfi);
      }
    }

    // Ensure all projects have financials attached in IndexedDB
    const allProjects = await getAllRecords('projects');
    const mockFinancialsMap = {
      proj_001: {
        currency: '$',
        totalBudget: 150000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 12000000, actualExpense: 11800000, notes: 'Architectural & Engineering consultant fees fully reconciled' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 25000000, actualExpense: 26500000, notes: 'Geotechnical soil stabilization caused +$1.5M overrun' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 45000000, actualExpense: 48200000, notes: 'Structural steel rebar price surge caused +$3.2M overrun' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 35000000, actualExpense: 37400000, notes: 'HVAC chiller riser relocation & clash rerouting +$2.4M overrun' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 20000000, actualExpense: 19100000, notes: 'Granite flooring procurement on track' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 13000000, actualExpense: 8400000, notes: 'Testing & commissioning phase in progress' }
        ]
      },
      proj_002: {
        currency: '$',
        totalBudget: 85000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 8000000, actualExpense: 7500000, notes: 'Schematic layout design completed under budget' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 18000000, actualExpense: 16800000, notes: 'Basement piling completed on schedule' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 28000000, actualExpense: 22100000, notes: 'Tower A & B shuttering under execution' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 15000000, actualExpense: 9400000, notes: 'Clubhouse piping & conduit installation' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 10000000, actualExpense: 3200000, notes: 'Sample flat finishes mockup complete' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 6000000, actualExpense: 1000000, notes: 'Initial clearance documentation' }
        ]
      },
      proj_003: {
        currency: '$',
        totalBudget: 220000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 18000000, actualExpense: 19200000, notes: 'Tunneling alignment & BIM clash model overhead (+$1.2M)' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 55000000, actualExpense: 58700000, notes: 'Underground station box diaphragm wall concrete overrun (+$3.7M)' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 60000000, actualExpense: 63100000, notes: 'TBM shaft excavation & steel support trusses (+$3.1M)' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 45000000, actualExpense: 47800000, notes: 'Tunnel ventilation system heavy exhaust fans & ducting (+$2.8M)' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 25000000, actualExpense: 21000000, notes: 'Concourse level tiling & gate turnstiles' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 17000000, actualExpense: 12000000, notes: 'Fire life safety certification in progress' }
        ]
      },
      proj_004: {
        currency: '$',
        totalBudget: 45000000,
        stages: [
          { stageId: 'stg_1', stageName: 'Planning & Design', allocatedBudget: 5000000, actualExpense: 4900000, notes: 'Historical heritage survey & conservation study' },
          { stageId: 'stg_2', stageName: 'Substructure & Foundation', allocatedBudget: 8000000, actualExpense: 7800000, notes: 'Foundation underpinning & moisture barrier' },
          { stageId: 'stg_3', stageName: 'Superstructure & Framing', allocatedBudget: 12000000, actualExpense: 11500000, notes: 'Timber truss restoration & roof repair' },
          { stageId: 'stg_4', stageName: 'MEP (Mechanical, Electrical, Plumbing)', allocatedBudget: 9000000, actualExpense: 8700000, notes: 'Concealed VRF AC units & fire suppression' },
          { stageId: 'stg_5', stageName: 'Interior & Finishes', allocatedBudget: 7000000, actualExpense: 6800000, notes: 'Heritage suite wooden flooring & lime plaster' },
          { stageId: 'stg_6', stageName: 'Handover & Commissioning', allocatedBudget: 4000000, actualExpense: 3500000, notes: 'Hotel operator handover completed' }
        ]
      }
    };

    const timelineMap = {
      proj_001: { tentativeEndDate: '2028-06-30', accumulatedDelayDays: 18 },
      proj_002: { tentativeEndDate: '2029-12-31', accumulatedDelayDays: 8 },
      proj_003: { tentativeEndDate: '2028-03-15', accumulatedDelayDays: 14 },
      proj_004: { tentativeEndDate: '2026-06-30', accumulatedDelayDays: 0 }
    };

    const defaultConstructionStagesMap = {
      proj_001: [
        {
          stageId: "P1",
          name: "Site Preparation",
          progress: 100,
          status: "COMPLETED",
          verifier: "Sarika (Site Supervisor)",
          verifiedAt: "2025-05-10T14:30:00Z",
          evidence: [
            { id: "ev_001", title: "Site Excavation & Boundary Fencing Photo", type: "IMAGE", fileName: "P1_Site_Excavation_Boundary.png", fileSize: "2.8 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><path d='M150 240 L300 130 L450 240 Z' stroke='%2314b8a6' stroke-width='2' fill='none'/><text x='300' y='280' text-anchor='middle' fill='%232dd4bf' font-size='14' font-family='sans-serif' font-weight='bold'>📷 P1 Site Excavation Evidence</text></svg>", uploadedBy: "usr_sarika", uploaderName: "Sarika", uploaderRole: "Site Supervisor", date: "2025-05-08" },
            { id: "ev_002", title: "Geotechnical Soil Compaction Test Certificate", type: "PDF", fileName: "Geotech_Soil_Compaction_Test.pdf", fileSize: "1.4 MB", fileDataUrl: "data:application/pdf;base64,JVBERi0xLjQKJSDigJzCqCANCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iag==", uploadedBy: "usr_008", uploaderName: "Dr. Anita Desai", uploaderRole: "Regulatory Officer", date: "2025-05-10" }
          ]
        },
        {
          stageId: "P2",
          name: "Foundation",
          progress: 35,
          status: "IN PROGRESS",
          verifier: "Vikram Singh (Structural Engineer)",
          verifiedAt: "2025-06-12T10:15:00Z",
          evidence: [
            { id: "ev_003", title: "Basement Raft Concrete Pour Inspection", type: "IMAGE", fileName: "P2_Raft_Concrete_Pour.png", fileSize: "3.5 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><path d='M150 240 L300 130 L450 240 Z' stroke='%233b82f6' stroke-width='2' fill='none'/><text x='300' y='280' text-anchor='middle' fill='%2360a5fa' font-size='14' font-family='sans-serif' font-weight='bold'>📷 P2 Foundation Inspection</text></svg>", uploadedBy: "usr_sarika", uploaderName: "Sarika", uploaderRole: "Site Supervisor", date: "2025-06-11" }
          ]
        },
        {
          stageId: "P3",
          name: "Superstructure",
          progress: 0,
          status: "NOT STARTED",
          verifier: "",
          verifiedAt: "",
          evidence: []
        }
      ],
      proj_002: [
        {
          stageId: "P1",
          name: "Site Preparation",
          progress: 100,
          status: "COMPLETED",
          verifier: "Sarika (Site Supervisor)",
          verifiedAt: "2026-01-20T11:00:00Z",
          evidence: [
            { id: "ev_010", title: "Township Plot Demarcation Photo", type: "IMAGE", fileName: "P1_Plot_Grading.png", fileSize: "2.1 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><text x='300' y='170' text-anchor='middle' fill='%232dd4bf' font-size='14' font-family='sans-serif' font-weight='bold'>📷 Plot Grading</text></svg>", uploadedBy: "usr_sarika", uploaderName: "Sarika", uploaderRole: "Site Supervisor", date: "2026-01-18" }
          ]
        },
        {
          stageId: "P2",
          name: "Foundation",
          progress: 60,
          status: "IN PROGRESS",
          verifier: "Vikram Singh (Structural Engineer)",
          verifiedAt: "2026-02-05T09:30:00Z",
          evidence: [
            { id: "ev_011", title: "Tower A & B Piling Test Sign-off", type: "PDF", fileName: "Piling_Load_Test_Report.pdf", fileSize: "2.3 MB", fileDataUrl: "data:application/pdf;base64,JVBERi0xLjQKJSDigJzCqCANCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iag==", uploadedBy: "usr_aarav", uploaderName: "Aarav", uploaderRole: "Structural Engineer", date: "2026-02-04" }
          ]
        },
        {
          stageId: "P3",
          name: "Superstructure",
          progress: 0,
          status: "NOT STARTED",
          verifier: "",
          verifiedAt: "",
          evidence: []
        }
      ],
      proj_003: [
        {
          stageId: "P1",
          name: "Site Preparation",
          progress: 100,
          status: "COMPLETED",
          verifier: "Rohan Verma (Authority Engineer)",
          verifiedAt: "2025-08-25T16:00:00Z",
          evidence: [
            { id: "ev_020", title: "TBM Launching Shaft Excavation Clearance", type: "PDF", fileName: "TBM_Shaft_Clearance.pdf", fileSize: "3.9 MB", fileDataUrl: "data:application/pdf;base64,JVBERi0xLjQKJSDigJzCqCANCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iag==", uploadedBy: "usr_devansh", uploaderName: "Devansh", uploaderRole: "Authority Engineer", date: "2025-08-24" }
          ]
        },
        {
          stageId: "P2",
          name: "Foundation",
          progress: 80,
          status: "IN PROGRESS",
          verifier: "Rohan Verma (Authority Engineer)",
          verifiedAt: "2025-09-10T12:00:00Z",
          evidence: [
            { id: "ev_021", title: "Diaphragm Wall Concreting Inspection Photo", type: "IMAGE", fileName: "P2_Diaphragm_Wall.png", fileSize: "4.1 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><text x='300' y='170' text-anchor='middle' fill='%232dd4bf' font-size='14' font-family='sans-serif' font-weight='bold'>📷 Diaphragm Wall Inspection</text></svg>", uploadedBy: "usr_devansh", uploaderName: "Devansh", uploaderRole: "Authority Engineer", date: "2025-09-09" }
          ]
        },
        {
          stageId: "P3",
          name: "Superstructure",
          progress: 15,
          status: "IN PROGRESS",
          verifier: "Vikram Singh (Structural Engineer)",
          verifiedAt: "2025-09-20T11:00:00Z",
          evidence: [
            { id: "ev_022", title: "Concourse Steel Truss Erector Test", type: "IMAGE", fileName: "P3_Concourse_Trusses.png", fileSize: "2.7 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><text x='300' y='170' text-anchor='middle' fill='%232dd4bf' font-size='14' font-family='sans-serif' font-weight='bold'>📷 Steel Truss Inspection</text></svg>", uploadedBy: "usr_siddharth", uploaderName: "Siddharth", uploaderRole: "Contractor", date: "2025-09-19" }
          ]
        }
      ],
      proj_004: [
        {
          stageId: "P1",
          name: "Site Preparation",
          progress: 100,
          status: "COMPLETED",
          verifier: "Sarika (Site Supervisor)",
          verifiedAt: "2024-04-20T10:00:00Z",
          evidence: [
            { id: "ev_030", title: "Heritage Structural Shoring Photo", type: "IMAGE", fileName: "P1_Shoring_Inspection.png", fileSize: "3.0 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><text x='300' y='170' text-anchor='middle' fill='%232dd4bf' font-size='14' font-family='sans-serif' font-weight='bold'>📷 Shoring Inspection</text></svg>", uploadedBy: "usr_sarika", uploaderName: "Sarika", uploaderRole: "Site Supervisor", date: "2024-04-18" }
          ]
        },
        {
          stageId: "P2",
          name: "Foundation",
          progress: 100,
          status: "COMPLETED",
          verifier: "Vikram Singh (Structural Engineer)",
          verifiedAt: "2024-05-30T15:00:00Z",
          evidence: [
            { id: "ev_031", title: "Foundation Underpinning Sign-off", type: "PDF", fileName: "Underpinning_Signoff.pdf", fileSize: "1.9 MB", fileDataUrl: "data:application/pdf;base64,JVBERi0xLjQKJSDigJzCqCANCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iag==", uploadedBy: "usr_004", uploaderName: "Vikram Singh", uploaderRole: "Structural Engineer", date: "2024-05-29" }
          ]
        },
        {
          stageId: "P3",
          name: "Superstructure",
          progress: 100,
          status: "COMPLETED",
          verifier: "Dr. Anita Desai (Regulatory Officer)",
          verifiedAt: "2026-06-25T11:00:00Z",
          evidence: [
            { id: "ev_032", title: "Timber Roof Truss Completion", type: "IMAGE", fileName: "P3_Roof_Restoration.png", fileSize: "3.8 MB", fileDataUrl: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='340' viewBox='0 0 600 340'><rect width='600' height='340' fill='%230f172a'/><text x='300' y='170' text-anchor='middle' fill='%232dd4bf' font-size='14' font-family='sans-serif' font-weight='bold'>📷 Roof Restoration</text></svg>", uploadedBy: "usr_008", uploaderName: "Dr. Anita Desai", uploaderRole: "Regulatory Officer", date: "2026-06-24" }
          ]
        }
      ]
    };

    for (const proj of allProjects) {
      if (mockFinancialsMap[proj.id]) {
        proj.financials = mockFinancialsMap[proj.id];
        proj.budget = '$' + mockFinancialsMap[proj.id].totalBudget.toLocaleString();
      }
      if (timelineMap[proj.id]) {
        proj.tentativeEndDate = timelineMap[proj.id].tentativeEndDate;
        proj.accumulatedDelayDays = timelineMap[proj.id].accumulatedDelayDays;
      } else if (!proj.tentativeEndDate) {
        proj.tentativeEndDate = proj.endDate || '2028-06-30';
        proj.accumulatedDelayDays = 0;
      }

      if (!proj.constructionStages || proj.constructionStages.length === 0) {
        proj.constructionStages = defaultConstructionStagesMap[proj.id] || defaultConstructionStagesMap['proj_001'];
      }

      await putRecord('projects', proj);
    }

    // Ensure all documents have at least 1 revision and a matching CAD preview blob in fileBlobs
    const allDocs = await getAllRecords('documents');
    const existingRevs = await getAllRecords('revisions');
    const existingBlobs = await getAllRecords('fileBlobs');

    for (const doc of allDocs) {
      let docRevs = existingRevs.filter(r => r.documentId === doc.id);
      let latestHash = '';

      if (docRevs.length === 0) {
        const revId = 'rev_' + doc.id;
        const fileHash = 'hash_' + doc.id;
        const newRev = {
          id: revId,
          documentId: doc.id,
          version: doc.currentVersion || 1,
          revCode: doc.currentRev || '00',
          changeNotes: 'Initial CAD blueprint release',
          author: doc.author || 'usr_002',
          fileHash: fileHash,
          createdAt: doc.createdAt || new Date().toISOString()
        };
        await putRecord('revisions', newRev);
        latestHash = fileHash;
      } else {
        docRevs.sort((a, b) => b.version - a.version);
        latestHash = docRevs[0].fileHash;
      }

      const blobEntry = existingBlobs.find(b => b.id === latestHash);
      if (latestHash && (!blobEntry || !blobEntry.dataUrl || !blobEntry.dataUrl.startsWith('data:'))) {
        try {
          const cadDataUrl = createCadBlueprintSVG(doc);
          await putRecord('fileBlobs', { id: latestHash, dataUrl: cadDataUrl });
        } catch (err) {
          console.warn('Failed to generate CAD blob for doc ' + doc.id, err);
        }
      }
    }

    // Seed Government Statutory Clearances & NOCs
    const existingClearances = await getAllRecords('clearances');
    if (existingClearances.length === 0) {
      const samplePdfDataUrl = "data:application/pdf;base64,JVBERi0xLjQKJSDigJzCqCANCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iag==";
      const initialClearances = [
        // Marina Bay Tower (proj_001)
        { id: 'clr_001', projectId: 'proj_001', title: 'Building Plan Sanction', authority: 'Urban Development Authority (UDA)', referenceNo: 'UDA/BPS/2025/8841', category: 'BUILDING_SANCTION', status: 'APPROVED', effectiveDate: '2025-04-10', expiryDate: '2030-04-09', fileName: 'UDA_Building_Plan_Sanction_2025.pdf', fileSize: '2.4 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_008', uploaderName: 'Dr. Anita Desai', uploaderRole: 'Regulatory Officer', createdAt: '2025-04-10T10:00:00Z' },
        { id: 'clr_002', projectId: 'proj_001', title: 'Fire & Emergency Services NOC', authority: 'State Fire & Rescue Department', referenceNo: 'NOC/FIRE/2025/4412', category: 'FIRE_NOC', status: 'APPROVED', effectiveDate: '2025-05-18', expiryDate: '2028-05-17', fileName: 'State_Fire_NOC_Sanction.pdf', fileSize: '1.8 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_008', uploaderName: 'Dr. Anita Desai', uploaderRole: 'Regulatory Officer', createdAt: '2025-05-18T11:30:00Z' },
        { id: 'clr_003', projectId: 'proj_001', title: 'Environmental Impact Assessment (EIA) Consent', authority: 'State Pollution Control Board (SPCB)', referenceNo: 'SPCB/EIA/2025/9012', category: 'ENVIRONMENTAL', status: 'UNDER_REVIEW', effectiveDate: '2025-06-01', expiryDate: '2029-05-31', fileName: 'SPCB_EIA_Draft_Application.pdf', fileSize: '3.1 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_006', uploaderName: 'Suresh Kumar', uploaderRole: 'PMC Lead', createdAt: '2025-06-01T09:15:00Z' },
        { id: 'clr_004', projectId: 'proj_001', title: 'Height & Aviation Clearance NOC', authority: 'Airports Authority of India (AAI)', referenceNo: 'AAI/NOC/2025/1109', category: 'AVIATION_HEIGHT', status: 'APPROVED', effectiveDate: '2025-03-22', expiryDate: '2033-03-21', fileName: 'AAI_Height_Clearance_NOC.pdf', fileSize: '1.2 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_008', uploaderName: 'Dr. Anita Desai', uploaderRole: 'Regulatory Officer', createdAt: '2025-03-22T14:20:00Z' },
        { id: 'clr_005', projectId: 'proj_001', title: 'Utility Infrastructure Sanctions (Power & Water)', authority: 'Municipal Water & Power Grid Corp', referenceNo: 'UTIL/SANCTION/2025/3301', category: 'UTILITY_SANCTION', status: 'PENDING_SUBMISSION', effectiveDate: '', expiryDate: '', fileName: '', fileSize: '', fileDataUrl: '', uploadedBy: 'usr_001', uploaderName: 'Rajesh Kapoor', uploaderRole: 'Owner', createdAt: '2025-06-15T08:00:00Z' },

        // Greenfield Residences (proj_002)
        { id: 'clr_010', projectId: 'proj_002', title: 'Township Building Plan Sanction', authority: 'Municipal Corporation', referenceNo: 'MC/GFR/2026/0192', category: 'BUILDING_SANCTION', status: 'APPROVED', effectiveDate: '2026-01-15', expiryDate: '2031-01-14', fileName: 'Township_Plan_Approval.pdf', fileSize: '4.5 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_001', uploaderName: 'Rajesh Kapoor', uploaderRole: 'Owner', createdAt: '2026-01-15T09:00:00Z' },
        { id: 'clr_011', projectId: 'proj_002', title: 'Fire & Life Safety NOC', authority: 'City Fire Brigade Authority', referenceNo: 'FIRE/NOC/GFR/2026/88', category: 'FIRE_NOC', status: 'APPROVED', effectiveDate: '2026-02-01', expiryDate: '2029-01-31', fileName: 'Fire_Safety_NOC_Signed.pdf', fileSize: '1.6 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_006', uploaderName: 'Suresh Kumar', uploaderRole: 'PMC Lead', createdAt: '2026-02-01T10:00:00Z' },
        { id: 'clr_012', projectId: 'proj_002', title: 'Environmental Clearance (EC)', authority: 'Ministry of Environment & Forests', referenceNo: 'MoEF/EC/2026/4011', category: 'ENVIRONMENTAL', status: 'UNDER_REVIEW', effectiveDate: '2026-02-10', expiryDate: '2031-02-09', fileName: 'MoEF_Environmental_Clearance.pdf', fileSize: '2.8 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_006', uploaderName: 'Suresh Kumar', uploaderRole: 'PMC Lead', createdAt: '2026-02-10T11:00:00Z' },
        { id: 'clr_013', projectId: 'proj_002', title: 'Utility Water & Drainage Discharge NOC', authority: 'Water Supply Board', referenceNo: 'WSB/NOC/2026/552', category: 'UTILITY_SANCTION', status: 'PENDING_SUBMISSION', effectiveDate: '', expiryDate: '', fileName: '', fileSize: '', fileDataUrl: '', uploadedBy: 'usr_001', uploaderName: 'Rajesh Kapoor', uploaderRole: 'Owner', createdAt: '2026-02-15T12:00:00Z' },

        // Metro Station Line 4 (proj_003)
        { id: 'clr_020', projectId: 'proj_003', title: 'Railway Safety Commissioner (CMRS) Approval', authority: 'Commission of Railway Safety', referenceNo: 'CMRS/MTR-L4/2025/99', category: 'BUILDING_SANCTION', status: 'APPROVED', effectiveDate: '2025-08-20', expiryDate: '2030-08-19', fileName: 'CMRS_Metro_Safety_Sanction.pdf', fileSize: '5.2 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_008', uploaderName: 'Dr. Anita Desai', uploaderRole: 'Regulatory Officer', createdAt: '2025-08-20T14:00:00Z' },
        { id: 'clr_021', projectId: 'proj_003', title: 'Underground Tunnel Fire Ventilation Clearance', authority: 'National Disaster Response Force & Fire Dept', referenceNo: 'NDRF/FIRE/TUNNEL/2025/12', category: 'FIRE_NOC', status: 'UNDER_REVIEW', effectiveDate: '2025-09-05', expiryDate: '2028-09-04', fileName: 'Tunnel_Fire_Ventilation_NOC.pdf', fileSize: '2.1 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_009', uploaderName: 'Rohan Verma', uploaderRole: 'Authority Engineer', createdAt: '2025-09-05T15:30:00Z' },
        { id: 'clr_022', projectId: 'proj_003', title: 'Subsurface Utility & High Voltage Grid Diversion', authority: 'State Electricity Transmission Board', referenceNo: 'SETB/GRID/2025/771', category: 'UTILITY_SANCTION', status: 'APPROVED', effectiveDate: '2025-09-12', expiryDate: '2032-09-11', fileName: 'Grid_Diversion_Clearance.pdf', fileSize: '1.9 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_009', uploaderName: 'Rohan Verma', uploaderRole: 'Authority Engineer', createdAt: '2025-09-12T16:00:00Z' },

        // Heritage Hotel Restoration (proj_004)
        { id: 'clr_030', projectId: 'proj_004', title: 'Heritage Conservation Committee (HCC) Clearance', authority: 'Archaeological & Heritage Department', referenceNo: 'HCC/RESTORE/2024/007', category: 'BUILDING_SANCTION', status: 'APPROVED', effectiveDate: '2024-05-10', expiryDate: '2034-05-09', fileName: 'Heritage_Conservation_Approval.pdf', fileSize: '3.4 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_008', uploaderName: 'Dr. Anita Desai', uploaderRole: 'Regulatory Officer', createdAt: '2024-05-10T10:00:00Z' },
        { id: 'clr_031', projectId: 'proj_004', title: 'Heritage Fire Safety & Hydrant NOC', authority: 'State Heritage Protection Wing', referenceNo: 'HERITAGE/FIRE/2024/88', category: 'FIRE_NOC', status: 'APPROVED', effectiveDate: '2024-06-01', expiryDate: '2029-05-31', fileName: 'Heritage_Fire_NOC.pdf', fileSize: '1.5 MB', fileDataUrl: samplePdfDataUrl, uploadedBy: 'usr_008', uploaderName: 'Dr. Anita Desai', uploaderRole: 'Regulatory Officer', createdAt: '2024-06-01T11:30:00Z' }
      ];

      for (const clr of initialClearances) {
        await putRecord('clearances', clr);
      }
    }
  } catch (e) {
    console.error('Error ensuring comprehensive data:', e);
  }
}
