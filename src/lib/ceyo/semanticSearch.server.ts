/**
 * Semantic search: Voyage AI embeddings + MongoDB Atlas Vector Search
 * (MongoDB for Startups: $500 Atlas credits + 200M Voyage tokens,
 * accepted Dec 15 2026).
 *
 * This is the real-embeddings upgrade for documentSearch.server.ts, whose
 * lexical TF-IDF was explicitly a placeholder seam. Everything here is
 * fail-soft: without VOYAGE_API_KEY / MONGODB_URI in the Supabase
 * provider_api_keys pool (providers "voyage" / "mongodb_uri") or env,
 * every function returns null and callers keep the lexical path exactly
 * as before. No keys in code, no spend beyond the startup credits, and
 * semantic results are never claimed until keys exist and a live query
 * succeeds.
 *
 * Scoping mirrors documentSearch: every Atlas document carries user_id,
 * bot_id (null = shared bank) and kind, and $vectorSearch filters on
 * user_id + kind (+ shared-or-this-bot) inside the search itself, so
 * another owner's or bot's rows can never match.
 *
 * Setup (Atlas vector index definition, secret names, backfill) lives in
 * docs/MONGODB-VOYAGE.md.
 */
import { poolSecret } from "@/lib/keys/secrets.server";

export type SemanticKind = "document" | "memory";

export interface SemanticHit {
  sourceId: string;
  title: string | null;
  content: string;
  score: number;
}

export interface SemanticItem {
  sourceId: string;
  title?: string | null;
  content: string;
  botId?: string | null;
}

const VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";
/** Multilingual (Arabic included), 1024 dims — matches the Atlas index doc. */
export const VOYAGE_MODEL = process.env.VOYAGE_EMBED_MODEL?.trim() || "voyage-3-large";
export const VOYAGE_DIMENSIONS = 1024;
const MONGO_DB = process.env.MONGODB_DB?.trim() || "ceyo";
const MONGO_COLLECTION = process.env.MONGODB_COLLECTION?.trim() || "semantic_chunks";
export const ATLAS_VECTOR_INDEX = process.env.MONGODB_VECTOR_INDEX?.trim() || "ceyo_semantic_index";
const FETCH_TIMEOUT_MS = 8_000;
const MAX_INDEX_ITEMS_PER_CALL = 64;

interface SemanticConfig {
  voyageKey: string;
  mongoUri: string;
}

async function semanticConfig(): Promise<SemanticConfig | null> {
  try {
    const [voyageKey, mongoUri] = await Promise.all([
      poolSecret("VOYAGE_API_KEY"),
      poolSecret("MONGODB_URI"),
    ]);
    if (!voyageKey || !mongoUri) return null;
    return { voyageKey, mongoUri };
  } catch {
    return null;
  }
}

/** True only when both secrets exist; callers fall back to lexical otherwise. */
export async function semanticSearchConfigured(): Promise<boolean> {
  return (await semanticConfig()) !== null;
}

/**
 * Voyage embeddings for a batch of texts. Returns null on any failure
 * (no key, HTTP error, malformed body) so search degrades to lexical.
 */
