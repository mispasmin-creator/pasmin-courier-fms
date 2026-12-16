<div align="center">

# Pasmin Courier Management System

**End-to-end 5-stage courier dispatch, management approval, vendor billing, payment release, and Tally voucher tracking built with React, TypeScript, Google Sheets, and Google Apps Script.**

[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google Apps Script](https://img.shields.io/badge/Google_Apps_Script-Web_App-4285F4?style=for-the-badge&logo=googleappsscript&logoColor=white)](https://developers.google.com/apps-script)
[![Google Sheets](https://img.shields.io/badge/Google_Sheets_&_Drive-Backend-0F9D58?style=for-the-badge&logo=googlesheets&logoColor=white)](https://sheets.google.com/)

[Features](#key-features) · [Workflow](#5-stage-workflow-architecture) · [Roles & Access](#role-based-access-control-rbac) · [Google Sheet Setup](#google-sheets--drive-architecture) · [Quick Start](#getting-started) · [Project Structure](#project-structure)

</div>

---

## Overview

**Pasmin Courier Management System** streamlines internal and vendor courier operations across five tracked operational stages—from initial dispatch request creation to final Tally accounting entry—without requiring a traditional database server.

All records, user credentials, dynamic form dropdowns, and uploaded proof attachments are stored directly in **Google Sheets** and **Google Drive** through an optimized **Google Apps Script** Web App backend ([`gas/Code.gs`](gas/Code.gs)), paired with a responsive **React 19 + TypeScript + Tailwind CSS v4** frontend.

---

## Key Features

- **5-Stage Workflow Pipeline**: Structured execution across **Courier Request**, **Mgmt Approval**, **Bill Received**, **Make Payment**, and **Tally Entry**, with automatic stage progression driven by sheet Plan & Actual dates.
- **Plan vs. Actual & Delay SLA Tracking**: Real-time calculation of stage delays (`Plan Date` vs. `Actual Date` / today), overdue indicators, and total workflow delay tracking across every consignment (`PAS-CR-YYYY-NNNN`).
- **Pending & History Queue Views**: Every operational stage separates actionable items (**Pending**) from completed/audit items (**History**) using strict Google Sheet column gating.
- **Dynamic Sheet-Driven Master Dropdowns**: All form dropdowns (`Request By`, `Company`, `Department`, `Courier Type`, `Courier Company / Vendor Name`, `Priority`, `Payment Mode`, `Role`) load dynamically from the Google Sheet `master` tab.
- **Role-Based Access Control (RBAC)**: Five purpose-built user roles (`Admin`, `Employee`, `Management`, `Accounts / Bill Verification`, `Tally Operator`) with per-page routing, action enforcement on both frontend and backend, and employee-level record scoping.
- **Google Drive Attachments**: Multipart file upload directly from request and stage modals into a dedicated `Pasmin Courier Attachments` Google Drive folder, saving clickable `webViewLink` URLs back into the sheet.
- **Executive Dashboard & Analytics**: Live KPI summary cards, company-wise dispatch & expense breakdown, stage-wise delay bar charts via **Recharts**, and an overdue/active workflow attention queue.
- **Search, Multi-Filter & One-Click Exports**: Search by Request ID, employee, vendor, receiver, bill, or voucher; filter by status, company, department, or date range; and export formatted **Excel (`.xlsx`)** and **PDF (`.pdf`)** reports.
- **Optimized Google Apps Script Backend**: Page-scoped column projection (`PAGE_FIELDS`) instead of full-sheet reads, automatic `CacheService` TTL caching, `LockService` write concurrency protection, and Google Sheet formula preservation (`hasFormulaInCol_`).

---

## 5-Stage Workflow Architecture

```mermaid
flowchart LR
    A["Courier Request (Draft / Submitted)"] -->|"Submit (Sets Approval Plan Date)"| B["Mgmt Approval (Pending)"]
    B -->|"Approved"| C["Bill Received (Pending)"]
    B -->|"Rejected (Remarks Required)"| R["Rejected (Workflow Closed)"]
    C -->|"Bill Verified"| D["Make Payment (Pending)"]
    D -->|"Payment & UTR Recorded"| E["Tally Entry (Pending)"]
    E -->|"Voucher Posted"| F["Completed"]
```

### Stage Gating & Sheet Field Mapping

| Stage | Authorized Roles | Pending Queue Condition (`Courier Fms`) | Fields Updated on Submit | Next Transition |
| :--- | :--- | :--- | :--- | :--- |
| **1. Courier Request** | `Admin`, `Employee` | New form or saved `Draft` record | `Timestamp`, `Request ID`, `Request Date`, `Request By`, `Department`, `Company`, `Courier Type`, `Courier Company`, `From Location`, `To Location`, `Receiver Name`, `Receiver Mobile`, `Courier Purpose`, `Priority`, `Expected Courier Charges`, `Tracking Number`, `Request Attachment`, `Request Remarks`, `Request Status`, `Approval Plan Date` | Submitting routes to **Mgmt Approval (Pending)** |
| **2. Mgmt Approval** | `Admin`, `Management` | `Approval Plan Date` filled **AND** `Approval Actual Date` empty | `Approved Amount`, `Approval Remarks`, `Approval By`, `Approval Status`, `Approval Actual Date` *(+ `Bill Plan Date` if no sheet formula)* | `Approved` → **Bill Received** · `Rejected` → **Closed** |
| **3. Bill Received** | `Admin`, `Accounts / Bill Verification` | `Approval Actual Date` & `Bill Plan Date` filled **AND** `Bill Actual Date` empty | `Bill Actual Date`, `Bill Number`, `Bill Date`, `Bill Amount`, `GST Amount`, `Total Bill Amount`, `Bill Attachment`, `Bill Verified By`, `Bill Verification Date`, `Bill Status`, `Bill Remarks` *(+ `Payment Plan Date` if no sheet formula)* | Moves to **Make Payment (Pending)** |
| **4. Make Payment** | `Admin`, `Accounts / Bill Verification`, `Management` | `Bill Actual Date` & `Payment Plan Date` filled **AND** `Payment Actual Date` empty | `Payment Actual Date`, `Payment Mode`, `Payment Reference No`, `Payment Date`, `Paid Amount`, `Payment By`, `Payment Attachment`, `Payment Status`, `Payment Remarks` *(+ `Tally Plan Date` if no sheet formula)* | Unlocks **Tally Entry (Pending)** |
| **5. Tally Entry** | `Admin`, `Tally Operator` | `Payment Actual Date` & `Tally Plan Date` filled **AND** `Tally Actual Date` empty | `Tally Actual Date`, `Tally Voucher Number`, `Tally Entry Date`, `Tally Entry By`, `Ledger Name`, `Cost Center`, `Tally Amount`, `Tally Attachment`, `Tally Status`, `Tally Remarks` | Marks workflow **Completed** |

---

## Role-Based Access Control (RBAC)

| Role | Dashboard | Courier Request | Mgmt Approval | Bill Received | Make Payment | Tally Entry | User Management | Record Scope |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Admin** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Full organization + User & Master setup |
| **Employee** | ✅ | ✅ | — | — | — | — | — | Own created/requested courier entries only |
| **Management** | ✅ | — | ✅ | — | ✅ | — | — | All active organization records |
| **Accounts / Bill Verification** | ✅ | — | — | ✅ | ✅ | — | — | All active organization records |
| **Tally Operator** | ✅ | — | — | — | — | ✅ | — | All active organization records |

---

## Google Sheets & Drive Architecture

The Google Apps Script backend ([`gas/Code.gs`](gas/Code.gs)) manages a single Google Spreadsheet containing three tabs and a companion Google Drive folder:

| Resource | Name | Purpose |
| :--- | :--- | :--- |
| **Main Ledger Tab** | `Courier Fms` | Central transactional table (auto-detected by sheet name or `Request ID` header within rows 1–10). Supports custom Google Sheet formulas in Plan Date columns without overwriting them. |
| **Authentication Tab** | `logins` | Stores `Name`, `User Name`, `Password`, `Role`, and `Access type` (`A1:E1`). Plaintext passwords are automatically upgraded on first sign-in to salted HMAC-SHA256 (`hmac-v1`) verifiers. |
| **Dropdown Master Tab** | `master` | Supplies dynamic dropdown options for `Request By`, `Company`, `Department`, `Courier Type`, `Courier Company / Vendor Name`, `Priority`, `Payment Mode`, and `Role`. |
| **Attachment Storage** | `Pasmin Courier Attachments` | Dedicated Google Drive folder created automatically for storing uploaded dispatch proofs, bills, payment receipts, and Tally vouchers. |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend UI** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React |
| **Data Visualization** | Recharts |
| **Document Exports** | SheetJS (`xlsx`) for Excel, `jspdf` + `jspdf-autotable` for PDF |
| **Backend API** | Google Apps Script Web App (`doGet` / `doPost`, `CacheService`, `LockService`, `PropertiesService`) |
| **Database & Storage** | Google Sheets + Google Drive (`SpreadsheetApp`, `DriveApp`) |

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- A **Google Account** with access to Google Sheets, Google Apps Script, and Google Drive

### 1. Deploy the Google Apps Script Backend

1. Create a Google Sheet (or open your existing Pasmin courier workbook).
2. Ensure you have a `logins` tab with headers in `A1:E1`:
   ```text
   Name | User Name | Password | Role | Access type
   ```
   Add at least one `Admin` row with `Access type` set to `Full`.
3. Open **Extensions → Apps Script** inside the spreadsheet (or create a standalone Apps Script project and configure `CONFIG.SPREADSHEET_ID` / Script Property `PASMIN_SPREADSHEET_ID`).
4. Paste the entire contents of [`gas/Code.gs`](gas/Code.gs) into the Apps Script `Code.gs` editor and save.
5. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
6. Authorize Google Sheets and Google Drive permissions, then copy the generated **Web App `/exec` URL**.
7. *(Optional)* Run `setupDatabase()` once from the Apps Script editor (or simply sign in as `Admin`) to auto-initialize missing headers in `Courier Fms`, populate default columns in `master`, and create the `Pasmin Courier Attachments` Drive folder.

### 2. Run the Frontend Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/<your-username>/<your-repo-name>.git
   cd pasmin-courier-management
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create a `.env` file in the project root (automatically ignored by `.gitignore`) with your deployed Apps Script Web App URL:
   ```env
   VITE_APPSCRIPT_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:3000`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite development server on port `3000` (`--host=0.0.0.0`) |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the production bundle into `dist/` via Vite |
| `npm run preview` | Serves the production build locally for verification |

---

## Project Structure

```text
pasmin-courier-management/
├── gas/
│   ├── Code.gs                        # Optimized Google Apps Script backend (auth, CRUD, caching, Drive)
│   └── dynamic-api/                   # Companion dynamic Sheets JSON API module & guide
│       ├── Code.gs
│       └── README.md
├── src/
│   ├── components/
│   │   ├── ConfirmDialog.tsx          # Confirmation modal for stage transitions
│   │   ├── RecordDetailModal.tsx      # Full consignment detail & audit history modal
│   │   ├── SmartActionButton.tsx      # Context-aware action button per workflow stage
│   │   ├── StatusTag.tsx              # Status & delay indicator pills
│   │   ├── TableToolbar.tsx           # Search, multi-filter, Excel & PDF export bar
│   │   └── WorkflowActionModals.tsx   # Stage modals (Quick Submit, Approval, Bill, Payment, Tally)
│   ├── pages/
│   │   ├── DashboardPage.tsx          # KPI cards, Recharts analytics & attention queue
│   │   ├── NewCourierRequestPage.tsx  # Dynamic courier request form with attachment upload
│   │   ├── SheetSignInPage.tsx        # Sheet-backed username/password sign-in page
│   │   ├── UserManagementPage.tsx     # Admin user creation, role assignment & password updates
│   │   └── WorkflowStagePages.tsx     # Stage queue pages with Pending & History tabs
│   ├── services/
│   │   ├── appsScriptService.ts       # Authenticated POST client for Google Apps Script /exec API
│   │   └── googleSheetsService.ts     # Sheet/Drive helpers & history derivation
│   ├── types/
│   │   └── courier.ts                 # TypeScript interfaces & workflow union types
│   ├── utils/
│   │   ├── delay.ts                   # Plan/Actual/Delay calculation, stage derivation & label formatters
│   │   ├── exportUtils.ts             # Excel (.xlsx) and PDF (.pdf) report exporters
│   │   ├── permissions.ts             # Role-based access matrix & record visibility filters
│   │   └── schema.ts                  # Sheet header definitions & row mappers
│   ├── App.tsx                        # Main application shell, navigation & stage orchestration
│   ├── index.css                      # Tailwind CSS v4 styles
│   └── main.tsx                       # Application entrypoint
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Security & Performance Highlights

- **Salted + Peppered Credentials**: User passwords stored in `logins` use `hmac-v1` HMAC-SHA256 signatures paired with a per-user salt and an auto-generated `PASMIN_LOGIN_PEPPER` in Apps Script `PropertiesService`.
- **Brute-Force Protection**: Failed logins are rate-limited to **5 attempts per 15 minutes** per username via `CacheService`.
- **Session Lifecycle Management**: Short-lived UUID session tokens (`4 hours` TTL) automatically invalidate when a user's password or role changes.
- **Spreadsheet Formula Injection Protection**: Inputs beginning with `=` are prefixed safely before writing cells via `literalVal_`.
- **Fast Column-Projected Reads**: Each page fetches only the columns required by that view (`PAGE_FIELDS`), backed by `CacheService` (invalidated automatically on write via courier version keys).
- **Concurrency Safety**: Write operations (`saveUser`, `initDatabase`, `createRequest`, `updateWorkflow`, `uploadAttachment`) acquire `LockService.getScriptLock()` to prevent race conditions.
