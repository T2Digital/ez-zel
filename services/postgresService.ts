import { Pool } from "pg";

let pool: Pool | null = null;
let schemaReady = false;
let schemaInitPromise: Promise<boolean> | null = null;

export function isPostgresConfigured(): boolean {
  const url = String(process.env.DATABASE_URL || "").trim();
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export function getPgPool(): Pool | null {
  if (!isPostgresConfigured()) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX || 12),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
    pool.on("error", (err) => {
      console.warn("[Postgres] Pool error:", err?.message || err);
    });
  }
  return pool;
}

export async function initPostgresSchema(): Promise<boolean> {
  if (schemaReady) return true;
  const p = getPgPool();
  if (!p) return false;
  if (schemaInitPromise) return schemaInitPromise;

  schemaInitPromise = (async () => {
    try {
      await p.query(`
        CREATE TABLE IF NOT EXISTS t2_kv_store (
          doc_key TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS t2_tenants (
          canonical_id TEXT PRIMARY KEY,
          slug TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          industry TEXT,
          app_template TEXT NOT NULL DEFAULT 'products_erp',
          lifecycle_stage TEXT NOT NULL DEFAULT 'trial',
          subscription_status TEXT NOT NULL DEFAULT 'trial',
          plan_id TEXT NOT NULL DEFAULT 'trial_7d',
          plan_amount_egp INTEGER DEFAULT 0,
          trial_started_at TIMESTAMPTZ,
          trial_ends_at TIMESTAMPTZ,
          paid_expires_at TIMESTAMPTZ,
          tito_studio_id TEXT,
          agent_brand_id TEXT,
          store_url TEXT,
          dedicated_live_url TEXT,
          metadata JSONB DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS t2_tenant_erp_states (
          slug TEXT PRIMARY KEY,
          state JSONB NOT NULL DEFAULT '{}'::jsonb,
          auth_record JSONB,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS t2_ai_cost_ledger (
          id BIGSERIAL PRIMARY KEY,
          brand_id TEXT NOT NULL,
          service TEXT NOT NULL,
          operation TEXT NOT NULL,
          model TEXT NOT NULL,
          input_units INTEGER DEFAULT 0,
          output_units INTEGER DEFAULT 0,
          estimated_cost_usd NUMERIC(10,6) NOT NULL,
          estimated_cost_egp NUMERIC(10,4) NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_ai_cost_brand_date
          ON t2_ai_cost_ledger (brand_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS t2_subscriptions (
          order_id TEXT PRIMARY KEY,
          brand_id TEXT NOT NULL,
          brand_name TEXT,
          plan_id TEXT,
          plan_name TEXT,
          amount_egp INTEGER NOT NULL DEFAULT 0,
          billing_cycle TEXT DEFAULT 'monthly',
          payment_method TEXT,
          status TEXT NOT NULL DEFAULT 'pending',
          customer_email TEXT,
          customer_phone TEXT,
          proof_image_url TEXT,
          payload JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_subscriptions_brand_status
          ON t2_subscriptions (brand_id, status, updated_at DESC);

        CREATE TABLE IF NOT EXISTS t2_mindmap_notes (
          id TEXT PRIMARY KEY,
          owner_scope TEXT NOT NULL,
          brand_id TEXT NOT NULL DEFAULT 'global',
          text TEXT NOT NULL,
          done BOOLEAN NOT NULL DEFAULT FALSE,
          created_at BIGINT NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_mindmap_notes_scope_brand
          ON t2_mindmap_notes (owner_scope, brand_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS t2_brand_links (
          canonical_slug TEXT PRIMARY KEY,
          studio_clinic_id TEXT DEFAULT '',
          agent_brand_id TEXT DEFAULT '',
          owner_group TEXT NOT NULL DEFAULT 'tito_managed',
          operational_status TEXT NOT NULL DEFAULT 'active',
          owner_email TEXT DEFAULT '',
          owner_name TEXT DEFAULT '',
          owner_phone TEXT DEFAULT '',
          palette JSONB NOT NULL DEFAULT '{}'::jsonb,
          visibility_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_brand_links_group_status
          ON t2_brand_links (owner_group, operational_status);

        CREATE TABLE IF NOT EXISTS t2_workspace_visibility (
          scope_key TEXT PRIMARY KEY,
          config JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS t2_flow_tools (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT DEFAULT '',
          tool_url TEXT NOT NULL,
          input_selector TEXT DEFAULT '',
          submit_selector TEXT DEFAULT '',
          download_selector TEXT DEFAULT '',
          default_aspect_ratio TEXT DEFAULT '9:16',
          timeout_sec INT DEFAULT 360,
          enabled BOOLEAN DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS t2_flow_jobs (
          id TEXT PRIMARY KEY,
          tool_id TEXT NOT NULL,
          brand_id TEXT NOT NULL,
          clinic_id TEXT DEFAULT '',
          prompt TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'queued',
          video_url TEXT DEFAULT '',
          studio_content_id TEXT DEFAULT '',
          screenshot_data_url TEXT DEFAULT '',
          error_message TEXT DEFAULT '',
          logs JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_flow_jobs_created
          ON t2_flow_jobs (created_at DESC);

        CREATE TABLE IF NOT EXISTS t2_pain_radar_leads (
          id TEXT PRIMARY KEY,
          source TEXT NOT NULL,
          brand_name TEXT NOT NULL,
          niche TEXT DEFAULT '',
          location TEXT DEFAULT '',
          website_url TEXT DEFAULT '',
          social_url TEXT DEFAULT '',
          phone TEXT DEFAULT '',
          email TEXT DEFAULT '',
          pain_summary TEXT DEFAULT '',
          pain_signals JSONB NOT NULL DEFAULT '[]'::jsonb,
          opportunity_score INT DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'discovered',
          audit_id TEXT DEFAULT '',
          provisioned_slug TEXT DEFAULT '',
          outreach_log JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_pain_radar_leads_score
          ON t2_pain_radar_leads (opportunity_score DESC, updated_at DESC);

        CREATE TABLE IF NOT EXISTS t2_mystery_shopper_audits (
          id TEXT PRIMARY KEY,
          lead_id TEXT DEFAULT '',
          target_name TEXT NOT NULL,
          target_url TEXT DEFAULT '',
          social_url TEXT DEFAULT '',
          whatsapp_phone TEXT DEFAULT '',
          channels_tested JSONB NOT NULL DEFAULT '[]'::jsonb,
          ux_score INT DEFAULT 0,
          catalog_extracted JSONB NOT NULL DEFAULT '[]'::jsonb,
          pricing_extracted JSONB NOT NULL DEFAULT '[]'::jsonb,
          friction_points JSONB NOT NULL DEFAULT '[]'::jsonb,
          quick_wins JSONB NOT NULL DEFAULT '[]'::jsonb,
          recommended_pitch TEXT DEFAULT '',
          deal_offer JSONB NOT NULL DEFAULT '{}'::jsonb,
          raw_evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_t2_mystery_shopper_audits_created
          ON t2_mystery_shopper_audits (created_at DESC);
      `);
      schemaReady = true;
      return true;
    } catch (err: any) {
      console.warn("[Postgres] Schema init failed:", err?.message || err);
      schemaInitPromise = null;
      return false;
    }
  })();

  return schemaInitPromise;
}

