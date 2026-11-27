# MathAI — Interactive Mathematics Notebook

MathAI is a browser-based mathematics notebook built to make working through mathematical ideas feel closer to using a real notebook. It combines a free-form canvas with mathematical notation, handwriting, image and PDF import, notebook organization, and local backup/export tools.

> **Project status:** Active prototype. The repository documents the implementation currently included in this codebase; some planned intelligent-tutor capabilities are not connected yet.

## Current features

- **Free-form notebook workspace** powered by [tldraw](https://tldraw.com/).
- **Mathematical notation** with KaTeX and MathLive-based equation workflows.
- **Handwriting and drawing** directly on notebook pages.
- **Notebook organization** with folders, pages, rename, move, Trash, restore, and permanent deletion workflows.
- **Image import and editing** for PNG, JPEG, and WebP files, including crop and rotation workflows.
- **PDF import** that renders PDF pages into a continuous notebook sheet. The current importer accepts PDFs up to 15 MB and 12 pages.
- **Export** of notebook content to PDF or PNG.
- **Backup and restore** using a validated MathAI JSON backup format.
- **Local persistence** in the browser; backup and restore operations run in the browser.

## Intelligent tutor status

The tutor interface is present, including chat and voice-oriented UI. However, the current tutor service is a **mock/demo implementation**. It does not connect to a hosted AI model, perform real mathematical verification, or provide a live AI voice conversation. Those integrations remain future work.

## Tech stack

- React 19
- TypeScript
- Vite
- tldraw
- KaTeX
- MathLive
- PDF.js
- jsPDF
- JSZip
- Lucide React

## Project structure

```text
MathAI-Notebook/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   ├── notebook/
│   │   │   └── tutor/
│   │   ├── services/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   └── index.css
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── .gitignore
├── LICENSE
└── README.md
```

## Getting started

### Requirements

- Node.js (a current LTS release is recommended)
- npm

### Install dependencies

```bash
cd frontend
npm ci
```

### Start the development server

```bash
npm run dev
```

Vite will print the local development URL in the terminal.

### Create a production build

```bash
npm run build
```

### Preview a production build

```bash
npm run preview
```

## Data and privacy notes

- Notebook content and folder organization are stored locally in the browser.
- There is currently no application backend or account-based cloud synchronization in this repository.
- Use the built-in backup feature to export a JSON backup regularly.
- Do not commit API keys, `.env` files, personal notebook backups, or other private data.

## Roadmap

- Connect the tutor to an AI service with clear configuration and error handling.
- Implement genuine mathematical reasoning and answer verification.
- Integrate speech input and spoken AI responses.
- Improve editing and quality assurance for imported PDF pages and images.
- Add automated tests for notebook editing, backup/restore, import, and export.
- Evaluate optional synchronization and deployment architecture.

## Contributing

This is an evolving personal project. Issues and constructive suggestions are welcome. Please describe bugs with clear reproduction steps and include screenshots only when they contain no private notebook content.

## License

This project is released under the MIT License. See [LICENSE](LICENSE).
