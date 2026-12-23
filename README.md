# Automated Data Lineage & Risk Scoring Engine

Full-stack compliance, auditability and real-time transaction monitoring system built with **FastAPI**, **React** and **SQLAlchemy**.

The engine ingests financial transaction data from multiple sources, scores each record with a deterministic rule-based risk engine, automatically quarantines high-risk records, and anchors every transaction and its pipeline stages into a tamper-evident SHA-256 hash chain.

> **Core value:** Batch CSV uploads, live Kraken public trade feeds and manual entries flow into one explainable, tamper-evident compliance ledger, backed by REST APIs, real-time WebSocket streaming and cryptographic verification.

## Table of Contents

- [Problem Statement & Objectives](#problem-statement--objectives)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Processing Pipeline](#processing-pipeline)
- [Backend Modules](#backend-modules)
- [API Reference](#api-reference)
- [Frontend](#frontend)
- [Getting Started](#getting-started)
- [Repository Hygiene](#repository-hygiene)
- [Roadmap](#roadmap)

## Problem Statement & Objectives

Regulated data pipelines face three recurring risks: opaque decisions when transactions are flagged, silent tampering in ordinary database logs, and fragmented ingestion across batch files and live streams.

- **Explainable risk scoring:** deterministic, auditable policy rules (`SOX-402`, `SOX-404`, `AML-33`, `MiFID-II`, `FINRA-4511`, `Basel-III`, `IFRS-9`).
- **Automatic quarantine routing:** records scoring >= 60 go to `QUAR`; lower-risk records are `PASS`.
- **Tamper-evident lineage:** each record and its five processing stages are linked with SHA-256 hashes, so any historical change breaks chain verification.
- **Multi-source ingestion:** CSV files with auto-detected columns, live Kraken trades (`BTC-USD`, `ETH-USD`, `SOL-USD`) and manual API submission share one pipeline.

## Architecture & Tech Stack

Two tiers: a Python API/scoring engine and a TypeScript frontend. Both validate schemas at their boundaries (Pydantic on the backend, Zod on the frontend).

| Layer | Technologies | Responsibility |
|---|---|---|
| Backend API | FastAPI, Uvicorn, WebSockets | REST ingestion, lineage inspection, CSV export, real-time broadcast via `/ws/stream` |
| Data & Persistence | SQLAlchemy, SQLite (dev) / PostgreSQL-ready | Transactions, block numbers, risk scores, source tags, SHA-256 lineage hashes |
| External Feeds & Parsing | Python `csv`, HTTPX | Auto-detecting CSV parser and live Kraken REST trade ingestion |
| Audit & Integrity | Python `hashlib` (SHA-256) | 5-stage linked hash chain per record; sequential verification from block #1 |
| Frontend UI | React 19, TypeScript, Vite, TanStack Start/Router | Landing page (`/`) and monitoring console (`/console`) |
| Styling & Validation | Tailwind CSS v4, shadcn/ui, Zod | Responsive components, accessible primitives, runtime payload validation |

## Processing Pipeline

Every record, whether from `csv.upload`, `kraken.BTC-USD` or manual input, follows the same five stages:

1. **Ingestion & normalization:** validates positive notional amounts, maps rules and regions (`us-east-1`, `us-west-2`, `eu-west-1`, `ap-south-1`) and tags the source system.
2. **Deduplication & flag check:** extracts `duplicate_ref` / trade IDs and risk flags (`missing_kyc`, `sanction_match`, `currency_mismatch`).
3. **Deterministic risk scoring:** `scoring.py` evaluates the payload against rule thresholds and returns a score with a human-readable reason.
4. **Status routing:** `PASS` below 60; `QUAR` at 60 or above for compliance review.
5. **SHA-256 lineage anchoring:** `lineage.py` computes the record hash linked to the previous block, persists it, and broadcasts updated metrics over WebSocket.

## Backend Modules

| Module | Role |
|---|---|
| `backend/app/main.py` | Entry point: REST endpoints, CORS, CSV upload/export, Kraken live feed route, WebSocket manager |
| `backend/app/feeds.py` | `parse_csv_bytes()` with flexible column matching (`amt`/`amount`/`value`/`price`, `id`/`ref`) and `fetch_kraken_trades()` |
| `backend/app/scoring.py` | `RULE_THRESHOLDS` and deterministic `evaluate_risk()` |
| `backend/app/lineage.py` | 5-stage SHA-256 hash chain per transaction and end-to-end ledger verification |
| `backend/app/models.py` | SQLAlchemy ORM models for transactions, blocks, timestamps, risk metadata, sources, hashes |
| `backend/app/schemas.py` | Pydantic contracts (`TransactionCreate`, `sourceSystem`, list responses) |

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Service status and readiness |
| GET | `/api/transactions` | List ledger records; optional `status`, `region`, `limit` filters |
| POST | `/api/transactions` | Ingest, score and hash-chain a single transaction |
| GET | `/api/lineage/{tx_id}` | 5-stage SHA-256 lineage chain for a transaction |
| POST | `/api/ingest/csv` | Multipart `.csv` upload; auto-detects columns, scores rows, returns PASS/QUAR/skipped counts |
| POST | `/api/ingest/live-feed` | Fetch live Kraken trades (`pair`, `count`), score and append them |
| GET | `/api/export/csv` | Download CSV filtered by `status=PASS` or `status=QUAR` |
| WS | `/ws/stream` | Pushes new transactions and recomputed KPIs to console clients |

## Frontend

**Live landing page (`/`)** shows the latest 12 ledger records with a 5-second auto-refresh. You can upload a CSV, pick a trading pair (`BTC-USD`, `ETH-USD`, `SOL-USD`) to pull live Kraken trades, and download PASS or QUAR CSV exports.

**Monitoring & lineage console (`/console`)** has four live KPI cards computed from the database:

- **Throughput:** transactions ingested in the last 60 seconds
- **SLA adherence:** percentage evaluated under the 30,000 ms SLO
- **Quarantine rate:** share routed to `QUAR`, plus average risk score
- **Eval latency:** p99 evaluation time and latest block number

Selecting a transaction opens its 5-stage SHA-256 lineage panel. Controls support manual ingestion, full-chain verification and `lineage-attestation.json` audit export.

## Getting Started

```bash
# Backend
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal, from repo root)
npm install
npm run dev
```

Open the URL printed by Vite (landing page at `/`, console at `/console`). The API health check is at `http://localhost:8000/api/health`.

## Repository Hygiene

- Local SQLite files (`backend/data/`), virtual environments (`backend/.venv/`), `node_modules/` and `.env` secrets are excluded via `.gitignore`.
- The project uses a plain `npm` + `pip` workflow; unused Bun artifacts and stale template references were removed.

## Roadmap

- [ ] Automated `pytest` suites for `scoring.py` threshold edge cases and `lineage.py` tamper detection, wired into GitHub Actions
- [ ] Sample dataset (`sample-data/transactions.csv`) and screenshots of `/` and `/console` in `docs/`
- [ ] Cloud deployment: FastAPI on Render or Railway with managed PostgreSQL; frontend on Vercel or Netlify