export async function pingPostgres(): Promise<{ configured: boolean; connected: boolean; latencyMs?: number; error?: string }> {
  if (!isPostgresConfigured()) return { configured: false, connected: false };
  const p = getPgPool();
  if (!p) return { configured: false, connected: false };
  const t0 = Date.now();
  try {
    await p.query("SELECT 1");
    return { configured: true, connected: true, latencyMs: Date.now() - t0 };
  } catch (err: any) {
    return { configured: true, connected: false, error: err?.message || "PG ping failed" };
  }
}

export async function pgGetKv<T = any>(docKey: string): Promise<T | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query("SELECT payload FROM t2_kv_store WHERE doc_key = $1", [docKey]);
    return res.rows[0]?.payload ?? null;
  } catch {
    return null;
  }
}

export async function pgSetKv(docKey: string, filename: string, payload: any): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  try {
    await p.query(
      `INSERT INTO t2_kv_store (doc_key, filename, payload, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (doc_key) DO UPDATE SET
         filename = EXCLUDED.filename,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [docKey, filename, JSON.stringify(payload)]
    );
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgSetKv(${docKey}) failed:`, err?.message);
    return false;
  }
}

export interface PgTenantRecord {
  canonicalId: string;
  slug: string;
  name: string;
  industry?: string;
  appTemplate?: string;
  lifecycleStage?: string;
  subscriptionStatus?: string;
  planId?: string;
  planAmountEgp?: number;
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  paidExpiresAt?: string | null;
  titoStudioId?: string;
  agentBrandId?: string;
  storeUrl?: string;
  dedicatedLiveUrl?: string;
  metadata?: Record<string, any>;
}

export async function pgUpsertTenant(entry: PgTenantRecord): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  try {
    await p.query(
      `INSERT INTO t2_tenants (
        canonical_id, slug, name, industry, app_template, lifecycle_stage,
        subscription_status, plan_id, plan_amount_egp,
        trial_started_at, trial_ends_at, paid_expires_at,
        tito_studio_id, agent_brand_id, store_url, dedicated_live_url, metadata, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,NOW())
      ON CONFLICT (canonical_id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        industry = COALESCE(EXCLUDED.industry, t2_tenants.industry),
        app_template = COALESCE(EXCLUDED.app_template, t2_tenants.app_template),
        lifecycle_stage = COALESCE(EXCLUDED.lifecycle_stage, t2_tenants.lifecycle_stage),
        subscription_status = COALESCE(EXCLUDED.subscription_status, t2_tenants.subscription_status),
        plan_id = COALESCE(EXCLUDED.plan_id, t2_tenants.plan_id),
        plan_amount_egp = COALESCE(EXCLUDED.plan_amount_egp, t2_tenants.plan_amount_egp),
        trial_started_at = COALESCE(EXCLUDED.trial_started_at, t2_tenants.trial_started_at),
        trial_ends_at = COALESCE(EXCLUDED.trial_ends_at, t2_tenants.trial_ends_at),
        paid_expires_at = COALESCE(EXCLUDED.paid_expires_at, t2_tenants.paid_expires_at),
        tito_studio_id = COALESCE(EXCLUDED.tito_studio_id, t2_tenants.tito_studio_id),
        agent_brand_id = COALESCE(EXCLUDED.agent_brand_id, t2_tenants.agent_brand_id),
        store_url = COALESCE(EXCLUDED.store_url, t2_tenants.store_url),
        dedicated_live_url = COALESCE(EXCLUDED.dedicated_live_url, t2_tenants.dedicated_live_url),
        metadata = t2_tenants.metadata || EXCLUDED.metadata,
        updated_at = NOW()`,
      [
        entry.canonicalId,
        entry.slug,
        entry.name,
        entry.industry || null,
        entry.appTemplate || "products_erp",
        entry.lifecycleStage || "trial",
        entry.subscriptionStatus || "trial",
        entry.planId || "trial_7d",
        Number(entry.planAmountEgp || 0),
        entry.trialStartedAt || null,
        entry.trialEndsAt || null,
        entry.paidExpiresAt || null,
        entry.titoStudioId || entry.canonicalId,
        entry.agentBrandId || entry.slug,
        entry.storeUrl || null,
        entry.dedicatedLiveUrl || null,
        JSON.stringify(entry.metadata || {}),
      ]
    );
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgUpsertTenant(${entry.slug}) failed:`, err?.message);
    return false;
  }
}

export async function pgGetAllTenants(): Promise<any[]> {
  if (!(await initPostgresSchema())) return [];
  const p = getPgPool();
  if (!p) return [];
  try {
    const res = await p.query("SELECT * FROM t2_tenants ORDER BY updated_at DESC");
    return res.rows || [];
  } catch {
    return [];
  }
}

export async function pgGetTenantBySlugOrId(needle: string): Promise<any | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const clean = String(needle || "").trim().toLowerCase();
    const res = await p.query(
      `SELECT * FROM t2_tenants
       WHERE LOWER(slug) = $1 OR LOWER(canonical_id) = $1 OR LOWER(tito_studio_id) = $1 OR LOWER(agent_brand_id) = $1
       LIMIT 1`,
      [clean]
    );
    return res.rows[0] || null;
  } catch {
    return null;
  }
}

export async function pgLoadTenantErp(slug: string): Promise<{ state: Record<string, any>; authRecord: any; updatedAt?: string } | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query(
      "SELECT state, auth_record, updated_at FROM t2_tenant_erp_states WHERE slug = $1",
      [slug]
    );
    if (!res.rows[0]) return null;
    const row = res.rows[0];
    return {
      state: row.state && typeof row.state === "object" ? row.state : {},
      authRecord: row.auth_record || null,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
    };
  } catch {
    return null;
  }
}

export async function pgSaveTenantErp(
  slug: string,
  partialState: Record<string, any>,
  authRecord?: Record<string, any> | null
): Promise<Record<string, any> | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  const client = await p.connect();
  try {
    await client.query("BEGIN");
    const existingRes = await client.query(
      "SELECT state, auth_record FROM t2_tenant_erp_states WHERE slug = $1 FOR UPDATE",
      [slug]
    );
    const existingState = existingRes.rows[0]?.state && typeof existingRes.rows[0].state === "object"
      ? existingRes.rows[0].state
      : {};
    const existingAuth = existingRes.rows[0]?.auth_record || null;

    const cleanIncoming = { ...partialState };
    const nextAuth = authRecord !== undefined
      ? authRecord
      : (cleanIncoming.__auth || existingAuth);
    delete cleanIncoming.__auth;

    const mergedState = {
      ...existingState,
      ...cleanIncoming,
      updatedAt: new Date().toISOString(),
    };

    await client.query(
      `INSERT INTO t2_tenant_erp_states (slug, state, auth_record, updated_at)
       VALUES ($1, $2::jsonb, $3::jsonb, NOW())
       ON CONFLICT (slug) DO UPDATE SET
         state = EXCLUDED.state,
         auth_record = COALESCE(EXCLUDED.auth_record, t2_tenant_erp_states.auth_record),
         updated_at = NOW()`,
      [slug, JSON.stringify(mergedState), nextAuth ? JSON.stringify(nextAuth) : null]
    );
    await client.query("COMMIT");
    return {
      ...mergedState,
      ...(nextAuth ? { __auth: nextAuth } : {}),
    };
  } catch (err: any) {
    await client.query("ROLLBACK").catch(() => {});
    console.warn(`[Postgres] pgSaveTenantErp(${slug}) failed:`, err?.message);
    return null;
  } finally {
    client.release();
  }
}

export async function pgRecordAiUsage(entry: {
  brandId: string;
  service: string;
  operation: string;
  model: string;
  inputUnits?: number;
  outputUnits?: number;
  estimatedCostUsd: number;
  estimatedCostEgp: number;
}): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  try {
    await p.query(
      `INSERT INTO t2_ai_cost_ledger
       (brand_id, service, operation, model, input_units, output_units, estimated_cost_usd, estimated_cost_egp)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        entry.brandId || "system",
        entry.service,
        entry.operation,
        entry.model,
        Math.round(Number(entry.inputUnits || 0)),
        Math.round(Number(entry.outputUnits || 0)),
        Number(entry.estimatedCostUsd || 0),
        Number(entry.estimatedCostEgp || 0),
      ]
    );
    return true;
  } catch {
    return false;
  }
}

