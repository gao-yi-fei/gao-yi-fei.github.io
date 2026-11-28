const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");
const { gzipSync } = require("node:zlib");

const script = (name) => readFileSync(resolve(__dirname, "../../assets", name), "utf8");
const common = script("common.js");
function site(extra = {}) {
  const scope = { location: new URL("https://example.test/"), URL, URLSearchParams, Response, Blob, DecompressionStream, ...extra };
  vm.runInNewContext(common, scope);
  return scope.SCPPER;
}

test("refresh replaces only the version in a shared URL", async () => {
  const location = new URL("https://example.test/forum.html?thread=42&post=5&v=old#posts");
  let next;
  location.replace = (url) => { next = new URL(url); };
  await site({ location, fetch: async () => Response.json({ version: "new" }) }).refreshData();
  const expected = new URL(location);
  expected.searchParams.set("v", "new");
  assert.equal(next.href, expected.href);
});

test("recent discussion updates prioritize the last post over the related page", () => {
  const c = site();
  const update = { type: "thread", category_id: "3", thread_id: "42", page_name: "main", last_post_url: "https://example.test/forum/t-42#post-81" };
  assert.equal(c.recentLocalHref(update, "updates"), "/forum.html?category=3&thread=42&post=81");
  assert.equal(c.recentLocalHref({ page_name: "main" }, "edits"), "/pages.html?page=main");
});

test("concurrent readers share a fetch; failed reads can retry and accept either wire format", async () => {
  let requests = 0;
  const c = site({ fetch: async () => {
    requests++;
    if (requests === 1) return new Response(null, { status: 503 });
    return requests === 2 ? new Response(gzipSync('{"value":42}')) : Response.json({ value: 81 });
  } });
  const first = c.loadJson("/a.json.gz");
  assert.equal(c.loadJson("/a.json.gz"), first);
  await assert.rejects(first, /503/);
  assert.equal((await c.loadJson("/a.json.gz")).value, 42);
  assert.equal((await c.loadJson("/b.json.gz")).value, 81);
  assert.equal(requests, 3);
});

test("body search retries only missing shards and reuses the corpus when the query changes", async () => {
  const reads = [];
  let deliver;
  const scope = {
    importScripts() {},
    postMessage: (result) => { if (result.done) deliver(result); },
    SCPPER: {
      dataUrl: (url) => url,
      readJson: async (url) => {
        reads.push(url);
        if (url.includes("/01.") && reads.length === 2) throw new Error("temporarily unavailable");
        return { sources: url.includes("/00.") ? { a: "Some TEXT" } : { b: "more text" } };
      },
    },
  };
  vm.runInNewContext(script("fulltext-worker.js"), scope);
  const search = (query, retry = false) => new Promise((resolve) => {
    deliver = resolve;
    scope.onmessage({ data: { query, retry, shards: ["00", "01"] } });
  });
  const partial = await search("text");
  assert.equal(partial.failed, 1);
  assert.deepEqual(Array.from(partial.matches), ["a"]);
  assert.deepEqual(Array.from((await search("text", true)).matches), ["a", "b"]);
  assert.deepEqual(Array.from((await search("some")).matches), ["a"]);
  assert.equal(reads.length, 3);
});
