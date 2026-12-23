import fs from "fs";
import path from "path";
import {
  isPostgresConfigured,
  initPostgresSchema,
  pgGetKv,
  pgSetKv,
  pgListSubscriptions,
  pgSeedSubscriptionsIfMissing,
  pgListMindMapNotes,
  pgSeedMindMapNotesIfMissing,
} from "./postgresService";

const kvMemoryCache = new Map<string, any>();

const storageDiagnostics = {
  pgWriteAttempts: 0,
  pgWriteFailures: 0,
  lastPgError: null as string | null,
  lastPgErrorAt: null as string | null,
  lastPgSuccessAt: null as string | null,
};

export function getStorageHealthDiagnostics() {
  return {
    postgresConfigured: isPostgresConfigured(),
    storageMode: isPostgresPrimaryMode() ? "postgres_primary" : "hybrid_json_pg",
    cachedKeysCount: kvMemoryCache.size,
    ...storageDiagnostics,
  };
}

export function isPostgresPrimaryMode(): boolean {
  return (
    isPostgresConfigured() &&
    String(process.env.STORAGE_MODE || "").trim().toLowerCase() === "postgres_primary"
  );
}

/**
 * Multi-replica safe PostgreSQL-first read helper.
 * When STORAGE_MODE=postgres_primary is active, reads straight from PostgreSQL so stateless replicas never drift.
 */
export async function readPersistentJsonAsync<T = any>(
  docKey: string,
  filename: string,
  defaultValue: T
): Promise<T> {
  if (isPostgresConfigured() && isPostgresPrimaryMode()) {
    try {
      const pgData = await pgGetKv(docKey);
      if (pgData !== null) {
        kvMemoryCache.set(filename, pgData);
        return pgData as T;
      }
    } catch (err: any) {
      storageDiagnostics.pgWriteFailures += 1;
      storageDiagnostics.lastPgError = String(err?.message || err || "PG read failed").slice(0, 220);
      storageDiagnostics.lastPgErrorAt = new Date().toISOString();
    }
  }
  return readPersistentJson<T>(filename, defaultValue);
}

/**
 * Multi-replica safe PostgreSQL-first write helper.
 * Ensures PostgreSQL is committed before resolving in postgres_primary mode.
 */
export async function savePersistentJsonAsync(
  docKey: string,
  filename: string,
  payload: any
): Promise<{ storage: "postgres" | "json"; ok: boolean }> {
  kvMemoryCache.set(filename, payload);
  if (isPostgresConfigured() && isPostgresPrimaryMode()) {
    storageDiagnostics.pgWriteAttempts += 1;
    try {
      const ok = await pgSetKv(docKey, filename, payload);
      if (ok) {
        storageDiagnostics.lastPgSuccessAt = new Date().toISOString();
        return { storage: "postgres", ok: true };
      }
      storageDiagnostics.pgWriteFailures += 1;
    } catch (err: any) {
      storageDiagnostics.pgWriteFailures += 1;
      storageDiagnostics.lastPgError = String(err?.message || err || "PG primary write failed").slice(0, 220);
      storageDiagnostics.lastPgErrorAt = new Date().toISOString();
    }
  }
  savePersistentJson(docKey, filename, payload);
  return { storage: "json", ok: true };
}

let firebaseProjectId = "";
let firebaseApiKey = "";

try {
  const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    firebaseProjectId = cfg.projectId || "";
    firebaseApiKey = cfg.apiKey || "";
  }
} catch {}

/**
 * Resolves the active data directory.
 * On Render, set PERSISTENT_DATA_DIR=/var/data when a Persistent Disk is mounted.
 * Falls back to ./data locally.
 */
export function getPersistentDataDir(): string {
  const baseDir = process.env.PERSISTENT_DATA_DIR || path.join(process.cwd(), "data");
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  return baseDir;
}

export function getPersistentFilePath(filename: string): string {
  return path.join(getPersistentDataDir(), filename);
}

let cachedIdToken: string | null = null;
let cachedTokenExp = 0;

async function getFirestoreAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!firebaseApiKey) return headers;
  if (cachedIdToken && Date.now() < cachedTokenExp) {
    headers.Authorization = `Bearer ${cachedIdToken}`;
    return headers;
  }

  const authFile = getPersistentFilePath("persistent_firestore_auth.json");
  try {
    if (fs.existsSync(authFile)) {
      const saved = JSON.parse(fs.readFileSync(authFile, "utf8"));
      if (saved?.refreshToken) {
        const res = await fetch(
          `https://securetoken.googleapis.com/v1/token?key=${firebaseApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(saved.refreshToken)}`,
            signal: AbortSignal.timeout(5000),
          }
        );
        if (res.ok) {
          const data: any = await res.json();
          if (data?.id_token) {
            cachedIdToken = data.id_token;
            cachedTokenExp = Date.now() + 50 * 60 * 1000;
            if (data.refresh_token && data.refresh_token !== saved.refreshToken) {
              writeJsonAtomic(authFile, { refreshToken: data.refresh_token, updatedAt: new Date().toISOString() });
            }
            headers.Authorization = `Bearer ${cachedIdToken}`;
            return headers;
          }
        }
      }
    }
  } catch {}

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${firebaseApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnSecureToken: true }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (res.ok) {
      const data: any = await res.json();
      if (data?.idToken) {
        cachedIdToken = data.idToken;
        cachedTokenExp = Date.now() + 50 * 60 * 1000;
        if (data.refreshToken) {
          writeJsonAtomic(authFile, { refreshToken: data.refreshToken, updatedAt: new Date().toISOString() });
        }
        headers.Authorization = `Bearer ${cachedIdToken}`;
      }
    }
  } catch {}

  return headers;
}

