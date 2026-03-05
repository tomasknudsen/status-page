const http = require("http");

const PROVIDERS = {
  dlocal: "https://dlocal.statuspage.io/api/v2",
  adyen:  "https://status.adyen.com/api/v2",
  stripe: "https://status.stripe.com/api/v2",
  ebanx:  "https://status.ebanx.com/api/v2",
};

const PORT = process.env.PORT || 3131;

async function fetchProvider(id, base) {
  const [sumRes, schRes] = await Promise.all([
    fetch(`${base}/summary.json`),
    fetch(`${base}/scheduled-maintenances.json`),
  ]);
  const [sum, sch] = await Promise.all([sumRes.json(), schRes.json()]);
  return {
    id,
    status:      sum.status?.indicator || "unknown",
    description: sum.status?.description || "",
    incidents:   (sum.incidents || []).filter(i => i.status !== "resolved"),
    scheduled:   (sch.scheduled_maintenances || []).filter(m =>
      ["scheduled", "in_progress", "verifying"].includes(m.status)
    ),
    components: sum.components || [],
  };
}

http.createServer(async (req, res) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Content-Type": "application/json",
  };

  if (req.method === "OPTIONS") {
    res.writeHead(204, headers);
    return res.end();
  }

  try {
    const results = await Promise.all(
      Object.entries(PROVIDERS).map(([id, base]) => fetchProvider(id, base))
    );
    const providers = {};
    results.forEach(r => { providers[r.id] = r; });

    res.writeHead(200, headers);
    res.end(JSON.stringify({ providers, fetched_at: new Date().toISOString() }));
  } catch (e) {
    res.writeHead(500, headers);
    res.end(JSON.stringify({ error: e.message }));
  }
}).listen(PORT, () => {
  console.log(`✅ Status proxy running on port ${PORT}`);
});
