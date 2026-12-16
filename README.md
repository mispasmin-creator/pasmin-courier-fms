<div align="center">

<a href="https://github.com/mdalauddin1234"><img src="https://readme-typing-svg.demolab.com?font=Poppins&weight=600&size=28&duration=3000&pause=1000&color=2F81F7&center=true&vCenter=true&width=600&lines=Md+Alauddin;Data+Analyst;Python+%7C+SQL+%7C+Power+BI;Turning+data+into+decisions" alt="Md Alauddin, Data Analyst"></a>

[![GitHub](https://img.shields.io/badge/GitHub-mdalauddin1234-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mdalauddin1234)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Md_Alauddin-0A66C2?style=for-the-badge)](https://www.linkedin.com/in/md-alauddin-666471295)

![Followers](https://img.shields.io/github/followers/mdalauddin1234?style=flat-square&logo=github&label=Followers)
![Stars](https://img.shields.io/github/stars/mdalauddin1234?affiliations=OWNER&style=flat-square&logo=github&label=Stars)

<img src="https://github-profile-summary-cards.vercel.app/api/cards/stats?username=mdalauddin1234&theme=github_dark" height="165" alt="GitHub statistics">
<img src="https://github-profile-summary-cards.vercel.app/api/cards/repos-per-language?username=mdalauddin1234&theme=github_dark" height="165" alt="Top languages by repository">

<img src="https://streak-stats.demolab.com?user=mdalauddin1234&theme=github-dark-blue&hide_border=true" height="165" alt="GitHub contribution streak">

<img src="https://ghchart.rshah.org/2F81F7/mdalauddin1234" width="100%" alt="GitHub contribution graph">

</div>

---

<div align="center">

# 📦 Pasmin Courier Management System

**Track every courier from dispatch request to Tally voucher, with Google Sheets as the database.**

[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Apps Script](https://img.shields.io/badge/Apps_Script-Web_App-4285F4?style=for-the-badge&logo=googleappsscript&logoColor=white)](https://developers.google.com/apps-script)
[![Google Sheets](https://img.shields.io/badge/Google_Sheets_&_Drive-Backend-0F9D58?style=for-the-badge&logo=googlesheets&logoColor=white)](https://sheets.google.com/)

[Overview](#overview) · [Features](#features) · [Workflow](#5-stage-workflow) · [Roles](#roles--access) · [Quick Start](#quick-start) · [Architecture](#architecture) · [Security](#security--performance) · [Troubleshooting](#troubleshooting)

</div>

<!-- Add screenshots here once available, for example:
![Dashboard](docs/screenshots/dashboard.png)
-->

---

## Overview

**Pasmin Courier Management System** manages internal and vendor courier operations in one place, from the first dispatch request to the final accounting entry. Every consignment gets a unique ID (`PAS-CR-YYYY-NNNN`) and moves through five tracked stages.

**No database server is required.** Records, users, dropdown values and attachments live in **Google Sheets** and **Google Drive**, served by a **Google Apps Script** Web App ([`gas/Code.gs`](gas/Code.gs)) to a responsive **React + TypeScript** frontend.

```mermaid
flowchart LR
    UI["React 19 + TypeScript<br/>Frontend"] -->|HTTPS| API["Google Apps Script<br/>Web App"]
    API --> S[("Google Sheets<br/>Records, users, masters")]
    API --> D[("Google Drive<br/>Attachments")]
```

---

## Features

### Workflow
- **5-stage pipeline:** Request → Approval → Bill → Payment → Tally, progressing automatically from Plan and Actual dates.
- **Delay tracking:** Stage-wise and total delay (Plan vs. Actual or today), with overdue indicators.
- **Pending and History tabs:** Each stage separates actionable items from completed ones.

### Productivity
- **Executive dashboard:** Live KPIs, company-wise dispatch and expense breakdown, delay charts (Recharts) and an attention queue.
- **Search and filters:** By Request ID, employee, vendor, receiver, bill or voucher, and by status, company, department or date range.
- **One-click exports:** Formatted Excel (`.xlsx`) and PDF reports.
- **Drive attachments:** Upload proofs, bills and receipts from the request and stage forms. Links are saved in the sheet.

### Administration
- **Role-based access:** Five roles, enforced on both frontend and backend.
- **Sheet-driven dropdowns:** Edit the `master` tab to change form options, with no code change.

---

## 5-Stage Workflow

```mermaid
flowchart LR
    A["1. Courier Request"] -->|Submit| B["2. Mgmt Approval"]
    B -->|Approved| C["3. Bill Received"]
    B -->|"Rejected (remarks required)"| R["Closed"]
    C -->|Bill verified| D["4. Make Payment"]
    D -->|Payment and UTR recorded| E["5. Tally Entry"]
    E -->|Voucher posted| F["Completed"]

    classDef done fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef stop fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    class F done
    class R stop
```

### Status lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> ApprovalPending : Submit
    ApprovalPending --> BillPending : Approved
    ApprovalPending --> Rejected : Rejected with remarks
    BillPending --> PaymentPending : Bill verified
    PaymentPending --> TallyPending : Payment recorded
    TallyPending --> Completed : Voucher posted
    Rejected --> [*]
    Completed --> [*]
```

### Who does what

```mermaid
sequenceDiagram
    actor E as Employee
    actor M as Management
    actor A as Accounts
    actor T as Tally Operator
    participant S as System
    E->>S: Submit courier request
    S-->>M: Appears in Approval queue
    M->>S: Approve
    S-->>A: Appears in Bill queue
    A->>S: Verify bill
    A->>S: Record payment and UTR
    S-->>T: Appears in Tally queue
    T->>S: Post voucher
    S-->>E: Request completed
```

### Stage details

| Stage | Who can act | Appears in Pending when | On submit |
| :--- | :--- | :--- | :--- |
| **1. Courier Request** | Admin, Employee | New form or saved `Draft` | Goes to Approval |
| **2. Mgmt Approval** | Admin, Management | `Approval Plan Date` filled, `Approval Actual Date` empty | Approved → Bill · Rejected → Closed |
| **3. Bill Received** | Admin, Accounts | `Approval Actual Date` and `Bill Plan Date` filled, `Bill Actual Date` empty | Goes to Payment |
| **4. Make Payment** | Admin, Accounts, Management | `Bill Actual Date` and `Payment Plan Date` filled, `Payment Actual Date` empty | Goes to Tally |
| **5. Tally Entry** | Admin, Tally Operator | `Payment Actual Date` and `Tally Plan Date` filled, `Tally Actual Date` empty | Completed |

> **Note:** "Accounts" means the `Accounts / Bill Verification` role.

<details>
<summary><b>Sheet fields updated at each stage</b></summary>

<br>

**1. Courier Request**
`Timestamp`, `Request ID`, `Request Date`, `Request By`, `Department`, `Company`, `Courier Type`, `Courier Company`, `From Location`, `To Location`, `Receiver Name`, `Receiver Mobile`, `Courier Purpose`, `Priority`, `Expected Courier Charges`, `Tracking Number`, `Request Attachment`, `Request Remarks`, `Request Status`, `Approval Plan Date`

**2. Mgmt Approval**
`Approved Amount`, `Approval Remarks`, `Approval By`, `Approval Status`, `Approval Actual Date`, `Bill Plan Date`*

**3. Bill Received**
`Bill Actual Date`, `Bill Number`, `Bill Date`, `Bill Amount`, `GST Amount`, `Total Bill Amount`, `Bill Attachment`, `Bill Verified By`, `Bill Verification Date`, `Bill Status`, `Bill Remarks`, `Payment Plan Date`*

**4. Make Payment**
`Payment Actual Date`, `Payment Mode`, `Payment Reference No`, `Payment Date`, `Paid Amount`, `Payment By`, `Payment Attachment`, `Payment Status`, `Payment Remarks`, `Tally Plan Date`*

**5. Tally Entry**
`Tally Actual Date`, `Tally Voucher Number`, `Tally Entry Date`, `Tally Entry By`, `Ledger Name`, `Cost Center`, `Tally Amount`, `Tally Attachment`, `Tally Status`, `Tally Remarks`

\* Written by the app only if the column has no sheet formula.

</details>

---

## Roles & Access

| Page | Admin | Employee | Management | Accounts | Tally Operator |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Dashboard | ✅ | ✅ | ✅ | ✅ | ✅ |
| Courier Request | ✅ | ✅ | — | — | — |
| Mgmt Approval | ✅ | — | ✅ | — | — |
| Bill Received | ✅ | — | — | ✅ | — |
| Make Payment | ✅ | — | ✅ | ✅ | — |
| Tally Entry | ✅ | — | — | — | ✅ |
| User Management | ✅ | — | — | — | — |

```mermaid
flowchart LR
    AD([Admin]) --> ALL["All stages and User Management"]
    EM([Employee]) --> R["Courier Request"]
    MG([Management]) --> AP["Mgmt Approval"]
    MG --> PY["Make Payment"]
    AC([Accounts]) --> BL["Bill Received"]
    AC --> PY
    TO([Tally Operator]) --> TL["Tally Entry"]
```

**Record visibility:** Employees see only their own entries. Management, Accounts and Tally Operator see all active records. Admin has full access, including user and master setup.

---

## Quick Start

### Prerequisites

- **Node.js** 20.19+ or 22.12+ (required by Vite 8) and **npm**
- A **Google Account** with access to Sheets, Apps Script and Drive

### Step 1: Set up the backend

1. Create a Google Sheet, or open your existing courier workbook.
2. Add a `logins` tab with these headers in `A1:E1`:

   | Name | User Name | Password | Role | Access type |
   | :--- | :--- | :--- | :--- | :--- |

3. Add at least one `Admin` user with `Access type` set to `Full`.
4. Open **Extensions → Apps Script**, paste the contents of [`gas/Code.gs`](gas/Code.gs) and save.
   For a standalone script, set `CONFIG.SPREADSHEET_ID` or the Script Property `PASMIN_SPREADSHEET_ID`.
5. Click **Deploy → New deployment → Web app** with:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
6. Authorize the permissions and copy the **`/exec` URL**.
7. *(Optional)* Run `setupDatabase()` once, or sign in as Admin. This adds missing headers in `Courier Fms`, fills default `master` columns and creates the Drive folder.

### Step 2: Run the frontend

```bash
git clone https://github.com/mdalauddin1234/<your-repo-name>.git pasmin-courier-management
cd pasmin-courier-management
npm install
```

Create a `.env` file in the project root:

```env
VITE_APPSCRIPT_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
```

> `.env` is git-ignored, but `VITE_` variables are still visible in the built app. Never put secrets in them.

```bash
npm run dev
```

Open **http://localhost:3000** and sign in with your Admin account.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the dev server on port `3000` |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Preview the production build |

---

## Architecture

### Tech stack

| Layer | Technologies |
| :--- | :--- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React |
| Charts | Recharts |
| Exports | SheetJS (`xlsx`), `jspdf`, `jspdf-autotable` |
| Backend | Apps Script Web App, `CacheService`, `LockService`, `PropertiesService` |
| Storage | Google Sheets, Google Drive |

### Data storage

| Resource | Name | Purpose |
| :--- | :--- | :--- |
| Ledger tab | `Courier Fms` | All courier transactions. Detected by name or by a `Request ID` header in rows 1–10. |
| Login tab | `logins` | Users, roles and password verifiers |
| Master tab | `master` | Options for `Request By`, `Company`, `Department`, `Courier Type`, `Courier Company / Vendor Name`, `Priority`, `Payment Mode`, `Role` |
| Drive folder | `Pasmin Courier Attachments` | Uploaded proofs, bills, receipts and vouchers |

### Data model

```mermaid
flowchart TB
    L["logins tab<br/>users and roles"] -->|sign-in and access| APP["Apps Script API"]
    M["master tab<br/>dropdown values"] -->|form options| APP
    APP <-->|read and write| C["Courier Fms tab<br/>one record per consignment"]
    APP -->|upload files| D["Drive folder<br/>attachments"]
    D -.->|file link saved| C
```

<details>
<summary><b>Project structure</b></summary>

```text
pasmin-courier-management/
├── gas/
│   ├── Code.gs                        # Main backend: auth, CRUD, caching, Drive
│   └── dynamic-api/                   # Companion Sheets JSON API module
│       ├── Code.gs
│       └── README.md
├── src/
│   ├── components/
│   │   ├── ConfirmDialog.tsx          # Stage transition confirmation
│   │   ├── RecordDetailModal.tsx      # Consignment details and history
│   │   ├── SmartActionButton.tsx      # Context-aware stage action
│   │   ├── StatusTag.tsx              # Status and delay pills
│   │   ├── TableToolbar.tsx           # Search, filters, exports
│   │   └── WorkflowActionModals.tsx   # Stage forms
│   ├── pages/
│   │   ├── DashboardPage.tsx
│   │   ├── NewCourierRequestPage.tsx
│   │   ├── SheetSignInPage.tsx
│   │   ├── UserManagementPage.tsx
│   │   └── WorkflowStagePages.tsx
│   ├── services/
│   │   ├── appsScriptService.ts       # API client for /exec
│   │   └── googleSheetsService.ts     # Sheet/Drive helpers, history
│   ├── types/courier.ts
│   ├── utils/
│   │   ├── delay.ts                   # Delay and stage calculation
│   │   ├── exportUtils.ts             # Excel and PDF export
│   │   ├── permissions.ts             # Role access matrix
│   │   └── schema.ts                  # Headers and row mappers
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

</details>

---

## Security & Performance

**Security**
- Passwords are stored as salted and peppered HMAC-SHA256 (`hmac-v1`) verifiers. The pepper is kept in Script Properties.
- A plaintext password in the sheet is upgraded only on that user's first sign-in. Restrict access to the spreadsheet.
- Login is limited to 5 failed attempts per username in 15 minutes.
- Session tokens expire after 4 hours, and are invalidated when the password or role changes.
- Inputs starting with `=` are neutralised to reduce formula injection.

```mermaid
flowchart TD
    A["Sign-in request"] --> B{"Over 5 failed attempts<br/>in 15 minutes?"}
    B -->|Yes| X["Blocked"]
    B -->|No| C{"Password valid?"}
    C -->|No| F["Failed attempt counted"]
    C -->|Yes| S["Session token issued<br/>valid for 4 hours"]
```

**Performance and reliability**
- Each page reads only the columns it needs (`PAGE_FIELDS`).
- Reads are cached with `CacheService` and invalidated on write.
- Writes use `LockService` to prevent race conditions.
- Existing sheet formulas are preserved (`hasFormulaInCol_`).

---

## Troubleshooting

| Problem | What to check |
| :--- | :--- |
| Frontend cannot reach the backend | `VITE_APPSCRIPT_URL` ends in `/exec`. Restart `npm run dev` after editing `.env`. |
| Changes to `Code.gs` have no effect | Use **Deploy → Manage deployments → Edit → New version**. |
| Dropdowns are empty | The `master` tab exists and its column headers have values below them. |
| Record missing from a Pending queue | Check that stage's Plan and Actual date columns. |
| Sign-in is blocked | Wait 15 minutes after repeated failed attempts. |