export async function pgGetAiUsageSummary(days = 30): Promise<any[]> {
  if (!(await initPostgresSchema())) return [];
  const p = getPgPool();
  if (!p) return [];
  try {
    const safeDays = Math.max(1, Math.min(365, Number(days) || 30));
    const res = await p.query(
      `SELECT
         brand_id AS "brandId",
         operation,
         COUNT(*)::int AS calls,
         SUM(estimated_cost_usd)::float AS "totalUsd",
         SUM(estimated_cost_egp)::float AS "totalEgp"
       FROM t2_ai_cost_ledger
       WHERE created_at >= NOW() - ($1 || ' days')::interval
       GROUP BY brand_id, operation`,
      [String(safeDays)]
    );
    return res.rows || [];
  } catch {
    return [];
  }
}

export async function pgDeleteBrandCostLedger(brandId: string): Promise<void> {
  if (!(await initPostgresSchema()) || !brandId) return;
  const p = getPgPool();
  if (!p) return;
  try {
    await p.query("DELETE FROM t2_ai_cost_ledger WHERE brand_id = $1", [brandId]);
  } catch {}
}

export async function pgExportAllTablesForBackup(): Promise<Record<string, any> | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const [kv, tenants, erp, aiRecent, subs, notes, brandLinks, vis, flowTools, flowJobs, radarLeads, audits] = await Promise.all([
      p.query("SELECT doc_key, filename, payload, updated_at FROM t2_kv_store"),
      p.query("SELECT * FROM t2_tenants"),
      p.query("SELECT slug, state, auth_record, updated_at FROM t2_tenant_erp_states"),
      p.query("SELECT * FROM t2_ai_cost_ledger ORDER BY id DESC LIMIT 5000"),
      p.query("SELECT * FROM t2_subscriptions ORDER BY updated_at DESC LIMIT 1000"),
      p.query("SELECT * FROM t2_mindmap_notes ORDER BY created_at DESC LIMIT 1000"),
      p.query("SELECT * FROM t2_brand_links ORDER BY updated_at DESC LIMIT 2000"),
      p.query("SELECT * FROM t2_workspace_visibility"),
      p.query("SELECT * FROM t2_flow_tools"),
      p.query("SELECT id, tool_id, brand_id, clinic_id, prompt, status, video_url, studio_content_id, error_message, logs, created_at, updated_at FROM t2_flow_jobs ORDER BY created_at DESC LIMIT 500"),
      p.query("SELECT * FROM t2_pain_radar_leads ORDER BY updated_at DESC LIMIT 1000"),
      p.query("SELECT * FROM t2_mystery_shopper_audits ORDER BY created_at DESC LIMIT 500"),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      t2_kv_store: kv.rows,
      t2_tenants: tenants.rows,
      t2_tenant_erp_states: erp.rows,
      t2_ai_cost_ledger_recent: aiRecent.rows,
      t2_subscriptions: subs.rows,
      t2_mindmap_notes: notes.rows,
      t2_brand_links: brandLinks.rows,
      t2_workspace_visibility: vis.rows,
      t2_flow_tools: flowTools.rows,
      t2_flow_jobs: flowJobs.rows,
      t2_pain_radar_leads: radarLeads.rows,
      t2_mystery_shopper_audits: audits.rows,
    };
  } catch {
    return null;
  }
}

export async function pgDeleteTenant(slugOrId: string): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const clean = String(slugOrId || "").trim().toLowerCase();
  if (!clean) return false;
  try {
    await Promise.all([
      p.query(
        "DELETE FROM t2_tenants WHERE LOWER(slug) = $1 OR LOWER(canonical_id) = $1 OR LOWER(agent_brand_id) = $1",
        [clean]
      ),
      p.query("DELETE FROM t2_tenant_erp_states WHERE LOWER(slug) = $1", [clean]),
    ]);
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgDeleteTenant(${clean}) failed:`, err?.message);
    return false;
  }
}

export async function pgDeleteTenantErp(slug: string): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const clean = String(slug || "").trim().toLowerCase();
  if (!clean) return false;
  try {
    await p.query("DELETE FROM t2_tenant_erp_states WHERE LOWER(slug) = $1", [clean]);
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgDeleteTenantErp(${clean}) failed:`, err?.message);
    return false;
  }
}

