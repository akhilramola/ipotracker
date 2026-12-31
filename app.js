/* =====================================================================
   ArthaLens — Live IPO Research & Interactive RHP Platform (v9)
   Real Company Logos · Zero Module Numbering · Dynamic Sticky Scroll-Spy
   Interactive Charts, Lot & P/E Calculators · FAQ Accordion · Zero GMP
   ===================================================================== */

const ICONS = {
  arrowRight: `<path d="M5 12H19M13 6L19 12L13 18"/>`,
  arrowLeft: `<path d="M19 12H5M11 6L5 12L11 18"/>`,
  chevronLeft: `<path d="M15 6L9 12L15 18"/>`,
  chevronRight: `<path d="M9 6L15 12L9 18"/>`,
  external: `<path d="M14 5H19V10M19 5L10 14M19 14V19H5V5H10"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="M20 20L16.5 16.5"/>`,
  file: `<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>`,
  upload: `<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>`,
  chevron: `<path d="M6 9l6 6 6-6"/>`,
  share: `<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>`,
  trending: `<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>`,
  shield: `<path d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4z"/>`,
  layers: `<path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>`,
  scale: `<path d="M12 3v18M5 8h14M6 8l-3 7h6l-3-7zM18 8l-3 7h6l-3-7z"/>`,
  users: `<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c2.5.4 5 2 5 5"/>`,
  alert: `<path d="M12 9v4M12 17h.01M10.3 3.9L2.2 18a2 2 0 001.7 3h16.2a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>`,
  pie: `<path d="M21 12A9 9 0 1112 3v9z"/><path d="M15 3.6A9 9 0 0120.4 9H15z"/>`,
  barChart: `<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>`,
  activity: `<path d="M3 12h4l3-8 4 16 3-8h4"/>`,
  checkCircle: `<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>`,
};

const icon = (name, inline = true) =>
  `<svg class="${inline ? "icon-inline" : "icon"}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;

const state = {
  view: "discover",
  selectedSymbol: "OSWALCABLE",
  theme: localStorage.getItem("arthalens-theme-v9") || "light",
  statusFilter: "All",
  boardFilter: "All",
  searchQuery: "",
  catalog: [],
  counts: { open: 0, upcoming: 0, pastTotal: 0 },
  nseStatus: "pending",
  lastSynced: null,
  activeDetail: null,
  detailLoading: false,
  compareSymbols: ["OSWALCABLE", "CARLINDIA", "SFIL"],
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

const ENRICHED_CHOICES = [
  { symbol: "OSWALCABLE", name: "Oswal Cables Limited", meta: "Closed · 5.89x · List 4 Jan" },
  { symbol: "CARLINDIA", name: "Carlsberg India Limited", meta: "Listed · 64.76x · List 24 Dec" },
  { symbol: "SFIL", name: "Shriram Food Industry Limited", meta: "Closed · 12.51x · List 4 Jan" },
  { symbol: "TRANSLINE", name: "Transline Technologies Limited", meta: "Closed · 12.20x · List 4 Jan" },
  { symbol: "CONCEPTIA", name: "Conceptia Technologies Limited", meta: "SME · 965.23x · List 4 Jan" },
];

const root = document.getElementById("appRoot");
let scrollSpyCleanup = null;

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

function initialsOf(name = "") {
  const words = String(name).replace(/Limited|Ltd\.?|Technologies|Industries|India/gi, "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(words[0] || name || "IP").slice(0, 2).toUpperCase();
}

function companyLogo(ipo, sizeClass = "") {
  const sym = ipo?.symbol || "";
  const name = ipo?.name || sym;
  const url = ipo?.logoUrl || "";
  const bg = ipo?.brandColor || "#ea580c";
  const ini = esc(initialsOf(name));
  if (!url) {
    return `<span class="co-logo ${sizeClass} is-fallback" aria-hidden="true"><span class="co-logo-fallback" style="background:${esc(bg)}">${ini}</span></span>`;
  }
  return `<span class="co-logo ${sizeClass}" aria-hidden="true"><img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="if(this.naturalWidth<=16){this.parentElement.classList.add('is-fallback');}" onerror="this.parentElement.classList.add('is-fallback');" /><span class="co-logo-fallback" style="background:${esc(bg)}">${ini}</span></span>`;
}

function statusChip(item) {
  if (item.status === "Open") return `<span class="chip chip-active">Open</span>`;
  if (item.status === "Upcoming") return `<span class="chip chip-warn">Upcoming</span>`;
  if (item.stageLabel === "Allotment / Listing Soon") return `<span class="chip chip-accent">Allotment Soon</span>`;
  return `<span class="chip">Listed</span>`;
}

function showToast(msg) {
  const host = document.getElementById("toastRoot");
  if (!host) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => { el.remove(); }, 2400);
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
  localStorage.setItem("arthalens-theme-v9", state.theme);
}

function syncTopbarHeight() {
  const tb = document.getElementById("topbarShell");
  if (!tb) return;
  const h = Math.ceil(tb.getBoundingClientRect().height);
  document.documentElement.style.setProperty("--topbar-h", `${h}px`);
}

function updateFooterStatus() {
  const txt = document.getElementById("ribbonText");
  const dot = document.getElementById("syncDot");
  if (!txt) return;
  if (state.nseStatus === "live") {
    const t = state.lastSynced ? new Date(state.lastSynced).toLocaleTimeString("en-IN") : "now";
    txt.textContent = `NSE live connected · Open ${state.counts.open} · Upcoming ${state.counts.upcoming} · Archive ${state.counts.pastTotal.toLocaleString("en-IN")} · Synced ${t}`;
    if (dot) dot.className = "status-dot pulse";
  } else {
    txt.textContent = "Checking NSE live feed...";
    if (dot) dot.className = "status-dot orange";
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
   Interactive SVG Financial Chart with Hover/Tap Tooltips
   ===================================================================== */
function buildFinancialChart(rows) {
  if (!rows || !rows.length) return "";
  const maxVal = Math.max(...rows.map((r) => Math.max(r.revenue || 0, Math.abs(r.pat || 0))), 1) * 1.18;
  const w = 540, h = 232, padL = 54, padR = 16, padT = 18, padB = 34;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const groupW = plotW / rows.length, barW = 28, gap = 8;

  const grid = [0, 0.5, 1]
    .map((f) => {
      const y = padT + plotH * (1 - f);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.10" stroke-dasharray="${f === 0 ? "0" : "4 4"}"/>
              <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11.5" fill="currentColor" fill-opacity="0.58">${Math.round(maxVal * f)}</text>`;
    })
    .join("");

  const bars = rows
    .map((r, i) => {
      const cx = padL + groupW * i + groupW / 2;
      const sx = cx - (barW * 2 + gap) / 2;
      const rH = Math.max(4, ((r.revenue || 0) / maxVal) * plotH);
      const pH = Math.max(4, (Math.max(0, r.pat || 0) / maxVal) * plotH);
      const payload = esc(JSON.stringify({ period: r.period, revenue: r.revenue, pat: r.pat, ebitda: r.ebitda, margin: r.margin }));
      return `
        <g class="chart-group" data-chart-info="${payload}">
          <rect class="chart-bar" x="${sx}" y="${padT + plotH - rH}" width="${barW}" height="${rH}" rx="5" fill="var(--accent)"/>
          <rect class="chart-bar" x="${sx + barW + gap}" y="${padT + plotH - pH}" width="${barW}" height="${pH}" rx="5" fill="${(r.pat || 0) < 0 ? "var(--negative)" : "var(--positive)"}"/>
          <text x="${cx}" y="${h - 10}" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor" fill-opacity="0.72">${esc(r.period)}</text>
        </g>`;
    })
    .join("");

  return `
    <div class="chart-wrap">
      <div class="chart-tip" id="finChartTip"></div>
      <svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue and PAT chart in Rs Crores">${grid}${bars}</svg>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:8px;flex-wrap:wrap">
        <div style="display:flex;gap:16px">
          <span class="t-caption"><span style="display:inline-block;width:9px;height:9px;background:var(--accent);border-radius:3px;margin-right:6px"></span>Revenue (₹ Cr)</span>
          <span class="t-caption"><span style="display:inline-block;width:9px;height:9px;background:var(--positive);border-radius:3px;margin-right:6px"></span>PAT (₹ Cr)</span>
        </div>
        <span class="t-caption">Hover or tap bars for details</span>
      </div>
    </div>
  `;
}