/**
 * Mirrors a JSON payload to Firestore `system_state/{docKey}` via REST API
 * so critical state survives Render ephemeral container restarts even without a paid disk.
 */
export async function mirrorStateToFirestore(docKey: string, payload: any): Promise<void> {
  if (!firebaseProjectId || !firebaseApiKey) return;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/system_state/${encodeURIComponent(
      docKey
    )}?key=${firebaseApiKey}`;
    const headers = await getFirestoreAuthHeaders();

    await fetch(url, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        fields: {
          jsonPayload: { stringValue: JSON.stringify(payload) },
          updatedAt: { stringValue: new Date().toISOString() },
        },
      }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (e: any) {
    console.warn(`[PersistentStorage] Firestore mirror skipped (${docKey}):`, e?.message);
  }
}

/**
 * Restores a JSON payload from Firestore `system_state/{docKey}` if local disk was wiped.
 */
export async function restoreStateFromFirestore<T = any>(docKey: string): Promise<T | null> {
  if (!firebaseProjectId || !firebaseApiKey) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/system_state/${encodeURIComponent(
      docKey
    )}?key=${firebaseApiKey}`;
    const headers = await getFirestoreAuthHeaders();

    const res = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const doc = await res.json();
    const raw = doc?.fields?.jsonPayload?.stringValue;
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Atomically writes JSON to disk via temp file + rename to prevent corruption under concurrent writes.
 */
export function writeJsonAtomic(filePath: string, payload: any): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

/**
 * Saves JSON both to persistent local disk AND asynchronously to Firestore cloud backup.
 */
export function savePersistentJson(docKey: string, filename: string, payload: any): void {
  const filePath = getPersistentFilePath(filename);
  kvMemoryCache.set(filename, payload);
  writeJsonAtomic(filePath, payload);
  if (isPostgresConfigured()) {
    storageDiagnostics.pgWriteAttempts += 1;
    void pgSetKv(docKey, filename, payload)
      .then((ok) => {
        if (ok) {
          storageDiagnostics.lastPgSuccessAt = new Date().toISOString();
        } else {
          storageDiagnostics.pgWriteFailures += 1;
          storageDiagnostics.lastPgError = `pgSetKv returned false for ${docKey}`;
          storageDiagnostics.lastPgErrorAt = new Date().toISOString();
        }
      })
      .catch((err: any) => {
        storageDiagnostics.pgWriteFailures += 1;
        storageDiagnostics.lastPgError = String(err?.message || err || "Unknown PG write error").slice(0, 220);
        storageDiagnostics.lastPgErrorAt = new Date().toISOString();
        console.warn(`[PersistentStorage] PostgreSQL sync failed for ${docKey}:`, storageDiagnostics.lastPgError);
      });
  }
  void mirrorStateToFirestore(docKey, payload);
}

/**
 * Reads JSON from in-memory cache, local disk, or falls back to defaultValue.
 */
export function readPersistentJson<T = any>(filename: string, defaultValue: T): T {
  try {
    const filePath = getPersistentFilePath(filename);
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
      kvMemoryCache.set(filename, parsed);
      return parsed;
    }
    if (kvMemoryCache.has(filename)) {
      return kvMemoryCache.get(filename) as T;
    }
  } catch {}
  return defaultValue;
}