function normalizePgSubscriptionRow(row: any): any {
  const payload = row?.payload && typeof row.payload === "object" ? row.payload : {};
  return {
    ...payload,
    orderId: payload.orderId || row.order_id,
    brandId: payload.brandId || row.brand_id,
    brandName: payload.brandName || row.brand_name || row.brand_id,
    planId: payload.planId || row.plan_id,
    planName: payload.planName || row.plan_name,
    amountEgp: payload.amountEgp !== undefined ? Number(payload.amountEgp) : Number(row.amount_egp || 0),
    billingCycle: payload.billingCycle || row.billing_cycle || "monthly",
    method: payload.method || row.payment_method,
    status: payload.status || row.status || "pending",
    customerEmail: payload.customerEmail || row.customer_email,
    customerPhone: payload.customerPhone || row.customer_phone,
    proofImageUrl: payload.proofImageUrl || row.proof_image_url,
    createdAt: payload.createdAt || (row.created_at ? new Date(row.created_at).toISOString() : undefined),
  };
}

export async function pgUpsertSubscription(record: Record<string, any>): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const orderId = String(record?.orderId || "").trim();
  if (!orderId) return false;
  try {
    await p.query(
      `INSERT INTO t2_subscriptions (
        order_id, brand_id, brand_name, plan_id, plan_name, amount_egp,
        billing_cycle, payment_method, status, customer_email, customer_phone,
        proof_image_url, payload, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,COALESCE($14::timestamptz, NOW()),NOW())
      ON CONFLICT (order_id) DO UPDATE SET
        brand_id = COALESCE(EXCLUDED.brand_id, t2_subscriptions.brand_id),
        brand_name = COALESCE(EXCLUDED.brand_name, t2_subscriptions.brand_name),
        plan_id = COALESCE(EXCLUDED.plan_id, t2_subscriptions.plan_id),
        plan_name = COALESCE(EXCLUDED.plan_name, t2_subscriptions.plan_name),
        amount_egp = CASE WHEN EXCLUDED.amount_egp > 0 THEN EXCLUDED.amount_egp ELSE t2_subscriptions.amount_egp END,
        billing_cycle = COALESCE(EXCLUDED.billing_cycle, t2_subscriptions.billing_cycle),
        payment_method = COALESCE(EXCLUDED.payment_method, t2_subscriptions.payment_method),
        status = COALESCE(EXCLUDED.status, t2_subscriptions.status),
        customer_email = COALESCE(EXCLUDED.customer_email, t2_subscriptions.customer_email),
        customer_phone = COALESCE(EXCLUDED.customer_phone, t2_subscriptions.customer_phone),
        proof_image_url = COALESCE(EXCLUDED.proof_image_url, t2_subscriptions.proof_image_url),
        payload = t2_subscriptions.payload || EXCLUDED.payload,
        updated_at = NOW()`,
      [
        orderId,
        String(record.brandId || "unknown"),
        record.brandName || record.brandId || null,
        record.planId || null,
        record.planName || null,
        Math.round(Number(record.amountEgp || 0)),
        record.billingCycle === "yearly" ? "yearly" : "monthly",
        record.method || record.activationSource || null,
        String(record.status || "pending"),
        record.customerEmail || null,
        record.customerPhone || null,
        record.proofImageUrl || null,
        JSON.stringify(record),
        record.createdAt ? new Date(record.createdAt).toISOString() : null,
      ]
    );
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgUpsertSubscription(${orderId}) failed:`, err?.message);
    return false;
  }
}

export async function pgListSubscriptions(limit = 500): Promise<any[] | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const safeLimit = Math.max(1, Math.min(2000, Number(limit) || 500));
    const res = await p.query(
      "SELECT * FROM t2_subscriptions ORDER BY updated_at DESC, created_at DESC LIMIT $1",
      [safeLimit]
    );
    return (res.rows || []).map(normalizePgSubscriptionRow);
  } catch (err: any) {
    console.warn("[Postgres] pgListSubscriptions failed:", err?.message);
    return null;
  }
}

export async function pgGetSubscriptionByOrderId(orderId: string): Promise<any | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  const cleanId = String(orderId || "").trim();
  if (!cleanId) return null;
  try {
    const res = await p.query("SELECT * FROM t2_subscriptions WHERE order_id = $1 LIMIT 1", [cleanId]);
    if (!res.rows[0]) return null;
    return normalizePgSubscriptionRow(res.rows[0]);
  } catch {
    return null;
  }
}

export async function pgSeedSubscriptionsIfMissing(records: any[]): Promise<number> {
  if (!Array.isArray(records) || records.length === 0) return 0;
  if (!(await initPostgresSchema())) return 0;
  const p = getPgPool();
  if (!p) return 0;
  let inserted = 0;
  for (const r of records) {
    const orderId = String(r?.orderId || "").trim();
    if (!orderId) continue;
    try {
      const res = await p.query(
        `INSERT INTO t2_subscriptions (
          order_id, brand_id, brand_name, plan_id, plan_name, amount_egp,
          billing_cycle, payment_method, status, customer_email, customer_phone,
          proof_image_url, payload, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,COALESCE($14::timestamptz, NOW()),NOW())
        ON CONFLICT (order_id) DO NOTHING`,
        [
          orderId,
          String(r.brandId || "unknown"),
          r.brandName || r.brandId || null,
          r.planId || null,
          r.planName || null,
          Math.round(Number(r.amountEgp || 0)),
          r.billingCycle === "yearly" ? "yearly" : "monthly",
          r.method || r.activationSource || null,
          String(r.status || "pending"),
          r.customerEmail || null,
          r.customerPhone || null,
          r.proofImageUrl || null,
          JSON.stringify(r),
          r.createdAt ? new Date(r.createdAt).toISOString() : null,
        ]
      );
      if (res.rowCount && res.rowCount > 0) inserted++;
    } catch {}
  }
  return inserted;
}

function normalizePgMindMapNoteRow(row: any) {
  return {
    id: String(row.id),
    ownerScope: String(row.owner_scope),
    brandId: String(row.brand_id || "global"),
    text: String(row.text || ""),
    done: Boolean(row.done),
    createdAt: Number(row.created_at || Date.now()),
  };
}

export async function pgListMindMapNotes(filter?: {
  ownerScope?: string;
  brandId?: string;
  isAdmin?: boolean;
}): Promise<any[] | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const conds: string[] = [];
    const params: any[] = [];
    const isAdmin = Boolean(filter?.isAdmin);
    const ownerScope = String(filter?.ownerScope || "").trim();
    const brandId = String(filter?.brandId || "").trim();

    if (!isAdmin && ownerScope) {
      params.push(ownerScope);
      conds.push(`owner_scope = $${params.length}`);
    }
    if (brandId && brandId !== "__ALL__" && brandId !== "global") {
      params.push(brandId);
      if (isAdmin) {
        conds.push(`(brand_id = $${params.length} OR brand_id = 'global')`);
      } else {
        conds.push(`brand_id = $${params.length}`);
      }
    }

    const where = conds.length > 0 ? `WHERE ${conds.join(" AND ")}` : "";
    const res = await p.query(
      `SELECT id, owner_scope, brand_id, text, done, created_at
       FROM t2_mindmap_notes
       ${where}
       ORDER BY created_at DESC
       LIMIT 600`,
      params
    );
    return (res.rows || []).map(normalizePgMindMapNoteRow);
  } catch (err: any) {
    console.warn("[Postgres] pgListMindMapNotes failed:", err?.message);
    return null;
  }
}

export async function pgGetMindMapNoteById(id: string): Promise<any | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query(
      "SELECT id, owner_scope, brand_id, text, done, created_at FROM t2_mindmap_notes WHERE id = $1 LIMIT 1",
      [String(id || "").trim()]
    );
    return res.rows[0] ? normalizePgMindMapNoteRow(res.rows[0]) : null;
  } catch {
    return null;
  }
}

export async function pgCreateMindMapNote(note: {
  id: string;
  ownerScope: string;
  brandId: string;
  text: string;
  done: boolean;
  createdAt: number;
}): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  try {
    await p.query(
      `INSERT INTO t2_mindmap_notes (id, owner_scope, brand_id, text, done, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO NOTHING`,
      [
        String(note.id),
        String(note.ownerScope),
        String(note.brandId || "global"),
        String(note.text),
        Boolean(note.done),
        Math.round(Number(note.createdAt || Date.now())),
      ]
    );
    return true;
  } catch (err: any) {
    console.warn("[Postgres] pgCreateMindMapNote failed:", err?.message);
    return false;
  }
}

export async function pgUpdateMindMapNote(
  id: string,
  patch: { done?: boolean; text?: string }
): Promise<any | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const sets: string[] = ["updated_at = NOW()"];
    const params: any[] = [String(id || "").trim()];
    if (typeof patch.done === "boolean") {
      params.push(patch.done);
      sets.push(`done = $${params.length}`);
    }
    if (typeof patch.text === "string" && patch.text.trim()) {
      params.push(patch.text.trim().slice(0, 400));
      sets.push(`text = $${params.length}`);
    }
    const res = await p.query(
      `UPDATE t2_mindmap_notes SET ${sets.join(", ")} WHERE id = $1
       RETURNING id, owner_scope, brand_id, text, done, created_at`,
      params
    );
    return res.rows[0] ? normalizePgMindMapNoteRow(res.rows[0]) : null;
  } catch {
    return null;
  }
}

export async function pgDeleteMindMapNote(id: string): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  try {
    const res = await p.query("DELETE FROM t2_mindmap_notes WHERE id = $1", [String(id || "").trim()]);
    return Boolean(res.rowCount && res.rowCount > 0);
  } catch {
    return false;
  }
}

export async function pgSeedMindMapNotesIfMissing(notes: any[]): Promise<number> {
  if (!Array.isArray(notes) || notes.length === 0) return 0;
  if (!(await initPostgresSchema())) return 0;
  const p = getPgPool();
  if (!p) return 0;
  let inserted = 0;
  for (const n of notes) {
    const id = String(n?.id || "").trim();
    const text = String(n?.text || "").trim().slice(0, 400);
    if (!id || !text) continue;
    try {
      const res = await p.query(
        `INSERT INTO t2_mindmap_notes (id, owner_scope, brand_id, text, done, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT (id) DO NOTHING`,
        [
          id,
          String(n.ownerScope || "admin"),
          String(n.brandId || "global"),
          text,
          Boolean(n.done),
          Math.round(Number(n.createdAt || Date.now())),
        ]
      );
      if (res.rowCount && res.rowCount > 0) inserted++;
    } catch {}
  }
  return inserted;
}

export interface PgBrandLinkRecord {
  canonicalSlug: string;
  studioClinicId?: string;
  agentBrandId?: string;
  ownerGroup?: "tito_managed" | "client";
  operationalStatus?: "active" | "suspended";
  ownerEmail?: string;
  ownerName?: string;
  ownerPhone?: string;
  palette?: Record<string, any>;
  visibilityOverrides?: Record<string, any>;
  updatedAt?: string;
}

function normalizePgBrandLinkRow(row: any): PgBrandLinkRecord {
  return {
    canonicalSlug: String(row?.canonical_slug || ""),
    studioClinicId: String(row?.studio_clinic_id || ""),
    agentBrandId: String(row?.agent_brand_id || ""),
    ownerGroup: row?.owner_group === "client" ? "client" : "tito_managed",
    operationalStatus: row?.operational_status === "suspended" ? "suspended" : "active",
    ownerEmail: String(row?.owner_email || ""),
    ownerName: String(row?.owner_name || ""),
    ownerPhone: String(row?.owner_phone || ""),
    palette: row?.palette && typeof row.palette === "object" ? row.palette : {},
    visibilityOverrides:
      row?.visibility_overrides && typeof row.visibility_overrides === "object" ? row.visibility_overrides : {},
    updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : undefined,
  };
}

export async function pgUpsertBrandLink(record: PgBrandLinkRecord): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const slug = String(record?.canonicalSlug || "").trim().toLowerCase();
  if (!slug) return false;
  try {
    await p.query(
      `INSERT INTO t2_brand_links (
        canonical_slug, studio_clinic_id, agent_brand_id, owner_group, operational_status,
        owner_email, owner_name, owner_phone, palette, visibility_overrides, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,NOW())
      ON CONFLICT (canonical_slug) DO UPDATE SET
        studio_clinic_id = COALESCE(NULLIF(EXCLUDED.studio_clinic_id, ''), t2_brand_links.studio_clinic_id),
        agent_brand_id = COALESCE(NULLIF(EXCLUDED.agent_brand_id, ''), t2_brand_links.agent_brand_id),
        owner_group = COALESCE(NULLIF($11, ''), t2_brand_links.owner_group),
        operational_status = COALESCE(NULLIF($12, ''), t2_brand_links.operational_status),
        owner_email = CASE WHEN $13 <> '' THEN EXCLUDED.owner_email ELSE t2_brand_links.owner_email END,
        owner_name = CASE WHEN $14 <> '' THEN EXCLUDED.owner_name ELSE t2_brand_links.owner_name END,
        owner_phone = CASE WHEN $15 <> '' THEN EXCLUDED.owner_phone ELSE t2_brand_links.owner_phone END,
        palette = CASE WHEN $16 THEN EXCLUDED.palette ELSE t2_brand_links.palette END,
        visibility_overrides = CASE WHEN $17 THEN EXCLUDED.visibility_overrides ELSE t2_brand_links.visibility_overrides END,
        updated_at = NOW()`,
      [
        slug,
        String(record.studioClinicId || "").trim(),
        String(record.agentBrandId || "").trim(),
        record.ownerGroup === "client" ? "client" : "tito_managed",
        record.operationalStatus === "suspended" ? "suspended" : "active",
        String(record.ownerEmail || "").trim().toLowerCase(),
        String(record.ownerName || "").trim(),
        String(record.ownerPhone || "").trim(),
        JSON.stringify(record.palette || {}),
        JSON.stringify(record.visibilityOverrides || {}),
        record.ownerGroup || "",
        record.operationalStatus || "",
        String(record.ownerEmail || "").trim(),
        String(record.ownerName || "").trim(),
        String(record.ownerPhone || "").trim(),
        Boolean(record.palette && Object.keys(record.palette).length > 0),
        Boolean(record.visibilityOverrides !== undefined),
      ]
    );
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgUpsertBrandLink(${slug}) failed:`, err?.message);
    return false;
  }
}

