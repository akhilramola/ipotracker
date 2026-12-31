/* =====================================================================
   ArthaLens LIVE — Real-Time NSE India IPO Research & Official RHP Hub
   Zero GMP · Zero Expected Listing Gains · Zero Apply/Avoid Verdicts
   ===================================================================== */

const COPY = {
  en: {
    eyebrow: "Live Official NSE India Feed",
    heroTitlePre: "Skip grey-market noise. Track ",
    heroTitleGrad: "live IPO filings",
    heroTitlePost: " in real time.",
    heroSub:
      "Real-time open IPO subscription directly from NSE India, upcoming SEBI DRHP pipeline, searchable archive of 1,500+ past IPOs, and direct full official RHP filing links — zero GMP, zero predicted gains.",
    ctaExplore: "Browse Live IPOs",
    ctaPdf: "Official RHP Reader",
    snapshotTitle: "Live Open IPO Snapshot",
    snapshotBadge: "NSE Consolidated",
    dirTitle: "Open, Upcoming & Past IPOs",
    dirSub: "Live bidding data from NSE India + SEBI DRHP pipeline. Click any company for live category-wise bids & official RHP links.",
    footerDesc:
      "Real-time Open & Past IPO data streamed server-side from NSE India, paired with SEBI's DRHP pipeline and direct official full-RHP archive links.",
  },
  hi: {
    eyebrow: "Live Official NSE India Feed",
    heroTitlePre: "GMP ke shor pe nahi, ",
    heroTitleGrad: "live NSE & RHP data",
    heroTitlePost: " pe bharosa karein.",
    heroSub:
      "NSE India se sidha live Open IPO subscription (Oswal Cables, Shriram Food, Transline, Conceptia), SEBI DRHP upcoming pipeline, 1,500+ past IPO archive aur official full RHP links — bina GMP, bina prediction ke.",
    ctaExplore: "Live IPOs Dekhein",
    ctaPdf: "Official RHP Reader",
    snapshotTitle: "Live Open IPO Snapshot",
    snapshotBadge: "NSE Live",
    dirTitle: "Open, Upcoming aur Past IPOs",
    dirSub: "Live bidding data + SEBI DRHP pipeline. Kisi bhi company par click karke live QIB/NII/Retail bids aur official RHP links dekhein.",
    footerDesc:
      "NSE India ke official live data se connected Spatial UI platform — SEBI DRHP pipeline aur full official RHP links ke saath.",
  },
};

const state = {
  view: "discover", // discover | detail | compare | reader | compliance
  selectedSymbol: "OSWALCABLE",
  theme: localStorage.getItem("arthalens-theme-v3") || "light",
  lang: "en",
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
  localPdfUrl: null,
  localPdfName: null,
  localPdfFile: null,
  aiAnalysis: null,
  aiBusy: false,
  aiError: null,
};

const root = document.getElementById("appRoot");

/* =====================================================================
   Helpers
   ===================================================================== */
const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtCr = (n) => (n != null && Number.isFinite(Number(n)) ? `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr` : "See RHP");
const fmtNum = (n) => (n != null && Number.isFinite(Number(n)) ? Number(n).toLocaleString("en-IN") : "—");
const fmtRs = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const AVATAR_GRADS = [
  "linear-gradient(145deg, #ea580c, #f97316)",
  "linear-gradient(145deg, #f97316, #fb923c)",
  "linear-gradient(145deg, #c2410c, #ea580c)",
  "linear-gradient(145deg, #d97706, #ea580c)",
  "linear-gradient(145deg, #0f766e, #0d9488)",
  "linear-gradient(145deg, #2c2420, #ea580c)",
];