export const CRITICAL_PERSISTENT_STATE_KEYS = [
  { docKey: "tenants_vault", filename: "tenants.json" },
  { docKey: "tenant_records", filename: "tenant_records.json" },
  { docKey: "paymob_subscriptions", filename: "paymob_subscriptions.json" },
  { docKey: "ezzel_clients", filename: "ezzel_clients.json" },
  { docKey: "briefing_preferences", filename: "briefing_preferences.json" },
  { docKey: "dispatched_briefings", filename: "dispatched_briefings.json" },
  { docKey: "t2_saas_plans_override", filename: "t2_saas_plans_override.json" },
  { docKey: "t2_dynamic_brain_config", filename: "t2_dynamic_brain_config.json" },
  { docKey: "t2_unified_brand_registry", filename: "t2_unified_brand_registry.json" },
  { docKey: "t2_brand_monthly_quotas", filename: "t2_brand_monthly_quotas.json" },
  { docKey: "t2_utm_attributions", filename: "t2_utm_attributions.json" },
  { docKey: "t2_social_publish_queue", filename: "t2_social_publish_queue.json" },
  { docKey: "t2_lifecycle_events", filename: "t2_lifecycle_events.json" },
  { docKey: "t2_brands_vault", filename: "brands.json" },
  { docKey: "t2_brand_hub_configs", filename: "brand_hub_configs.json" },
  { docKey: "social_scout_opportunities_v1", filename: "social_scout_opportunities_v1.json" },
  { docKey: "t2_ai_cost_ledger_local", filename: "ai_cost_ledger_local.json" },
  { docKey: "al_genedy_erp_state", filename: "al_genedy_erp_state.json" },
  { docKey: "backup_history", filename: "backup_history.json" },
  { docKey: "bookings", filename: "bookings.json" },
  { docKey: "campaigns", filename: "campaigns.json" },
  { docKey: "dropshipping_funnels", filename: "dropshipping_funnels.json" },
  { docKey: "dropshipping_orders", filename: "dropshipping_orders.json" },
  { docKey: "live_events", filename: "live_events.json" },
  { docKey: "messages", filename: "messages.json" },
  { docKey: "published_logs", filename: "published_logs.json" },
  { docKey: "tito_studio_cache", filename: "tito_studio_cache.json" },
  { docKey: "turbo_flow_queue", filename: "turbo_flow_queue.json" },
  { docKey: "t2_affiliate_commissions", filename: "t2_affiliate_commissions.json" },
  { docKey: "mindmap_notes_v1", filename: "mindmap_notes_v1.json" },
] as const;

/**
 * Hydrates local disk files from PostgreSQL (primary) or Firestore (legacy fallback) on server boot,
 * and seeds PostgreSQL automatically from existing local files when migrating for the first time.
 */
export async function hydrateCriticalStateOnBoot(): Promise<void> {
  const pgReady = isPostgresConfigured() ? await initPostgresSchema() : false;

  await Promise.allSettled(
    CRITICAL_PERSISTENT_STATE_KEYS.map(async (item) => {
      const localPath = getPersistentFilePath(item.filename);
      const localExists = fs.existsSync(localPath);

      if (pgReady) {
        const pgData = await pgGetKv(item.docKey);
        if (pgData !== null) {
          kvMemoryCache.set(item.filename, pgData);
          if (!localExists) {
            writeJsonAtomic(localPath, pgData);
            console.log(`[PersistentStorage] Hydrated ${item.filename} from PostgreSQL.`);
          }
          return;
        }
        if (localExists) {
          try {
            const parsed = JSON.parse(fs.readFileSync(localPath, "utf8"));
            kvMemoryCache.set(item.filename, parsed);
            await pgSetKv(item.docKey, item.filename, parsed);
            console.log(`[PersistentStorage] Migrated ${item.filename} -> PostgreSQL.`);
            return;
          } catch {}
        }
      }

      if (!localExists) {
        const cloudData = await restoreStateFromFirestore(item.docKey);
        if (cloudData) {
          kvMemoryCache.set(item.filename, cloudData);
          writeJsonAtomic(localPath, cloudData);
          if (pgReady) {
            await pgSetKv(item.docKey, item.filename, cloudData).catch(() => {});
          }
          console.log(`[PersistentStorage] Hydrated ${item.filename} from Firestore cloud backup.`);
        }
      }
    })
  );

  // One-time relational table migration & mirror sync for high-volume collections
  if (pgReady) {
    try {
      const localSubs = readPersistentJson<any[]>("paymob_subscriptions.json", []);
      if (Array.isArray(localSubs) && localSubs.length > 0) {
        const seededSubs = await pgSeedSubscriptionsIfMissing(localSubs);
        if (seededSubs > 0) {
          console.log(`[PersistentStorage] Seeded ${seededSubs} subscriptions into PostgreSQL t2_subscriptions.`);
        }
      }
      const pgSubs = await pgListSubscriptions(1000);
      if (Array.isArray(pgSubs) && pgSubs.length > 0) {
        kvMemoryCache.set("paymob_subscriptions.json", pgSubs);
        writeJsonAtomic(getPersistentFilePath("paymob_subscriptions.json"), pgSubs);
      }
    } catch {}

    try {
      const localNotes = readPersistentJson<any[]>("mindmap_notes_v1.json", []);
      if (Array.isArray(localNotes) && localNotes.length > 0) {
        const seededNotes = await pgSeedMindMapNotesIfMissing(localNotes);
        if (seededNotes > 0) {
          console.log(`[PersistentStorage] Seeded ${seededNotes} mind-map notes into PostgreSQL t2_mindmap_notes.`);
        }
      }
      const pgNotes = await pgListMindMapNotes({ isAdmin: true });
      if (Array.isArray(pgNotes) && pgNotes.length > 0) {
        kvMemoryCache.set("mindmap_notes_v1.json", pgNotes);
        writeJsonAtomic(getPersistentFilePath("mindmap_notes_v1.json"), pgNotes);
      }
    } catch {}
  }
}