function bindChartTooltips() {
  const tip = document.getElementById("finChartTip");
  if (!tip) return;
  root.querySelectorAll("[data-chart-info]").forEach((g) => {
    const show = () => {
      try {
        const d = JSON.parse(g.getAttribute("data-chart-info"));
        tip.innerHTML = `<div class="strong" style="margin-bottom:4px;color:var(--accent-text)">${esc(d.period)}</div>
          <div>Revenue: <strong class="num">₹${d.revenue} Cr</strong></div>
          ${d.ebitda != null ? `<div>EBITDA: <strong class="num">₹${d.ebitda} Cr</strong></div>` : ""}
          <div>PAT: <strong class="num" style="color:${d.pat < 0 ? "var(--negative)" : "var(--positive)"}">₹${d.pat} Cr</strong></div>
          <div>Margin: <strong class="num">${esc(d.margin)}</strong></div>`;
        tip.classList.add("visible");
      } catch {}
    };
    g.addEventListener("mouseenter", show);
    g.addEventListener("click", show);
    g.addEventListener("mouseleave", () => tip.classList.remove("visible"));
  });
}

/* =====================================================================
   View 1: Discover (Vibrant Orange & White + Logos + Interactive KPIs)
   ===================================================================== */
function renderDiscover() {
  if (scrollSpyCleanup) { scrollSpyCleanup(); scrollSpyCleanup = null; }
  const openItems = state.catalog.filter((x) => x.status === "Open");
  const recentEnriched = state.catalog.filter((x) => x.status === "Closed" && x.hasEnrichment);
  const deckItems = openItems.length ? openItems.slice(0, 4) : recentEnriched.slice(0, 4);
  const awaitingCount = state.catalog.filter((x) => x.stageLabel === "Allotment / Listing Soon").length || 4;
  const deckTitle = openItems.length ? "Open for bidding" : "Recently closed · Analyzed";

  const rowsHtml = state.catalog
    .map((ipo) => {
      const subText =
        ipo.subscriptionTotal > 0
          ? `<span class="num strong ${ipo.subscriptionTotal >= 10 ? "c-pos" : ""}">${ipo.subscriptionTotal.toFixed(2)}x</span><div class="t-caption">${ipo.status === "Open" ? "Live" : "Final"}</div>`
          : ipo.status === "Upcoming"
          ? `<span class="t-caption">${esc(ipo.stage || "DRHP Filed")}</span>`
          : `<span class="t-caption">Closed</span>`;

      return `
        <tr data-open-sym="${esc(ipo.symbol)}">
          <td>
            <div class="company-cell">
              ${companyLogo(ipo)}
              <div>
                <div class="row-title">${esc(ipo.name)}</div>
                <div class="row-meta">
                  <span class="t-caption num">${esc(ipo.symbol)}</span>
                  <span class="chip">${esc(ipo.board)}</span>
                  ${ipo.hasEnrichment ? `<span class="chip chip-accent">Full RHP</span>` : ""}
                </div>
              </div>
            </div>
          </td>
          <td>
            ${statusChip(ipo)}
            <div class="t-caption num" style="margin-top:4px">${esc(ipo.dateRange)}</div>
          </td>
          <td class="num strong">${esc(ipo.listingDate || "TBA")}</td>
          <td class="num">${esc(ipo.priceRange)}</td>
          <td class="num">${ipo.issueSizeCr ? fmtCr(ipo.issueSizeCr) : esc(ipo.issueSizeNote || "—")}</td>
          <td>${subText}</td>
          <td style="text-align:right">
            <span class="btn-outline btn-compact" style="min-height:32px;padding:0 10px">View ${icon("arrowRight")}</span>
          </td>
        </tr>`;
    })
    .join("");

  root.innerHTML = `
    <section class="surface-card hero-card">
      <div class="hero-grid">
        <div class="hero-copy">
          <span class="live-pill"><span class="status-dot pulse"></span> Live NSE &amp; SEBI Filings · Zero GMP</span>
          <h1 class="t-title">Smart IPO research built on real RHP facts.</h1>
          <p class="t-body muted">Explore verified subscription numbers, tentative listing dates, company financials, peer multiples, and risks across Mainboard and SME IPOs — cleanly organized with zero grey-market noise.</p>
          <div class="hero-actions">
            <a class="btn-solid" href="#ipoDirectory">Explore IPO Directory ${icon("arrowRight")}</a>
            <button class="btn-outline" data-nav="reader">${icon("file")} Instant RHP Reader</button>
          </div>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h2 class="t-headline">${deckTitle}</h2>
            <span class="chip chip-accent">${openItems.length ? "Live Bids" : "Final Sub."}</span>
          </div>
          <div class="snapshot-list">
            ${
              deckItems.length
                ? deckItems
                    .map(
                      (ipo) => `
                  <button class="snapshot-row" data-open-sym="${esc(ipo.symbol)}">
                    <div class="snapshot-lead">
                      ${companyLogo(ipo)}
                      <div class="snapshot-left">
                        <span class="t-body strong">${esc(ipo.name)}</span>
                        <span class="t-caption num">${esc(ipo.board)} · ${esc(ipo.priceRange)} · List ${esc(ipo.listingDate || "TBA")}</span>
                      </div>
                    </div>
                    <div class="snapshot-right">
                      <div class="t-headline num ${ipo.subscriptionTotal >= 10 ? "c-pos" : "c-accent"}">${ipo.subscriptionTotal > 0 ? ipo.subscriptionTotal.toFixed(2) + "x" : "—"}</div>
                      <div class="t-caption">${ipo.status === "Open" ? "Live" : "Final"}</div>
                    </div>
                  </button>`
                    )
                    .join("")
                : `<div class="surface-card"><p class="t-caption">No IPOs open for bidding today. Explore Upcoming or Closed below.</p></div>`
            }
          </div>
        </div>
      </div>
    </section>

    <section class="kpi-strip" aria-label="Quick IPO Status Counters">
      <button class="kpi-card ${state.counts.open > 0 ? "is-accent" : ""}" data-kpi-status="Open">
        <span class="t-caption">Open Today</span>
        <span class="kpi-num num ${state.counts.open > 0 ? "c-pos" : ""}">${state.counts.open}</span>
        <span class="t-caption">Live NSE bidding</span>
      </button>
      <button class="kpi-card" data-kpi-status="Upcoming">
        <span class="t-caption">Upcoming DRHP</span>
        <span class="kpi-num num c-accent">${state.counts.upcoming}</span>
        <span class="t-caption">SEBI filing pipeline</span>
      </button>
      <button class="kpi-card" data-kpi-status="Closed">
        <span class="t-caption">Allotment / Listing Soon</span>
        <span class="kpi-num num">${awaitingCount}</span>
        <span class="t-caption">Listing window 4 Jan</span>
      </button>
      <button class="kpi-card" data-kpi-status="Closed">
        <span class="t-caption">Listed Archive</span>
        <span class="kpi-num num">${state.counts.pastTotal.toLocaleString("en-IN")}</span>
        <span class="t-caption">Searchable NSE history</span>
      </button>
    </section>

    <section class="section-block" id="ipoDirectory">
      <div class="section-header">
        <div>
          <h2 class="t-headline">IPO Directory</h2>
          <p class="t-caption">Showing ${state.catalog.length} records · Click any company for interactive RHP analysis</p>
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

      <div class="table-wrap desktop-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Status &amp; Dates</th>
              <th>Listing Date</th>
              <th>Price Band</th>
              <th>Issue Size</th>
              <th>Subscription</th>
              <th style="text-align:right">Analysis</th>
            </tr>
          </thead>
          <tbody>
            ${
              rowsHtml ||
              `<tr><td colspan="7" style="text-align:center;padding:36px" class="muted">${
                state.statusFilter === "Open"
                  ? "No IPOs are open for bidding on NSE today. Switch to Upcoming or Closed to review filings."
                  : "No matching IPOs found."
              }</td></tr>`
            }
          </tbody>
        </table>
      </div>

      <div class="mobile-ipo-list" aria-label="IPO Mobile Cards">
        ${
          state.catalog.length
            ? state.catalog
                .map(
                  (ipo) => `
                <button class="mobile-ipo-card" data-open-sym="${esc(ipo.symbol)}">
                  <div class="m-card-top">
                    <div class="snapshot-lead">
                      ${companyLogo(ipo)}
                      <div class="snapshot-left">
                        <span class="t-body strong">${esc(ipo.name)}</span>
                        <span class="t-caption num">${esc(ipo.symbol)} · ${esc(ipo.board)}</span>
                      </div>
                    </div>
                    ${statusChip(ipo)}
                  </div>
                  <div class="m-card-meta">
                    <div class="m-meta-item">
                      <span class="t-caption">Listing</span>
                      <span class="t-caption strong num" style="color:var(--text-primary)">${esc(ipo.listingDate || "TBA")}</span>
                    </div>
                    <div class="m-meta-item">
                      <span class="t-caption">Price Band</span>
                      <span class="t-caption strong num" style="color:var(--text-primary)">${esc(ipo.priceRange)}</span>
                    </div>
                    <div class="m-meta-item" style="text-align:right">
                      <span class="t-caption">${ipo.status === "Open" ? "Live Sub." : "Final Sub."}</span>
                      <span class="t-caption strong num ${ipo.subscriptionTotal >= 10 ? "c-pos" : "c-accent"}">${ipo.subscriptionTotal > 0 ? ipo.subscriptionTotal.toFixed(2) + "x" : ipo.status === "Upcoming" ? "DRHP" : "—"}</span>
                    </div>
                  </div>
                </button>`
                )
                .join("")
            : `<div class="surface-card" style="text-align:center"><p class="t-caption">${
                state.statusFilter === "Open"
                  ? "No IPOs are open for bidding on NSE today."
                  : "No matching IPOs found."
              }</p></div>`
        }
      </div>
    </section>

    <section class="section-block">
      <div class="section-header">
        <div>
          <h2 class="t-headline">Frequently Asked Questions</h2>
          <p class="t-caption">How ArthaLens keeps IPO research factual, transparent, and compliant</p>
        </div>
      </div>
      <div class="faq-list">
        <details class="disclosure">
          <summary><span>Why does ArthaLens exclude GMP and expected listing gains?</span>${icon("chevron")}</summary>
          <div class="disc-body t-caption">SEBI barred regulated entities from linking or publishing unofficial Grey Market Premium (GMP) figures. Publishing predicted listing gains or buy/avoid verdicts also risks unregistered advisory classification. ArthaLens surfaces verified RHP financials, official subscription, and neutral math calculators instead.</div>
        </details>
        <details class="disclosure">
          <summary><span>What is the difference between Fresh Issue and Offer for Sale (OFS)?</span>${icon("chevron")}</summary>
          <div class="disc-body t-caption">A Fresh Issue brings new capital directly into the company for expansion, debt repayment, or working capital. An Offer for Sale (OFS) lets existing shareholders or promoters sell their shares — the company receives ₹0 net proceeds from the OFS portion.</div>
        </details>
        <details class="disclosure">
          <summary><span>How are approximate retail allotment odds calculated?</span>${icon("chevron")}</summary>
          <div class="disc-body t-caption">For oversubscribed Mainboard IPOs, SEBI lottery rules allot 1 minimum lot per selected retail PAN. Approximate single-lot probability is roughly <code>1 ÷ Retail Subscription Multiple</code> (for example, 5.0x retail subscription ≈ ~20% chance per PAN).</div>
        </details>
      </div>
    </section>
  `;

  root.querySelectorAll("[data-status], [data-kpi-status]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      state.statusFilter = btn.dataset.status || btn.dataset.kpiStatus;
      await loadCatalog();
      renderDiscover();
      if (btn.dataset.kpiStatus) document.getElementById("ipoDirectory")?.scrollIntoView({ behavior: "smooth" });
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
   View 2: Enriched IPO Detail (NO 01..10 Numbering + Scroll-Spy Rail!)
   ===================================================================== */
function setupModuleRailControls() {
  if (scrollSpyCleanup) { scrollSpyCleanup(); scrollSpyCleanup = null; }
  const rail = document.getElementById("moduleRail");
  const prevBtn = document.getElementById("railPrevBtn");
  const nextBtn = document.getElementById("railNextBtn");
  if (!rail) return;

  const updateArrows = () => {
    if (!prevBtn || !nextBtn) return;
    prevBtn.disabled = rail.scrollLeft <= 2;
    nextBtn.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  };

  prevBtn?.addEventListener("click", () => rail.scrollBy({ left: -240, behavior: "smooth" }));
  nextBtn?.addEventListener("click", () => rail.scrollBy({ left: 240, behavior: "smooth" }));
  rail.addEventListener("scroll", updateArrows, { passive: true });
  window.addEventListener("resize", updateArrows, { passive: true });
  setTimeout(updateArrows, 60);

  const links = Array.from(rail.querySelectorAll(".mod-link"));
  const sections = links.map((l) => document.querySelector(l.getAttribute("href"))).filter(Boolean);

  const activate = (id) => {
    links.forEach((l) => {
      const isMatch = l.getAttribute("href") === `#${id}`;
      l.classList.toggle("active", isMatch);
      if (isMatch) {
        const left = l.offsetLeft - rail.clientWidth / 2 + l.clientWidth / 2;
        rail.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
      }
    });
    updateArrows();
  };

  links.forEach((l) =>
    l.addEventListener("click", (e) => {
      const href = l.getAttribute("href");
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      activate(href.slice(1));
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    })
  );

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) activate(visible[0].target.id);
    },
    { rootMargin: "-150px 0px -60% 0px", threshold: 0.05 }
  );
  sections.forEach((s) => observer.observe(s));

  if (sections[0]) links[0]?.classList.add("active");

  scrollSpyCleanup = () => {
    observer.disconnect();
    window.removeEventListener("resize", updateArrows);
  };
}