export async function voyageEmbeddings(
  texts: string[],
  inputType: "query" | "document",
): Promise<number[][] | null> {
  const clean = texts.map((t) => (t ?? "").trim()).filter(Boolean);
  if (!clean.length || clean.length !== texts.length) return null;
  const cfg = await semanticConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(VOYAGE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.voyageKey}`,
      },
      body: JSON.stringify({ input: clean, model: VOYAGE_MODEL, input_type: inputType }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn("[semantic] voyage embeddings failed:", res.status);
      return null;
    }
    const body = (await res.json()) as {
      data?: Array<{ embedding?: number[]; index?: number }>;
    };
    if (!Array.isArray(body.data) || body.data.length !== clean.length) return null;
    const out: number[][] = new Array(clean.length);
    for (const row of body.data) {
      if (!Array.isArray(row.embedding) || !row.embedding.length) return null;
      out[typeof row.index === "number" ? row.index : out.findIndex((v) => !v)] = row.embedding;
    }
    return out.every((v) => Array.isArray(v)) ? out : null;
  } catch (error) {
    console.warn("[semantic] voyage embeddings threw; lexical fallback:", error);
    return null;
  }
}

// One cached client per process; the driver is imported lazily so the
// lexical-only deployment never pays for (or breaks on) it.
let mongoClientPromise: Promise<any> | null = null;
async function mongoCollection(uri: string): Promise<any | null> {
  try {
    if (!mongoClientPromise) {
      mongoClientPromise = (async () => {
        // Runtime-only: the driver breaks the Nitro/unenv bundle if Vite resolves
        // it at build time, so load it untouched on the server instead.
        const specifier = "mongodb";
        const { MongoClient } = await import(/* @vite-ignore */ specifier);
        const client = new MongoClient(uri, { serverSelectionTimeoutMS: FETCH_TIMEOUT_MS });
        await client.connect();
        return client;
      })();
    }
    const client = await mongoClientPromise;
    return client.db(MONGO_DB).collection(MONGO_COLLECTION);
  } catch (error) {
    mongoClientPromise = null;
    console.warn("[semantic] atlas connect failed; lexical fallback:", error);
    return null;
  }
}

/** Stable chunk id: same content upserts in place, edits get a new chunk. */
function contentHash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function botFilter(botId?: string): Record<string, unknown> {
  return botId ? { $or: [{ bot_id: null }, { bot_id: botId }] } : {};
}

/**
 * Atlas $vectorSearch over the owner's indexed chunks of one kind.
 * Returns null when unconfigured/unreachable/empty-index so the caller
 * runs lexical search (and lazily indexes what it fetched).
 */
export async function atlasSemanticSearch(opts: {
  ownerId: string;
  botId?: string;
  kind: SemanticKind;
  query: string;
  limit: number;
}): Promise<SemanticHit[] | null> {
  const cfg = await semanticConfig();
  if (!cfg) return null;
  const vectors = await voyageEmbeddings([opts.query], "query");
  if (!vectors?.[0]) return null;
  const collection = await mongoCollection(cfg.mongoUri);
  if (!collection) return null;
  try {
    const rows = await collection
      .aggregate([
        {
          $vectorSearch: {
            index: ATLAS_VECTOR_INDEX,
            path: "embedding",
            queryVector: vectors[0],
            numCandidates: Math.max(100, opts.limit * 20),
            limit: opts.limit * 3,
            filter: { user_id: opts.ownerId, kind: opts.kind, ...botFilter(opts.botId) },
          },
        },
        {
          $project: {
            _id: 0,
            source_id: 1,
            title: 1,
            content: 1,
            score: { $meta: "vectorSearchScore" },
          },
        },
      ])
      .toArray();
    if (!rows.length) return null;
    // Best chunk per source document/memory, then cap.
    const best = new Map<string, SemanticHit>();
    for (const row of rows as Array<Record<string, unknown>>) {
      const hit: SemanticHit = {
        sourceId: String(row.source_id ?? ""),
        title: typeof row.title === "string" ? row.title : null,
        content: String(row.content ?? ""),
        score: typeof row.score === "number" ? row.score : 0,
      };
      if (!hit.sourceId || !hit.content) continue;
      const prev = best.get(hit.sourceId);
      if (!prev || hit.score > prev.score) best.set(hit.sourceId, hit);
    }
    const hits = [...best.values()].sort((a, b) => b.score - a.score).slice(0, opts.limit);
    return hits.length ? hits : null;
  } catch (error) {
    console.warn("[semantic] atlas vector search failed; lexical fallback:", error);
    return null;
  }
}

/**
 * Lazy backfill: embed + upsert chunks the lexical path just fetched, so
 * the Atlas index fills itself from real usage — no migration job, no
 * re-embedding the whole corpus per search. Fire-and-forget for callers;
 * bounded per call and fully fail-soft.
 */
export async function indexSemanticItems(opts: {
  ownerId: string;
  kind: SemanticKind;
  items: SemanticItem[];
}): Promise<number> {
  const cfg = await semanticConfig();
  if (!cfg) return 0;
  const items = opts.items
    .filter((i) => i.sourceId && i.content?.trim())
    .slice(0, MAX_INDEX_ITEMS_PER_CALL);
  if (!items.length) return 0;
  const vectors = await voyageEmbeddings(items.map((i) => i.content), "document");
  if (!vectors) return 0;
  const collection = await mongoCollection(cfg.mongoUri);
  if (!collection) return 0;
  try {
    const now = new Date();
    const ops = items.map((item, i) => ({
      updateOne: {
        filter: { _id: `${opts.kind}:${item.sourceId}:${contentHash(item.content)}` },
        update: {
          $set: {
            user_id: opts.ownerId,
            bot_id: item.botId ?? null,
            kind: opts.kind,
            source_id: item.sourceId,
            title: item.title ?? null,
            content: item.content,
            embedding: vectors[i],
            model: VOYAGE_MODEL,
            updated_at: now,
          },
        },
        upsert: true,
      },
    }));
    const res = await collection.bulkWrite(ops, { ordered: false });
    return (res.upsertedCount ?? 0) + (res.modifiedCount ?? 0);
  } catch (error) {
    console.warn("[semantic] atlas indexing failed (search unaffected):", error);
    return 0;
  }
}
