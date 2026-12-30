const fs = require("fs");
const path = require("path");

const APP_ROOT = path.join(__dirname, "..");
const ENV_PATH = path.join(APP_ROOT, ".env");
const PIPELINE_PATH = path.join(APP_ROOT, "data", "upcoming_pipeline.json");
const ENRICH_PATH = path.join(APP_ROOT, "data", "rhp_enrichment.json");

/* =====================================================================
   Minimal .env Loader (Reads process.env on Vercel, .env locally)
   ===================================================================== */
function loadEnvFile() {
  const env = {};
  if (fs.existsSync(ENV_PATH)) {
    const raw = fs.readFileSync(ENV_PATH, "utf8");
    raw.split(/\r?\n/).forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const idx = trimmed.indexOf("=");
      if (idx === -1) return;
      env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    });
  }
  return env;
}

function getConfig() {
  const fileEnv = loadEnvFile();
  return {
    PORT: Number(process.env.PORT || fileEnv.PORT || 4173),
    CACHE_TTL_SECONDS: Number(process.env.CACHE_TTL_SECONDS || fileEnv.CACHE_TTL_SECONDS || 90),
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || fileEnv.GEMINI_API_KEY || "",
    CUSTOM_IPO_FEED_URL: process.env.CUSTOM_IPO_FEED_URL || fileEnv.CUSTOM_IPO_FEED_URL || "",
    CUSTOM_IPO_API_KEY: process.env.CUSTOM_IPO_API_KEY || fileEnv.CUSTOM_IPO_API_KEY || "",
  };
}

const NSE_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://www.nseindia.com/market-data/all-upcoming-issues-ipo",
};

const cache = {
  lastSynced: 0,
  nseStatus: "pending",
  nseError: null,
  current: [],
  upcomingNse: [],
  past: [],
  details: new Map(),
};

const PIPELINE_DATA = require("../data/upcoming_pipeline.json");
const ENRICH_DATA = require("../data/rhp_enrichment.json");