export async function pgGetBrandLink(canonicalSlug: string): Promise<PgBrandLinkRecord | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  const clean = String(canonicalSlug || "").trim().toLowerCase();
  if (!clean) return null;
  try {
    const res = await p.query(
      `SELECT * FROM t2_brand_links
       WHERE LOWER(canonical_slug) = $1 OR LOWER(studio_clinic_id) = $1 OR LOWER(agent_brand_id) = $1
       LIMIT 1`,
      [clean]
    );
    return res.rows[0] ? normalizePgBrandLinkRow(res.rows[0]) : null;
  } catch {
    return null;
  }
}

export async function pgListBrandLinks(): Promise<PgBrandLinkRecord[]> {
  if (!(await initPostgresSchema())) return [];
  const p = getPgPool();
  if (!p) return [];
  try {
    const res = await p.query("SELECT * FROM t2_brand_links ORDER BY updated_at DESC LIMIT 2000");
    return (res.rows || []).map(normalizePgBrandLinkRow);
  } catch {
    return [];
  }
}

export async function pgDeleteBrandLink(canonicalSlug: string): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const clean = String(canonicalSlug || "").trim().toLowerCase();
  if (!clean) return false;
  try {
    const res = await p.query("DELETE FROM t2_brand_links WHERE LOWER(canonical_slug) = $1", [clean]);
    return Boolean(res.rowCount && res.rowCount > 0);
  } catch {
    return false;
  }
}

