const fs = require("fs");
const env = fs.readFileSync("c:/Users/AKHIL/Desktop/automation/ipo-spatial-app/.env", "utf8");
const key = (env.match(/GEMINI_API_KEY=(.+)/) || [])[1].trim();

async function probeGemini() {
  console.log("=== GEMINI MODEL PROBE ===");
  for (const m of ["gemini-2.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-3-flash-preview", "gemini-2.5-flash"]) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Return JSON: {"ok":true,"model":"' + m + '"}' }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      const txt = await r.text();
      console.log(m, "->", r.status, txt.slice(0, 140).replace(/\n/g, " "));
      if (r.ok) break;
    } catch (e) {
      console.log(m, "ERR:", e.message);
    } finally {
      clearTimeout(t);
    }
  }
}

async function probeBse() {
  console.log("\n=== BSE PUBLIC ISSUE PROBE ===");
  const hdr = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    Accept: "application/json, text/plain, */*",
    Origin: "https://www.bseindia.com",
    Referer: "https://www.bseindia.com/markets/PublicIssues/IPOIssues_new.aspx?id=1&Type=p",
  };
  const urls = [
    "https://api.bseindia.com/BseIndiaAPI/api/IPOList/w?flag=1",
    "https://api.bseindia.com/BseIndiaAPI/api/PublicIssue/w?flag=1",
    "https://api.bseindia.com/BseIndiaAPI/api/GetPublicIssueData/w?id=1&Type=p",
    "https://api.bseindia.com/BseIndiaAPI/api/UpcomingIPO/w",
    "https://api.bseindia.com/BseIndiaAPI/api/ListofIPO/w?flag=1",
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: hdr });
      const txt = await r.text();
      console.log(r.status, u.split("api/")[1], "len:", txt.length, txt.slice(0, 120).replace(/\s+/g, " "));
    } catch (e) {
      console.log("ERR", u, e.message);
    }
  }
}

(async () => {
  await probeGemini();
  await probeBse();
})();
