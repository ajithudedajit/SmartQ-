# SmartQ Mini Project

High-accuracy PDF text extraction engine — React + Vite frontend, Node.js/Express backend, PyMuPDF + PaddleOCR Python service.

## Quick Start

### 1. Frontend (React + Vite)
```bash
# From project root
npm install
npm run dev
# Opens on http://localhost:5173
```

### 2. Backend (Express)
```bash
# In a separate terminal
cd backend
node server.js
# Runs on http://localhost:3001
```

### 3. Python extraction service
The backend calls `backend/python/extractor.py` automatically.  
The venv at `backend/venv/` is pre-created. Activate it and install deps:

```bash
cd backend
# Windows
.\venv\Scripts\activate
pip install -r python/requirements.txt
```

> **PaddleOCR note:** PaddleOCR requires `paddlepaddle` (CPU build) which is a large download (~500 MB).  
> Install it separately if you need OCR for scanned PDFs:
> ```bash
> pip install paddlepaddle paddleocr
> ```
> The app works without it — scanned pages will be flagged but not OCR'd.

### 4. Configure Python binary (if needed)
Edit `backend/server.js` line: `const PYTHON_BIN = ...` or set env var `PYTHON_BIN=.\venv\Scripts\python.exe`

---

## Running Tests
```bash
cd backend
.\venv\Scripts\python.exe python/test_extractor.py
```

---

## Architecture

```
SmartQ-Mini-Project/
├── src/                      # React frontend (Vite)
│   ├── App.jsx               # Main orchestrator
│   ├── components/
│   │   ├── UploadZone.jsx    # Drag-and-drop upload
│   │   ├── FileInfo.jsx      # File metadata bar
│   │   ├── ExtractionPanel.jsx # Mode selector, status
│   │   ├── PageViewer.jsx    # Side-by-side preview + text
│   │   └── ExportBar.jsx     # TXT / JSON download
│   └── lib/
│       ├── browserExtractor.js  # PDF.js extraction
│       ├── apiClient.js         # Backend API calls
│       └── exportUtils.js       # Download + WER/CER
├── backend/
│   ├── server.js             # Express API
│   ├── python/
│   │   ├── extractor.py      # PyMuPDF + PaddleOCR
│   │   ├── requirements.txt
│   │   └── test_extractor.py
│   └── venv/                 # Isolated Python env
└── vite.config.js
```

## Extraction Modes
| Mode | Description |
|------|-------------|
| Browser only | PDF.js in the browser — instant, no server needed |
| Backend | PyMuPDF embedded text + PaddleOCR for scanned pages |
| Compare both | Runs both, flags word-count disagreements |

## Known Limitations
- PaddleOCR must be installed manually (large download).
- Complex tables are extracted as plain text rows only.
- Mathematical equations are preserved where embedded; scanned math requires specialized models.
- OCR confidence is from PaddleOCR's internal scorer — not independently verified.
- Multi-column detection uses a simple midpoint heuristic; complex layouts may reorder text.