export async function pgGetWorkspaceVisibility(scopeKey: string): Promise<Record<string, any> | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  const key = String(scopeKey || "").trim();
  if (!key) return null;
  try {
    const res = await p.query("SELECT config FROM t2_workspace_visibility WHERE scope_key = $1 LIMIT 1", [key]);
    return res.rows[0]?.config ?? null;
  } catch {
    return null;
  }
}

export async function pgUpsertWorkspaceVisibility(scopeKey: string, config: Record<string, any>): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const key = String(scopeKey || "").trim();
  if (!key) return false;
  try {
    await p.query(
      `INSERT INTO t2_workspace_visibility (scope_key, config, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (scope_key) DO UPDATE SET
         config = EXCLUDED.config,
         updated_at = NOW()`,
      [key, JSON.stringify(config || {})]
    );
    return true;
  } catch (err: any) {
    console.warn(`[Postgres] pgUpsertWorkspaceVisibility(${key}) failed:`, err?.message);
    return false;
  }
}

export async function pgListWorkspaceVisibility(): Promise<Record<string, any>> {
  if (!(await initPostgresSchema())) return {};
  const p = getPgPool();
  if (!p) return {};
  try {
    const res = await p.query("SELECT scope_key, config FROM t2_workspace_visibility");
    const out: Record<string, any> = {};
    for (const r of res.rows || []) {
      if (r?.scope_key) out[String(r.scope_key)] = r.config || {};
    }
    return out;
  } catch {
    return {};
  }
}

export interface PgFlowToolRecord {
  id: string;
  name: string;
  description?: string;
  toolUrl: string;
  inputSelector?: string;
  submitSelector?: string;
  downloadSelector?: string;
  defaultAspectRatio?: string;
  timeoutSec?: number;
  enabled?: boolean;
  updatedAt?: string;
}

export async function pgUpsertFlowTool(tool: PgFlowToolRecord): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const id = String(tool?.id || "").trim();
  if (!id || !tool?.name || !tool?.toolUrl) return false;
  try {
    await p.query(
      `INSERT INTO t2_flow_tools (
        id, name, description, tool_url, input_selector, submit_selector, download_selector,
        default_aspect_ratio, timeout_sec, enabled, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        tool_url = EXCLUDED.tool_url,
        input_selector = EXCLUDED.input_selector,
        submit_selector = EXCLUDED.submit_selector,
        download_selector = EXCLUDED.download_selector,
        default_aspect_ratio = EXCLUDED.default_aspect_ratio,
        timeout_sec = EXCLUDED.timeout_sec,
        enabled = EXCLUDED.enabled,
        updated_at = NOW()`,
      [
        id,
        String(tool.name),
        String(tool.description || ""),
        String(tool.toolUrl),
        String(tool.inputSelector || ""),
        String(tool.submitSelector || ""),
        String(tool.downloadSelector || ""),
        String(tool.defaultAspectRatio || "9:16"),
        Math.max(30, Math.min(900, Math.round(Number(tool.timeoutSec || 360)))),
        tool.enabled !== false,
      ]
    );
    return true;
  } catch {
    return false;
  }
}