function getInitials(name) {
  return String(name || "IP")
    .replace(/Limited|Ltd\.?|India|Private|Pvt\.?/gi, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "IP";
}

function getGrad(sym) {
  let hash = 0;
  for (let i = 0; i < String(sym).length; i++) hash = (hash * 31 + sym.charCodeAt(i)) >>> 0;
  return AVATAR_GRADS[hash % AVATAR_GRADS.length];
}

function statusBadgeClass(status) {
  if (status === "Open") return "badge-emerald";
  if (status === "Upcoming") return "badge-amber";
  return "badge-rose";
}

function applyThemeAndLang() {
  document.documentElement.setAttribute("data-theme", state.theme);
  localStorage.setItem("arthalens-theme-v3", state.theme);
  const footerDesc = document.getElementById("footerDesc");
  if (footerDesc) footerDesc.textContent = COPY.en.footerDesc;
}

function updateSyncRibbon() {
  const txt = document.getElementById("ribbonText");
  const dot = document.getElementById("syncRibbonDot");
  if (!txt) return;
  if (state.nseStatus === "live") {
    const timeStr = state.lastSynced ? new Date(state.lastSynced).toLocaleTimeString("en-IN") : "just now";
    txt.innerHTML = `<strong>NSE Live Connected</strong> · Open: <strong>${state.counts.open}</strong> · DRHP Pipeline: <strong>${state.counts.upcoming}</strong> · Past Archive: <strong>${state.counts.pastTotal.toLocaleString("en-IN")}</strong> · Synced ${timeStr} · Zero GMP`;
    if (dot) dot.style.background = "#10b981";
  } else {
    txt.innerHTML = `<strong>Syncing Live Data…</strong> Checking NSE India endpoints (zero GMP, zero price predictions).`;
    if (dot) dot.style.background = "#f59e0b";
  }
}

/* =====================================================================
   API Calls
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
  updateSyncRibbon();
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
  const results = await Promise.all(
    state.compareSymbols.map((sym) =>
      fetch(`/api/ipo/${encodeURIComponent(sym)}`).then((r) => r.json()).catch(() => ({ symbol: sym, name: sym }))
    )
  );
  state.compareData = results;
}

/* =====================================================================
   SVG Financials Chart (Supports FY24–FY26 + H1/Q1 FY27)
   ===================================================================== */
function buildFinancialChart(rows) {
  if (!rows || !rows.length) return "";
  const hasEbitda = rows.some((r) => r.ebitda != null);
  const maxVal = Math.max(...rows.map((r) => Math.max(r.revenue || 0, Math.abs(r.pat || 0))), 1) * 1.18;
  const w = 520;
  const h = 230;
  const padL = 52;
  const padR = 14;
  const padT = 20;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const groupW = plotW / rows.length;
  const seriesCount = hasEbitda ? 3 : 2;
  const barW = seriesCount === 3 ? 22 : 30;
  const gap = 7;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = padT + plotH * (1 - f);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.11" stroke-dasharray="4 4"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="currentColor" fill-opacity="0.55" font-family="JetBrains Mono, monospace">${Math.round(maxVal * f)}</text>
      `;
    })
    .join("");

  const bars = rows
    .map((r, i) => {
      const cx = padL + groupW * i + groupW / 2;
      const startX = cx - (barW * seriesCount + gap * (seriesCount - 1)) / 2;
      const series = [
        { k: "Revenue", v: r.revenue || 0, c: "#ea580c" },
        ...(hasEbitda ? [{ k: "EBITDA", v: r.ebitda || 0, c: "#f59e0b" }] : []),
        { k: "PAT", v: Math.max(0, r.pat || 0), c: (r.pat || 0) < 0 ? "#dc2626" : "#059669", raw: r.pat },
      ];
      return (
        series
          .map((item, j) => {
            const valShown = item.raw !== undefined ? item.raw : item.v;
            const bh = Math.max(3, (item.v / maxVal) * plotH);
            const x = startX + j * (barW + gap);
            const y = padT + plotH - bh;
            return `
              <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="5" fill="${item.c}" opacity="0.9">
                <title>${r.period} ${item.k}: ₹${valShown} Cr</title>
              </rect>
              <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="8.5" font-weight="600" fill="currentColor" fill-opacity="0.72" font-family="JetBrains Mono, monospace">${Math.round(valShown)}</text>
            `;
          })
          .join("") +
        `<text x="${cx}" y="${h - 10}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" fill-opacity="0.88" font-family="Plus Jakarta Sans, sans-serif">${escapeHtml(r.period)}</text>`
      );
    })
    .join("");

  return `
    <div class="chart-shell">
      <svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Restated Financial Chart in Rs Crores">
        ${grid}${bars}
      </svg>
      <div class="chart-legend">
        <span><span class="legend-dot" style="background:#ea580c"></span>Revenue / Total Income (₹ Cr)</span>
        ${hasEbitda ? `<span><span class="legend-dot" style="background:#f59e0b"></span>EBITDA (₹ Cr)</span>` : ""}
        <span><span class="legend-dot" style="background:#059669"></span>PAT (₹ Cr)</span>
      </div>
    </div>
  `;
}

/* =====================================================================
   View 1: Discover (Live Open + DRHP Pipeline + 1,536 Past Archive)
   ===================================================================== */
function renderDiscover() {
  const c = COPY[state.lang];
  const openItems = state.catalog.filter((x) => x.status === "Open");
  const awaitingItems = state.catalog.filter((x) => x.status === "Closed" && x.hasEnrichment);
  const snapshotItems = openItems.length > 0 ? openItems.slice(0, 4) : awaitingItems.slice(0, 4);
  const snapshotTitle = openItems.length > 0 ? "Live Open IPO Snapshot" : "Closed · Awaiting Listing";
  const snapshotBadge = openItems.length > 0 ? "NSE Live" : "Final Sub.";

  const rowsHtml = state.catalog
    .map((ipo) => {
      const freshPct =
        ipo.freshCr != null && ipo.issueSizeCr > 0 ? Math.round((ipo.freshCr / ipo.issueSizeCr) * 100) : null;
      const ofsPct = freshPct != null ? 100 - freshPct : null;
      const subCell =
        ipo.subscriptionTotal > 0
          ? `<span class="mono" style="font-weight:700;color:${ipo.subscriptionTotal >= 10 ? "var(--emerald)" : "var(--brand-bright)"}">${ipo.subscriptionTotal.toFixed(2)}x</span><div class="muted" style="font-size:var(--fs-xs)">${ipo.status === "Open" ? "Live NSE+BSE" : "Final Close"}</div>`
          : ipo.status === "Upcoming"
          ? `<span class="badge badge-amber">${escapeHtml(ipo.stage || "DRHP Filed")}</span>`
          : `<span class="muted">${escapeHtml(ipo.stageLabel || "Listed")}</span>`;

      const structureCell =
        freshPct != null
          ? `<div class="mono" style="font-size:var(--fs-xs);display:flex;justify-content:space-between"><span style="color:var(--emerald)">F ${freshPct}%</span><span style="color:var(--amber)">OFS ${ofsPct}%</span></div>
             <div class="fresh-ofs-mini"><div class="fresh-fill" style="width:${freshPct}%"></div><div class="ofs-fill" style="width:${ofsPct}%"></div></div>`
          : `<span class="muted">${escapeHtml(ipo.issueType || ipo.issueSizeNote || "Check RHP")}</span>`;

      const statusBadge =
        ipo.status === "Open"
          ? `<span class="badge badge-emerald">Open</span>`
          : ipo.status === "Upcoming"
          ? `<span class="badge badge-amber">Upcoming</span>`
          : `<span class="badge badge-rose">${escapeHtml(ipo.stageLabel === "Allotment / Listing Soon" ? "Allotment" : "Closed")}</span>`;

      return `
        <tr data-open-sym="${escapeHtml(ipo.symbol)}">
          <td>
            <div class="company-cell">
              <div class="mono-avatar" style="background:${getGrad(ipo.symbol)}">${getInitials(ipo.name)}</div>
              <div>
                <div class="company-cell-title">${escapeHtml(ipo.name)} ${ipo.hasEnrichment ? `<span class="badge badge-indigo">10-Mod</span>` : ""}</div>
                <div class="company-cell-sub">
                  <span class="badge ${ipo.board === "SME" ? "badge-cyan" : "badge-neutral"}">${ipo.board}</span>
                  <span class="mono">${escapeHtml(ipo.symbol)}</span>
                </div>
              </div>
            </div>
          </td>
          <td>
            ${statusBadge}
            <div class="muted mono" style="font-size:var(--fs-xs);margin-top:4px">${escapeHtml(ipo.dateRange)}</div>
          </td>
          <td class="mono">${escapeHtml(ipo.listingDate || "TBA")}</td>
          <td class="mono">${escapeHtml(ipo.priceRange)}</td>
          <td class="mono" style="font-weight:600">${ipo.issueSizeCr ? fmtCr(ipo.issueSizeCr) : escapeHtml(ipo.issueSizeNote || "—")}</td>
          <td style="min-width:130px">${structureCell}</td>
          <td>${subCell}</td>
          <td>
            <button class="btn btn-glass btn-sm" data-open-sym="${escapeHtml(ipo.symbol)}">Analyze →</button>
          </td>
        </tr>
      `;
    })
    .join("");

  root.innerHTML = `
    <section class="hero-stage glass-plane tilt-card" data-tilt="subtle">
      <div class="hero-left">
        <div class="hero-eyebrow">
          <span class="dot-live"></span>
          ${escapeHtml(c.eyebrow)}
        </div>
        <h1 class="hero-title">
          ${escapeHtml(c.heroTitlePre)}<span class="gradient-accent">${escapeHtml(c.heroTitleGrad)}</span>${escapeHtml(c.heroTitlePost)}
        </h1>
        <p class="hero-subtitle">${escapeHtml(c.heroSub)}</p>
        <div class="hero-ctas">
          <a class="btn btn-primary" href="#ipoDirectory">${escapeHtml(c.ctaExplore)} ↓</a>
          <button class="btn btn-glass" data-nav="reader">${escapeHtml(c.ctaPdf)}</button>
        </div>
        <div class="kpi-orb-row">
          <div class="kpi-orb">
            <div class="kpi-num emerald mono">${state.counts.open}</div>
            <div class="kpi-label">Live Open Now</div>
          </div>
          <div class="kpi-orb">
            <div class="kpi-num amber mono">${state.counts.upcoming}</div>
            <div class="kpi-label">DRHP Pipeline</div>
          </div>
          <div class="kpi-orb">
            <div class="kpi-num indigo mono">${state.counts.pastTotal.toLocaleString("en-IN")}</div>
            <div class="kpi-label">NSE Past Archive</div>
          </div>
          <div class="kpi-orb">
            <div class="kpi-num cyan mono">0</div>
            <div class="kpi-label">GMP / Fake Calls</div>
          </div>
        </div>
      </div>

      <div class="hero-right">
        <div class="snapshot-panel">
          <div class="snapshot-header">
            <span>${snapshotTitle}</span>
            <span class="badge ${openItems.length > 0 ? "badge-emerald" : "badge-amber"}">${snapshotBadge}</span>
          </div>
          <div class="snapshot-stack">
            ${
              snapshotItems.length
                ? snapshotItems
                    .map(
                      (ipo) => `
                  <button class="snap-card" data-open-sym="${escapeHtml(ipo.symbol)}">
                    <div class="mono-avatar" style="background:${getGrad(ipo.symbol)}">${getInitials(ipo.name)}</div>
                    <div>
                      <div class="snap-name">${escapeHtml(ipo.name)}</div>
                      <div class="snap-meta">
                        <span class="badge ${ipo.board === "SME" ? "badge-cyan" : "badge-indigo"}">${ipo.board}</span>
                        <span class="mono">${escapeHtml(ipo.priceRange)}</span>
                        <span>· List ${escapeHtml(ipo.listingDate || "TBA")}</span>
                      </div>
                    </div>
                    <div class="snap-metric">
                      <div class="snap-sub-val">${ipo.subscriptionTotal > 0 ? ipo.subscriptionTotal.toFixed(2) + "x" : "—"}</div>
                      <div class="snap-sub-lbl">${ipo.status === "Open" ? "Live Sub." : "Final Sub."}</div>
                    </div>
                  </button>`
                    )
                    .join("")
                : `<div class="muted" style="padding:16px;text-align:center">No IPOs open today. Click <strong>Upcoming</strong> or <strong>Closed</strong> below to explore filings.</div>`
            }
          </div>
        </div>
      </div>
    </section>

    <div class="section-head" id="ipoDirectory">
      <div>
        <h2 class="section-title">${escapeHtml(c.dirTitle)}</h2>
        <p class="section-sub">${escapeHtml(c.dirSub)}</p>
      </div>
      <div class="badge badge-neutral">Showing ${state.catalog.length} records · Full NSE search enabled</div>
    </div>

    <section class="directory-card glass-plane">
      <div class="controls-bar">
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          <div class="pill-group" role="group" aria-label="Status Filter">
            ${[
              ["All", `All`],
              ["Open", `Open (${state.counts.open})`],
              ["Upcoming", `Upcoming (${state.counts.upcoming})`],
              ["Closed", `Closed / Allotment`],
            ]
              .map(
                ([val, lbl]) =>
                  `<button class="filter-pill ${state.statusFilter === val ? "active" : ""}" data-status="${val}">${lbl}</button>`
              )
              .join("")}
          </div>
          <div class="pill-group" role="group" aria-label="Exchange &amp; Board Filter">
            ${["All", "Mainboard", "SME", "BSE", "NSE"]
              .map(
                (bd) =>
                  `<button class="filter-pill ${state.boardFilter === bd ? "active" : ""}" data-board="${bd}">${bd}</button>`
              )
              .join("")}
          </div>
        </div>

        <form id="dirSearchForm" style="display:flex;gap:8px;align-items:center">
          <label class="search-box" style="min-width:220px">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input type="text" id="dirSearchInput" placeholder="Search Oswal, Transline, Hyundai..." value="${escapeHtml(state.searchQuery)}" />
          </label>
          <button type="submit" class="btn btn-primary btn-sm">Search</button>
          ${state.searchQuery ? `<button type="button" class="btn btn-glass btn-sm" id="clearDirSearch">Clear</button>` : ""}
        </form>
      </div>

      <div class="scroll-hint">← Swipe table horizontally to view all columns →</div>
      <div class="table-wrap">
        <table class="spatial-table">
          <thead>
            <tr>
              <th>Company / Symbol</th>
              <th>Status &amp; Window</th>
              <th>Listing Date</th>
              <th>Price Band</th>
              <th>Issue Size</th>
              <th>Fresh vs OFS</th>
              <th>Sub. / Stage</th>
              <th>Report</th>
            </tr>
          </thead>
          <tbody>
            ${
              rowsHtml ||
              `<tr><td colspan="8" style="text-align:center;padding:32px;color:var(--text-muted)">${
                state.statusFilter === "Open"
                  ? "No IPOs are currently open for bidding today on NSE. Switch to <strong>Upcoming</strong> or <strong>Closed / Allotment</strong> to inspect active filings."
                  : "No matching IPOs found. Try searching by name (e.g. Oswal Cables) or switching status to All."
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

  bindSharedHandlers();
}

/* =====================================================================
   View 2: Live Single-IPO Deep-Dive (Real NSE Bid Book + Official RHP)
   ===================================================================== */
function renderDetail() {
  if (state.detailLoading || !state.activeDetail) {
    root.innerHTML = `
      <div class="back-row"><button class="btn btn-glass btn-sm" data-nav="discover">← Back</button></div>
      <section class="detail-hero glass-plane" style="text-align:center;padding:54px">
        <div class="badge badge-cyan">Fetching Live NSE Data…</div>
        <h2 style="margin:14px 0 6px;font-family:var(--font-display)">Loading ${escapeHtml(state.selectedSymbol)}</h2>
        <p class="muted">Pulling live consolidated bids, issue parameters, and official RHP links from NSE India.</p>
      </section>
    `;
    bindSharedHandlers();
    return;
  }

  const d = state.activeDetail;
  const en = d.enrichment || null;
  const freshCr = en?.freshCr ?? d.freshCr;
  const ofsCr = en?.ofsCr ?? d.ofsCr;
  const totalCr = en?.issueSizeCr ?? d.issueSizeCr;
  const freshPct = freshCr != null && totalCr > 0 ? Math.round((freshCr / totalCr) * 100) : null;
  const ofsPct = freshPct != null ? 100 - freshPct : null;
  const lotSize = en?.lotSize ?? d.lotSize ?? (String(d.issueInfo?.["Bid Lot"] || "").match(/\d+/) ? Number(String(d.issueInfo["Bid Lot"]).match(/\d+/)[0]) : null);
  const priceMax = en?.priceMax ?? d.priceMax ?? 0;

  // Main category subscription bars (QIB, NII, bNII, sNII, Retail, Total)
  const cats = (d.categories || []).filter((c) => ["1", "2", "2.1", "2.2", "3", "4"].includes(String(c.srNo)));
  const maxCatTimes = Math.max(...cats.map((c) => c.times || 0), 1);
  const retailCat = (d.categories || []).find((c) => String(c.srNo) === "3");
  const qibCat = (d.categories || []).find((c) => String(c.srNo) === "1");
  const cutOffCat = (d.categories || []).find((c) => String(c.srNo) === "3(a)");
  const priceBidCat = (d.categories || []).find((c) => String(c.srNo) === "3(b)");
  const retailTimes = retailCat?.times || 0;
  const allotmentPct = retailTimes > 1 ? Math.min(100, (100 / retailTimes)).toFixed(1) : retailTimes > 0 ? "100.0" : null;
  const oneInN = retailTimes > 1 ? Math.round(retailTimes) : 1;

  // Deeper analytical insights computed purely from official live & RHP figures
  const cutOffTotal = (cutOffCat?.bid || 0) + (priceBidCat?.bid || 0);
  const cutOffPct = cutOffTotal > 0 ? ((cutOffCat.bid / cutOffTotal) * 100).toFixed(1) : null;
  const qibTimes = qibCat?.times != null ? qibCat.times.toFixed(2) + "x" : "—";
  const capitalLabel =
    freshPct == null
      ? d.issueType || "See RHP"
      : freshPct === 100
      ? "100% Fresh Capital"
      : freshPct >= 65
      ? "Mostly Fresh (" + freshPct + "%)"
      : freshPct === 0
      ? "100% OFS Exit"
      : "Mixed (" + freshPct + "% F)";
  const finRows = en?.financials || [];
  const fy24 = finRows.find((f) => f.period === "FY24");
  const fy26 = finRows.find((f) => f.period === "FY26");
  const revGrowthPct = fy24 && fy26 && fy24.revenue > 0 ? (((fy26.revenue - fy24.revenue) / fy24.revenue) * 100).toFixed(1) : null;
  const patGrowthPct = fy24 && fy26 && fy24.pat > 0 && fy26.pat > 0 ? (((fy26.pat - fy24.pat) / fy24.pat) * 100).toFixed(1) : null;
  const priceMin = en?.priceMin ?? d.priceMin ?? 0;
  const maxRetailLots = lotSize && priceMax && d.board !== "SME" ? Math.floor(200000 / (lotSize * priceMax)) : 1;
  const sNiiMinLots = lotSize && priceMax ? Math.max(2, Math.floor(200000 / (lotSize * priceMax)) + 1) : null;
  const bNiiMinLots = lotSize && priceMax ? Math.floor(1000000 / (lotSize * priceMax)) + 1 : null;

  const cagr = (a, b, yrs = 2) => (a > 0 && b > 0 ? ((Math.pow(b / a, 1 / yrs) - 1) * 100).toFixed(1) + "%" : "—");
  const revCagr = fy24 && fy26 ? cagr(fy24.revenue, fy26.revenue, 2) : "—";
  const patCagr = fy24 && fy26 ? cagr(fy24.pat, fy26.pat, 2) : "—";
  const ebitdaCagr = fy24?.ebitda && fy26?.ebitda ? cagr(fy24.ebitda, fy26.ebitda, 2) : "—";
  const finInsight =
    revGrowthPct != null && patGrowthPct != null
      ? Number(patGrowthPct) < Number(revGrowthPct) - 15
        ? `Revenue grew +${revGrowthPct}% (FY24→FY26) while PAT grew slower (+${patGrowthPct}%), indicating margin compression or higher costs.`
        : `Revenue (${revGrowthPct >= 0 ? "+" : ""}${revGrowthPct}%) and PAT (${patGrowthPct >= 0 ? "+" : ""}${patGrowthPct}%) expanded together from FY24 to FY26.`
      : "Review restated annual and interim figures directly inside the official RHP.";

  root.innerHTML = `
    <div class="back-row">
      <button class="btn btn-glass btn-sm" data-nav="discover">← Back to Live Directory</button>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        ${d.officialRhpUrl ? `<a class="btn btn-glass btn-sm" href="${escapeHtml(d.officialRhpUrl)}" target="_blank" rel="noopener">Official Full RHP (NSE Archive) ↗</a>` : ""}
        <a class="btn btn-primary btn-sm" href="${escapeHtml(d.registrarUrl || "https://in.mpms.mufg.com/Initial_Offer/public-issues.html")}" target="_blank" rel="noopener">Check Allotment ↗</a>
      </div>
    </div>

    <section class="detail-hero glass-plane">
      <div class="detail-hero-top">
        <div class="detail-identity">
          <div class="mono-avatar detail-avatar" style="background:${getGrad(d.symbol)}">${getInitials(d.name)}</div>
          <div>
            <h1 class="detail-title">${escapeHtml(d.name)}</h1>
            <div class="detail-badges">
              <span class="badge ${statusBadgeClass(d.status)}">${escapeHtml(d.status || "Pipeline")}</span>
              <span class="badge ${d.board === "SME" ? "badge-cyan" : "badge-indigo"}">${escapeHtml(d.board || "Mainboard")} · ${escapeHtml(d.exchange || "NSE & BSE")}</span>
              <span class="badge badge-neutral mono">${escapeHtml(d.symbol)}</span>
              ${en?.incorporated && en.incorporated !== "Check RHP" ? `<span class="badge badge-neutral">Inc. ${escapeHtml(en.incorporated)} (${en.ageYears} yrs)</span>` : ""}
            </div>
          </div>
        </div>
        <div style="text-align:right">
          <div class="muted" style="font-size:var(--fs-xs);text-transform:uppercase;letter-spacing:0.06em">Consolidated Live Sub.</div>
          <div class="mono" style="font-size:var(--fs-xl);font-weight:800;color:var(--emerald)">${d.subscriptionTotal > 0 ? d.subscriptionTotal.toFixed(2) + "x" : d.isPipeline ? "DRHP" : "—"}</div>
          <div class="muted" style="font-size:var(--fs-xs)">${escapeHtml(d.liveUpdatedAt || "")}</div>
        </div>
      </div>

      <div class="detail-kpis">
        <div class="kpi-orb"><div class="kpi-label">Price Band</div><div class="kpi-num mono" style="font-size:var(--fs-lg)">${escapeHtml(d.priceRange || "TBA")}</div></div>
        <div class="kpi-orb"><div class="kpi-label">Issue Size</div><div class="kpi-num indigo mono" style="font-size:var(--fs-lg)">${totalCr ? fmtCr(totalCr) : escapeHtml(d.issueSizeNote || "See RHP")}</div></div>
        <div class="kpi-orb"><div class="kpi-label">Fresh Issue %</div><div class="kpi-num emerald mono" style="font-size:var(--fs-lg)">${freshPct != null ? freshPct + "%" : escapeHtml(d.issueType || "—")}</div></div>
        <div class="kpi-orb"><div class="kpi-label">Bid Lot / Ticket</div><div class="kpi-num cyan mono" style="font-size:var(--fs-lg)">${lotSize ? `${lotSize} · ${fmtRs(lotSize * priceMax)}` : "TBA"}</div></div>
        <div class="kpi-orb"><div class="kpi-label">Listing Date</div><div class="kpi-num amber mono" style="font-size:var(--fs-lg)">${escapeHtml(d.listingDate || d.expectedWindow || "TBA")}</div></div>
      </div>
    </section>

    ${
      en
        ? `
      <!-- 10-Module Sticky Analytical Jump Rail -->
      <div class="module-rail-wrap">
        <nav class="module-rail glass-plane z-top" aria-label="10 Analytical Modules">
          ${[
            ["mod-1", "01 Financials"],
            ["mod-2", "02 Balance Sheet"],
            ["mod-3", "03 Business Model"],
            ["mod-4", "04 Valuation"],
            ["mod-5", "05 Governance"],
            ["mod-6", "06 Hidden Risks"],
            ["mod-7", "07 Fund Use"],
            ["mod-8", "08 Peers"],
            ["mod-9", "09 Earnings Quality"],
            ["mod-10", "10 Assessment"],
            ["mod-sub", "Live Bids"],
          ]
            .map(([id, lbl]) => `<a class="mod-link" href="#${id}">${lbl}</a>`)
            .join("")}
        </nav>
      </div>

      <!-- Executive KPI Insight Strip -->
      <section class="insight-strip" aria-label="Key Analytical Insights">
        <div class="insight-box">
          <div class="kv-k">Revenue CAGR (2Y)</div>
          <div class="insight-val" style="color:var(--emerald)">${revCagr}</div>
          <div class="insight-sub">${fy24 && fy26 ? `FY24 ₹${fy24.revenue} → FY26 ₹${fy26.revenue} Cr` : "Official RHP"}</div>
        </div>
        <div class="insight-box gold">
          <div class="kv-k">Capital Quality</div>
          <div class="insight-val" style="font-size:var(--fs-sm);color:${freshPct === 0 ? "var(--rose)" : freshPct >= 65 ? "var(--emerald)" : "var(--amber)"}">${escapeHtml(capitalLabel)}</div>
          <div class="insight-sub">${freshCr != null ? `Fresh ₹${freshCr} · OFS ₹${ofsCr} Cr` : "Issue structure"}</div>
        </div>
        <div class="insight-box sage">
          <div class="kv-k">QIB Bid / Cut-Off</div>
          <div class="insight-val" style="color:var(--brand-bright)">${qibTimes}</div>
          <div class="insight-sub">${cutOffPct != null ? `Retail Cut-Off: ${cutOffPct}%` : "Live institutional book"}</div>
        </div>
        <div class="insight-box ${patGrowthPct != null && Number(patGrowthPct) > 0 ? "" : "crimson"}">
          <div class="kv-k">PAT CAGR (2Y)</div>
          <div class="insight-val" style="color:var(--emerald)">${patCagr}</div>
          <div class="insight-sub">${fy26 ? `FY26 Margin: ${escapeHtml(fy26.margin)}` : "Restated profit"}</div>
        </div>
      </section>

      <!-- MODULE 01: Financial Performance Analysis -->
      <section class="detail-card glass-plane mod-card" id="mod-1">
        <div class="detail-card-head">
          <h2><span class="mod-num">01</span>Financial Performance Analysis</h2>
          <span class="badge badge-indigo">CAGR · Margins · ROE · ROCE</span>
        </div>
        <div class="kv-list" style="margin:0 0 14px;grid-template-columns:repeat(4,minmax(0,1fr))">
          <div class="kv-item"><div class="kv-k">Rev CAGR (FY24–26)</div><div class="kv-v mono">${revCagr}</div></div>
          <div class="kv-item"><div class="kv-k">EBITDA CAGR (2Y)</div><div class="kv-v mono">${ebitdaCagr}</div></div>
          <div class="kv-item"><div class="kv-k">ROE / RoNW (FY26)</div><div class="kv-v mono">${escapeHtml(en.ratios?.roeFY26 || "See RHP")}</div></div>
          <div class="kv-item"><div class="kv-k">ROCE (FY26)</div><div class="kv-v mono">${escapeHtml(en.ratios?.roceFY26 || "See RHP")}</div></div>
        </div>
        <div class="detail-grid-2" style="margin-bottom:0;align-items:center">
          <div>${buildFinancialChart(en.financials)}</div>
          <div class="table-wrap">
            <table class="spatial-table" style="min-width:0">
              <thead><tr><th>Period</th><th>Revenue</th><th>EBITDA</th><th>PAT</th><th>Margin</th></tr></thead>
              <tbody class="mono">
                ${en.financials.map((f) => `<tr><td><strong>${escapeHtml(f.period)}</strong></td><td>${f.revenue}</td><td>${f.ebitda != null ? f.ebitda : "—"}</td><td style="color:${f.pat < 0 ? "var(--rose)" : "var(--emerald)"}">${f.pat}</td><td>${escapeHtml(f.margin)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="insight-callout"><strong>Key Insight:</strong> ${escapeHtml(finInsight)}</div>
        <p class="muted" style="font-size:var(--fs-xs);margin:8px 0 0">${escapeHtml(en.financialNote)}</p>
      </section>

      <!-- MODULE 02 & 03: Balance Sheet Health + Business Model Analysis -->
      <div class="detail-grid-2">
        <section class="detail-card glass-plane mod-card" id="mod-2" style="margin-bottom:0">
          <div class="detail-card-head">
            <h2><span class="mod-num">02</span>Balance Sheet Health</h2>
            <span class="badge badge-amber">Leverage &amp; Liquidity</span>
          </div>
          <div class="kv-list" style="margin-top:0">
            <div class="kv-item"><div class="kv-k">Debt / Equity</div><div class="kv-v mono">${escapeHtml(en.balanceSheet?.debtToEquity || "See RHP")}</div></div>
            <div class="kv-item"><div class="kv-k">Total Borrowings</div><div class="kv-v mono">${escapeHtml(en.balanceSheet?.borrowingsCr || "See RHP")}</div></div>
            <div class="kv-item"><div class="kv-k">Net Worth</div><div class="kv-v mono">${escapeHtml(en.balanceSheet?.netWorthCr || "See RHP")}</div></div>
            <div class="kv-item"><div class="kv-k">Working Capital</div><div class="kv-v" style="font-size:var(--fs-xs);font-weight:500">${escapeHtml(en.balanceSheet?.workingCapitalNote || "Verify in RHP")}</div></div>
          </div>
          <div class="insight-callout"><strong>Balance Sheet Insight:</strong> ${escapeHtml(en.balanceSheet?.insight || "Verify full debt, receivables & inventory schedules inside official RHP.")}</div>
        </section>

        <section class="detail-card glass-plane mod-card" id="mod-3" style="margin-bottom:0">
          <div class="detail-card-head">
            <h2><span class="mod-num">03</span>Business Model Analysis</h2>
            <span class="badge badge-cyan">${escapeHtml(en.hq)}</span>
          </div>
          <p class="secondary" style="margin:0 0 10px;font-size:var(--fs-sm)">${escapeHtml(en.businessSummary)}</p>
          <div class="kv-list" style="margin-top:0">
            <div class="kv-item"><div class="kv-k">Geography</div><div class="kv-v" style="font-size:var(--fs-sm);font-weight:500">${escapeHtml(en.businessModel?.geography || "See RHP")}</div></div>
            <div class="kv-item"><div class="kv-k">Supplier Dependency</div><div class="kv-v" style="font-size:var(--fs-sm);font-weight:500">${escapeHtml(en.businessModel?.supplierDependency || "See RHP")}</div></div>
          </div>
          <div class="muted" style="font-size:var(--fs-xs);margin-top:10px"><strong>Key Clients:</strong> ${escapeHtml(en.businessModel?.concentration || en.clients?.note || "")}</div>
          <div class="chip-wrap">
            ${(en.clients?.named || []).map((cl) => `<span class="client-chip">${escapeHtml(cl)}</span>`).join("")}
          </div>
        </section>
      </div>

      <!-- MODULE 04: IPO Valuation Analysis -->
      <section class="detail-card glass-plane mod-card" id="mod-4">
        <div class="detail-card-head">
          <h2><span class="mod-num">04</span>IPO Valuation Analysis &amp; Pricing Matrix</h2>
          <span class="badge badge-neutral">Upper Band ₹${priceMax} · Face Value ₹${en.faceValue || 10}</span>
        </div>
        <div class="kv-list" style="margin:0 0 14px;grid-template-columns:repeat(4,minmax(0,1fr))">
          <div class="kv-item"><div class="kv-k">Post-Issue P/E</div><div class="kv-v mono">${en.postIssuePE ? en.postIssuePE + "x" : "See RHP"}</div></div>
          <div class="kv-item"><div class="kv-k">Implied Market Cap</div><div class="kv-v mono">${en.marketCapCr ? fmtCr(en.marketCapCr) : "See RHP"}</div></div>
          <div class="kv-item"><div class="kv-k">Disclosed EPS</div><div class="kv-v mono">${en.epsLatest ? "₹" + en.epsLatest : "Check RHP"}</div></div>
          <div class="kv-item"><div class="kv-k">Price Band</div><div class="kv-v mono">₹${priceMin}–₹${priceMax}</div></div>
        </div>
        <p class="muted" style="font-size:var(--fs-xs);margin:0 0 12px">${escapeHtml(en.epsNote || "")}</p>
        ${
          lotSize && priceMax
            ? `
          <div class="scroll-hint">← Swipe table horizontally →</div>
          <div class="table-wrap">
            <table class="spatial-table" style="min-width:540px">
              <thead><tr><th>Application Tier</th><th>Lots</th><th>Shares</th><th>At Lower Band</th><th>At Upper Band</th></tr></thead>
              <tbody class="mono">
                <tr>
                  <td style="font-family:var(--font-body);font-weight:700">${d.board === "SME" ? "SME Retail Minimum" : "Retail (Min · 1 Lot)"}</td>
                  <td>${d.symbol === "CONCEPTIA" ? "2" : "1"}</td>
                  <td>${fmtNum(d.symbol === "CONCEPTIA" ? lotSize * 2 : lotSize)}</td>
                  <td>${fmtRs((d.symbol === "CONCEPTIA" ? lotSize * 2 : lotSize) * priceMin)}</td>
                  <td><strong>${fmtRs((d.symbol === "CONCEPTIA" ? lotSize * 2 : lotSize) * priceMax)}</strong></td>
                </tr>
                ${
                  d.board !== "SME"
                    ? `<tr><td style="font-family:var(--font-body);font-weight:700">Retail (Max ≤ ₹2L)</td><td>${maxRetailLots}</td><td>${fmtNum(maxRetailLots * lotSize)}</td><td>${fmtRs(maxRetailLots * lotSize * priceMin)}</td><td><strong>${fmtRs(maxRetailLots * lotSize * priceMax)}</strong></td></tr>
                       <tr><td style="font-family:var(--font-body);font-weight:700">sNII / Small HNI (Min)</td><td>${sNiiMinLots}</td><td>${fmtNum(sNiiMinLots * lotSize)}</td><td>${fmtRs(sNiiMinLots * lotSize * priceMin)}</td><td><strong>${fmtRs(sNiiMinLots * lotSize * priceMax)}</strong></td></tr>
                       <tr><td style="font-family:var(--font-body);font-weight:700">bNII / Big HNI (Min)</td><td>${bNiiMinLots}</td><td>${fmtNum(bNiiMinLots * lotSize)}</td><td>${fmtRs(bNiiMinLots * lotSize * priceMin)}</td><td><strong>${fmtRs(bNiiMinLots * lotSize * priceMax)}</strong></td></tr>`
                    : ""
                }
              </tbody>
            </table>
          </div>`
            : ""
        }
      </section>

      <!-- MODULE 05 & 06: Promoter & Governance + Hidden Risk Detection -->
      <div class="detail-grid-2">
        <section class="detail-card glass-plane mod-card" id="mod-5" style="margin-bottom:0">
          <div class="detail-card-head">
            <h2><span class="mod-num">05</span>Promoter &amp; Governance</h2>
            <span class="badge badge-indigo">Ownership &amp; Oversight</span>
          </div>
          <div class="kv-list" style="margin-top:0">
            <div class="kv-item"><div class="kv-k">Pre-Issue Holding</div><div class="kv-v mono">${escapeHtml(en.promoter?.preHolding || "See RHP")}</div></div>
            <div class="kv-item"><div class="kv-k">Post-Issue Holding</div><div class="kv-v mono">${escapeHtml(en.promoter?.postHolding || "See RHP")}</div></div>
          </div>
          <p class="secondary" style="font-size:var(--fs-sm);margin:12px 0 6px"><strong>Promoters:</strong> ${escapeHtml(en.promoter?.names || "Verify in RHP")}</p>
          <p class="muted" style="font-size:var(--fs-xs);margin:0 0 8px">${escapeHtml(en.promoter?.governanceNote || "")}</p>
          <div class="insight-callout"><strong>RHP Checklist:</strong> ${escapeHtml(en.promoter?.pledgeNote || "Verify pledged shares, related-party transactions, and litigation disclosures inside official RHP.")}</div>
        </section>

        <section class="detail-card glass-plane mod-card" id="mod-6" style="margin-bottom:0">
          <div class="detail-card-head">
            <h2><span class="mod-num">06</span>Hidden Risk Detection</h2>
            <span class="badge badge-rose">${en.risks.length} Disclosed Risks</span>
          </div>
          ${en.risks.map((r) => `<div class="bullet-card con"><div class="bullet-head"><span>${escapeHtml(r.title)}</span></div><div class="bullet-body">${escapeHtml(r.detail)}</div></div>`).join("")}
        </section>
      </div>

      <!-- MODULE 07 & 08: Fund Utilization + Peer Benchmarking -->
      <div class="detail-grid-2">
        <section class="detail-card glass-plane mod-card" id="mod-7" style="margin-bottom:0">
          <div class="detail-card-head">
            <h2><span class="mod-num">07</span>IPO Fund Utilization</h2>
            <span class="badge badge-emerald">Fresh vs. OFS</span>
          </div>
          <div class="split-bar-lg">
            <div class="fresh-fill" style="width:${freshPct ?? 0}%"></div>
            <div class="ofs-fill" style="width:${ofsPct ?? 0}%"></div>
          </div>
          <div class="split-legend" style="margin-bottom:14px">
            <span><strong style="color:var(--emerald)">Fresh Issue:</strong> <span class="mono">${fmtCr(freshCr)} (${freshPct ?? 0}%)</span></span>
            <span><strong style="color:var(--amber)">OFS:</strong> <span class="mono">${fmtCr(ofsCr)} (${ofsPct ?? 0}%)</span></span>
          </div>
          ${(en.objects || [])
            .map((o) => {
              const share = freshCr > 0 ? Math.min(100, Math.round((o.amountCr / freshCr) * 100)) : 100;
              return `<div class="bar-row"><div class="bar-head"><span>${escapeHtml(o.label)}</span><strong class="mono">₹${o.amountCr} Cr</strong></div><div class="bar-track"><div class="bar-fill" style="width:${share}%;background:${freshCr === 0 ? "var(--gold)" : "var(--emerald-deep)"}"></div></div><div class="muted" style="font-size:var(--fs-xs);margin-top:2px">${escapeHtml(o.note || "")}</div></div>`;
            })
            .join("")}
        </section>

        <section class="detail-card glass-plane mod-card" id="mod-8" style="margin-bottom:0">
          <div class="detail-card-head">
            <h2><span class="mod-num">08</span>Peer Benchmarking</h2>
            <span class="badge badge-cyan">Listed Competitors</span>
          </div>
          <div class="scroll-hint">← Swipe table horizontally →</div>
          <div class="table-wrap">
            <table class="spatial-table" style="min-width:0">
              <thead><tr><th>Company</th><th>P/E</th><th>Notes</th></tr></thead>
              <tbody>
                ${(en.peers || [])
                  .map((p) => `<tr style="${p.isSelf ? "background:var(--brand-soft)" : ""}"><td><strong>${escapeHtml(p.name)}</strong></td><td class="mono">${escapeHtml(p.pe)}</td><td class="muted" style="font-size:var(--fs-xs)">${escapeHtml(p.note)}</td></tr>`)
                  .join("")}
              </tbody>
            </table>
          </div>
          <p class="muted" style="font-size:var(--fs-xs);margin:10px 0 0">Neutral peer listing from RHP filings — verify exact latest P/B, EV/EBITDA, and margins against current exchange disclosures.</p>
        </section>
      </div>

      <!-- MODULE 09: Earnings Quality -->
      <section class="detail-card glass-plane mod-card" id="mod-9">
        <div class="detail-card-head">
          <h2><span class="mod-num">09</span>Earnings Quality (PAT vs. Cash Flow)</h2>
          <span class="badge badge-amber">Cash Conversion Check</span>
        </div>
        <div class="kv-list" style="margin-top:0;grid-template-columns:1fr">
          <div class="kv-item"><div class="kv-k">Operating Cash Flow Signal</div><div class="kv-v" style="font-size:var(--fs-sm);font-weight:500">${escapeHtml(en.earningsQuality?.cashFlowFlag || "Verify in official RHP")}</div></div>
          <div class="kv-item"><div class="kv-k">Margin Trajectory</div><div class="kv-v" style="font-size:var(--fs-sm);font-weight:500">${escapeHtml(en.earningsQuality?.marginTrend || "—")}</div></div>
          <div class="kv-item"><div class="kv-k">Seasonality / One-Off Watch</div><div class="kv-v" style="font-size:var(--fs-sm);font-weight:500">${escapeHtml(en.earningsQuality?.exceptionalNote || "—")}</div></div>
        </div>
      </section>

      <!-- MODULE 10: Overall IPO Assessment (SWOT + What to Monitor) -->
      <section class="detail-card glass-plane mod-card" id="mod-10" style="border-top:3px solid var(--gold)">
        <div class="detail-card-head">
          <h2><span class="mod-num">10</span>Overall IPO Assessment (SWOT &amp; Monitoring)</h2>
          <span class="badge badge-neutral">Factual Summary · No Apply/Avoid Call</span>
        </div>
        <div class="swot-grid">
          <div class="swot-box swot-s"><h4>Strengths</h4><ul>${(en.swot?.strengths || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>
          <div class="swot-box swot-w"><h4>Weaknesses</h4><ul>${(en.swot?.weaknesses || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>
          <div class="swot-box swot-o"><h4>Opportunities</h4><ul>${(en.swot?.opportunities || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>
          <div class="swot-box swot-t"><h4>Threats</h4><ul>${(en.swot?.threats || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></div>
        </div>
        <div style="margin-top:16px">
          <div class="kv-k" style="margin-bottom:6px">Key Things Investors Should Monitor</div>
          <ul class="monitor-list">${(en.monitor || []).map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>
        </div>
      </section>`
        : ""
    }

    ${
      allotmentPct != null
        ? `
      <section class="detail-card glass-plane" style="border-left:4px solid var(--gold)">
        <div class="detail-card-head">
          <h2>Mathematical Retail Allotment Odds (Live Formula)</h2>
          <span class="badge badge-amber">Pure Math: 1 ÷ Retail Times</span>
        </div>
        <div class="calc-output-box" style="margin-top:0">
          <div><div class="kv-k">Live Retail Sub.</div><div class="kv-v mono" style="font-size:var(--fs-lg);color:var(--brand-bright)">${retailTimes.toFixed(2)}x</div></div>
          <div><div class="kv-k">Approx. Chance / PAN</div><div class="kv-v mono" style="font-size:var(--fs-lg);color:var(--emerald)">${allotmentPct}%</div></div>
          <div><div class="kv-k">Estimated Lottery Odds</div><div class="kv-v mono" style="font-size:var(--fs-lg);color:var(--orchid)">~1 in ${oneInN}</div></div>
        </div>
        <p class="muted" style="font-size:var(--fs-xs);margin:10px 0 0">Objective ratio calculated from live NSE retail share demand only. No Apply/Avoid or listing-price forecast.</p>
      </section>`
        : ""
    }

    <!-- Official Documents Strip -->
    <section class="detail-card glass-plane" id="mod-sub">
    <section class="detail-card glass-plane">
      <div class="detail-card-head">
        <h2>Official Full Offer Documents &amp; RHP Filings</h2>
        <span class="badge badge-cyan">Full Official Filings (Not Demo PDFs)</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px">
        ${(d.documents || [])
          .map(
            (doc) => `<a class="btn btn-glass btn-sm" href="${escapeHtml(doc.url)}" target="_blank" rel="noopener">📄 ${escapeHtml(doc.title)} ↗</a>`
          )
          .join("")}
        <button class="btn btn-primary btn-sm" data-nav="reader">Upload &amp; Analyze Full RHP PDF →</button>
      </div>
      <p class="muted" style="font-size:var(--fs-xs);margin:12px 0 0">
        NSE publishes full official RHPs (typically 300–500+ pages) as ZIP archives on <code>nsearchives.nseindia.com</code>. Open directly in your browser to download the full PDF, or check SEBI's Public Issues portal for direct PDF copies.
      </p>
    </section>

    ${
      d.categories?.length
        ? `
      <section class="detail-card glass-plane">
        <div class="detail-card-head">
          <h2>Live Category-Wise Subscription (NSE Consolidated)</h2>
          <span class="badge badge-emerald">${escapeHtml(d.liveUpdatedAt)}</span>
        </div>
        <div class="detail-grid-2" style="margin-bottom:0">
          <div>
            ${cats
              .map(
                (c, i) => `
              <div class="bar-row">
                <div class="bar-head">
                  <span>${escapeHtml(c.category.replace("Qualified Institutional Buyers(QIBs)", "QIB (Institutional)").replace("Non Institutional Investors(Bid amount of more than Ten Lakh Rupees)", "bNII (> ₹10 Lakh)").replace("Non Institutional Investors(Bid amount of more than Two Lakh Rupees upto Ten Lakh Rupees)", "sNII (₹2–10 Lakh)").replace("Retail Individual Investors(RIIs)", "Retail Individual (RII)"))}</span>
                  <strong class="mono">${c.times != null ? c.times.toFixed(2) + "x" : "—"}</strong>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${c.times ? Math.min(100, (c.times / maxCatTimes) * 100) : 0}%;background:${["#ea580c", "#f97316", "#f59e0b", "#059669", "#0d9488", "#dc2626"][i % 6]}"></div></div>
              </div>`
              )
              .join("")}
          </div>
          <div class="table-wrap">
            <table class="spatial-table" style="min-width:0">
              <thead><tr><th>Category</th><th>Offered</th><th>Bid For</th><th>Times</th></tr></thead>
              <tbody class="mono">
                ${cats
                  .map(
                    (c) => `<tr>
                    <td style="font-family:var(--font-body);font-size:var(--fs-xs)">${escapeHtml(c.srNo)} ${escapeHtml(c.category.split("(")[0].trim())}</td>
                    <td>${fmtNum(c.offered)}</td>
                    <td>${fmtNum(c.bid)}</td>
                    <td><strong>${c.times != null ? c.times.toFixed(2) + "x" : "—"}</strong></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </section>`
        : ""
    }

    ${
      freshPct != null || Object.keys(d.issueInfo || {}).length
        ? `
      <div class="detail-grid-2">
        ${
          freshPct != null
            ? `
          <section class="detail-card glass-plane" style="margin-bottom:0">
            <div class="detail-card-head">
              <h2>Fresh Issue vs. Offer for Sale</h2>
              <span class="badge badge-neutral">Verified Structure</span>
            </div>
            <div class="split-bar-lg">
              <div class="fresh-fill" style="width:${freshPct}%"></div>
              <div class="ofs-fill" style="width:${ofsPct}%"></div>
            </div>
            <div class="split-legend">
              <span><strong style="color:var(--emerald)">Fresh Issue:</strong> <span class="mono">${fmtCr(freshCr)} (${freshPct}%)</span></span>
              <span><strong style="color:var(--amber)">OFS:</strong> <span class="mono">${fmtCr(ofsCr)} (${ofsPct}%)</span></span>
            </div>
            ${
              lotSize && priceMax
                ? `
              <div class="slider-row" style="margin-top:20px">
                <div class="slider-label-row">
                  <span>Application Lot Calculator (Upper Band ₹${priceMax})</span>
                  <strong class="mono" id="lotCountVal">1 Lot (${lotSize} sh.)</strong>
                </div>
                <input type="range" id="lotSlider" min="1" max="15" value="1" />
              </div>
              <div class="calc-output-box">
                <div><div class="kv-k">Shares</div><div class="kv-v mono" id="calcShares">${fmtNum(lotSize)}</div></div>
                <div><div class="kv-k">Amount Blocked</div><div class="kv-v mono" id="calcAmount">${fmtRs(lotSize * priceMax)}</div></div>
                <div><div class="kv-k">Bucket</div><div class="kv-v" id="calcBucket">${lotSize * priceMax <= 200000 ? "Retail" : "NII"}</div></div>
              </div>`
                : ""
            }
          </section>`
            : ""
        }

        ${
          Object.keys(d.issueInfo || {}).length
            ? `
          <section class="detail-card glass-plane" style="margin-bottom:0">
            <div class="detail-card-head">
              <h2>Official Exchange Issue Parameters</h2>
              <span class="badge badge-indigo">From NSE API</span>
            </div>
            <div class="kv-list" style="grid-template-columns:1fr">
              ${Object.entries(d.issueInfo)
                .filter(([k]) => !["Symbol", "Issue Size"].includes(k))
                .slice(0, 7)
                .map(
                  ([k, v]) => `
                <div class="kv-item">
                  <div class="kv-k">${escapeHtml(k)}</div>
                  <div class="kv-v" style="font-size:var(--fs-sm);font-weight:500">${escapeHtml(v)}</div>
                </div>`
                )
                .join("")}
            </div>
          </section>`
            : ""
        }
      </div>`
        : ""
    }

    ${
      !en && d.isPipeline
        ? `
      <section class="detail-card glass-plane">
        <div class="detail-card-head"><h2>Upcoming SEBI DRHP Pipeline Entry</h2><span class="badge badge-amber">${escapeHtml(d.stage)}</span></div>
        <p class="secondary" style="margin:0;font-size:var(--fs-sm)">
          This company has filed draft paperwork (DRHP) with SEBI or is on the 2027 IPO watchlist. All 10 analytical modules populate automatically once final RHP disclosures and NSE bidding open.
        </p>
      </section>`
        : !en
        ? `
      <section class="detail-card glass-plane">
        <div class="detail-card-head"><h2>Instant RHP Summary for ${escapeHtml(d.name)}</h2><span class="badge badge-cyan">RHP Intelligence</span></div>
        <p class="secondary" style="margin:0 0 12px;font-size:var(--fs-sm)">
          Open the official full RHP from the links above, or jump straight to the <strong>RHP Reader</strong> to analyze uploaded filings across all 10 categories.
        </p>
        <button class="btn btn-primary btn-sm" data-nav="reader">Open RHP Reader →</button>
      </section>`
        : ""
    }
  `;

  const lotSlider = document.getElementById("lotSlider");
  lotSlider?.addEventListener("input", () => {
    const lots = Number(lotSlider.value);
    const shares = lots * lotSize;
    const amt = shares * priceMax;
    document.getElementById("lotCountVal").textContent = `${lots} Lot${lots > 1 ? "s" : ""} (${fmtNum(shares)} sh.)`;
    document.getElementById("calcShares").textContent = fmtNum(shares);
    document.getElementById("calcAmount").textContent = fmtRs(amt);
    document.getElementById("calcBucket").textContent = amt <= 200000 ? "Retail (RII)" : amt <= 1000000 ? "sNII" : "bNII";
  });

  bindSharedHandlers();
}

/* =====================================================================
   View 3: Side-by-Side Live Compare
   ===================================================================== */
function renderCompare() {
  const openOpts = state.catalog.filter((x) => x.status === "Open");
  const allChoices = openOpts.length ? openOpts : state.catalog.slice(0, 12);
  const items = state.compareData.length ? state.compareData : allChoices.slice(0, 3);

  const metrics = [
    ["Symbol", (x) => `<span class="mono">${escapeHtml(x.symbol)}</span>`],
    ["Board", (x) => escapeHtml(x.board || "—")],
    ["Price Band", (x) => `<span class="mono">${escapeHtml(x.priceRange || "TBA")}</span>`],
    ["Issue Size", (x) => `<strong class="mono">${(x.enrichment?.issueSizeCr ?? x.issueSizeCr) ? fmtCr(x.enrichment?.issueSizeCr ?? x.issueSizeCr) : "—"}</strong>`],
    ["Fresh Issue", (x) => `<span class="mono" style="color:var(--emerald)">${x.enrichment?.freshCr != null ? fmtCr(x.enrichment.freshCr) : "—"}</span>`],
    ["OFS (Exit)", (x) => `<span class="mono" style="color:var(--amber)">${x.enrichment?.ofsCr != null ? fmtCr(x.enrichment.ofsCr) : "—"}</span>`],
    ["Live Sub. (Total)", (x) => `<strong class="mono">${x.subscriptionTotal > 0 ? x.subscriptionTotal.toFixed(2) + "x" : "—"}</strong>`],
    ["Min. Lot Size", (x) => `<span class="mono">${x.enrichment?.lotSize ?? x.lotSize ?? "—"}</span>`],
    ["Listing Date", (x) => `<span class="mono">${escapeHtml(x.enrichment?.listingDate || x.listingDate || "TBA")}</span>`],
    ["FY26 Revenue", (x) => `<span class="mono">${x.enrichment?.financials?.[2] ? fmtCr(x.enrichment.financials[2].revenue) : "See RHP"}</span>`],
    ["FY26 PAT", (x) => `<span class="mono">${x.enrichment?.financials?.[2] ? fmtCr(x.enrichment.financials[2].pat) : "See RHP"}</span>`],
  ];

  root.innerHTML = `
    <div class="section-head" style="margin-top:6px">
      <div>
        <h1 class="section-title">Compare Live Open IPOs</h1>
        <p class="section-sub">Side-by-side real NSE data + RHP filing metrics. Zero scores or Apply/Avoid verdicts.</p>
      </div>
    </div>

    <section class="directory-card glass-plane">
      <div class="compare-selectors">
        ${[0, 1, 2]
          .map(
            (slot) => `
          <label>
            <span class="muted" style="font-size:var(--fs-xs);text-transform:uppercase;display:block;margin-bottom:6px">Slot 0${slot + 1}</span>
            <select class="spatial-select" data-compare-slot="${slot}">
              ${allChoices
                .map(
                  (c) => `<option value="${escapeHtml(c.symbol)}" ${state.compareSymbols[slot] === c.symbol ? "selected" : ""}>${escapeHtml(c.name)} (${escapeHtml(c.symbol)})</option>`
                )
                .join("")}
            </select>
          </label>`
          )
          .join("")}
      </div>

      <div class="scroll-hint">← Swipe table horizontally to view all columns →</div>
      <div class="table-wrap">
        <table class="spatial-table">
          <thead>
            <tr>
              <th>Metric</th>
              ${items.map((x) => `<th><button style="background:none;border:none;color:var(--text-primary);font-weight:700;cursor:pointer;padding:0;text-align:left" data-open-sym="${escapeHtml(x.symbol)}">${escapeHtml(x.name || x.symbol)} →</button></th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${metrics.map(([lbl, fn]) => `<tr><td><strong>${lbl}</strong></td>${items.map((x) => `<td>${fn(x)}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;

  root.querySelectorAll("[data-compare-slot]").forEach((sel) =>
    sel.addEventListener("change", async () => {
      state.compareSymbols[Number(sel.dataset.compareSlot)] = sel.value;
      await loadCompareData();
      renderCompare();
    })
  );

  bindSharedHandlers();
}

/* =====================================================================
   View 4: Instant User-Ready RHP Analysis Hub & Optional PDF Upload
   ===================================================================== */
function renderReader() {
  const openItems = state.catalog.filter((x) => x.status === "Open");
  const featuredItems = openItems.length ? openItems : state.catalog.filter((x) => x.hasEnrichment);
  const fallbackList = featuredItems.length
    ? featuredItems
    : [
        { symbol: "OSWALCABLE", name: "Oswal Cables Limited", board: "Mainboard", priceRange: "₹100–₹106", closeDate: "30 Dec 2026", subscriptionTotal: 5.89 },
        { symbol: "SFIL", name: "Shriram Food Industry Limited", board: "Mainboard", priceRange: "₹52–₹57", closeDate: "30 Dec 2026", subscriptionTotal: 12.51 },
        { symbol: "TRANSLINE", name: "Transline Technologies Limited", board: "Mainboard", priceRange: "₹252–₹265", closeDate: "30 Dec 2026", subscriptionTotal: 12.20 },
        { symbol: "CONCEPTIA", name: "Conceptia Technologies Limited", board: "SME", priceRange: "₹77–₹81", closeDate: "30 Dec 2026", subscriptionTotal: 965.23 },
      ];
  const activeSym = state.readerSelectedSym || fallbackList[0].symbol;
  const d = state.readerDetail && state.readerDetail.symbol === activeSym ? state.readerDetail : null;
  const en = d?.enrichment || null;

  root.innerHTML = `
    <div class="section-head" style="margin-top:6px">
      <div>
        <h1 class="section-title">Instant RHP Analysis &amp; Filings</h1>
        <p class="section-sub">Click any live IPO for an instant breakdown of its Red Herring Prospectus — Strengths, Risks, Clients, Financials, Fresh vs. OFS, and direct official download links.</p>
      </div>
      <span class="badge badge-emerald">Direct Analysis Ready</span>
    </div>

    <div class="reader-layout">
      <aside class="reader-sidebar glass-plane">
        <div>
          <div class="muted" style="font-size:var(--fs-xs);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px">${openItems.length ? "Live Open IPO Filings" : "Recent IPO Filings (10-Module Analysis)"}</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${fallbackList
              .map(
                (ipo) => `
              <button class="pdf-list-btn ${!state.localPdfUrl && activeSym === ipo.symbol ? "active" : ""}" data-reader-sym="${escapeHtml(ipo.symbol)}" style="${!state.localPdfUrl && activeSym === ipo.symbol ? "background:var(--brand-soft);border-color:var(--brand)" : ""}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <strong style="font-size:var(--fs-sm)">${escapeHtml(ipo.name)}</strong>
                  <span class="mono" style="font-size:var(--fs-xs);font-weight:700;color:var(--emerald)">${ipo.subscriptionTotal > 0 ? ipo.subscriptionTotal.toFixed(1) + "x" : ""}</span>
                </div>
                <div class="muted mono" style="font-size:var(--fs-xs);margin-top:3px">${ipo.board} · ${escapeHtml(ipo.priceRange)} · Close ${escapeHtml(ipo.closeDate)}</div>
              </button>`
              )
              .join("")}
          </div>
        </div>

        <label class="dropzone" id="pdfDropzone" style="margin-top:4px">
          <input type="file" id="localPdfInput" accept="application/pdf" hidden />
          <div style="font-weight:700;font-size:var(--fs-sm);margin-bottom:3px">Analyze Any Other RHP PDF</div>
          <div class="muted" style="font-size:var(--fs-xs)">Upload a PDF to preview &amp; summarize instantly</div>
        </label>

        ${
          state.localPdfUrl
            ? `
          <button class="btn btn-primary btn-sm" id="runAiAnalyzeBtn" ${state.aiBusy ? "disabled" : ""}>
            ${state.aiBusy ? "Summarizing Filing…" : "Generate Instant Summary"}
          </button>
          <button class="btn btn-glass btn-sm" id="clearLocalPdfBtn">← Back to Live Analyses</button>`
            : ""
        }

        <a class="pdf-list-btn" href="https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=11" target="_blank" rel="noopener" style="display:block;text-decoration:none;border-color:rgba(124,59,94,0.35)">
          <div style="font-weight:700;font-size:var(--fs-sm);color:var(--orchid)">SEBI Official RHP Archive ↗</div>
          <div class="muted" style="font-size:var(--fs-xs);margin-top:2px">Browse all official public issue filings</div>
        </a>
      </aside>

      <section class="reader-stage glass-plane" style="padding:24px;overflow-y:auto">
        ${
          state.localPdfUrl
            ? `
          <div class="detail-card-head" style="margin-bottom:12px">
            <div>
              <span class="badge badge-cyan">Uploaded Filing</span>
              <h2 style="margin-top:4px">${escapeHtml(state.localPdfName)}</h2>
            </div>
            <a class="btn btn-primary btn-sm" href="${state.localPdfUrl}" target="_blank" rel="noopener">Full Screen ↗</a>
          </div>
          ${state.aiError ? `<div class="bullet-card con" style="margin-bottom:12px">${escapeHtml(state.aiError)}</div>` : ""}
          ${
            state.aiAnalysis
              ? `<div class="bullet-card pro" style="margin-bottom:14px">
                  <div class="bullet-head"><span>Structured RHP Breakdown</span><span class="badge badge-emerald">Instant Extract</span></div>
                  <p class="bullet-body" style="margin:6px 0">${escapeHtml(state.aiAnalysis.companySummary || "")}</p>
                  <p class="bullet-body" style="margin:4px 0"><strong>Fresh vs OFS:</strong> ${escapeHtml(state.aiAnalysis.freshVsOfs || "See PDF")}</p>
                  <p class="bullet-body" style="margin:4px 0"><strong>Strengths:</strong> ${(state.aiAnalysis.disclosedStrengths || []).map(escapeHtml).join(" · ")}</p>
                  <p class="bullet-body" style="margin:4px 0"><strong>Risks:</strong> ${(state.aiAnalysis.disclosedRisks || []).map(escapeHtml).join(" · ")}</p>
                </div>`
              : ""
          }
          <iframe class="reader-frame" src="${state.localPdfUrl}" title="${escapeHtml(state.localPdfName)}" style="min-height:540px;border-radius:14px;border:1px solid var(--divider)"></iframe>`
            : !d
            ? `<div style="padding:48px;text-align:center"><span class="badge badge-emerald">Loading RHP Analysis…</span></div>`
            : `
          <div class="detail-card-head">
            <div>
              <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:6px">
                <span class="badge badge-emerald">${escapeHtml(d.status)} · ${d.subscriptionTotal > 0 ? d.subscriptionTotal.toFixed(2) + "x Sub." : ""}</span>
                <span class="badge badge-indigo">${escapeHtml(d.board)} · ${escapeHtml(d.exchange)}</span>
                ${en?.incorporated && en.incorporated !== "N/A (see RHP)" ? `<span class="badge badge-amber">Inc. ${escapeHtml(en.incorporated)}</span>` : ""}
              </div>
              <h2 style="font-size:var(--fs-lg);margin:0">${escapeHtml(d.name)}</h2>
              <div class="muted" style="font-size:var(--fs-sm);margin-top:3px">${escapeHtml(d.sector || "")} · Price Band <strong class="mono">${escapeHtml(d.priceRange || "TBA")}</strong></div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <a class="btn btn-primary btn-sm" href="${escapeHtml(d.officialRhpUrl)}" target="_blank" rel="noopener">Full Official RHP ↗</a>
              <button class="btn btn-glass btn-sm" data-open-sym="${escapeHtml(d.symbol)}">Full Bid Book →</button>
            </div>
          </div>

          ${
            en
              ? `
            <p class="secondary" style="font-size:var(--fs-sm);margin:0 0 16px">${escapeHtml(en.businessSummary)}</p>
            <div class="kv-list" style="margin:0 0 18px;grid-template-columns:repeat(3,minmax(0,1fr))">
              <div class="kv-item"><div class="kv-k">Issue Size</div><div class="kv-v mono">${fmtCr(en.issueSizeCr)}</div></div>
              <div class="kv-item"><div class="kv-k">Fresh Issue</div><div class="kv-v mono" style="color:var(--emerald)">${fmtCr(en.freshCr)}</div></div>
              <div class="kv-item"><div class="kv-k">Offer for Sale</div><div class="kv-v mono" style="color:var(--amber)">${fmtCr(en.ofsCr)}</div></div>
            </div>

            <div class="detail-grid-2" style="margin-bottom:16px">
              <div>
                <h3 style="margin:0 0 10px;font-size:0.95rem;color:var(--emerald)">Key Strengths (From RHP)</h3>
                ${en.strengths.map((s) => `<div class="bullet-card pro"><div class="bullet-head"><span>${escapeHtml(s.title)}</span></div><div class="bullet-body">${escapeHtml(s.detail)}</div></div>`).join("")}
              </div>
              <div>
                <h3 style="margin:0 0 10px;font-size:0.95rem;color:var(--rose)">Key Risk Factors (From RHP)</h3>
                ${en.risks.map((r) => `<div class="bullet-card con"><div class="bullet-head"><span>${escapeHtml(r.title)}</span></div><div class="bullet-body">${escapeHtml(r.detail)}</div></div>`).join("")}
              </div>
            </div>

            <div style="margin-bottom:16px">
              <h3 style="margin:0 0 8px;font-size:var(--fs-sm)">Key Clients &amp; Financial Snapshot</h3>
              <div class="chip-wrap" style="margin-bottom:14px">
                ${(en.clients?.named || []).map((cl) => `<span class="client-chip">${escapeHtml(cl)}</span>`).join("")}
              </div>
              ${buildFinancialChart(en.financials)}
            </div>`
              : `<p class="secondary">Open the full official filing documents below or upload the downloaded PDF to generate an instant structured summary.</p>`
          }

          <div style="margin-top:12px;padding-top:14px;border-top:1px solid var(--divider)">
            <div class="muted" style="font-size:var(--fs-xs);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px">Official Download Links (${escapeHtml(d.symbol)})</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              ${(d.documents || []).map((doc) => `<a class="btn btn-glass btn-sm" href="${escapeHtml(doc.url)}" target="_blank" rel="noopener">📄 ${escapeHtml(doc.title)} ↗</a>`).join("")}
            </div>
          </div>`
        }
      </section>
    </div>
  `;

  root.querySelectorAll("[data-reader-sym]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.localPdfUrl = null;
      state.localPdfName = null;
      state.readerSelectedSym = btn.dataset.readerSym;
      state.readerDetail = null;
      renderReader();
      try {
        const res = await fetch(`/api/ipo/${encodeURIComponent(state.readerSelectedSym)}`);
        state.readerDetail = await res.json();
      } catch {
        state.readerDetail = null;
      }
      renderReader();
    })
  );

  document.getElementById("clearLocalPdfBtn")?.addEventListener("click", () => {
    if (state.localPdfUrl) URL.revokeObjectURL(state.localPdfUrl);
    state.localPdfUrl = null;
    state.localPdfName = null;
    renderReader();
  });

  const fileInput = document.getElementById("localPdfInput");
  const dropzone = document.getElementById("pdfDropzone");
  const handleFile = (file) => {
    if (!file || file.type !== "application/pdf") return;
    if (state.localPdfUrl) URL.revokeObjectURL(state.localPdfUrl);
    state.localPdfUrl = URL.createObjectURL(file);
    state.localPdfName = file.name;
    state.localPdfFile = file;
    state.aiAnalysis = null;
    state.aiError = null;
    renderReader();
  };
  fileInput?.addEventListener("change", (e) => handleFile(e.target.files?.[0]));
  dropzone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
  dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    handleFile(e.dataTransfer?.files?.[0]);
  });

  document.getElementById("runAiAnalyzeBtn")?.addEventListener("click", async () => {
    if (!state.localPdfFile) return;
    state.aiBusy = true;
    state.aiError = null;
    renderReader();
    try {
      const slice = await state.localPdfFile.slice(0, 1_200_000).text();
      const cleaned = slice.replace(/[^\x20-\x7E\n]/g, " ").replace(/\s{2,}/g, " ").slice(0, 26000);
      const res = await fetch("/api/analyze-rhp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleaned, fileName: state.localPdfName }),
      });
      const json = await res.json();
      if (!res.ok) state.aiError = json.message || json.error || "Unable to summarize PDF.";
      else state.aiAnalysis = json.analysis;
    } catch (err) {
      state.aiError = err.message;
    } finally {
      state.aiBusy = false;
      renderReader();
    }
  });

  bindSharedHandlers();
}

/* =====================================================================
   View 5: Compliance & Live Architecture
   ===================================================================== */
function renderCompliance() {
  root.innerHTML = `
    <div class="section-head" style="margin-top:6px">
      <div>
        <h1 class="section-title">SEBI-Aware Compliance &amp; Live Data Architecture</h1>
        <p class="section-sub">How ArthaLens runs live without GMP, price-target predictions, or unregistered advice.</p>
      </div>
      <span class="badge badge-emerald">NSE Live + SEBI Pipeline</span>
    </div>

    <div class="compliance-grid">
      <section class="detail-card glass-plane" style="margin-bottom:0">
        <div class="detail-card-head"><h2 style="color:var(--emerald)">Live Data Sources Connected</h2><span class="badge badge-emerald">Active</span></div>
        <div class="bullet-card pro"><div class="bullet-head"><span>NSE Live Current Issues API</span></div><div class="bullet-body">Streams Open IPOs (Oswal Cables, Shriram Food, Transline, Conceptia) with live NSE+BSE consolidated bid books.</div></div>
        <div class="bullet-card pro"><div class="bullet-head"><span>NSE Past Public Issues Archive</span></div><div class="bullet-body">Searches across 1,500+ historical Indian IPOs directly on the backend.</div></div>
        <div class="bullet-card pro"><div class="bullet-head"><span>SEBI DRHP Pipeline &amp; Official Full RHP Links</span></div><div class="bullet-body">Tracks newly filed draft prospectuses and links straight to full official filings instead of placeholder PDFs.</div></div>
      </section>

      <section class="detail-card glass-plane" style="margin-bottom:0">
        <div class="detail-card-head"><h2 style="color:var(--rose)">Intentionally Excluded</h2><span class="badge badge-rose">SEBI-Safe</span></div>
        <div class="bullet-card con"><div class="bullet-head"><span>Zero GMP &amp; Unofficial Estimates</span></div><div class="bullet-body">No grey-market premiums, Kostak, or "+X% Exp. gain" labels.</div></div>
        <div class="bullet-card con"><div class="bullet-head"><span>Zero Apply / Avoid Calls</span></div><div class="bullet-body">Factual filing summaries only — leaving every investment choice to the investor.</div></div>
        <div class="bullet-card con"><div class="bullet-head"><span>API Keys Never Exposed</span></div><div class="bullet-body">Gemini &amp; custom feed keys live strictly in server-side <code>.env</code>.</div></div>
      </section>
    </div>
  `;
  bindSharedHandlers();
}

/* =====================================================================
   Router & Shared UI Controls
   ===================================================================== */
function render() {
  applyThemeAndLang();
  document.querySelectorAll(".nav-pill").forEach((pill) => {
    if (pill.dataset.quickStatus) {
      pill.classList.toggle("active", state.view === "discover" && state.statusFilter === pill.dataset.quickStatus);
    } else {
      const isAll = pill.dataset.nav === "discover" && (state.view === "detail" || (state.view === "discover" && state.statusFilter === "All"));
      pill.classList.toggle("active", isAll || (pill.dataset.nav !== "discover" && pill.dataset.nav === state.view));
    }
  });

  if (state.view === "discover") renderDiscover();
  else if (state.view === "detail") renderDetail();
  else if (state.view === "compare") renderCompare();
  else if (state.view === "reader") renderReader();
  else if (state.view === "compliance") renderCompliance();

  attachSpatialTilt();
}

async function navigate(view, symbol) {
  state.view = view;
  if (view === "discover") {
    state.statusFilter = "All";
    await loadCatalog();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
  const url = new URL(window.location.href);
  url.search = "";
  if (view === "detail" && symbol) {
    state.selectedSymbol = symbol;
    url.searchParams.set("ipo", symbol);
    window.history.replaceState({}, "", url.toString());
    await loadDetail(symbol);
    document.title = `${state.activeDetail?.name || symbol} IPO Subscription & RHP — ArthaLens Live`;
    return;
  }
  if (view !== "discover") url.searchParams.set("view", view);
  window.history.replaceState({}, "", url.toString());
  document.title = "ArthaLens Live — Real-Time Spatial IPO Research & Official RHP Hub";
  if (view === "compare") {
    await loadCompareData();
  }
  if (view === "reader" && !state.localPdfUrl) {
    const firstSym = state.readerSelectedSym || state.catalog.find((x) => x.status === "Open")?.symbol || "OSWALCABLE";
    state.readerSelectedSym = firstSym;
    fetch(`/api/ipo/${encodeURIComponent(firstSym)}`)
      .then((r) => r.json())
      .then((det) => {
        state.readerDetail = det;
        if (state.view === "reader") renderReader();
      })
      .catch(() => {});
  }
  render();
}

function bindSharedHandlers() {
  root.querySelectorAll("[data-open-sym]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      navigate("detail", el.dataset.openSym);
    });
  });
  root.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => navigate(el.dataset.nav));
  });
}

function attachSpatialTilt() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll("[data-tilt]").forEach((card) => {
    const strength = card.dataset.tilt === "subtle" ? 2.2 : 4;
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(1100px) rotateX(${(-y * strength).toFixed(2)}deg) rotateY(${(x * strength).toFixed(2)}deg)`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "perspective(1100px) rotateX(0deg) rotateY(0deg)";
    });
  });
}

/* Header Tab Bar + Global Events */
document.querySelectorAll("[data-quick-status]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    state.statusFilter = btn.dataset.quickStatus;
    state.view = "discover";
    await loadCatalog();
    render();
    document.getElementById("ipoDirectory")?.scrollIntoView({ behavior: "smooth" });
  });
});

document.querySelectorAll(".topbar [data-nav], .footer-shell [data-nav]").forEach((el) => {
  el.addEventListener("click", () => navigate(el.dataset.nav));
});

document.getElementById("themeToggleBtn").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyThemeAndLang();
});

document.getElementById("forceSyncBtn").addEventListener("click", async () => {
  const btn = document.getElementById("forceSyncBtn");
  btn.textContent = "Syncing…";
  await fetch("/api/sync", { method: "POST" });
  await loadCatalog();
  btn.textContent = "↻ Sync Live";
  if (state.view === "discover") renderDiscover();
  if (state.view === "detail" && state.selectedSymbol) await loadDetail(state.selectedSymbol);
});

/* Standard Search Modal (No Ctrl+K shortcut!) */
const searchModal = document.getElementById("searchModal");
const searchInput = document.getElementById("globalSearchInput");
const searchResults = document.getElementById("globalSearchResults");

async function runModalSearch(query) {
  searchResults.innerHTML = `<div class="muted" style="padding:18px;text-align:center">Searching live NSE archive…</div>`;
  try {
    const res = await fetch(`/api/ipos?status=All&q=${encodeURIComponent(query)}&limit=40`);
    const data = await res.json();
    const hits = data.items || [];
    searchResults.innerHTML =
      hits
        .map(
          (ipo) => `
        <button class="search-item" data-pick-sym="${escapeHtml(ipo.symbol)}">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="mono-avatar" style="width:34px;height:34px;border-radius:5px;font-size:var(--fs-xs);background:${getGrad(ipo.symbol)}">${getInitials(ipo.name)}</div>
            <div>
              <div style="font-weight:700;font-size:var(--fs-sm)">${escapeHtml(ipo.name)}</div>
              <div class="muted" style="font-size:var(--fs-xs)"><span class="mono">${escapeHtml(ipo.symbol)}</span> · ${ipo.board} · ${escapeHtml(ipo.dateRange)}</div>
            </div>
          </div>
          <span class="badge ${statusBadgeClass(ipo.status)}">${ipo.status}</span>
        </button>`
        )
        .join("") || `<div class="muted" style="padding:22px;text-align:center">No matches found for "${escapeHtml(query)}".</div>`;

    searchResults.querySelectorAll("[data-pick-sym]").forEach((btn) =>
      btn.addEventListener("click", () => {
        searchModal.hidden = true;
        navigate("detail", btn.dataset.pickSym);
      })
    );
  } catch (err) {
    searchResults.innerHTML = `<div class="muted" style="padding:18px;text-align:center">Search error: ${escapeHtml(err.message)}</div>`;
  }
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
  if (e.key === "Enter") {
    e.preventDefault();
    runModalSearch(searchInput.value);
  }
});
let debounceTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => runModalSearch(searchInput.value), 240);
});
searchModal.addEventListener("click", (e) => {
  if (e.target === searchModal) searchModal.hidden = true;
});

/* Boot Live App (supports direct shareable URLs like ?ipo=OSWALCABLE) */
(async function boot() {
  applyThemeAndLang();
  root.innerHTML = `<section class="detail-hero glass-plane" style="text-align:center;padding:60px"><span class="badge badge-emerald">Connecting to Live NSE India…</span><h2 style="margin:14px 0 0;font-family:var(--font-display)">Loading real-time IPO feed</h2></section>`;
  await loadCatalog();
  const params = new URLSearchParams(window.location.search);
  const deepIpo = params.get("ipo");
  const deepView = params.get("view");
  if (deepIpo) {
    state.view = "detail";
    state.selectedSymbol = deepIpo.toUpperCase();
    await loadDetail(state.selectedSymbol);
    document.title = `${state.activeDetail?.name || deepIpo} IPO Subscription & RHP — ArthaLens Live`;
  } else if (["compare", "reader", "compliance"].includes(deepView)) {
    state.view = deepView;
    if (deepView === "compare") await loadCompareData();
    if (deepView === "reader") {
      const firstSym = state.catalog.find((x) => x.status === "Open")?.symbol || "OSWALCABLE";
      state.readerSelectedSym = firstSym;
      state.readerDetail = await fetch(`/api/ipo/${encodeURIComponent(firstSym)}`).then((r) => r.json()).catch(() => null);
    }
    render();
  } else {
    render();
  }
  // Auto-refresh live open IPO data every 90 seconds
  setInterval(async () => {
    await loadCatalog();
    if (state.view === "discover") renderDiscover();
  }, 90000);

  // Register lightweight PWA Service Worker (Play Store TWA ready)
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