function renderDetail() {
  if (scrollSpyCleanup) { scrollSpyCleanup(); scrollSpyCleanup = null; }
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
  const maxRetailLots = lotSize && priceMax && d.board !== "SME" ? Math.max(1, Math.floor(200000 / (lotSize * priceMax))) : 1;
  const sNiiMinLots = lotSize && priceMax ? Math.max(2, Math.floor(200000 / (lotSize * priceMax)) + 1) : null;
  const bNiiMinLots = lotSize && priceMax ? Math.floor(1000000 / (lotSize * priceMax)) + 1 : null;
  const minLotsBase = d.symbol === "CONCEPTIA" ? 2 : 1;
  const cats = (d.categories || []).filter((c) => ["1", "2", "2.1", "2.2", "3", "4"].includes(String(c.srNo)));
  const maxCatTimes = Math.max(...cats.map((c) => c.times || 0), 1);
  const retailCat = (d.categories || []).find((c) => String(c.srNo) === "3");
  const retailTimes = retailCat?.times || 0;
  const allotmentPct = retailTimes > 1 ? Math.min(100, 100 / retailTimes).toFixed(1) : retailTimes > 0 ? "100.0" : null;

  const railTabs = en
    ? [
        ["mod-fin", "Financials"],
        ["mod-bs", "Balance Sheet"],
        ["mod-biz", "Business"],
        ["mod-val", "Valuation"],
        ["mod-gov", "Governance"],
        ["mod-risk", "Risks"],
        ["mod-fund", "Fund Use"],
        ["mod-peers", "Peers"],
        ["mod-earn", "Earnings"],
        ["mod-swot", "SWOT"],
        ["mod-sub", "Subscription"],
      ]
    : [["mod-sub", "Subscription & Docs"]];

  root.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px">
      <button class="btn-outline btn-compact" data-nav="discover">${icon("arrowLeft")} Back to Directory</button>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        <button class="btn-outline btn-compact" id="shareIpoBtn">${icon("share")} Share</button>
        ${d.officialRhpUrl ? `<a class="btn-outline btn-compact" href="${esc(d.officialRhpUrl)}" target="_blank" rel="noopener">${icon("file")} Official RHP ${icon("external")}</a>` : ""}
        <a class="btn-solid btn-compact" href="${esc(d.registrarUrl || "https://in.mpms.mufg.com/Initial_Offer/public-issues.html")}" target="_blank" rel="noopener">Allotment Status ${icon("external")}</a>
      </div>
    </div>

    <section class="surface-card hero-card">
      <div class="detail-head">
        <div class="detail-title-row">
          ${companyLogo(d, "co-logo-lg")}
          <div style="display:flex;flex-direction:column;gap:6px">
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
              ${statusChip(d)}
              <span class="chip">${esc(d.board || "Mainboard")} · ${esc(d.exchange || "NSE & BSE")}</span>
              <span class="t-caption num strong">${esc(d.symbol)}</span>
            </div>
            <h1 class="t-title">${esc(d.name)}</h1>
            <p class="t-caption">${esc(en?.sector || d.sector || "")} · Listing: <span class="num strong" style="color:var(--text-primary)">${esc(d.listingDate || d.expectedWindow || "TBA")}</span></p>
          </div>
        </div>
        <div style="text-align:right">
          <div class="t-caption">${d.status === "Open" ? "Live subscription" : "Final subscription"}</div>
          <div class="t-title num ${d.subscriptionTotal >= 10 ? "c-pos" : "c-accent"}">${d.subscriptionTotal > 0 ? d.subscriptionTotal.toFixed(2) + "x" : d.isPipeline ? "DRHP" : "—"}</div>
          <div class="t-caption">${esc(d.liveUpdatedAt || "")}</div>
        </div>
      </div>

      <div class="detail-kpis">
        <div class="metric-cell"><span class="t-caption">Price band</span><span class="t-headline num">${esc(d.priceRange || "TBA")}</span></div>
        <div class="metric-cell"><span class="t-caption">Issue size</span><span class="t-headline num">${totalCr ? fmtCr(totalCr) : esc(d.issueSizeNote || "See RHP")}</span></div>
        <div class="metric-cell"><span class="t-caption">Fresh issue share</span><span class="t-headline num ${freshPct > 0 ? "c-pos" : ""}">${freshPct != null ? freshPct + "%" : "—"}</span></div>
        <div class="metric-cell"><span class="t-caption">Min. lot ticket</span><span class="t-headline num">${lotSize && priceMax ? fmtRs(lotSize * minLotsBase * priceMax) : "TBA"}</span></div>
      </div>
    </section>

    <div class="module-rail-wrap">
      <div class="module-rail-shell liquid-glass">
        <button class="rail-arrow" id="railPrevBtn" aria-label="Scroll tabs left">${icon("chevronLeft")}</button>
        <nav class="module-rail" id="moduleRail" aria-label="IPO Analysis Sections">
          ${railTabs.map(([id, lbl]) => `<a class="mod-link" href="#${id}">${lbl}</a>`).join("")}
        </nav>
        <button class="rail-arrow" id="railNextBtn" aria-label="Scroll tabs right">${icon("chevronRight")}</button>
      </div>
    </div>

    ${
      en
        ? `
      <section class="surface-card mod-card" id="mod-fin">
        <div class="mod-header">
          <div class="mod-title"><span class="mod-icon-badge">${icon("trending")}</span><h2 class="t-headline">Financial Performance Analysis</h2></div>
          <span class="chip">Restated Statements</span>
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
                ${en.financials.map((f) => `<tr><td class="strong">${esc(f.period)}</td><td>₹${f.revenue}</td><td class="strong ${f.pat < 0 ? "c-neg" : "c-pos"}">₹${f.pat}</td><td>${esc(f.margin)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <p class="t-caption">${esc(en.financialNote)}</p>
      </section>

      <div class="two-col">
        <section class="surface-card mod-card" id="mod-bs">
          <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("shield")}</span><h2 class="t-headline">Balance Sheet Health</h2></div></div>
          <div class="kv-grid">
            <div class="kv-box"><span class="t-caption">Debt / Equity</span><span class="t-body strong num">${esc(en.balanceSheet?.debtToEquity || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Borrowings</span><span class="t-body strong num">${esc(en.balanceSheet?.borrowingsCr || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Net Worth</span><span class="t-body strong num">${esc(en.balanceSheet?.netWorthCr || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Working capital</span><span class="t-caption">${esc(en.balanceSheet?.workingCapitalNote || "Verify in RHP")}</span></div>
          </div>
          <div class="callout"><p class="t-caption">${esc(en.balanceSheet?.insight || "")}</p></div>
        </section>

        <section class="surface-card mod-card" id="mod-biz">
          <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("layers")}</span><h2 class="t-headline">Business Model Analysis</h2></div><span class="chip">${esc(en.hq)}</span></div>
          <p class="t-body muted">${esc(en.businessSummary)}</p>
          <div class="kv-grid">
            <div class="kv-box"><span class="t-caption">Geography</span><span class="t-caption">${esc(en.businessModel?.geography || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Supplier dependency</span><span class="t-caption">${esc(en.businessModel?.supplierDependency || "See RHP")}</span></div>
          </div>
          <div class="chip-wrap">${(en.clients?.named || []).map((cl) => `<span class="chip">${esc(cl)}</span>`).join("")}</div>
        </section>
      </div>

      <section class="surface-card mod-card" id="mod-val">
        <div class="mod-header">
          <div class="mod-title"><span class="mod-icon-badge">${icon("scale")}</span><h2 class="t-headline">IPO Valuation &amp; Lot Calculator</h2></div>
          <span class="chip chip-accent">Upper band ₹${priceMax}</span>
        </div>
        <div class="kv-grid-4">
          <div class="kv-box"><span class="t-caption">Post-issue P/E</span><span class="t-headline num">${en.postIssuePE ? en.postIssuePE + "x" : "See RHP"}</span></div>
          <div class="kv-box"><span class="t-caption">Implied Market Cap</span><span class="t-headline num">${en.marketCapCr ? fmtCr(en.marketCapCr) : "See RHP"}</span></div>
          <div class="kv-box"><span class="t-caption">Disclosed EPS</span><span class="t-headline num">${en.epsLatest ? "₹" + en.epsLatest : "See RHP"}</span></div>
          <div class="kv-box"><span class="t-caption">Face Value</span><span class="t-headline num">₹${en.faceValue || 10}</span></div>
        </div>
        <p class="t-caption">${esc(en.epsNote || "")}</p>

        <div class="two-col">
          ${
            lotSize && priceMax
              ? `<div class="calc-panel">
                  <div class="calc-row">
                    <span class="t-body strong">Interactive Lot Calculator</span>
                    <span class="chip chip-accent" id="lotTierBadge">${d.board === "SME" ? "SME Retail" : "Retail"}</span>
                  </div>
                  <input type="range" class="accent-range" id="lotSlider" min="${minLotsBase}" max="${d.board === "SME" ? 6 : Math.max(maxRetailLots + 6, 20)}" value="${minLotsBase}" />
                  <div class="kv-grid">
                    <div class="kv-box"><span class="t-caption">Lots / Shares</span><span class="t-body strong num" id="lotSharesOut">${minLotsBase} lot · ${fmtNum(lotSize * minLotsBase)} sh</span></div>
                    <div class="kv-box"><span class="t-caption">Capital (@ ₹${priceMax})</span><span class="t-body strong num c-accent" id="lotCapOut">${fmtRs(lotSize * minLotsBase * priceMax)}</span></div>
                  </div>
                </div>`
              : ""
          }
          ${
            en.epsLatest
              ? `<div class="calc-panel">
                  <div class="calc-row">
                    <span class="t-body strong">User-Driven P/E Math</span>
                    <span class="t-caption num strong" id="peValLabel">${Math.round(en.postIssuePE || 25)}x</span>
                  </div>
                  <input type="range" class="accent-range" id="peSlider" min="5" max="80" step="1" value="${Math.min(80, Math.max(5, Math.round(en.postIssuePE || 25)))}" />
                  <div class="kv-grid">
                    <div class="kv-box"><span class="t-caption">Hypothetical Value (EPS × P/E)</span><span class="t-body strong num c-accent" id="pePriceOut">₹${(en.epsLatest * Math.min(80, Math.max(5, Math.round(en.postIssuePE || 25)))).toFixed(0)}</span></div>
                    <div class="kv-box"><span class="t-caption">Pure Arithmetic</span><span class="t-caption">Not a forecast or GMP</span></div>
                  </div>
                </div>`
              : ""
          }
        </div>

        ${
          lotSize && priceMax
            ? `<div class="table-wrap">
                <table class="data-table" style="min-width:520px">
                  <thead><tr><th>Tier</th><th>Lots</th><th>Shares</th><th>Lower band</th><th>Upper band</th></tr></thead>
                  <tbody class="num">
                    <tr><td class="strong">${d.board === "SME" ? "SME Retail Min" : "Retail Min"}</td><td>${minLotsBase}</td><td>${fmtNum(lotSize * minLotsBase)}</td><td>${fmtRs(lotSize * minLotsBase * priceMin)}</td><td class="strong">${fmtRs(lotSize * minLotsBase * priceMax)}</td></tr>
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
        <section class="surface-card mod-card" id="mod-gov">
          <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("users")}</span><h2 class="t-headline">Promoter &amp; Governance</h2></div></div>
          <div class="kv-grid">
            <div class="kv-box"><span class="t-caption">Pre-issue stake</span><span class="t-headline num">${esc(en.promoter?.preHolding || "See RHP")}</span></div>
            <div class="kv-box"><span class="t-caption">Post-issue stake</span><span class="t-headline num">${esc(en.promoter?.postHolding || "See RHP")}</span></div>
          </div>
          <p class="t-body muted">${esc(en.promoter?.names || "")}</p>
          <p class="t-caption">${esc(en.promoter?.governanceNote || "")}</p>
          <div class="callout"><p class="t-caption">${esc(en.promoter?.pledgeNote || "")}</p></div>
        </section>

        <section class="surface-card mod-card" id="mod-risk">
          <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("alert")}</span><h2 class="t-headline">Hidden Risk Detection</h2></div><span class="chip chip-neg">${en.risks.length} disclosed risks</span></div>
          <div class="item-list">
            ${en.risks.map((r) => `<div class="item-row con"><span class="t-body strong">${esc(r.title)}</span><span class="t-caption">${esc(r.detail)}</span></div>`).join("")}
          </div>
        </section>
      </div>

      <div class="two-col">
        <section class="surface-card mod-card" id="mod-fund">
          <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("pie")}</span><h2 class="t-headline">IPO Fund Utilization</h2></div></div>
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

        <section class="surface-card mod-card" id="mod-peers">
          <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("barChart")}</span><h2 class="t-headline">Peer Benchmarking</h2></div></div>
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

      <section class="surface-card mod-card" id="mod-earn">
        <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("activity")}</span><h2 class="t-headline">Earnings Quality</h2></div></div>
        <div class="item-list">
          <div class="item-row"><span class="t-caption">Operating cash flow</span><span class="t-body">${esc(en.earningsQuality?.cashFlowFlag || "Verify in official RHP")}</span></div>
          <div class="item-row"><span class="t-caption">Margin trajectory</span><span class="t-body">${esc(en.earningsQuality?.marginTrend || "—")}</span></div>
          <div class="item-row"><span class="t-caption">Seasonality / one-offs</span><span class="t-body">${esc(en.earningsQuality?.exceptionalNote || "—")}</span></div>
        </div>
      </section>

      <section class="surface-card mod-card" id="mod-swot">
        <div class="mod-header"><div class="mod-title"><span class="mod-icon-badge">${icon("checkCircle")}</span><h2 class="t-headline">Overall IPO Assessment</h2></div><span class="chip">Factual SWOT · No Call</span></div>
        <div class="swot-grid">
          <div class="swot-cell"><span class="t-caption c-pos strong">Strengths</span><ul>${(en.swot?.strengths || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
          <div class="swot-cell"><span class="t-caption c-warn strong">Weaknesses</span><ul>${(en.swot?.weaknesses || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
          <div class="swot-cell"><span class="t-caption c-accent strong">Opportunities</span><ul>${(en.swot?.opportunities || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
          <div class="swot-cell"><span class="t-caption c-neg strong">Threats</span><ul>${(en.swot?.threats || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
        </div>
        <div class="callout"><p class="t-caption"><strong>Key items to monitor:</strong> ${(en.monitor || []).map(esc).join(" · ")}</p></div>
      </section>`
        : ""
    }

    <section class="surface-card mod-card" id="mod-sub">
      <div class="mod-header">
        <div class="mod-title"><span class="mod-icon-badge">${icon("barChart")}</span><h2 class="t-headline">Subscription &amp; Allotment Odds</h2></div>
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
                (c) => `<div class="bar-row"><div class="bar-head"><span class="t-body">${esc(c.category.split("(")[0].trim())}</span><span class="t-body num strong">${c.times != null ? c.times.toFixed(2) + "x" : "—"}</span></div><div class="bar-track"><div class="bar-fill ${c.times >= 10 ? "pos" : ""}" style="width:${c.times ? Math.min(100, (c.times / maxCatTimes) * 100) : 0}%"></div></div></div>`
              )
              .join("")
          : `<p class="t-caption">Live exchange bid book displays during active bidding dates.</p>`
      }

      <details class="disclosure" style="margin-top:8px">
        <summary><span>Official documents &amp; exchange parameters</span>${icon("chevron")}</summary>
        <div class="disc-body">
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            ${(d.documents || []).map((doc) => `<a class="btn-outline btn-compact" href="${esc(doc.url)}" target="_blank" rel="noopener">${icon("file")} ${esc(doc.title)} ${icon("external")}</a>`).join("")}
          </div>
          ${
            Object.keys(d.issueInfo || {}).length
              ? `<div class="kv-grid" style="margin-top:16px">${Object.entries(d.issueInfo).slice(0, 10).map(([k, v]) => `<div class="kv-box"><span class="t-caption">${esc(k)}</span><span class="t-caption strong">${esc(v)}</span></div>`).join("")}</div>`
              : ""
          }
        </div>
      </details>
    </section>
  `;

  document.getElementById("shareIpoBtn")?.addEventListener("click", async () => {
    const shareUrl = `${window.location.origin}/?ipo=${encodeURIComponent(d.symbol)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(`Link copied for ${d.name}`);
    } catch {
      showToast(shareUrl);
    }
  });

  const lotSlider = document.getElementById("lotSlider");
  if (lotSlider && lotSize && priceMax) {
    lotSlider.addEventListener("input", () => {
      const lots = Number(lotSlider.value);
      const shares = lots * lotSize;
      const cap = shares * priceMax;
      document.getElementById("lotSharesOut").textContent = `${lots} lot${lots > 1 ? "s" : ""} · ${fmtNum(shares)} sh`;
      document.getElementById("lotCapOut").textContent = fmtRs(cap);
      const tier = cap > 1000000 ? "bNII (> ₹10L)" : cap > 200000 ? (d.board === "SME" ? "SME HNI" : "sNII (₹2L–10L)") : d.board === "SME" ? "SME Retail" : "Retail (≤ ₹2L)";
      document.getElementById("lotTierBadge").textContent = tier;
    });
  }

  const peSlider = document.getElementById("peSlider");
  if (peSlider && en?.epsLatest) {
    peSlider.addEventListener("input", () => {
      const pe = Number(peSlider.value);
      document.getElementById("peValLabel").textContent = `${pe}x`;
      document.getElementById("pePriceOut").textContent = `₹${(en.epsLatest * pe).toFixed(0)}`;
    });
  }

  bindChartTooltips();
  setupModuleRailControls();
  bindShared();
}

/* =====================================================================
   View 3: Compare (with Real Logos)
   ===================================================================== */
function renderCompare() {
  if (scrollSpyCleanup) { scrollSpyCleanup(); scrollSpyCleanup = null; }
  const items = state.compareData.length ? state.compareData : ENRICHED_CHOICES.slice(0, 3);
  const rows = [
    ["Status", (x) => statusChip(x)],
    ["Listing date", (x) => `<span class="num strong">${esc(x.listingDate || x.enrichment?.listingDate || "TBA")}</span>`],
    ["Price band", (x) => `<span class="num">${esc(x.priceRange || "TBA")}</span>`],
    ["Issue size", (x) => `<span class="num">${fmtCr(x.enrichment?.issueSizeCr ?? x.issueSizeCr)}</span>`],
    ["Fresh issue", (x) => `<span class="num c-pos">${x.enrichment?.freshCr != null ? fmtCr(x.enrichment.freshCr) : "—"}</span>`],
    ["OFS", (x) => `<span class="num">${x.enrichment?.ofsCr != null ? fmtCr(x.enrichment.ofsCr) : "—"}</span>`],
    ["Final / Live sub.", (x) => `<span class="num strong c-accent">${x.subscriptionTotal > 0 ? x.subscriptionTotal.toFixed(2) + "x" : "—"}</span>`],
    ["Post-issue P/E", (x) => `<span class="num">${x.enrichment?.postIssuePE ? x.enrichment.postIssuePE + "x" : "—"}</span>`],
    ["Debt / Equity", (x) => `<span class="num">${esc(x.enrichment?.balanceSheet?.debtToEquity || "—")}</span>`],
    ["ROE (FY26)", (x) => `<span class="num">${esc(x.enrichment?.ratios?.roeFY26 || "—")}</span>`],
  ];

  root.innerHTML = `
    <div class="section-header"><div><h1 class="t-title">Compare IPOs</h1><p class="t-caption">Side-by-side verified RHP metrics without scores or opinions.</p></div></div>
    <div class="compare-controls">
      ${[0, 1, 2]
        .map(
          (slot) => `<select class="select-input" data-compare-slot="${slot}" aria-label="Compare slot ${slot + 1}">${ENRICHED_CHOICES.map((c) => `<option value="${c.symbol}" ${state.compareSymbols[slot] === c.symbol ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`
        )
        .join("")}
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Metric</th>
            ${items.slice(0, 3).map((x) => `<th><button class="text-link strong" style="display:inline-flex;align-items:center;gap:8px" data-open-sym="${esc(x.symbol)}">${companyLogo(x, "co-logo-sm")} <span>${esc(x.name || x.symbol)}</span></button></th>`).join("")}
          </tr>
        </thead>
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
   View 4: Instant RHP Reader (with Real Logos)
   ===================================================================== */
function renderReader() {
  if (scrollSpyCleanup) { scrollSpyCleanup(); scrollSpyCleanup = null; }
  const d = state.readerDetail && state.readerDetail.symbol === state.readerSelectedSym ? state.readerDetail : null;
  const en = d?.enrichment || null;

  root.innerHTML = `
    <div class="section-header"><div><h1 class="t-title">Instant RHP Reader</h1><p class="t-caption">Structured filing summaries for recent IPOs, or upload any official RHP PDF.</p></div></div>
    <div class="reader-grid">
      <aside class="surface-card" style="display:flex;flex-direction:column;gap:8px">
        ${ENRICHED_CHOICES.map(
          (i) => `<button class="snapshot-row" data-reader-sym="${i.symbol}" style="${!state.localPdfUrl && state.readerSelectedSym === i.symbol ? "border-color:var(--accent);background:var(--surface-tint)" : ""}">
            <div class="snapshot-lead">
              ${companyLogo({ symbol: i.symbol, name: i.name, logoUrl: state.catalog.find((c) => c.symbol === i.symbol)?.logoUrl || "", brandColor: state.catalog.find((c) => c.symbol === i.symbol)?.brandColor || "#ea580c" }, "co-logo-sm")}
              <div class="snapshot-left"><span class="t-body strong">${esc(i.name)}</span><span class="t-caption num">${esc(i.meta)}</span></div>
            </div>
          </button>`
        ).join("")}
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
            <div class="detail-title-row">
              ${companyLogo(d)}
              <div><h2 class="t-headline">${esc(d.name)}</h2><span class="t-caption num">Price ${esc(d.priceRange)} · List ${esc(d.listingDate)} · Final Sub ${d.subscriptionTotal ? d.subscriptionTotal.toFixed(2) + "x" : "—"}</span></div>
            </div>
            <button class="btn-solid btn-compact" data-open-sym="${esc(d.symbol)}">Open Full Analysis ${icon("arrowRight")}</button>
          </div>
          <p class="t-body muted">${esc(en.businessSummary)}</p>
          <div class="two-col">
            <div class="item-list"><span class="t-caption c-pos strong">Disclosed Strengths</span>${en.strengths.map((s) => `<div class="item-row pro"><span class="t-body strong">${esc(s.title)}</span><span class="t-caption">${esc(s.detail)}</span></div>`).join("")}</div>
            <div class="item-list"><span class="t-caption c-neg strong">Disclosed Risks</span>${en.risks.map((r) => `<div class="item-row con"><span class="t-body strong">${esc(r.title)}</span><span class="t-caption">${esc(r.detail)}</span></div>`).join("")}</div>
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
  if (scrollSpyCleanup) { scrollSpyCleanup(); scrollSpyCleanup = null; }
  root.innerHTML = `
    <section class="surface-card" style="display:flex;flex-direction:column;gap:16px">
      <h1 class="t-title">Compliance &amp; Data Policy</h1>
      <p class="t-body muted">ArthaLens tracks verified exchange disclosures and Red Herring Prospectus filings without publishing Grey Market Premium (GMP), predicted listing prices, or buy/apply/avoid advice.</p>
      <div class="two-col">
        <div class="item-row pro"><span class="t-body strong">Included</span><span class="t-caption">Official NSE status, final/live subscription, tentative listing dates, company logos, and factual RHP summaries.</span></div>
        <div class="item-row con"><span class="t-body strong">Excluded</span><span class="t-caption">GMP, Kostak, expected listing-gain percentages, and unregistered investment recommendations.</span></div>
      </div>
    </section>
  `;
}

/* =====================================================================
   Router & Global Controls
   ===================================================================== */
function render() {
  applyTheme();
  document.querySelectorAll(".nav-tab, .mb-item").forEach((tab) => {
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
  syncTopbarHeight();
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
    syncTopbarHeight();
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
document.querySelectorAll(".topbar [data-nav], .footer-shell [data-nav], .mobile-bottom-nav [data-nav]").forEach((el) =>
  el.addEventListener("click", () => navigate(el.dataset.nav))
);
document.getElementById("themeToggleBtn").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme();
});
document.getElementById("forceSyncBtn").addEventListener("click", async () => {
  showToast("Syncing live NSE feed...");
  await fetch("/api/sync", { method: "POST" });
  await loadCatalog();
  if (state.view === "discover") renderDiscover();
  if (state.view === "detail") await loadDetail(state.selectedSymbol);
  showToast("Live feed refreshed");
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
          <div class="snapshot-lead">
            ${companyLogo(ipo, "co-logo-sm")}
            <div><div class="t-body strong">${esc(ipo.name)}</div><div class="t-caption num">${esc(ipo.symbol)} · ${esc(ipo.board)} · List ${esc(ipo.listingDate || "TBA")}</div></div>
          </div>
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

// Install / Download App Modal + PWA beforeinstallprompt
let deferredInstallPrompt = null;
const installModal = document.getElementById("installModal");
const pwaInstallBtn = document.getElementById("pwaInstallBtn");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (pwaInstallBtn) pwaInstallBtn.hidden = false;
});
pwaInstallBtn?.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  pwaInstallBtn.hidden = true;
  if (installModal) installModal.hidden = true;
});
document.getElementById("openInstallBtn")?.addEventListener("click", () => {
  if (installModal) installModal.hidden = false;
});
document.getElementById("closeInstallBtn")?.addEventListener("click", () => {
  if (installModal) installModal.hidden = true;
});
installModal?.addEventListener("click", (e) => {
  if (e.target === installModal) installModal.hidden = true;
});

function hideSplash() {
  const s = document.getElementById("splashScreen");
  if (!s) return;
  s.classList.add("is-hidden");
  setTimeout(() => s.remove(), 520);
}

(async function boot() {
  const bootStart = Date.now();
  applyTheme();
  syncTopbarHeight();
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(syncTopbarHeight);
    const tb = document.getElementById("topbarShell");
    if (tb) ro.observe(tb);
  }
  window.addEventListener("resize", syncTopbarHeight, { passive: true });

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
  // Keep dynamic orange splash visible for at least 1100ms for smooth branded feel
  const wait = Math.max(0, 1100 - (Date.now() - bootStart));
  setTimeout(hideSplash, wait);
  setInterval(async () => {
    await loadCatalog();
    if (state.view === "discover") renderDiscover();
  }, 90000);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