export async function pgListFlowTools(): Promise<PgFlowToolRecord[] | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query("SELECT * FROM t2_flow_tools ORDER BY id ASC");
    return (res.rows || []).map((r: any) => ({
      id: String(r.id),
      name: String(r.name),
      description: String(r.description || ""),
      toolUrl: String(r.tool_url || ""),
      inputSelector: String(r.input_selector || ""),
      submitSelector: String(r.submit_selector || ""),
      downloadSelector: String(r.download_selector || ""),
      defaultAspectRatio: String(r.default_aspect_ratio || "9:16"),
      timeoutSec: Number(r.timeout_sec || 360),
      enabled: Boolean(r.enabled),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
    }));
  } catch {
    return null;
  }
}

export interface PgFlowJobRecord {
  id: string;
  toolId: string;
  brandId: string;
  clinicId?: string;
  prompt: string;
  status: string;
  videoUrl?: string;
  studioContentId?: string;
  screenshotDataUrl?: string;
  errorMessage?: string;
  logs?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export async function pgUpsertFlowJob(job: PgFlowJobRecord): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const id = String(job?.id || "").trim();
  if (!id) return false;
  try {
    await p.query(
      `INSERT INTO t2_flow_jobs (
        id, tool_id, brand_id, clinic_id, prompt, status, video_url, studio_content_id,
        screenshot_data_url, error_message, logs, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,NOW(),NOW())
      ON CONFLICT (id) DO UPDATE SET
        status = EXCLUDED.status,
        video_url = COALESCE(NULLIF(EXCLUDED.video_url, ''), t2_flow_jobs.video_url),
        studio_content_id = COALESCE(NULLIF(EXCLUDED.studio_content_id, ''), t2_flow_jobs.studio_content_id),
        screenshot_data_url = COALESCE(NULLIF(EXCLUDED.screenshot_data_url, ''), t2_flow_jobs.screenshot_data_url),
        error_message = EXCLUDED.error_message,
        logs = EXCLUDED.logs,
        updated_at = NOW()`,
      [
        id,
        String(job.toolId || ""),
        String(job.brandId || ""),
        String(job.clinicId || ""),
        String(job.prompt || ""),
        String(job.status || "queued"),
        String(job.videoUrl || ""),
        String(job.studioContentId || ""),
        String(job.screenshotDataUrl || "").slice(0, 250000),
        String(job.errorMessage || ""),
        JSON.stringify(Array.isArray(job.logs) ? job.logs.slice(0, 60) : []),
      ]
    );
    return true;
  } catch {
    return false;
  }
}

export async function pgListFlowJobs(limit = 50): Promise<PgFlowJobRecord[] | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query("SELECT * FROM t2_flow_jobs ORDER BY created_at DESC LIMIT $1", [
      Math.max(1, Math.min(200, limit)),
    ]);
    return (res.rows || []).map((r: any) => ({
      id: String(r.id),
      toolId: String(r.tool_id),
      brandId: String(r.brand_id),
      clinicId: String(r.clinic_id || ""),
      prompt: String(r.prompt || ""),
      status: String(r.status || "queued"),
      videoUrl: String(r.video_url || ""),
      studioContentId: String(r.studio_content_id || ""),
      screenshotDataUrl: String(r.screenshot_data_url || ""),
      errorMessage: String(r.error_message || ""),
      logs: Array.isArray(r.logs) ? r.logs : [],
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
    }));
  } catch {
    return null;
  }
}

export interface PgPainRadarLeadRecord {
  id: string;
  source: string;
  brandName: string;
  niche?: string;
  location?: string;
  websiteUrl?: string;
  socialUrl?: string;
  phone?: string;
  email?: string;
  painSummary?: string;
  painSignals?: string[];
  opportunityScore?: number;
  status?: string;
  auditId?: string;
  provisionedSlug?: string;
  outreachLog?: any[];
  createdAt?: string;
  updatedAt?: string;
}

function normalizePgPainLead(r: any): PgPainRadarLeadRecord {
  return {
    id: String(r.id),
    source: String(r.source || "radar"),
    brandName: String(r.brand_name || ""),
    niche: String(r.niche || ""),
    location: String(r.location || ""),
    websiteUrl: String(r.website_url || ""),
    socialUrl: String(r.social_url || ""),
    phone: String(r.phone || ""),
    email: String(r.email || ""),
    painSummary: String(r.pain_summary || ""),
    painSignals: Array.isArray(r.pain_signals) ? r.pain_signals : [],
    opportunityScore: Number(r.opportunity_score || 0),
    status: String(r.status || "discovered"),
    auditId: String(r.audit_id || ""),
    provisionedSlug: String(r.provisioned_slug || ""),
    outreachLog: Array.isArray(r.outreach_log) ? r.outreach_log : [],
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
  };
}

export async function pgUpsertPainRadarLead(lead: PgPainRadarLeadRecord): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const id = String(lead?.id || "").trim();
  if (!id || !lead?.brandName) return false;
  try {
    await p.query(
      `INSERT INTO t2_pain_radar_leads (
        id, source, brand_name, niche, location, website_url, social_url, phone, email,
        pain_summary, pain_signals, opportunity_score, status, audit_id, provisioned_slug, outreach_log,
        created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16::jsonb,NOW(),NOW())
      ON CONFLICT (id) DO UPDATE SET
        website_url = COALESCE(NULLIF(EXCLUDED.website_url, ''), t2_pain_radar_leads.website_url),
        social_url = COALESCE(NULLIF(EXCLUDED.social_url, ''), t2_pain_radar_leads.social_url),
        phone = COALESCE(NULLIF(EXCLUDED.phone, ''), t2_pain_radar_leads.phone),
        email = COALESCE(NULLIF(EXCLUDED.email, ''), t2_pain_radar_leads.email),
        pain_summary = COALESCE(NULLIF(EXCLUDED.pain_summary, ''), t2_pain_radar_leads.pain_summary),
        pain_signals = EXCLUDED.pain_signals,
        opportunity_score = GREATEST(t2_pain_radar_leads.opportunity_score, EXCLUDED.opportunity_score),
        status = EXCLUDED.status,
        audit_id = COALESCE(NULLIF(EXCLUDED.audit_id, ''), t2_pain_radar_leads.audit_id),
        provisioned_slug = COALESCE(NULLIF(EXCLUDED.provisioned_slug, ''), t2_pain_radar_leads.provisioned_slug),
        outreach_log = EXCLUDED.outreach_log,
        updated_at = NOW()`,
      [
        id,
        String(lead.source || "radar"),
        String(lead.brandName),
        String(lead.niche || ""),
        String(lead.location || ""),
        String(lead.websiteUrl || ""),
        String(lead.socialUrl || ""),
        String(lead.phone || ""),
        String(lead.email || ""),
        String(lead.painSummary || ""),
        JSON.stringify(Array.isArray(lead.painSignals) ? lead.painSignals : []),
        Math.max(0, Math.min(100, Math.round(Number(lead.opportunityScore || 0)))),
        String(lead.status || "discovered"),
        String(lead.auditId || ""),
        String(lead.provisionedSlug || ""),
        JSON.stringify(Array.isArray(lead.outreachLog) ? lead.outreachLog : []),
      ]
    );
    return true;
  } catch {
    return false;
  }
}

