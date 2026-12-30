# ArthaLens LIVE — Real-Time Spatial IPO Research & Official RHP Hub

A **live, real-data Spatial UI** platform connected server-side to **official NSE India IPO APIs** (zero API key required for live bidding data), paired with **SEBI's DRHP pipeline** and direct links to **official full RHP filings**. Zero GMP, zero predicted listing gains, and zero Buy/Apply/Avoid ratings.

## What's Live Right Now
- **`/api/ipos` & `/api/health`** — Streams live Open IPOs directly from NSE India (`ipo-current-issue`), merges the SEBI DRHP Upcoming pipeline (`data/upcoming_pipeline.json`), and indexes **1,500+ past IPOs** (`public-past-issues`) for instant search.
- **`/api/ipo/:symbol`** — Pulls live category-by-category consolidated subscription (`QIB`, `FII`, `DFI`, `MF`, `bNII`, `sNII`, `Retail`), official `issueInfo` parameters, and real official document archives (`RHP_*.zip`, `ANCHOR_*.zip`, `RATIOS_*.zip`, `sebi.gov.in`) merged with RHP enrichment profiles (`data/rhp_enrichment.json`).
- **Standard Visible Search (No `Ctrl+K`)** — Header `Search` button + inline directory search bar query across all 1,500+ live & past NSE IPOs.
- **Live API Key Settings (`.env`)** — Click **Live API** in the header (or copy `.env.example` to `.env`) to add:
  - `GEMINI_API_KEY` — enables live AI factual summarization of uploaded 300–500 page full RHP PDFs (`/api/analyze-rhp`).
  - `CUSTOM_IPO_FEED_URL` / `CUSTOM_IPO_API_KEY` — optional commercial IPO feed hook.
  - `CACHE_TTL_SECONDS` — controls live NSE cache refresh interval (default `90`).

## Run Locally
```bash
npm start
```
Open `http://localhost:4173`.