function readJsonSafe(filePath, fallback) {
  if (filePath === PIPELINE_PATH) return PIPELINE_DATA;
  if (filePath === ENRICH_PATH) return ENRICH_DATA;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

async function fetchJsonWithTimeout(url, headers = NSE_HEADERS, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function parsePriceBand(str) {
  if (!str) return { min: null, max: null, raw: "TBA" };
  const nums = String(str).match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length === 0) return { min: null, max: null, raw: String(str) };
  if (nums.length === 1) return { min: Number(nums[0]), max: Number(nums[0]), raw: `₹${nums[0]}` };
  return { min: Number(nums[0]), max: Number(nums[1]), raw: `₹${nums[0]}–₹${nums[1]}` };
}

function normalizeCurrentIpo(raw, enrichMap) {
  const sym = (raw.symbol || "").toUpperCase();
  const en = enrichMap[sym] || {};
  const band = parsePriceBand(raw.issuePrice);
  const subConsolidated = raw.noOfTotalMeantcons
    ? Number(raw.noOfTotalMeantcons)
    : raw.noOfTime
    ? Number(raw.noOfTime)
    : 0;
  const subNse = raw.noOfTime ? Number(raw.noOfTime) : 0;
  const isSme = String(raw.segment || raw.series || "").toUpperCase().includes("SME");
  const offeredShares = Number(raw.noOfSharesOffered || raw.issueSize || 0);
  const estSizeCr =
    en.issueSizeCr ??
    (offeredShares > 0 && band.max ? Number(((offeredShares * band.max) / 1e7).toFixed(2)) : null);

  return {
    symbol: sym,
    name: raw.companyName || sym,
    board: isSme ? "SME" : "Mainboard",
    status: "Open",
    source: "NSE Live",
    sector: en.sector || (isSme ? "SME Public Issue" : "Mainboard Public Issue"),
    openDate: raw.issueStartDate || "",
    closeDate: raw.issueEndDate || "",
    dateRange: raw.issueStartDate && raw.issueEndDate ? `${raw.issueStartDate} – ${raw.issueEndDate}` : "TBA",
    priceRange: band.raw,
    priceMin: en.priceMin ?? band.min,
    priceMax: en.priceMax ?? band.max,
    issueType: raw.issueType || "Book Building",
    issueSizeCr: estSizeCr,
    freshCr: en.freshCr ?? null,
    ofsCr: en.ofsCr ?? null,
    lotSize: en.lotSize ?? null,
    subscriptionTotal: Number.isFinite(subConsolidated) ? Number(subConsolidated.toFixed(2)) : 0,
    subscriptionNse: Number.isFinite(subNse) ? Number(subNse.toFixed(2)) : 0,
    offeredShares,
    bidShares: Number(raw.noOfSharesBidcons || raw.noOfsharesBid || 0),
    listingDate: en.listingDate || "TBA",
    allotmentDate: en.allotmentDate || "TBA",
    exchange: isSme ? "NSE Emerge" : "NSE & BSE",
    hasEnrichment: Boolean(enrichMap[sym]),
    officialRhpUrl: `https://nsearchives.nseindia.com/content/ipo/RHP_${sym}.zip`,
    sebiFilingsUrl: "https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=11",
    registrarUrl: en.registrarUrl || "https://in.mpms.mufg.com/Initial_Offer/public-issues.html",
  };
}

function normalizePastIpo(raw) {
  const sym = String(raw.symbol || "").toUpperCase();
  const band = parsePriceBand(raw.priceRange || raw.issuePrice);
  const isSme = String(raw.securityType || "").toUpperCase().includes("SME");
  return {
    symbol: sym,
    name: raw.company || sym,
    board: isSme ? "SME" : "Mainboard",
    status: "Closed",
    source: "NSE Live Archive",
    sector: raw.securityType || "Equity Issue",
    openDate: raw.ipoStartDate || "",
    closeDate: raw.ipoEndDate || "",
    dateRange: raw.ipoStartDate && raw.ipoEndDate ? `${raw.ipoStartDate} – ${raw.ipoEndDate}` : raw.listingDate || "Listed",
    priceRange: band.raw,
    priceMin: band.min,
    priceMax: band.max,
    issuePriceFinal: String(raw.issuePrice || "").trim(),
    issueType: raw.issueType || "Public Issue",
    issueSizeCr: null,
    freshCr: null,
    ofsCr: null,
    lotSize: null,
    subscriptionTotal: 0,
    listingDate: raw.listingDate || "Listed",
    exchange: isSme ? "NSE Emerge" : "NSE & BSE",
    officialRhpUrl: sym ? `https://nsearchives.nseindia.com/content/ipo/RHP_${sym}.zip` : "",
    sebiFilingsUrl: "https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=11",
    hasEnrichment: false,
  };
}

async function syncLiveData(force = false) {
  const cfg = getConfig();
  const ttlMs = Math.max(15, cfg.CACHE_TTL_SECONDS) * 1000;
  if (!force && cache.lastSynced > 0 && Date.now() - cache.lastSynced < ttlMs) {
    return;
  }

  try {
    const [curRes, upRes, pastRes] = await Promise.allSettled([
      fetchJsonWithTimeout("https://www.nseindia.com/api/ipo-current-issue"),
      fetchJsonWithTimeout("https://www.nseindia.com/api/all-upcoming-issues?category=ipo"),
      fetchJsonWithTimeout("https://www.nseindia.com/api/public-past-issues"),
    ]);

    if (curRes.status === "fulfilled" && Array.isArray(curRes.value)) cache.current = curRes.value;
    if (upRes.status === "fulfilled" && Array.isArray(upRes.value)) cache.upcomingNse = upRes.value;
    if (pastRes.status === "fulfilled") {
      const list = Array.isArray(pastRes.value?.data)
        ? pastRes.value.data
        : Array.isArray(pastRes.value)
        ? pastRes.value
        : [];
      if (list.length > 0) cache.past = list;
    }

    const okCount = [curRes, upRes, pastRes].filter((r) => r.status === "fulfilled").length;
    cache.nseStatus = okCount > 0 ? "live" : "offline";
    cache.nseError = okCount === 0 ? "NSE endpoints unavailable from this region" : null;
    cache.lastSynced = Date.now();
  } catch (err) {
    cache.nseStatus = "offline";
    cache.nseError = err.message;
  }
}

async function fetchIpoDetail(symbol) {
  const sym = symbol.toUpperCase();
  const cached = cache.details.get(sym);
  if (cached && Date.now() - cached.ts < 60_000) return cached.data;

  const enrichMap = readJsonSafe(ENRICH_PATH, {});
  const pipeline = readJsonSafe(PIPELINE_PATH, []);
  const pipeMatch = pipeline.find((p) => p.symbol.toUpperCase() === sym);

  if (pipeMatch) {
    return {
      ...pipeMatch,
      isPipeline: true,
      liveUpdatedAt: "DRHP Pipeline Record",
      issueInfo: {},
      categories: [],
      documents: [{ title: "SEBI Draft Offer Documents (DRHP)", url: pipeMatch.sebiSearchUrl }],
    };
  }

  let nseDetail = null;
  try {
    nseDetail = await fetchJsonWithTimeout(`https://www.nseindia.com/api/ipo-detail?symbol=${encodeURIComponent(sym)}`);
  } catch {
    nseDetail = null;
  }

  const curRaw = cache.current.find((c) => String(c.symbol || "").toUpperCase() === sym);
  const pastRaw = cache.past.find((p) => String(p.symbol || "").toUpperCase() === sym);
  const en = enrichMap[sym] || null;
  const base = curRaw
    ? normalizeCurrentIpo(curRaw, enrichMap)
    : pastRaw
    ? normalizePastIpo(pastRaw)
    : {
        symbol: sym,
        name: nseDetail?.companyName || sym,
        board: "Mainboard",
        status: en ? "Open" : "Closed",
        source: "NSE Live Detail",
        priceRange: en?.priceMin && en?.priceMax ? `₹${en.priceMin}–₹${en.priceMax}` : "See RHP",
        priceMin: en?.priceMin ?? null,
        priceMax: en?.priceMax ?? null,
        issueSizeCr: en?.issueSizeCr ?? null,
        freshCr: en?.freshCr ?? null,
        ofsCr: en?.ofsCr ?? null,
        lotSize: en?.lotSize ?? null,
        listingDate: en?.listingDate || "TBA",
        exchange: "NSE & BSE",
        officialRhpUrl: `https://nsearchives.nseindia.com/content/ipo/RHP_${sym}.zip`,
        sebiFilingsUrl: "https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=11",
        registrarUrl: en?.registrarUrl || "https://in.mpms.mufg.com/Initial_Offer/public-issues.html",
      };

  const rawList = nseDetail?.issueInfo?.dataList || [];
  const parsedInfo = {};
  const documents = [];

  for (const item of rawList) {
    const t = String(item.title || "").trim();
    const v = String(item.value || "").trim().replace(/^"|"$/g, "");
    if (!t || !v) continue;
    if (
      t.includes("Red Herring Prospectus") ||
      t.includes("Ratios / Basis") ||
      t.includes("Anchor Allocation") ||
      t.includes("Sample Application") ||
      t.includes("Security Parameters") ||
      t.includes("Bidding Centers")
    ) {
      if (v.startsWith("http")) documents.push({ title: t, url: v });
    } else if (
      [
        "Symbol",
        "Issue Period",
        "Issue Size",
        "Issue Type",
        "Price Range",
        "Face Value",
        "Bid Lot",
        "Minimum Order Quantity",
        "Book Running Lead Managers",
        "Sponsor Bank",
        "Name of the Registrar",
        "Contact person name number and Email id",
        "IPO Market Timings",
      ].includes(t)
    ) {
      parsedInfo[t] = v;
    }
  }

  documents.push({
    title: "SEBI Official Public Issues / RHP Archive",
    url: "https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=11",
  });

  const rawCats = nseDetail?.activeCat?.dataList || nseDetail?.bidDetails || [];
  const categories = rawCats
    .filter((row) => row.category && row.category !== "Category")
    .map((row) => ({
      srNo: row.srNo || "",
      category: row.category,
      offered: Number(row.noOfShareOffered || row.noOfSharesOffered || 0),
      bid: Number(row.noOfSharesBid || row.noOfsharesBid || 0),
      times: row.noOfTotalMeant
        ? Number(row.noOfTotalMeant)
        : row.noOfTime
        ? Number(row.noOfTime)
        : null,
    }));

  const payload = {
    ...base,
    enrichment: en,
    liveUpdatedAt: nseDetail?.activeCat?.updateTime || new Date().toLocaleString("en-IN"),
    issueInfo: parsedInfo,
    categories,
    documents,
  };

  cache.details.set(sym, { ts: Date.now(), data: payload });
  return payload;
}

function sendJson(res, statusCode, obj) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(obj));
}