export async function pgListPainRadarLeads(limit = 200): Promise<PgPainRadarLeadRecord[] | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query(
      "SELECT * FROM t2_pain_radar_leads ORDER BY opportunity_score DESC, updated_at DESC LIMIT $1",
      [Math.max(1, Math.min(500, limit))]
    );
    return (res.rows || []).map(normalizePgPainLead);
  } catch {
    return null;
  }
}

export async function pgGetPainRadarLead(id: string): Promise<PgPainRadarLeadRecord | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query("SELECT * FROM t2_pain_radar_leads WHERE id = $1 LIMIT 1", [String(id || "").trim()]);
    return res.rows[0] ? normalizePgPainLead(res.rows[0]) : null;
  } catch {
    return null;
  }
}

export interface PgMysteryShopperAuditRecord {
  id: string;
  leadId?: string;
  targetName: string;
  targetUrl?: string;
  socialUrl?: string;
  whatsappPhone?: string;
  channelsTested?: string[];
  uxScore?: number;
  catalogExtracted?: any[];
  pricingExtracted?: any[];
  frictionPoints?: string[];
  quickWins?: string[];
  recommendedPitch?: string;
  dealOffer?: Record<string, any>;
  rawEvidence?: Record<string, any>;
  createdAt?: string;
}

function normalizePgAudit(r: any): PgMysteryShopperAuditRecord {
  return {
    id: String(r.id),
    leadId: String(r.lead_id || ""),
    targetName: String(r.target_name || ""),
    targetUrl: String(r.target_url || ""),
    socialUrl: String(r.social_url || ""),
    whatsappPhone: String(r.whatsapp_phone || ""),
    channelsTested: Array.isArray(r.channels_tested) ? r.channels_tested : [],
    uxScore: Number(r.ux_score || 0),
    catalogExtracted: Array.isArray(r.catalog_extracted) ? r.catalog_extracted : [],
    pricingExtracted: Array.isArray(r.pricing_extracted) ? r.pricing_extracted : [],
    frictionPoints: Array.isArray(r.friction_points) ? r.friction_points : [],
    quickWins: Array.isArray(r.quick_wins) ? r.quick_wins : [],
    recommendedPitch: String(r.recommended_pitch || ""),
    dealOffer: r.deal_offer && typeof r.deal_offer === "object" ? r.deal_offer : {},
    rawEvidence: r.raw_evidence && typeof r.raw_evidence === "object" ? r.raw_evidence : {},
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
  };
}

export async function pgInsertMysteryShopperAudit(audit: PgMysteryShopperAuditRecord): Promise<boolean> {
  if (!(await initPostgresSchema())) return false;
  const p = getPgPool();
  if (!p) return false;
  const id = String(audit?.id || "").trim();
  if (!id || !audit?.targetName) return false;
  try {
    await p.query(
      `INSERT INTO t2_mystery_shopper_audits (
        id, lead_id, target_name, target_url, social_url, whatsapp_phone, channels_tested,
        ux_score, catalog_extracted, pricing_extracted, friction_points, quick_wins,
        recommended_pitch, deal_offer, raw_evidence, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,$13,$14::jsonb,$15::jsonb,NOW())
      ON CONFLICT (id) DO UPDATE SET
        ux_score = EXCLUDED.ux_score,
        catalog_extracted = EXCLUDED.catalog_extracted,
        pricing_extracted = EXCLUDED.pricing_extracted,
        friction_points = EXCLUDED.friction_points,
        quick_wins = EXCLUDED.quick_wins,
        recommended_pitch = EXCLUDED.recommended_pitch,
        deal_offer = EXCLUDED.deal_offer,
        raw_evidence = EXCLUDED.raw_evidence`,
      [
        id,
        String(audit.leadId || ""),
        String(audit.targetName),
        String(audit.targetUrl || ""),
        String(audit.socialUrl || ""),
        String(audit.whatsappPhone || ""),
        JSON.stringify(Array.isArray(audit.channelsTested) ? audit.channelsTested : []),
        Math.max(0, Math.min(100, Math.round(Number(audit.uxScore || 0)))),
        JSON.stringify(Array.isArray(audit.catalogExtracted) ? audit.catalogExtracted : []),
        JSON.stringify(Array.isArray(audit.pricingExtracted) ? audit.pricingExtracted : []),
        JSON.stringify(Array.isArray(audit.frictionPoints) ? audit.frictionPoints : []),
        JSON.stringify(Array.isArray(audit.quickWins) ? audit.quickWins : []),
        String(audit.recommendedPitch || ""),
        JSON.stringify(audit.dealOffer || {}),
        JSON.stringify(audit.rawEvidence || {}),
      ]
    );
    return true;
  } catch {
    return false;
  }
}

export async function pgListMysteryShopperAudits(limit = 100): Promise<PgMysteryShopperAuditRecord[] | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query("SELECT * FROM t2_mystery_shopper_audits ORDER BY created_at DESC LIMIT $1", [
      Math.max(1, Math.min(300, limit)),
    ]);
    return (res.rows || []).map(normalizePgAudit);
  } catch {
    return null;
  }
}

export async function pgGetMysteryShopperAudit(id: string): Promise<PgMysteryShopperAuditRecord | null> {
  if (!(await initPostgresSchema())) return null;
  const p = getPgPool();
  if (!p) return null;
  try {
    const res = await p.query("SELECT * FROM t2_mystery_shopper_audits WHERE id = $1 LIMIT 1", [String(id || "").trim()]);
    return res.rows[0] ? normalizePgAudit(res.rows[0]) : null;
  } catch {
    return null;
  }
}
