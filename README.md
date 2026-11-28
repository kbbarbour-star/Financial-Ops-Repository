# Meridian Financial ITSM

A portfolio ITSM incident-management prototype built with **React**, **TypeScript**, and **Vite**. Modeling incident operations for a fictional financial institution, this application demonstrates incident visibility, elapsed-calendar SLA tracking, operational knowledge management, linked service records, and data export.

> **Portfolio / Demonstration Project:** All records and scenarios are fictional. This prototype is intended for demonstration and learning—not production incident handling. It does not connect to a live financial institution or contain real customer, employee, or operational data.

---

## Live Demo

- **Application:** [Meridian Financial ITSM Live Demo](https://kbbarbour-star.github.io/Financial-Ops-Repository/)
- **Source Code:** [GitHub Repository](https://github.com/kbbarbour-star/Financial-Ops-Repository)

---

## Application Screenshots

### 1. Incident Operations
Provides operational visibility into incident records, priorities, states, services, assignment groups, assignees, knowledge references, and elapsed-calendar SLA status. Includes search, filtering, summary metrics, and export options.

![Incident Operations](screenshots/Incident.png)

### 2. Incident Detail & SLA Monitoring
The incident detail drawer displays full incident context, overall SLA compliance, first-response and resolution performance, policy information, operational timestamps, resolution notes, and linked entities.

![Incident Detail and SLA Monitoring](screenshots/Incident-Details.png)

### 3. KnowledgeBase
A searchable, filterable repository of fictional historical incident records, priority and domain details, incident descriptions, escalation procedures, and documented resolutions.

![KnowledgeBase](screenshots/KnowledgeBase.png)

---

## Features

- **Incident Visibility:** View incident records with identifiers, priorities, states, summaries, service associations, assignment groups, assignees, and knowledge references.
- **Operational Summary Metrics:** Track record counts and status indicators for critical incidents, SLA breaches, and SLA risk.
- **Search & Filtering:** Search across records and filter by priority, state, and domain.
- **Incident Detail Drawer:** Inspect expanded incident context without leaving the main record list.
- **Elapsed-Calendar SLA Engine:** Prototype 24×7 elapsed-time SLA calculations with first-response and resolution targets, status indicators, and breach/at-risk displays.
- **Historical KnowledgeBase:** Browse fictional incident postmortems and triage playbooks complete with escalation guidance and documented resolutions.
- **Linked Entities:** Access related service, assignment group, and user records directly from incident details.
- **CSV Export:** Export data from the current tab or across all seven application tabs.
- **Automated Tests:** Includes Vitest suites covering SLA calculations and CSV export utilities.

---

## Technology Stack

| Area | Technology |
| :--- | :--- |
| **Front End** | React |
| **Language** | TypeScript |
| **Build / Development** | Vite |
| **Styling** | Tailwind CSS |
| **Icons** | Lucide React |
| **Testing** | Vitest |
| **CI/CD** | GitHub Actions |
| **Hosting** | GitHub Pages |

---

## Application Structure

The prototype is organized into UI components, fictional datasets, shared types, and utility functions.

```text
src/
├── components/
│   ├── DataGrid
│   ├── DetailDrawer
│   ├── Sidebar
│   └── SummaryStrip
├── data/
│   ├── incidentsAndActivity
│   ├── knowledgeBase
│   ├── relations
│   ├── services
│   ├── slaDefinitions
│   └── usersAndGroups
├── types/
│   └── itsm.ts
└── utils/
    ├── exportCsv.ts
    └── slaEngine.ts
```

### High-Level Architecture

```text
flowchart TD
    A[React Application] --> B[UI Components]
    A --> C[Fictional ITSM Data]
    A --> D[Shared Types]
    B --> E[Data Grid / Summary / Detail Drawer / Sidebar]
    C --> F[Incidents & Activity]
    C --> G[Services / Users / Groups]
    C --> H[SLA Definitions & KnowledgeBase]
    A --> I[Utility Logic]
    I --> J[SLA Engine]
    I --> K[CSV Export]
```

---

## SLA Model

The prototype uses an elapsed calendar-time (24×7) SLA model rather than a business-hours calendar.

The incident detail view presents:

- Overall compliance status
- First-response target and elapsed time
- Resolution target and elapsed time
- Breached / at-risk / within-target indicators
- SLA policy context

> **Note:** SLA results are calculated from the prototype's sample records and definitions. They are illustrative and should not be interpreted as contractual service measurements.

---

## Testing & Continuous Integration

The repository includes automated tests for the existing SLA-engine and CSV-export utilities.

**Current local test suite:**

- 2 test files
- 26 tests passing

The GitHub Actions workflow validates a pushed change before publishing the static site. The pipeline runs:

1. Checkout source
2. Set up Node.js
3. Install locked dependencies (`npm ci`)
4. Run automated tests (`npm run test`)
5. Run TypeScript validation (`npm run lint`)
6. Build the production bundle (`npm run build`)
7. Upload the build artifact
8. Deploy to GitHub Pages

```text
flowchart TD
    A[Push to main] --> B[GitHub Actions]
    B --> C[npm ci]
    C --> D[Tests]
    D --> E[TypeScript Validation]
    E --> F[Production Build]
    F --> G[Upload Pages Artifact]
    G --> H[Deploy to GitHub Pages]
```

Deployment is gated by successful build-job validation. If tests, type-checking, or the build fail, the deploy job does not proceed.

---

## Run Locally

### Prerequisites

- Node.js 20 (recommended)
- npm

### Setup

```bash
git clone [https://github.com/kbbarbour-star/Financial-Ops-Repository.git](https://github.com/kbbarbour-star/Financial-Ops-Repository.git)
cd Financial-Ops-Repository
npm ci
```

### Start the Development Server

```bash
npm run dev
```

Open the local URL shown by Vite in your terminal.

### Run Validation

```bash
npm run test
npm run lint
npm run build
```

---

## Project Scope & Limitations

This is a front-end portfolio prototype. It currently demonstrates UI workflows and sample data, not a production ITSM platform.

- No persistent database or backend API
- No user authentication or role-based access control
- No real incident creation/update workflow persisted to a server
- No live integrations with monitoring, paging, ticketing, or financial systems
- No production AI, LLM, or Gemini integration
- Sample records and SLA behavior are fictional and designed for demonstration
- SLA logic is an illustrative elapsed-calendar-time implementation; it is not a contractual SLA engine

These limitations are intentionally disclosed to distinguish the prototype's implemented functionality from future development ideas.

---

## Roadmap

Potential future enhancements:

- Persistent storage and backend API
- Incident registration and lifecycle workflow with audit history
- Authentication, authorization, and role-based permissions
- Configurable SLA policies and pause conditions
- More comprehensive test coverage for incident workflow, assignment, priority, and data-integrity logic
- Monitoring/event integration and automated incident correlation
- AI-assisted knowledge retrieval and triage as a separately scoped feature
- Operational analytics and reporting

---

## Portfolio Context

This project is part of a portfolio focused on IT Service Management, incident operations, operational visibility, and preventative IT operations. It explores how incident data, SLA indicators, operational knowledge, and linked service records can be presented in a unified interface.

---

## License

Unless a license is added to this repository, reuse and redistribution are not explicitly granted. See the repository's licensing status before reusing project content or code.
