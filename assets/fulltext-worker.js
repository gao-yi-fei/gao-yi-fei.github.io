importScripts("/assets/common.js?rev=9");

const sources = new Map();
const failures = new Set();
let shards = [], query = "", running = false;

function report(done) {
  if (!query) return;
  const status = { query, loaded: shards.filter((key) => sources.has(key)).length, total: shards.length, done, failed: failures.size };
  if (done) {
    status.matches = [];
    for (const entries of sources.values()) {
      for (const [name, text] of entries) {
        if (text.includes(query)) status.matches.push(name);
      }
    }
  }
  postMessage(status);
}

async function search() {
  if (running || !query) return;
  running = true;
  const pending = shards.filter((key) => !sources.has(key) && !failures.has(key));
  async function loadNext() {
    while (query && pending.length) {
      const key = pending.shift();
      try {
        const url = SCPPER.dataUrl(`/data/sources/${encodeURIComponent(key)}.json.gz`);
        const data = await SCPPER.readJson(url);
        sources.set(key, Object.entries(data.sources).map(([name, text]) => [name, String(text || "").toLowerCase()]));
      } catch (_) {
        failures.add(key);
      }
      report(false);
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, loadNext));
  running = false;
  if (query && shards.some((key) => !sources.has(key) && !failures.has(key))) return search();
  report(true);
}

onmessage = ({ data }) => {
  query = data.query;
  shards = data.shards;
  if (data.retry) failures.clear();
  search();
};
