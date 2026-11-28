# Nirmaan (DesignVault)

Nirmaan is a lightweight construction governance platform engineered to streamline design submissions, reviews, and site verification without enterprise clutter[cite: 1, 2].

---

### Development & Tooling Transparency

This prototype was conceptualized, architected, and built using **Antigravity** via iterative, structured prompt engineering.

* **Product Strategy & System Design:** Domain research on construction governance workflows, stakeholder role matrices, drawing lifecycle states (IFC), and cascading delay mechanisms.
* **Prompt Engineering & Tool Orchestration:** Structured, task-driven technical prompts supplied to Antigravity to generate clean, modular vanilla JavaScript, CSS3 components, and client-side state logic.
* **Review & Verification:** End-to-end testing, non-destructive UI integration, and validation against real-world construction management constraints.

### Key Features

* **Governance Lifecycle:** Strict flow from `Submit → Review → Change → Approve → Build → Evidence`[cite: 2].
* **Separation of Duties:** Built-in permissions prevent self-approvals by designers or contractors[cite: 2].
* **Drawing Version Control:** Full revision tracking (`Rev 00`, `Rev 01`) with direct Issued For Construction (IFC) pipelines[cite: 1].
* **Cascading Delay Tracking:** Identifies overdue deliverables, attributes root causes, and maps downstream schedule impacts[cite: 2].
* **Statutory Clearances:** Centralized tracker for government permits, building sanctions, EIA, and fire NOCs.
* **Stage-Wise Evidence:** Milestone tracking (P1 / P2 / P3) with photographic proof and inspection logs[cite: 1].
* **Budget Tracking:** Dynamic cost-overrun detection with stage-wise financial progress bars.
* **Audit Trail:** Tamper-evident logging of every action, timestamp, and revision[cite: 1, 2].

### Quick Start

1. Clone repo: `git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY_NAME.git`
2. Open `index.html` in any modern web browser (or run `npx serve .`).
