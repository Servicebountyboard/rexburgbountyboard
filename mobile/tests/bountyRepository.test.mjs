import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

let response;
let requests;
const client = createClient("https://example.test", "test-publishable-key", {
  auth: { autoRefreshToken: false, persistSession: false },
  global: {
    fetch: async (url, options) => {
      requests.push({ url: new URL(url), options });
      return response;
    },
  },
});
const loader = `
  export function resolve(specifier, context, nextResolve) {
    if (specifier === "../../lib/supabase" && context.parentURL?.endsWith("/bountyRepository.ts")) {
      return nextResolve("data:text/javascript,export const supabase = globalThis.bountyTestClient;", context);
    }
    return nextResolve(specifier, context);
  }
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`);
globalThis.bountyTestClient = client;
const { createBounty, listBoardBounties, listServiceTags } = await import("../src/features/bounty/bountyRepository.ts");
delete globalThis.bountyTestClient;

function reply(data, status = 200) {
  requests = [];
  response = Response.json(data, { status });
}

const tag = { tag_id: 3, tag_name: "Gardening", tag_slug: "gardening", icon_name: null, color: null };
const createdAt = "2026-12-03T19:29:32.123456+00:00";
const input = { title: "Help in the garden", description: "Please help clean up the front garden.", materials: "", estimatedMinutes: 45, address: "", tagIds: [3, 7] };

test("tag catalog requests only its display columns in a bounded, deterministic page", async () => {
  reply([tag]);
  assert.deepEqual(await listServiceTags(), [tag]);
  const { url } = requests[0];
  assert.equal(url.pathname, "/rest/v1/service_tags");
  assert.equal(url.searchParams.get("select"), "tag_id,tag_name,tag_slug,icon_name,color");
  assert.equal(url.searchParams.get("limit"), "100");
  assert.equal(url.searchParams.get("order"), "tag_name.asc,tag_id.asc");
});

test("title and any tag compose with posted status, owner exclusion, and keyset pagination", async () => {
  reply(Array.from({ length: 21 }, (_, index) => ({
    bounty_id: 89 - index, poster_id: "poster", title: "Garden tasks", created_at: createdAt,
    status: { status_name: "POSTED" }, tags: [{ tag }, { tag: null }],
  })));
  const page = await listBoardBounties({ search: "Garden", cursor: { id: 90, createdAt }, userId: "hunter", selectedTagIds: [3, 7] });
  assert.equal(page.items.length, 20);
  assert.equal(page.hasMore, true);
  assert.equal(page.items[0].posterId, "poster");
  assert.deepEqual(page.items[0].tags, [tag]);
  const params = requests[0].url.searchParams;
  assert.match(params.get("select"), /bounty_status_id_fkey!inner/);
  assert.match(params.get("select"), /tags:bounty_tags\(tag:service_tags/);
  assert.match(params.get("select"), /tag_matches:bounty_tags!inner/);
  assert.equal(params.get("tag_matches.tag_id"), "in.(3,7)");
  assert.equal(params.get("poster_id"), "neq.hunter");
  assert.equal(params.get("status.status_name"), "eq.POSTED");
  assert.equal(params.get("title"), "ilike.%Garden%");
  assert.equal(params.get("limit"), "21");
  assert.equal(params.get("order"), "created_at.desc,bounty_id.desc");
  assert.equal(params.get("or"), `(created_at.lt.${createdAt},and(created_at.eq.${createdAt},bounty_id.lt.90))`);
});

test("clearing title and tags restores the unfiltered first page", async () => {
  reply([]);
  assert.deepEqual(await listBoardBounties({ search: " ", cursor: null, userId: "hunter", selectedTagIds: [] }), { items: [], hasMore: false });
  const params = requests[0].url.searchParams;
  assert.doesNotMatch(params.get("select"), /tag_matches/);
  for (const param of ["tag_matches.tag_id", "title", "or"]) assert.equal(params.has(param), false);
});

test("posting sends the complete draft through one RPC and surfaces database failure", async () => {
  reply(42);
  assert.equal(await createBounty(input), 42);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.pathname, "/rest/v1/rpc/create_bounty_with_tags");
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    p_title: input.title, p_description: input.description, p_materials: null,
    p_estimated_minutes: 45, p_address: null, p_tag_ids: [3, 7],
  });
  reply({ message: "A selected service tag is no longer available.", code: "22023" }, 400);
  await assert.rejects(createBounty(input), { code: "22023" });
  assert.equal(requests.length, 1);
});
