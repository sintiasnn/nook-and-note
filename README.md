# Nook & Note: A Digital Sanctuary for the Mindful Reader

![React](https://img.shields.io/badge/React-19-blue?logo=react)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss)
![Firebase](https://img.shields.io/badge/Firebase-12-FFC400?logo=firebase)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite)

[Live App](https://nook-note-763519437512.asia-southeast1.run.app)

Build a lightweight, serene web application to track books and save reflective notes/quotes. The goal is to create a digital space that feels as calm as a private library on a cold, rainy afternoon—free from the pressure of reading statistics, gamification, or social pressure.

---

## Table of Contents
- [Overview](#overview)
- [Project Structure](#project-structure)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Changelog](#changelog)
- [Getting Started](#getting-started)
- [Firestore contract tests](#firestore-contract-tests)
- [Journal drafts](#journal-drafts)
- [License](#license)
- [Author](#author)

---

## Overview
**Nook & Note** is designed for those who find peace in the pages of a book. Unlike modern tracking apps focused on "goals" and "streaks," Nook & Note focuses on the *feeling* of reading. It provides a distraction-free environment to archive your library and capture the echoes of your thoughts.

---

## Project Structure
```text
nook-and-note/
├── public/                 # Static Assets (favicon, icons)
├── src/                    # Frontend (React + Vite)
│   ├── lib/
│   │   └── firebase.ts     # Firebase Configuration & Auth
│   ├── App.tsx             # Main Sanctuary Logic
│   ├── index.css           # Aesthetic Definitions (Tailwind + Themes)
│   └── main.tsx            # Entry Point
├── index.html              # Main HTML Document
├── firestore.rules         # Firebase Security Rules
├── package.json            # Sanctuary Inventory & Scripts
├── vite.config.ts          # Vite Configuration
├── tsconfig.json           # TypeScript Configuration
├── eslint.config.js        # ESLint Configuration
├── metadata.json           # App Metadata
├── .gitignore              # Ignored Files Mapping
└── README.md               # Project Documentation
```

---

## Key Features

### 1. Three Aesthetic Themes
Smooth, poetic transitions between curated environments:
- **Light**: Soft cotton, like a morning in a sunlit study.
- **Dark**: Midnight indigo, for late-night reading sessions.
- **Sepia**: Aged paper, evoking the aroma of old bookshops.

### 2. Daily Reader's Affirmation
A warm, mindful greeting or literary quote displays every time the app opens to set a contemplative mood.

### 3. Digital Bookshelf
A minimalist grid view focusing on the titles that have touched your soul. No ratings, just presence.

### 4. Reflective Journaling Overlay
A dedicated, distraction-free modal to record timestamped notes and quotes for each book.

### 5. New Volume Ritual
An elegant, modal-based form to add new books, replacing standard, jarring inputs with a mindful interaction.

### 6. Volume Refinement
Refine and update book information through a serene and intuitive interface.

---

## Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS, Framer Motion (motion/react).
- **Backend & Storage**: Firebase (Authentication and Firestore) for cloud sync and privacy.
- **Typography**: 
  - **Lora**: Classic Serif for a literary feel.
  - **Montserrat**: Clean Sans-Serif for functional UI nodes.

---

## Changelog
See the [CHANGELOG.md](CHANGELOG.md) file for details about new features, changes, and bug fixes across different versions of Nook & Note.

---

## Getting Started

### Prerequisites
- Node.js (v18 or later)
- npm or yarn

### 1. Clone Repository
```bash
git clone https://github.com/yourusername/nook-and-note.git
cd nook-and-note
```

### 2. Setup Environment
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env.example` if needed, though this project runs locally.
```bash
cp .env.example .env
```

### 4. Run Development Server
```bash
npm run dev
```

### 5. Access the sanctuary
Open your browser and navigate to `http://localhost:3000`.

---

## Firestore contract tests

Use Node.js 22.12+ and Java 25+ on your PATH. From the repository root, run:

```bash
npm ci
npm run test:firestore
```

The Firebase CLI downloads the emulator on first use, starts Firestore on
`127.0.0.1:8080` for `demo-nook-note-r1`, and stops it after the tests.
No application environment file or Firebase login is needed. The suite clears
the demo database before each case and uses synthetic records only.

The suite uses `node:test` and `tsx` to exercise Firestore rules directly through
the SDK. It reads the database back after writes. For the authenticated owner,
all five valid scenarios must succeed. The R1 baseline is in commit `0253206`.

| Scenario | R1 behavior | R2 acceptance expectation |
|---|---|---|
| S01 Read and edit a legacy book | Allowed | Save the new title without adding progress |
| S02 Create a book with complete metadata | Denied | Persist all ten supported fields |
| S03 Update the current page from 45 to 60 | Denied | Persist 60 and preserve unrelated metadata |
| S04 Save a reflection without a page | Allowed | Store one reflection without `pageNumber` |
| S05 Save a reflection with page 45 | Denied | Store one reflection with `pageNumber: 45` |

Negative cases still expect permission denials for invalid fields and
unauthorized access. The rules suite does not render React or exercise the
application's form handlers. Verify input validation, displayed progress and
reload behavior separately through the UI against a local emulator.

### Reading progress contract

- Books may omit either page field. `totalPages` is a positive integer.
  `currentPage` is a non-negative integer that cannot exceed a known total. Clearing an
  existing progress input removes that field. Changing status retains progress.
- A reflection may omit `pageNumber` or store a positive integer. Its page
  reference is independent of the book's optional total.
- The rules validate supported fields on the resulting document. The previous
  field counts rejected complete books and numbered reflections, and the update
  allowlist excluded progress. Increasing counts alone would miss invalid data.

Before release, check for older records with unsupported fields or invalid
progress, which would prevent edits. Apply and verify rules before releasing
the client. For rollback, revert the client first. Check compatibility with
saved data before restoring older rules that reject expanded documents.

---

## Journal drafts

Run `npm run test:journal` for synthetic Node.js tests of draft state and
delayed writes. These tests use controlled promises. They do not start
Firebase or exercise the browser UI.

Text and page number stay in memory per book while you switch journals.
Deleting a book clears its draft. Signing out, switching accounts, reloading
or closing the tab discards session drafts. Wait for confirmation before
leaving. An offline write can remain pending until reconnection, and ending
the session does not reliably cancel a write already sent to Firestore.

While a save is pending, you can edit the draft and use other journals.
History comes from the Firestore listener and excludes pending local writes.

- Without edits, confirmation clears the form. After a failure, **Retry**
  submits the same text and page with a fresh timestamp.
- Editing either field creates a new draft, even if you undo the edit.
  A late response never clears this draft. If the earlier submission failed,
  **Save current draft** sends the visible fields. No separate copy of the
  failed version is retained for recovery.
- If the earlier submission succeeded, **Save as new reflection** creates a
  separate entry, even for identical text and page. Nothing is resubmitted
  automatically. Further edits return the form to its normal save action.

## License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## Author
**Ni Putu Sintia Wati**
- GitHub: [@sintiasnn](https://github.com/sintiasnn)
- Project: [Nook & Note](https://github.com/sintiasnn/nook-and-note)
