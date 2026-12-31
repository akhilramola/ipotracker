/* =====================================================================
   ArthaLens — Live IPO Research & 10-Module RHP Analysis (v8)
   Zero Emojis · Single 24px Outline Icon Family · Strict 4-Style Type
   Zero GMP · Zero Expected Listing Gains · Zero Apply/Avoid Verdicts
   ===================================================================== */

const ICONS = {
  arrowRight: `<path d="M5 12H19M13 6L19 12L13 18"/>`,
  arrowLeft: `<path d="M19 12H5M11 6L5 12L11 18"/>`,
  external: `<path d="M14 5H19V10M19 5L10 14M19 14V19H5V5H10"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="M20 20L16.5 16.5"/>`,
  file: `<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>`,
  upload: `<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>`,
  chevron: `<path d="M6 9l6 6 6-6"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7"/>`,
  alert: `<path d="M12 9v4M12 17h.01M10.3 3.9L2.2 18a2 2 0 001.7 3h16.2a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>`,
};

const icon = (name, inline = true) =>
  `<svg class="${inline ? "icon-inline" : "icon"}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;

const state = {
  view: "discover", // discover | detail | compare | reader | compliance
  selectedSymbol: "OSWALCABLE",
  theme: localStorage.getItem("arthalens-theme-v8") || "light",
  statusFilter: "All",
  boardFilter: "All",
  searchQuery: "",
  catalog: [],
  counts: { open: 0, upcoming: 0, pastTotal: 0 },
  nseStatus: "pending",
  lastSynced: null,
  activeDetail: null,
  detailLoading: false,
  compareSymbols: ["OSWALCABLE", "SFIL", "TRANSLINE"],
  compareData: [],
  readerSelectedSym: "OSWALCABLE",
  readerDetail: null,
  localPdfUrl: null,
  localPdfName: null,
  localPdfFile: null,
  aiAnalysis: null,
  aiBusy: false,
  aiError: null,
};

const root = document.getElementById("appRoot");

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtCr = (n) => (n != null && Number.isFinite(Number(n)) ? `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr` : "See RHP");
const fmtNum = (n) => (n != null && Number.isFinite(Number(n)) ? Number(n).toLocaleString("en-IN") : "—");
const fmtRs = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const cagr = (a, b, y = 2) => (a > 0 && b > 0 ? `${((Math.pow(b / a, 1 / y) - 1) * 100).toFixed(1)}%` : "—");

function statusChip(item) {
  if (item.status === "Open") return `<span class="chip chip-active">Open</span>`;
  if (item.status === "Upcoming") return `<span class="chip chip-warn">Upcoming</span>`;
  if (item.stageLabel === "Allotment / Listing Soon") return `<span class="chip chip-accent">Allotment</span>`;
  return `<span class="chip">Closed</span>`;
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
  localStorage.setItem("arthalens-theme-v8", state.theme);
}

function updateFooterStatus() {
  const txt = document.getElementById("ribbonText");
  const dot = document.getElementById("syncDot");
  if (!txt) return;
  if (state.nseStatus === "live") {
    const t = state.lastSynced ? new Date(state.lastSynced).toLocaleTimeString("en-IN") : "now";
    txt.textContent = `NSE live connected · Open ${state.counts.open} · Upcoming ${state.counts.upcoming} · Past ${state.counts.pastTotal.toLocaleString("en-IN")} · Synced ${t}`;
    if (dot) dot.style.background = "var(--positive)";
  } else {
    txt.textContent = "Checking NSE live feed...";
    if (dot) dot.style.background = "var(--warning)";
  }
}

/* =====================================================================
   API Layer
   ===================================================================== */
async function loadCatalog() {
  const params = new URLSearchParams({
    status: state.statusFilter,
    board: state.boardFilter,
    q: state.searchQuery,
    limit: "80",
  });
  const res = await fetch(`/api/ipos?${params}`);
  const data = await res.json();
  state.catalog = data.items || [];
  state.counts = data.counts || state.counts;
  state.nseStatus = data.nseStatus || "offline";
  state.lastSynced = data.lastSynced || null;
  updateFooterStatus();
}

async function loadDetail(symbol) {
  state.detailLoading = true;
  state.activeDetail = null;
  renderDetail();
  try {
    const res = await fetch(`/api/ipo/${encodeURIComponent(symbol)}`);
    state.activeDetail = await res.json();
  } catch (err) {
    state.activeDetail = { error: err.message, symbol };
  } finally {
    state.detailLoading = false;
    renderDetail();
  }
}

async function loadCompareData() {
  state.compareData = await Promise.all(
    state.compareSymbols.map((sym) =>
      fetch(`/api/ipo/${encodeURIComponent(sym)}`).then((r) => r.json()).catch(() => ({ symbol: sym, name: sym }))
    )
  );
}

/* =====================================================================
   Clean Monochrome / Single-Accent SVG Bar Chart (No Gradients)
   ===================================================================== */
function buildFinancialChart(rows) {
  if (!rows || !rows.length) return "";
  const maxVal = Math.max(...rows.map((r) => Math.max(r.revenue || 0, Math.abs(r.pat || 0))), 1) * 1.16;
  const w = 520, h = 216, padL = 48, padR = 16, padT = 16, padB = 32;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const groupW = plotW / rows.length, barW = 24, gap = 8;

  const grid = [0, 0.5, 1]
    .map((f) => {
      const y = padT + plotH * (1 - f);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12"/>
              <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity="0.55">${Math.round(maxVal * f)}</text>`;
    })
    .join("");

  const bars = rows
    .map((r, i) => {
      const cx = padL + groupW * i + groupW / 2;
      const sx = cx - (barW * 2 + gap) / 2;
      const rH = Math.max(4, ((r.revenue || 0) / maxVal) * plotH);
      const pH = Math.max(4, (Math.max(0, r.pat || 0) / maxVal) * plotH);
      return `
        <rect x="${sx}" y="${padT + plotH - rH}" width="${barW}" height="${rH}" rx="4" fill="var(--accent)"><title>${esc(r.period)} Revenue: ₹${r.revenue} Cr</title></rect>
        <rect x="${sx + barW + gap}" y="${padT + plotH - pH}" width="${barW}" height="${pH}" rx="4" fill="${(r.pat || 0) < 0 ? "var(--negative)" : "var(--positive)"}"><title>${esc(r.period)} PAT: ₹${r.pat} Cr</title></rect>
        <text x="${cx}" y="${h - 8}" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity="0.72">${esc(r.period)}</text>
      `;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue and PAT chart in Rs Crores">${grid}${bars}</svg>
    <div style="display:flex;gap:16px;margin-top:8px">
      <span class="t-caption"><span style="display:inline-block;width:8px;height:8px;background:var(--accent);border-radius:2px;margin-right:6px"></span>Revenue (₹ Cr)</span>
      <span class="t-caption"><span style="display:inline-block;width:8px;height:8px;background:var(--positive);border-radius:2px;margin-right:6px"></span>PAT (₹ Cr)</span>
    </div>
  `;
}

/* =====================================================================
   View 1: Discover (Strict Visual Hierarchy — 1 Headline, 1 Primary CTA)
   ===================================================================== */
function renderDiscover() {
  const openItems = state.catalog.filter((x) => x.status === "Open");
  const recentItems = state.catalog.filter((x) => x.status === "Closed" && x.hasEnrichment);
  const deckItems = openItems.length ? openItems.slice(0, 4) : recentItems.slice(0, 4);
  const deckTitle = openItems.length ? "Open for bidding" : "Closed · Awaiting listing";

  const rowsHtml = state.catalog
    .map((ipo) => {
      const subText =
        ipo.subscriptionTotal > 0
          ? `<span class="num strong ${ipo.subscriptionTotal >= 10 ? "c-pos" : ""}">${ipo.subscriptionTotal.toFixed(2)}x</span><div class="t-caption">${ipo.status === "Open" ? "Live" : "Final"}</div>`
          : ipo.status === "Upcoming"
          ? `<span class="t-caption">${esc(ipo.stage || "DRHP")}</span>`
          : `<span class="t-caption">—</span>`;

      return `
        <tr data-open-sym="${esc(ipo.symbol)}">
          <td>
            <div class="row-title">${esc(ipo.name)}</div>
            <div class="row-meta">
              <span class="t-caption num">${esc(ipo.symbol)}</span>
              <span class="chip">${esc(ipo.board)}</span>
              ${ipo.hasEnrichment ? `<span class="chip chip-accent">10-module</span>` : ""}
            </div>
          </td>
          <td>
            ${statusChip(ipo)}
            <div class="t-caption num" style="margin-top:4px">${esc(ipo.dateRange)}</div>
          </td>
          <td class="num">${esc(ipo.listingDate || "TBA")}</td>
          <td class="num">${esc(ipo.priceRange)}</td>
          <td class="num">${ipo.issueSizeCr ? fmtCr(ipo.issueSizeCr) : esc(ipo.issueSizeNote || "—")}</td>
          <td>${subText}</td>
          <td style="text-align:right">
            <span class="c-accent strong">${icon("arrowRight")}</span>
          </td>
        </tr>
      `;
    })
    .join("");

  root.innerHTML = `
    <section class="surface-card">
      <div class="hero-grid">
        <div class="hero-copy">
          <span class="t-caption c-accent strong">Live NSE &amp; SEBI Filings · Zero GMP</span>
          <h1 class="t-title">Read the RHP facts, not grey-market noise.</h1>
          <p class="t-body muted">Real-time subscription status, tentative listing dates, and 10-module filing analysis across Mainboard and SME IPOs.</p>
          <div class="hero-actions">
            <a class="btn-solid" href="#ipoDirectory">Browse IPOs ${icon("arrowRight")}</a>
            <button class="btn-outline" data-nav="reader">${icon("file")} Open RHP Analysis</button>
          </div>
          <div class="hero-metrics">
            <div class="metric-cell">
              <span class="t-headline num ${state.counts.open > 0 ? "c-pos" : ""}">${state.counts.open}</span>
              <span class="t-caption">Open today</span>
            </div>
            <div class="metric-cell">
              <span class="t-headline num">${state.counts.upcoming}</span>
              <span class="t-caption">Upcoming DRHP</span>
            </div>
            <div class="metric-cell">
              <span class="t-headline num">${state.counts.pastTotal.toLocaleString("en-IN")}</span>
              <span class="t-caption">Listed archive</span>
            </div>
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h2 class="t-headline">${deckTitle}</h2>
            <span class="t-caption">${openItems.length ? "Live" : "Final Sub."}</span>
          </div>
          <div class="snapshot-list">
            ${
              deckItems.length
                ? deckItems
                    .map(
                      (ipo) => `
                  <button class="snapshot-row" data-open-sym="${esc(ipo.symbol)}">
                    <div class="snapshot-left">
                      <span class="t-body strong">${esc(ipo.name)}</span>
                      <span class="t-caption num">${esc(ipo.board)} · ${esc(ipo.priceRange)} · List ${esc(ipo.listingDate || "TBA")}</span>
                    </div>
                    <div class="snapshot-right">
                      <div class="t-headline num ${ipo.subscriptionTotal >= 10 ? "c-pos" : ""}">${ipo.subscriptionTotal > 0 ? ipo.subscriptionTotal.toFixed(2) + "x" : "—"}</div>
                      <div class="t-caption">${ipo.status === "Open" ? "Live" : "Final"}</div>
                    </div>
                  </button>`
                    )
                    .join("")
                : `<div class="surface-card"><p class="t-caption">No IPOs open for bidding today. Use Upcoming or Closed below.</p></div>`
            }
          </div>
        </div>
      </div>
    </section>

    <section class="section-block" id="ipoDirectory">
      <div class="section-header">
        <div>
          <h2 class="t-headline">IPO Directory</h2>
          <p class="t-caption">Showing ${state.catalog.length} records · Sorted by live status and listing window</p>
        </div>
      </div>

      <div class="control-strip liquid-glass">
        <div class="seg-group" role="group" aria-label="Status Filter">
          ${[
            ["All", "All"],
            ["Open", `Open (${state.counts.open})`],
            ["Upcoming", `Upcoming (${state.counts.upcoming})`],
            ["Closed", "Closed"],
          ]
            .map(([v, l]) => `<button class="seg-btn ${state.statusFilter === v ? "active" : ""}" data-status="${v}">${l}</button>`)
            .join("")}
        </div>
        <div class="seg-group" role="group" aria-label="Board Filter">
          ${["All", "Mainboard", "SME", "BSE", "NSE"]
            .map((b) => `<button class="seg-btn ${state.boardFilter === b ? "active" : ""}" data-board="${b}">${b}</button>`)
            .join("")}
        </div>
        <form id="dirSearchForm" style="display:flex;gap:8px;align-items:center">
          <label class="inline-search">
            ${icon("search")}
            <input type="text" id="dirSearchInput" placeholder="Filter company" value="${esc(state.searchQuery)}" />
          </label>
          <button type="submit" class="btn-solid btn-compact">Go</button>
          ${state.searchQuery ? `<button type="button" class="btn-outline btn-compact" id="clearDirSearch">Clear</button>` : ""}
        </form>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Status</th>
              <th>Listing Date</th>
              <th>Price Band</th>
              <th>Issue Size</th>
              <th>Subscription</th>
              <th style="text-align:right">Open</th>
            </tr>
          </thead>
          <tbody>
            ${
              rowsHtml ||
              `<tr><td colspan="7" style="text-align:center;padding:32px" class="muted">${
                state.statusFilter === "Open"
                  ? "No IPOs are open for bidding on NSE today. Switch to Upcoming or Closed to review filings."
                  : "No matching IPOs found."
              }</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;

  root.querySelectorAll("[data-status]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.statusFilter = btn.dataset.status;
      await loadCatalog();
      renderDiscover();
    })
  );
  root.querySelectorAll("[data-board]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.boardFilter = btn.dataset.board;
      await loadCatalog();
      renderDiscover();
    })
  );
  document.getElementById("dirSearchForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    state.searchQuery = document.getElementById("dirSearchInput").value.trim();
    await loadCatalog();
    renderDiscover();
  });
  document.getElementById("clearDirSearch")?.addEventListener("click", async () => {
    state.searchQuery = "";
    await loadCatalog();
    renderDiscover();
  });
  bindShared();
}

/* =====================================================================
   View 2: 10-Module IPO Analysis Detail
   ===================================================================== */
function renderDetail() {
  if (state.detailLoading || !state.activeDetail) {
    root.innerHTML = `<section class="surface-card"><p class="t-body muted">Loading ${esc(state.selectedSymbol)} filing data...</p></section>`;
    return;
  }

  const d = state.activeDetail;
  const en = d.enrichment || null;
  const freshCr = en?.freshCr ?? d.freshCr;
  const ofsCr = en?.ofsCr ?? d.ofsCr;
  const totalCr = en?.issueSizeCr ?? d.issueSizeCr;
  const freshPct = freshCr != null && totalCr > 0 ? Math.round((freshCr / totalCr) * 100) : null;
  const ofsPct = freshPct != null ? 100 - freshPct : null;
  const priceMin = en?.priceMin ?? d.priceMin ?? 0;
  const priceMax = en?.priceMax ?? d.priceMax ?? 0;
  const lotSize = en?.lotSize ?? d.lotSize ?? null;
  const finRows = en?.financials || [];
  const fy24 = finRows.find((f) => f.period === "FY24");
  const fy26 = finRows.find((f) => f.period === "FY26");
  const revCagr = fy24 && fy26 ? cagr(fy24.revenue, fy26.revenue, 2) : "—";
  const ebitdaCagr = fy24?.ebitda && fy26?.ebitda ? cagr(fy24.ebitda, fy26.ebitda, 2) : "—";
  const patCagr = fy24 && fy26 ? cagr(fy24.pat, fy26.pat, 2) : "—";
  const maxRetailLots = lotSize && priceMax && d.board !== "SME" ? Math.floor(200000 / (lotSize * priceMax)) : 1;
  const sNiiMinLots = lotSize && priceMax ? Math.max(2, Math.floor(200000 / (lotSize * priceMax)) + 1) : null;
  const bNiiMinLots = lotSize && priceMax ? Math.floor(1000000 / (lotSize * priceMax)) + 1 : null;
  const cats = (d.categories || []).filter((c) => ["1", "2", "2.1", "2.2", "3", "4"].includes(String(c.srNo)));
  const maxCatTimes = Math.max(...cats.map((c) => c.times || 0), 1);
  const retailCat = (d.categories || []).find((c) => String(c.srNo) === "3");
  const retailTimes = retailCat?.times || 0;
  const allotmentPct = retailTimes > 1 ? Math.min(100, 100 / retailTimes).toFixed(1) : retailTimes > 0 ? "100.0" : null;

  root.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px">
      <button class="btn-outline" data-nav="discover">${icon("arrowLeft")} Back to Directory</button>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        ${d.officialRhpUrl ? `<a class="btn-outline" href="${esc(d.officialRhpUrl)}" target="_blank" rel="noopener">${icon("file")} Official RHP ${icon("external")}</a>` : ""}
        <a class="btn-solid" href="${esc(d.registrarUrl || "https://in.mpms.mufg.com/Initial_Offer/public-issues.html")}" target="_blank" rel="noopener">Allotment Status ${icon("external")}</a>
      </div>
    </div>

    <section class="surface-card">
      <div class="detail-head">
        <div style="display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            ${statusChip(d)}
            <span class="chip">${esc(d.board || "Mainboard")} · ${esc(d.exchange || "NSE & BSE")}</span>
            <span class="t-caption num">${esc(d.symbol)}</span>
          </div>
          <h1 class="t-title">${esc(d.name)}</h1>
          <p class="t-caption">${esc(en?.sector || d.sector || "")} · Listing: <span class="num strong">${esc(d.listingDate || d.expectedWindow || "TBA")}</span></p>
        </div>
        <div style="text-align:right">
          <div class="t-caption">${d.status === "Open" ? "Live subscription" : "Final subscription"}</div>
          <div class="t-title num ${d.subscriptionTotal >= 10 ? "c-pos" : ""}">${d.subscriptionTotal > 0 ? d.subscriptionTotal.toFixed(2) + "x" : d.isPipeline ? "DRHP" : "—"}</div>
          <div class="t-caption">${esc(d.liveUpdatedAt || "")}</div>
        </div>
      </div>

      <div class="detail-kpis">
        <div class="metric-cell"><span class="t-caption">Price band</span><span class="t-headline num">${esc(d.priceRange || "TBA")}</span></div>
        <div class="metric-cell"><span class="t-caption">Issue size</span><span class="t-headline num">${totalCr ? fmtCr(totalCr) : esc(d.issueSizeNote || "See RHP")}</span></div>
        <div class="metric-cell"><span class="t-caption">Fresh issue</span><span class="t-headline num c-pos">${freshPct != null ? freshPct + "%" : "—"}</span></div>
        <div class="metric-cell"><span class="t-caption">Min. lot ticket</span><span class="t-headline num">${lotSize && priceMax ? fmtRs(lotSize * priceMax) : "TBA"}</span></div>
      </div>
    </section>

    ${
      en
        ? `
      <div class="module-rail-wrap">
        <nav class="module-rail liquid-glass" aria-label="10 Analytical Modules">
          ${[
            ["mod-1", "01 Financials"],
            ["mod-2", "02 Balance Sheet"],
            ["mod-3", "03 Business"],
            ["mod-4", "04 Valuation"],
            ["mod-5", "05 Governance"],
            ["mod-6", "06 Risks"],
            ["mod-7", "07 Fund Use"],
            ["mod-8", "08 Peers"],
            ["mod-9", "09 Earnings"],
            ["mod-10", "10 SWOT"],
            ["mod-sub", "Bids"],
          ]
            .map(([id, lbl]) => `<a class="mod-link" href="#${id}">${lbl}</a>`)
            .join("")}
        </nav>
      </div>

      <section class="surface-card mod-card" id="mod-1">
        <div class="mod-header">
          <div class="mod-title"><span class="t-caption mod-index">01</span><h2 class="t-headline">Financial Performance Analysis</h2></div>
          <span class="chip">FY24–FY26 Restated</span>
        </div>
        <div class="kv-grid-4">
          <div class="kv-box"><span class="t-caption">Revenue CAGR (2Y)</span><span class="t-headline num c-pos">${revCagr}</span></div>
          <div class="kv-box"><span class="t-caption">EBITDA CAGR (2Y)</span><span class="t-headline num">${ebitdaCagr}</span></div>
          <div class="kv-box"><span class="t-caption">ROE / RoNW</span><span class="t-headline num">${esc(en.ratios?.roeFY26 || "See RHP")}</span></div>
          <div class="kv-box"><span class="t-caption">ROCE (FY26)</span><span class="t-headline num">${esc(en.ratios?.roceFY26 || "See RHP")}</span></div>
        </div>
        <div class="two-col" style="align-items:center">
          <div>${buildFinancialChart(en.financials)}</div>
          <div class="table-wrap">
            <table class="data-table" style="min-width:0">
              <thead><tr><th>Period</th><th>Revenue</th><th>PAT</th><th>Margin</th></tr></thead>
              <tbody class="num">
                ${en.financials.map((f) => `<tr><td>${esc(f.period)}</td><td>₹${f.revenue}</td><td class="${f.pat < 0 ? "c-neg" : "c-pos"}">₹${f.pat}</td><td>${esc(f.margin)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <p class="t-caption">${esc(en.financialNote)}</p>
      </section>

      <div class="two-col">
        <section class="surface-card mod-card" id="mod-2">
          <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">02</span><h2 class="t-headline">Balance Sheet Health</h2></div></div>
          <div class="kv-grid">
            <div class="kv-box"><span class="t-caption">Debt / Equity</span><span class="t-body strong num">${esc(en.balanceSheet?.debtToEquity || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Borrowings</span><span class="t-body strong num">${esc(en.balanceSheet?.borrowingsCr || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Net Worth</span><span class="t-body strong num">${esc(en.balanceSheet?.netWorthCr || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Working capital</span><span class="t-caption">${esc(en.balanceSheet?.workingCapitalNote || "Verify in RHP")}</span></div>
          </div>
          <div class="callout"><p class="t-caption">${esc(en.balanceSheet?.insight || "")}</p></div>
        </section>

        <section class="surface-card mod-card" id="mod-3">
          <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">03</span><h2 class="t-headline">Business Model Analysis</h2></div><span class="chip">${esc(en.hq)}</span></div>
          <p class="t-body muted">${esc(en.businessSummary)}</p>
          <div class="kv-grid">
            <div class="kv-box"><span class="t-caption">Geography</span><span class="t-caption">${esc(en.businessModel?.geography || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Supplier dependency</span><span class="t-caption">${esc(en.businessModel?.supplierDependency || "See RHP")}</span></div>
          </div>
          <div class="chip-wrap">${(en.clients?.named || []).map((cl) => `<span class="chip">${esc(cl)}</span>`).join("")}</div>
        </section>
      </div>

      <section class="surface-card mod-card" id="mod-4">
        <div class="mod-header">
          <div class="mod-title"><span class="t-caption mod-index">04</span><h2 class="t-headline">IPO Valuation Analysis</h2></div>
          <span class="chip">Upper band ₹${priceMax}</span>
        </div>
        <div class="kv-grid-4">
          <div class="kv-box"><span class="t-caption">Post-issue P/E</span><span class="t-headline num">${en.postIssuePE ? en.postIssuePE + "x" : "See RHP"}</span></div>
          <div class="kv-box"><span class="t-caption">Implied Market Cap</span><span class="t-headline num">${en.marketCapCr ? fmtCr(en.marketCapCr) : "See RHP"}</span></div>
          <div class="kv-box"><span class="t-caption">Disclosed EPS</span><span class="t-headline num">${en.epsLatest ? "₹" + en.epsLatest : "See RHP"}</span></div>
          <div class="kv-box"><span class="t-caption">Face Value</span><span class="t-headline num">₹${en.faceValue || 10}</span></div>
        </div>
        <p class="t-caption">${esc(en.epsNote || "")}</p>
        ${
          lotSize && priceMax
            ? `<div class="table-wrap">
                <table class="data-table" style="min-width:520px">
                  <thead><tr><th>Tier</th><th>Lots</th><th>Shares</th><th>Lower band</th><th>Upper band</th></tr></thead>
                  <tbody class="num">
                    <tr><td class="strong">${d.board === "SME" ? "SME Retail Min" : "Retail Min"}</td><td>${d.symbol === "CONCEPTIA" ? 2 : 1}</td><td>${fmtNum(d.symbol === "CONCEPTIA" ? lotSize * 2 : lotSize)}</td><td>${fmtRs((d.symbol === "CONCEPTIA" ? lotSize * 2 : lotSize) * priceMin)}</td><td class="strong">${fmtRs((d.symbol === "CONCEPTIA" ? lotSize * 2 : lotSize) * priceMax)}</td></tr>
                    ${
                      d.board !== "SME"
                        ? `<tr><td>Retail Max</td><td>${maxRetailLots}</td><td>${fmtNum(maxRetailLots * lotSize)}</td><td>${fmtRs(maxRetailLots * lotSize * priceMin)}</td><td class="strong">${fmtRs(maxRetailLots * lotSize * priceMax)}</td></tr>
                           <tr><td>sNII Min</td><td>${sNiiMinLots}</td><td>${fmtNum(sNiiMinLots * lotSize)}</td><td>${fmtRs(sNiiMinLots * lotSize * priceMin)}</td><td class="strong">${fmtRs(sNiiMinLots * lotSize * priceMax)}</td></tr>
                           <tr><td>bNII Min</td><td>${bNiiMinLots}</td><td>${fmtNum(bNiiMinLots * lotSize)}</td><td>${fmtRs(bNiiMinLots * lotSize * priceMin)}</td><td class="strong">${fmtRs(bNiiMinLots * lotSize * priceMax)}</td></tr>`
                        : ""
                    }
                  </tbody>
                </table>
              </div>`
            : ""
        }
      </section>

      <div class="two-col">
        <section class="surface-card mod-card" id="mod-5">
          <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">05</span><h2 class="t-headline">Promoter &amp; Governance</h2></div></div>
          <div class="kv-grid">
            <div class="kv-box"><span class="t-caption">Pre-issue stake</span><span class="t-headline num">${esc(en.promoter?.preHolding || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Post-issue stake</span><span class="t-headline num">${esc(en.promoter?.postHolding || "See RHP")}</span></div>
          </div>
          <p class="t-body muted">${esc(en.promoter?.names || "")}</p>
          <p class="t-caption">${esc(en.promoter?.governanceNote || "")}</p>
          <div class="callout"><p class="t-caption">${esc(en.promoter?.pledgeNote || "")}</p></div>
        </section>

        <section class="surface-card mod-card" id="mod-6">
          <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">06</span><h2 class="t-headline">Hidden Risk Detection</h2></div><span class="chip chip-neg">${en.risks.length} risks</span></div>
          <div class="item-list">
            ${en.risks.map((r) => `<div class="item-row con"><span class="t-body strong">${esc(r.title)}</span><span class="t-caption">${esc(r.detail)}</span></div>`).join("")}
          </div>
        </section>
      </div>

      <div class="two-col">
        <section class="surface-card mod-card" id="mod-7">
          <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">07</span><h2 class="t-headline">IPO Fund Utilization</h2></div></div>
          <div class="bar-row">
            <div class="bar-head"><span class="t-caption">Fresh issue vs OFS</span><span class="t-caption num strong">${freshPct ?? 0}% Fresh · ${ofsPct ?? 0}% OFS</span></div>
            <div class="bar-track" style="display:flex">
              <div class="bar-fill pos" style="width:${freshPct ?? 0}%"></div>
              <div class="bar-fill muted-fill" style="width:${ofsPct ?? 0}%"></div>
            </div>
          </div>
          ${(en.objects || [])
            .map((o) => `<div class="bar-row"><div class="bar-head"><span class="t-body">${esc(o.label)}</span><span class="t-body num strong">₹${o.amountCr} Cr</span></div><div class="bar-track"><div class="bar-fill" style="width:${freshCr > 0 ? Math.min(100, Math.round((o.amountCr / freshCr) * 100)) : 100}%"></div></div><span class="t-caption">${esc(o.note || "")}</span></div>`)
            .join("")}
        </section>

        <section class="surface-card mod-card" id="mod-8">
          <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">08</span><h2 class="t-headline">Peer Benchmarking</h2></div></div>
          <div class="table-wrap">
            <table class="data-table" style="min-width:0">
              <thead><tr><th>Company</th><th>P/E</th><th>Notes</th></tr></thead>
              <tbody>
                ${(en.peers || []).map((p) => `<tr style="${p.isSelf ? "background:var(--accent-soft)" : ""}"><td class="strong">${esc(p.name)}</td><td class="num">${esc(p.pe)}</td><td class="t-caption">${esc(p.note)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section class="surface-card mod-card" id="mod-9">
        <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">09</span><h2 class="t-headline">Earnings Quality</h2></div></div>
        <div class="item-list">
          <div class="item-row"><span class="t-caption">Operating cash flow</span><span class="t-body">${esc(en.earningsQuality?.cashFlowFlag || "Verify in official RHP")}</span></div>
          <div class="item-row"><span class="t-caption">Margin trajectory</span><span class="t-body">${esc(en.earningsQuality?.marginTrend || "—")}</span></div>
          <div class="item-row"><span class="t-caption">Seasonality / one-offs</span><span class="t-body">${esc(en.earningsQuality?.exceptionalNote || "—")}</span></div>
        </div>
      </section>

      <section class="surface-card mod-card" id="mod-10">
        <div class="mod-header"><div class="mod-title"><span class="t-caption mod-index">10</span><h2 class="t-headline">Overall IPO Assessment</h2></div><span class="chip">Factual SWOT · No Call</span></div>
        <div class="swot-grid">
          <div class="swot-cell"><span class="t-caption c-pos strong">Strengths</span><ul>${(en.swot?.strengths || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
          <div class="swot-cell"><span class="t-caption c-warn strong">Weaknesses</span><ul>${(en.swot?.weaknesses || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
          <div class="swot-cell"><span class="t-caption strong">Opportunities</span><ul>${(en.swot?.opportunities || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
          <div class="swot-cell"><span class="t-caption c-neg strong">Threats</span><ul>${(en.swot?.threats || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
        </div>
        <div class="callout"><p class="t-caption"><strong>Monitor:</strong> ${(en.monitor || []).map(esc).join(" · ")}</p></div>
      </section>`
        : ""
    }

    <section class="surface-card mod-card" id="mod-sub">
      <div class="mod-header">
        <h2 class="t-headline">Subscription &amp; Allotment Odds</h2>
        <span class="t-caption">${esc(d.liveUpdatedAt || "")}</span>
      </div>
      ${
        allotmentPct != null
          ? `<div class="kv-grid-4">
              <div class="kv-box"><span class="t-caption">Retail sub.</span><span class="t-headline num">${retailTimes.toFixed(2)}x</span></div>
              <div class="kv-box"><span class="t-caption">Approx. chance</span><span class="t-headline num c-pos">${allotmentPct}%</span></div>
              <div class="kv-box"><span class="t-caption">Lottery odds</span><span class="t-headline num">~1 in ${retailTimes > 1 ? Math.round(retailTimes) : 1}</span></div>
              <div class="kv-box"><span class="t-caption">Listing date</span><span class="t-headline num">${esc(d.listingDate || "TBA")}</span></div>
            </div>`
          : ""
      }
      ${
        cats.length
          ? cats
              .map(
                (c) => `<div class="bar-row"><div class="bar-head"><span class="t-body">${esc(c.category.split("(")[0].trim())}</span><span class="t-body num strong">${c.times != null ? c.times.toFixed(2) + "x" : "—"}</span></div><div class="bar-track"><div class="bar-fill" style="width:${c.times ? Math.min(100, (c.times / maxCatTimes) * 100) : 0}%"></div></div></div>`
              )
              .join("")
          : `<p class="t-caption">Bid book opens when bidding starts.</p>`
      }

      <!-- Progressive disclosure for official documents & raw exchange parameters -->
      <details class="disclosure">
        <summary><span>Official documents &amp; exchange parameters</span>${icon("chevron")}</summary>
        <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:16px">
          ${(d.documents || []).map((doc) => `<a class="btn-outline btn-compact" href="${esc(doc.url)}" target="_blank" rel="noopener">${icon("file")} ${esc(doc.title)} ${icon("external")}</a>`).join("")}
        </div>
        ${
          Object.keys(d.issueInfo || {}).length
            ? `<div class="kv-grid" style="margin-top:16px">${Object.entries(d.issueInfo).slice(0, 8).map(([k, v]) => `<div class="kv-box"><span class="t-caption">${esc(k)}</span><span class="t-caption strong">${esc(v)}</span></div>`).join("")}</div>`
            : ""
        }
      </details>
    </section>
  `;
  bindShared();
}

/* =====================================================================
   View 3: Compare
   ===================================================================== */
function renderCompare() {
  const choices = [
    { symbol: "OSWALCABLE", name: "Oswal Cables Limited" },
    { symbol: "SFIL", name: "Shriram Food Industry Limited" },
    { symbol: "TRANSLINE", name: "Transline Technologies Limited" },
    { symbol: "CONCEPTIA", name: "Conceptia Technologies Limited" },
  ];
  const items = state.compareData.length ? state.compareData : choices;
  const rows = [
    ["Status", (x) => statusChip(x)],
    ["Listing date", (x) => `<span class="num">${esc(x.listingDate || x.enrichment?.listingDate || "TBA")}</span>`],
    ["Price band", (x) => `<span class="num">${esc(x.priceRange || "TBA")}</span>`],
    ["Issue size", (x) => `<span class="num">${fmtCr(x.enrichment?.issueSizeCr ?? x.issueSizeCr)}</span>`],
    ["Fresh issue", (x) => `<span class="num c-pos">${x.enrichment?.freshCr != null ? fmtCr(x.enrichment.freshCr) : "—"}</span>`],
    ["OFS", (x) => `<span class="num">${x.enrichment?.ofsCr != null ? fmtCr(x.enrichment.ofsCr) : "—"}</span>`],
    ["Final / Live sub.", (x) => `<span class="num strong">${x.subscriptionTotal > 0 ? x.subscriptionTotal.toFixed(2) + "x" : "—"}</span>`],
    ["Post-issue P/E", (x) => `<span class="num">${x.enrichment?.postIssuePE ? x.enrichment.postIssuePE + "x" : "—"}</span>`],
    ["Debt / Equity", (x) => `<span class="num">${esc(x.enrichment?.balanceSheet?.debtToEquity || "—")}</span>`],
    ["ROE (FY26)", (x) => `<span class="num">${esc(x.enrichment?.ratios?.roeFY26 || "—")}</span>`],
  ];

  root.innerHTML = `
    <div class="section-header"><div><h1 class="t-title">Compare IPOs</h1><p class="t-caption">Side-by-side filing metrics without scores or opinions.</p></div></div>
    <div class="compare-controls">
      ${[0, 1, 2]
        .map(
          (slot) => `<select class="select-input" data-compare-slot="${slot}" aria-label="Compare slot ${slot + 1}">${choices.map((c) => `<option value="${c.symbol}" ${state.compareSymbols[slot] === c.symbol ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`
        )
        .join("")}
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Metric</th>${items.slice(0, 3).map((x) => `<th><button class="text-link strong" data-open-sym="${esc(x.symbol)}">${esc(x.name || x.symbol)}</button></th>`).join("")}</tr></thead>
        <tbody>${rows.map(([l, fn]) => `<tr><td class="muted">${l}</td>${items.slice(0, 3).map((x) => `<td>${fn(x)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table>
    </div>
  `;
  root.querySelectorAll("[data-compare-slot]").forEach((sel) =>
    sel.addEventListener("change", async () => {
      state.compareSymbols[Number(sel.dataset.compareSlot)] = sel.value;
      await loadCompareData();
      renderCompare();
    })
  );
  bindShared();
}

/* =====================================================================
   View 4: Instant RHP Reader
   ===================================================================== */
function renderReader() {
  const list = [
    { symbol: "OSWALCABLE", name: "Oswal Cables Limited", meta: "Closed · 5.89x · List 4 Jan" },
    { symbol: "SFIL", name: "Shriram Food Industry Limited", meta: "Closed · 12.51x · List 4 Jan" },
    { symbol: "TRANSLINE", name: "Transline Technologies Limited", meta: "Closed · 12.20x · List 4 Jan" },
    { symbol: "CONCEPTIA", name: "Conceptia Technologies Limited", meta: "SME · 965.23x · List 4 Jan" },
  ];
  const d = state.readerDetail && state.readerDetail.symbol === state.readerSelectedSym ? state.readerDetail : null;
  const en = d?.enrichment || null;

  root.innerHTML = `
    <div class="section-header"><div><h1 class="t-title">RHP Analysis</h1><p class="t-caption">Instant 10-module summaries of recent filings, or upload any full RHP PDF.</p></div></div>
    <div class="reader-grid">
      <aside class="surface-card" style="display:flex;flex-direction:column;gap:8px">
        ${list
          .map(
            (i) => `<button class="snapshot-row" data-reader-sym="${i.symbol}" style="${!state.localPdfUrl && state.readerSelectedSym === i.symbol ? "border-color:var(--accent)" : ""}">
              <div class="snapshot-left"><span class="t-body strong">${esc(i.name)}</span><span class="t-caption num">${esc(i.meta)}</span></div>
            </button>`
          )
          .join("")}
        <label class="dropzone" id="pdfDropzone" style="margin-top:8px">
          <input type="file" id="localPdfInput" accept="application/pdf" hidden />
          ${icon("upload", false)}
          <span class="t-body strong">Upload RHP PDF</span>
          <span class="t-caption">Preview and summarize</span>
        </label>
        ${state.localPdfUrl ? `<button class="btn-solid" id="runAiAnalyzeBtn" ${state.aiBusy ? "disabled" : ""}>${state.aiBusy ? "Analyzing..." : "Summarize PDF"}</button>` : ""}
      </aside>

      <section class="surface-card" style="display:flex;flex-direction:column;gap:16px">
        ${
          state.localPdfUrl
            ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px"><h2 class="t-headline">${esc(state.localPdfName)}</h2><a class="btn-outline btn-compact" href="${state.localPdfUrl}" target="_blank" rel="noopener">Open ${icon("external")}</a></div>
          ${state.aiError ? `<div class="item-row con"><span class="t-caption">${esc(state.aiError)}</span></div>` : ""}
          ${state.aiAnalysis ? `<div class="item-row pro"><span class="t-body strong">Summary</span><span class="t-caption">${esc(state.aiAnalysis.companySummary || "")}</span></div>` : ""}
          <iframe class="reader-frame" src="${state.localPdfUrl}" title="${esc(state.localPdfName)}"></iframe>`
            : !en
            ? `<p class="t-body muted">Loading filing analysis...</p>`
            : `
          <div class="mod-header">
            <div><h2 class="t-headline">${esc(d.name)}</h2><span class="t-caption num">Price ${esc(d.priceRange)} · List ${esc(d.listingDate)} · Final Sub ${d.subscriptionTotal ? d.subscriptionTotal.toFixed(2) + "x" : "—"}</span></div>
            <button class="btn-solid btn-compact" data-open-sym="${esc(d.symbol)}">All 10 Modules ${icon("arrowRight")}</button>
          </div>
          <p class="t-body muted">${esc(en.businessSummary)}</p>
          <div class="two-col">
            <div class="item-list"><span class="t-caption c-pos strong">Strengths</span>${en.strengths.map((s) => `<div class="item-row pro"><span class="t-body strong">${esc(s.title)}</span><span class="t-caption">${esc(s.detail)}</span></div>`).join("")}</div>
            <div class="item-list"><span class="t-caption c-neg strong">Risks</span>${en.risks.map((r) => `<div class="item-row con"><span class="t-body strong">${esc(r.title)}</span><span class="t-caption">${esc(r.detail)}</span></div>`).join("")}</div>
          </div>`
        }
      </section>
    </div>
  `;

  root.querySelectorAll("[data-reader-sym]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.localPdfUrl = null;
      state.readerSelectedSym = btn.dataset.readerSym;
      state.readerDetail = await fetch(`/api/ipo/${encodeURIComponent(state.readerSelectedSym)}`).then((r) => r.json()).catch(() => null);
      renderReader();
    })
  );

  const fileInput = document.getElementById("localPdfInput");
  fileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== "application/pdf") return;
    if (state.localPdfUrl) URL.revokeObjectURL(state.localPdfUrl);
    state.localPdfUrl = URL.createObjectURL(file);
    state.localPdfName = file.name;
    state.localPdfFile = file;
    state.aiAnalysis = null;
    state.aiError = null;
    renderReader();
  });

  document.getElementById("runAiAnalyzeBtn")?.addEventListener("click", async () => {
    if (!state.localPdfFile) return;
    state.aiBusy = true;
    state.aiError = null;
    renderReader();
    try {
      const slice = await state.localPdfFile.slice(0, 1_200_000).text();
      const cleaned = slice.replace(/[^\x20-\x7E\n]/g, " ").replace(/\s{2,}/g, " ").slice(0, 26000);
      const res = await fetch("/api/analyze-rhp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: cleaned, fileName: state.localPdfName }) });
      const json = await res.json();
      if (!res.ok) state.aiError = json.error || "Unable to summarize PDF.";
      else state.aiAnalysis = json.analysis;
    } catch (err) {
      state.aiError = err.message;
    } finally {
      state.aiBusy = false;
      renderReader();
    }
  });
  bindShared();
}

function renderCompliance() {
  root.innerHTML = `
    <section class="surface-card" style="display:flex;flex-direction:column;gap:16px">
      <h1 class="t-title">Compliance &amp; Data Policy</h1>
      <p class="t-body muted">ArthaLens tracks verified exchange disclosures and Red Herring Prospectus filings without publishing Grey Market Premium (GMP), predicted listing prices, or buy/apply/avoid advice.</p>
      <div class="two-col">
        <div class="item-row pro"><span class="t-body strong">Included</span><span class="t-caption">Official NSE status, final/live subscription, tentative listing dates, and 10-module RHP filing summaries.</span></div>
        <div class="item-row con"><span class="t-body strong">Excluded</span><span class="t-caption">GMP, Kostak, expected listing-gain percentages, and unregistered investment recommendations.</span></div>
      </div>
    </section>
  `;
}

/* =====================================================================
   Router & Chrome
   ===================================================================== */
function render() {
  applyTheme();
  document.querySelectorAll(".nav-tab").forEach((tab) => {
    if (tab.dataset.quickStatus) {
      tab.classList.toggle("active", state.view === "discover" && state.statusFilter === tab.dataset.quickStatus);
    } else {
      const isAll = tab.dataset.nav === "discover" && state.view === "discover" && state.statusFilter === "All";
      tab.classList.toggle("active", isAll || (tab.dataset.nav !== "discover" && tab.dataset.nav === state.view));
    }
  });

  if (state.view === "discover") renderDiscover();
  else if (state.view === "detail") renderDetail();
  else if (state.view === "compare") renderCompare();
  else if (state.view === "reader") renderReader();
  else if (state.view === "compliance") renderCompliance();
}

async function navigate(view, symbol) {
  state.view = view;
  const url = new URL(window.location.href);
  url.search = "";
  if (view === "discover") {
    state.statusFilter = "All";
    await loadCatalog();
  } else if (view === "detail" && symbol) {
    state.selectedSymbol = symbol;
    url.searchParams.set("ipo", symbol);
    window.history.replaceState({}, "", url.toString());
    await loadDetail(symbol);
    document.title = `${state.activeDetail?.name || symbol} — ArthaLens`;
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  } else if (view === "compare") {
    await loadCompareData();
  } else if (view === "reader") {
    state.readerDetail = await fetch(`/api/ipo/${encodeURIComponent(state.readerSelectedSym)}`).then((r) => r.json()).catch(() => null);
  }
  if (view !== "discover") url.searchParams.set("view", view);
  window.history.replaceState({}, "", url.toString());
  document.title = "ArthaLens — Live Indian IPO Research & RHP Analysis";
  window.scrollTo({ top: 0, behavior: "smooth" });
  render();
}

function bindShared() {
  root.querySelectorAll("[data-open-sym]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      navigate("detail", el.dataset.openSym);
    })
  );
  root.querySelectorAll("[data-nav]").forEach((el) =>
    el.addEventListener("click", () => navigate(el.dataset.nav))
  );
}

document.querySelectorAll("[data-quick-status]").forEach((btn) =>
  btn.addEventListener("click", async () => {
    state.statusFilter = btn.dataset.quickStatus;
    state.view = "discover";
    await loadCatalog();
    render();
    document.getElementById("ipoDirectory")?.scrollIntoView({ behavior: "smooth" });
  })
);
document.querySelectorAll(".topbar [data-nav], .footer-shell [data-nav]").forEach((el) =>
  el.addEventListener("click", () => navigate(el.dataset.nav))
);
document.getElementById("themeToggleBtn").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme();
});
document.getElementById("forceSyncBtn").addEventListener("click", async () => {
  await fetch("/api/sync", { method: "POST" });
  await loadCatalog();
  if (state.view === "discover") renderDiscover();
  if (state.view === "detail") await loadDetail(state.selectedSymbol);
});

const searchModal = document.getElementById("searchModal");
const searchInput = document.getElementById("globalSearchInput");
const searchResults = document.getElementById("globalSearchResults");

async function runModalSearch(q) {
  searchResults.innerHTML = `<p class="t-caption" style="padding:16px;text-align:center">Searching NSE archive...</p>`;
  const data = await fetch(`/api/ipos?status=All&q=${encodeURIComponent(q)}&limit=40`).then((r) => r.json());
  searchResults.innerHTML =
    (data.items || [])
      .map(
        (ipo) => `<button class="search-item" data-pick-sym="${esc(ipo.symbol)}">
          <div><div class="t-body strong">${esc(ipo.name)}</div><div class="t-caption num">${esc(ipo.symbol)} · ${esc(ipo.board)} · List ${esc(ipo.listingDate || "TBA")}</div></div>
          ${statusChip(ipo)}
        </button>`
      )
      .join("") || `<p class="t-caption" style="padding:16px;text-align:center">No matches found.</p>`;
  searchResults.querySelectorAll("[data-pick-sym]").forEach((btn) =>
    btn.addEventListener("click", () => {
      searchModal.hidden = true;
      navigate("detail", btn.dataset.pickSym);
    })
  );
}

document.getElementById("openSearchBtn").addEventListener("click", () => {
  searchModal.hidden = false;
  searchInput.value = "";
  runModalSearch("");
  setTimeout(() => searchInput.focus(), 20);
});
document.getElementById("closeSearchBtn").addEventListener("click", () => (searchModal.hidden = true));
document.getElementById("globalSearchSubmitBtn").addEventListener("click", () => runModalSearch(searchInput.value));
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); runModalSearch(searchInput.value); }
});
searchModal.addEventListener("click", (e) => {
  if (e.target === searchModal) searchModal.hidden = true;
});

(async function boot() {
  applyTheme();
  await loadCatalog();
  const params = new URLSearchParams(window.location.search);
  const deepIpo = params.get("ipo");
  const deepView = params.get("view");
  if (deepIpo) {
    state.view = "detail";
    state.selectedSymbol = deepIpo.toUpperCase();
    await loadDetail(state.selectedSymbol);
  } else if (["compare", "reader", "compliance"].includes(deepView)) {
    state.view = deepView;
    if (deepView === "compare") await loadCompareData();
    if (deepView === "reader") {
      state.readerDetail = await fetch(`/api/ipo/${encodeURIComponent(state.readerSelectedSym)}`).then((r) => r.json()).catch(() => null);
    }
    render();
  } else {
    render();
  }
  setInterval(async () => {
    await loadCatalog();
    if (state.view === "discover") renderDiscover();
  }, 90000);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
