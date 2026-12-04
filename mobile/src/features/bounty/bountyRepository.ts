import { supabase } from "../../lib/supabase";

export type BoardBounty = {
  id: number;
  title: string;
  description: string;
  materials: string | null;
  estimatedMinutes: number | null;
  rewardPoints: number;
  createdAt: string;
  status: string;
  poster: string | null;
  posterId: string;
  tags: ServiceTag[];
};

export type ServiceTag = { tag_id: number; tag_name: string; tag_slug: string; icon_name: string | null; color: string | null };
const TAG_COLUMNS = "tag_id,tag_name,tag_slug,icon_name,color";
export const BOUNTY_TAG_SELECTION = `tags:bounty_tags(tag:service_tags(${TAG_COLUMNS}))`;
const BOARD_SELECTION = `bounty_id,poster_id,title,description,materials,estimated_minutes,reward_points,created_at,status:bounty_status!bounties_bounty_status_id_fkey!inner(status_name),poster:profiles!bounties_poster_id_fkey(username),${BOUNTY_TAG_SELECTION}`;

export function mapBountyTags(rows: { tag: ServiceTag | ServiceTag[] | null }[] | null): ServiceTag[] {
  return (rows ?? []).flatMap(({ tag }) => tag ?? []).sort((a, b) => a.tag_name.localeCompare(b.tag_name));
}

export async function listServiceTags() {
  if (!supabase) throw new Error("Supabase is not configured.");
  const tags: ServiceTag[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("service_tags").select(TAG_COLUMNS)
      .order("tag_name").order("tag_id").range(offset, offset + pageSize - 1);
    if (error) throw error;
    tags.push(...data);
    if (data.length < pageSize) return tags;
  }
}

export const BOUNTIES_PER_PAGE = 20;

function firstRelated<T>(value: T | T[] | null): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

export async function listBoardBounties({ search, cursor, userId, selectedTagIds }: {
  search: string;
  cursor: Pick<BoardBounty, "createdAt" | "id"> | null;
  userId: string;
  selectedTagIds: number[];
}) {
  if (!supabase) throw new Error("Supabase is not configured.");
  if (!userId) throw new Error("You must be signed in to load bounties.");

  const bounties = supabase.from("bounties");
  const selection = selectedTagIds.length
    ? bounties.select(`${BOARD_SELECTION},tag_matches:bounty_tags!inner(tag_id)`).in("tag_matches.tag_id", selectedTagIds)
    : bounties.select(BOARD_SELECTION);
  let request = selection
    .neq("poster_id", userId)
    .eq("status.status_name", "POSTED")
    .order("created_at", { ascending: false })
    .order("bounty_id", { ascending: false })
    .limit(BOUNTIES_PER_PAGE + 1);

  const normalizedSearch = search.trim();
  if (normalizedSearch) request = request.ilike("title", `%${normalizedSearch}%`);
  if (cursor) {
    request = request.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},bounty_id.lt.${cursor.id})`);
  }

  const { data, error } = await request;
  if (error) throw error;

  const items = data.slice(0, BOUNTIES_PER_PAGE).map((row): BoardBounty => {
    const status = firstRelated(row.status);
    const poster = firstRelated(row.poster);
    return {
      id: row.bounty_id,
      title: row.title,
      description: row.description,
      materials: row.materials,
      estimatedMinutes: row.estimated_minutes,
      rewardPoints: row.reward_points,
      createdAt: row.created_at,
      status: status?.status_name ?? "Status unavailable",
      poster: poster?.username ?? null,
      posterId: row.poster_id,
      tags: mapBountyTags(row.tags),
    };
  });
  return { items, hasMore: data.length > BOUNTIES_PER_PAGE };
}

export async function createBounty(input: {
  title: string;
  description: string;
  materials: string;
  estimatedMinutes: number;
  address: string;
  tagIds: number[];
}): Promise<number> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc("create_bounty_with_tags", {
    p_title: input.title,
    p_description: input.description,
    p_materials: input.materials || null,
    p_estimated_minutes: input.estimatedMinutes,
    p_address: input.address || null,
    p_tag_ids: input.tagIds,
  });
  if (error) throw error;
  if (typeof data !== "number") throw new Error("The database did not return the created bounty ID.");
  return data;
}

export async function requestBountyClaim(bountyId: number): Promise<number> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc("request_claim", { p_bounty_id: bountyId });
  if (error) throw error;
  if (typeof data !== "number") throw new Error("The database did not confirm the claim request.");
  return data;
}