function readBody(req, maxBytes = 1_600_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleApiRequest(req, res) {
  const proto = req.headers["x-forwarded-proto"] || "http";
  const host = req.headers.host || "localhost:4173";
  const urlObj = new URL(req.url, `${proto}://${host}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (pathname === "/robots.txt" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`User-agent: *\nAllow: /\nSitemap: ${proto}://${host}/sitemap.xml\n`);
    return true;
  }

  if (pathname === "/sitemap.xml" && req.method === "GET") {
    await syncLiveData(false);
    const pipelineRaw = readJsonSafe(PIPELINE_PATH, []);
    const syms = new Set();
    const urls = [
      `${proto}://${host}/`,
      `${proto}://${host}/?view=compare`,
      `${proto}://${host}/?view=reader`,
      `${proto}://${host}/?view=compliance`,
    ];
    for (const c of cache.current) {
      if (c.symbol && !syms.has(c.symbol)) {
        syms.add(c.symbol);
        urls.push(`${proto}://${host}/?ipo=${encodeURIComponent(c.symbol)}`);
      }
    }
    for (const p of pipelineRaw) {
      if (p.symbol && !syms.has(p.symbol)) {
        syms.add(p.symbol);
        urls.push(`${proto}://${host}/?ipo=${encodeURIComponent(p.symbol)}`);
      }
    }
    for (const past of cache.past.slice(0, 60)) {
      if (past.symbol && !syms.has(past.symbol)) {
        syms.add(past.symbol);
        urls.push(`${proto}://${host}/?ipo=${encodeURIComponent(past.symbol)}`);
      }
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc><changefreq>daily</changefreq></url>`)
      .join("\n")}\n</urlset>`;
    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=1800" });
    res.end(xml);
    return true;
  }

  if (pathname === "/api/health" && req.method === "GET") {
    await syncLiveData(false);
    const cfg = getConfig();
    const pipeline = readJsonSafe(PIPELINE_PATH, []);
    sendJson(res, 200, {
      status: "ok",
      nseStatus: cache.nseStatus,
      nseError: cache.nseError,
      lastSynced: cache.lastSynced ? new Date(cache.lastSynced).toISOString() : null,
      counts: {
        open: cache.current.length,
        upcoming: cache.upcomingNse.length + pipeline.length,
        pastTotal: cache.past.length,
      },
      aiConfigured: Boolean(cfg.GEMINI_API_KEY),
      cacheTtlSeconds: cfg.CACHE_TTL_SECONDS,
    });
    return true;
  }

  if (pathname === "/api/sync" && req.method === "POST") {
    cache.details.clear();
    await syncLiveData(true);
    sendJson(res, 200, {
      ok: true,
      nseStatus: cache.nseStatus,
      lastSynced: new Date(cache.lastSynced).toISOString(),
      openCount: cache.current.length,
      pastCount: cache.past.length,
    });
    return true;
  }

  if (pathname === "/api/ipos" && req.method === "GET") {
    await syncLiveData(false);
    const enrichMap = readJsonSafe(ENRICH_PATH, {});
    const pipelineRaw = readJsonSafe(PIPELINE_PATH, []);
    const q = (urlObj.searchParams.get("q") || "").trim().toLowerCase();
    const statusFilter = urlObj.searchParams.get("status") || "All";
    const boardFilter = urlObj.searchParams.get("board") || "All";
    const limit = Math.min(200, Math.max(10, Number(urlObj.searchParams.get("limit") || 80)));

    // Fallback to verified enrichment records if serverless host region is rate-limited by NSE
    const openList =
      cache.current.length > 0
        ? cache.current.map((r) => normalizeCurrentIpo(r, enrichMap))
        : Object.entries(enrichMap).map(([sym, en]) => ({
            symbol: sym,
            name: sym === "OSWALCABLE" ? "Oswal Cables Limited" : sym === "SFIL" ? "Shriram Food Industry Limited" : sym === "TRANSLINE" ? "Transline Technologies Limited" : sym === "CONCEPTIA" ? "Conceptia Technologies Limited" : sym,
            board: sym === "CONCEPTIA" ? "SME" : "Mainboard",
            status: "Open",
            source: "Verified RHP Snapshot",
            sector: en.sector,
            dateRange: "28 Dec – 30 Dec 2026",
            closeDate: "30-Dec-2026",
            priceRange: en.priceMin && en.priceMax ? `₹${en.priceMin}–₹${en.priceMax}` : "See RHP",
            priceMin: en.priceMin,
            priceMax: en.priceMax,
            issueSizeCr: en.issueSizeCr,
            freshCr: en.freshCr,
            ofsCr: en.ofsCr,
            lotSize: en.lotSize,
            subscriptionTotal: 0,
            listingDate: en.listingDate || "4 Jan 2027",
            exchange: sym === "CONCEPTIA" ? "NSE Emerge" : "NSE & BSE",
            officialRhpUrl: `https://nsearchives.nseindia.com/content/ipo/RHP_${sym}.zip`,
            sebiFilingsUrl: en.sebiFilingsUrl,
            registrarUrl: en.registrarUrl,
            hasEnrichment: true,
          }));

    const upcomingList = [
      ...cache.upcomingNse.map((r) => ({ ...normalizeCurrentIpo(r, enrichMap), status: "Upcoming" })),
      ...pipelineRaw.map((p) => ({
        symbol: p.symbol,
        name: p.name,
        board: p.board || "Mainboard",
        status: "Upcoming",
        source: "SEBI DRHP Pipeline",
        sector: p.sector || "Upcoming Public Issue",
        stage: p.stage,
        dateRange: p.expectedWindow || "Dates TBA",
        openDate: p.filingDate || "",
        priceRange: "TBA on RHP",
        issueSizeCr: null,
        issueSizeNote: p.issueSizeNote,
        subscriptionTotal: 0,
        exchange: p.exchange || "NSE & BSE",
        sebiFilingsUrl: p.sebiSearchUrl,
        officialRhpUrl: p.sebiSearchUrl,
        hasEnrichment: false,
      })),
    ];

    const pastList = cache.past.map((r) => normalizePastIpo(r));
    const matchQ = (item) =>
      !q ||
      String(item.name || "").toLowerCase().includes(q) ||
      String(item.symbol || "").toLowerCase().includes(q) ||
      String(item.sector || "").toLowerCase().includes(q);
    const matchBoard = (item) => {
      if (boardFilter === "All") return true;
      if (boardFilter === "Mainboard" || boardFilter === "SME") return item.board === boardFilter;
      if (boardFilter === "BSE") return String(item.exchange || "").toUpperCase().includes("BSE");
      if (boardFilter === "NSE") return String(item.exchange || "").toUpperCase().includes("NSE");
      return true;
    };

    let combined = [];
    if (statusFilter === "All" || statusFilter === "Open") combined = combined.concat(openList.filter(matchQ).filter(matchBoard));
    if (statusFilter === "All" || statusFilter === "Upcoming") combined = combined.concat(upcomingList.filter(matchQ).filter(matchBoard));
    if (statusFilter === "All" || statusFilter === "Closed") {
      const matchedPast = pastList.filter(matchQ).filter(matchBoard);
      const pastCap = q ? 80 : statusFilter === "Closed" ? limit : Math.min(limit, 35);
      combined = combined.concat(matchedPast.slice(0, pastCap));
    }

    sendJson(res, 200, {
      nseStatus: cache.nseStatus,
      lastSynced: cache.lastSynced ? new Date(cache.lastSynced).toISOString() : null,
      counts: {
        open: openList.length,
        upcoming: upcomingList.length,
        pastTotal: pastList.length,
      },
      returnedCount: combined.length,
      items: combined,
    });
    return true;
  }

  if (pathname.startsWith("/api/ipo/") && req.method === "GET") {
    await syncLiveData(false);
    const sym = pathname.replace("/api/ipo/", "").trim();
    if (!sym) {
      sendJson(res, 400, { error: "Symbol required" });
      return true;
    }
    const detail = await fetchIpoDetail(sym);
    sendJson(res, 200, detail);
    return true;
  }

  if (pathname === "/api/analyze-rhp" && req.method === "POST") {
    try {
      const cfg = getConfig();
      const raw = await readBody(req, 1_500_000);
      const { text = "", fileName = "Uploaded RHP.pdf" } = JSON.parse(raw || "{}");
      if (!cfg.GEMINI_API_KEY) {
        sendJson(res, 503, { error: "RHP AI service is not configured on this server yet." });
        return true;
      }
      if (!text.trim()) {
        sendJson(res, 400, { error: "No readable text found in uploaded PDF." });
        return true;
      }
      const prompt = `You are a strictly factual Indian IPO filing analyst. Extract ONLY facts from this Red Herring Prospectus excerpt (${fileName}). Do NOT predict listing price, do NOT mention GMP, do NOT give Apply/Avoid advice. Return concise JSON with keys: companySummary (string), incorporationAndAge (string), freshVsOfs (string), objectsOfIssue (string[]), keyClientsAndConcentration (string[]), disclosedStrengths (string[]), disclosedRisks (string[]), financialsNote (string).\n\nEXCERPT:\n${text.slice(0, 28000)}`;
      const models = ["gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.8-flash"];
      let lastStatus = 502;
      let lastDetail = "";
      for (const model of models) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 15000);
        try {
          const apiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cfg.GEMINI_API_KEY)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: ctrl.signal,
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: "application/json" },
              }),
            }
          );
          if (apiRes.ok) {
            const data = await apiRes.json();
            const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
            sendJson(res, 200, { ok: true, modelUsed: model, analysis: JSON.parse(txt) });
            return true;
          }
          lastStatus = apiRes.status;
          lastDetail = (await apiRes.text()).slice(0, 300);
          if (![404, 429, 503].includes(apiRes.status)) break;
        } catch (err) {
          lastDetail = err.message;
        } finally {
          clearTimeout(t);
        }
      }
      sendJson(res, 502, { error: `AI service returned ${lastStatus}`, detail: lastDetail });
      return true;
    } catch (err) {
      sendJson(res, 500, { error: err.message });
      return true;
    }
  }

  if (pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "API route not found" });
    return true;
  }

  return false;
}

module.exports = async function handler(req, res) {
  try {
    return await handleApiRequest(req, res);
  } catch (err) {
    console.error("ArthaLens API error:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Internal server error", detail: err.message }));
    }
    return true;
  }
};
module.exports.syncLiveData = syncLiveData;
module.exports.getConfig = getConfig;
module.exports.APP_ROOT = APP_ROOT;
