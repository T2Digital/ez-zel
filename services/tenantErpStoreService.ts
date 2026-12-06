import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getTitoStudioAuthToken } from './titoStudioFirestoreBridge';
import { isPostgresConfigured, pgDeleteTenantErp, pgLoadTenantErp, pgSaveTenantErp } from './postgresService';
import { getPersistentDataDir } from './persistentStorage';

const PROJECT_ID = process.env.TITO_STUDIO_PROJECT_ID || 't2-content-studio';
const FIRESTORE_SETTINGS_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/agency_settings`;
const getLocalDir = () => path.join(getPersistentDataDir(), 'tenant_erp_state');
const LEGACY_LOCAL_DIR = path.join(process.cwd(), 'data', 'tenant_erp_state');

const SHARD_KEYS = {
  catalog: ['products', 'broadcasts', 'discountCodes', 'storefrontSettings', 'settings', 'counters', 'appCustomization'] as const,
  orders: ['orders', 'notifications'] as const,
  sales: ['dailySales', 'treasury', 'expenses', 'dailyReview'] as const,
  ops: [
    'employees',
    'advances',
    'attendance',
    'payroll',
    'suppliers',
    'purchaseOrders',
    'payments',
    'stockTransfers',
    'users',
  ] as const,
};

function ensureLocalDir() {
  const dir = getLocalDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function normalizeSlugKey(slug: string): string {
  return String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'default';
}

/**
 * Generates an independent high-entropy random password per tenant/brand.
 * Never derived from phone numbers, brand slugs, or shared defaults.
 */
export function generateStrongTenantPassword(): string {
  return `T2!${crypto.randomBytes(12).toString('base64url')}`;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, s, 64).toString('hex');
  return { hash, salt: s };
}

export function verifyPasswordHash(password: string, hash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(hash, 'hex');
    return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

async function readShardDocWithMeta(docId: string): Promise<{ data: Record<string, any>; updatedAtMs: number } | null> {
  try {
    const token = await getTitoStudioAuthToken().catch(() => null);
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${FIRESTORE_SETTINGS_URL}/${encodeURIComponent(docId)}`, {
      headers,
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return null;
    const doc: any = await res.json();
    const rawJson = doc?.fields?.stateJson?.stringValue;
    if (!rawJson) return null;
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;
    const updatedAtStr = doc?.fields?.updatedAt?.stringValue || '';
    const updatedAtMs = updatedAtStr ? new Date(updatedAtStr).getTime() || 0 : 0;
    return { data: parsed, updatedAtMs };
  } catch {
    return null;
  }
}

async function readShardDoc(docId: string): Promise<Record<string, any> | null> {
  const res = await readShardDocWithMeta(docId);
  return res ? res.data : null;
}

async function writeShardDoc(docId: string, key: string, shard: string, data: Record<string, any>): Promise<void> {
  try {
    const token = await getTitoStudioAuthToken().catch(() => null);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    await fetch(`${FIRESTORE_SETTINGS_URL}/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        fields: {
          slug: { stringValue: key },
          shard: { stringValue: shard },
          updatedAt: { stringValue: new Date().toISOString() },
          stateJson: { stringValue: JSON.stringify(data) }
        }
      }),
      signal: AbortSignal.timeout(6000)
    });
  } catch {}
}

function pickShardKeys(source: Record<string, any>, keys: readonly string[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k of keys) {
    if (k in source && source[k] !== undefined) out[k] = source[k];
  }
  return out;
}

export async function loadTenantErpState(slug: string): Promise<Record<string, any>> {
  const key = normalizeSlugKey(slug);
  ensureLocalDir();
  const localPath = path.join(getLocalDir(), `${key}.json`);
  const legacyPath = path.join(LEGACY_LOCAL_DIR, `${key}.json`);
  let localData: Record<string, any> = {};
  const sourceFile = fs.existsSync(localPath) ? localPath : fs.existsSync(legacyPath) ? legacyPath : '';
  if (sourceFile) {
    try { localData = JSON.parse(fs.readFileSync(sourceFile, 'utf8')); } catch {}
  }

  const localUpdatedAtMs = localData?.updatedAt ? new Date(String(localData.updatedAt)).getTime() || 0 : 0;

  if (isPostgresConfigured()) {
    try {
      const pgRec = await pgLoadTenantErp(key);
      if (pgRec) {
        const pgMs = pgRec.updatedAt ? new Date(pgRec.updatedAt).getTime() || 0 : 0;
        const pgMerged = {
          ...localData,
          ...(pgMs >= localUpdatedAtMs ? pgRec.state : localData),
          ...((pgRec.authRecord && (!localData.__auth || pgMs >= localUpdatedAtMs))
            ? { __auth: pgRec.authRecord }
            : {}),
        };
        try { fs.writeFileSync(localPath, JSON.stringify(pgMerged, null, 2), 'utf8'); } catch {}
        return pgMerged;
      } else if (Object.keys(localData).length > 0) {
        await pgSaveTenantErp(key, localData, localData.__auth || null);
      }
    } catch {}
  }

  try {
    const [catalog, orders, sales, ops, authRec] = await Promise.all([
      readShardDocWithMeta(`t2_erp_${key}__catalog`),
      readShardDocWithMeta(`t2_erp_${key}__orders`),
      readShardDocWithMeta(`t2_erp_${key}__sales`),
      readShardDocWithMeta(`t2_erp_${key}__ops`),
      readShardDocWithMeta(`t2_erp_${key}__auth`),
    ]);

    const shouldOverlay = (meta: { data: Record<string, any>; updatedAtMs: number } | null): meta is { data: Record<string, any>; updatedAtMs: number } =>
      Boolean(meta && (!localUpdatedAtMs || meta.updatedAtMs > localUpdatedAtMs));

    const hasRemoteOverlay =
      shouldOverlay(catalog) ||
      shouldOverlay(orders) ||
      shouldOverlay(sales) ||
      shouldOverlay(ops) ||
      shouldOverlay(authRec);

    if (hasRemoteOverlay) {
      const merged: Record<string, any> = {
        ...localData,
        ...(shouldOverlay(catalog) ? catalog.data : {}),
        ...(shouldOverlay(orders) ? orders.data : {}),
        ...(shouldOverlay(sales) ? sales.data : {}),
        ...(shouldOverlay(ops) ? ops.data : {}),
        ...(shouldOverlay(authRec) ? { __auth: authRec.data } : {}),
      };
      try {
        fs.writeFileSync(localPath, JSON.stringify(merged, null, 2), 'utf8');
      } catch {}
      if (isPostgresConfigured()) {
        void pgSaveTenantErp(key, merged, merged.__auth || null).catch(() => {});
      }
      return merged;
    }
  } catch {}

  return localData;
}

export async function saveTenantErpState(slug: string, partialState: Record<string, any>): Promise<Record<string, any>> {
  const key = normalizeSlugKey(slug);
  ensureLocalDir();
  const localPath = path.join(getLocalDir(), `${key}.json`);
  const existing = await loadTenantErpState(key);
  let nextState: Record<string, any> = {
    ...existing,
    ...partialState,
    updatedAt: new Date().toISOString()
  };

  if (isPostgresConfigured()) {
    const pgSaved = await pgSaveTenantErp(key, partialState, partialState.__auth);
    if (pgSaved) {
      nextState = pgSaved;
    }
  }

  try {
    fs.writeFileSync(localPath, JSON.stringify(nextState, null, 2), 'utf8');
  } catch {}

  const writes: Promise<void>[] = [];
  for (const [shardName, shardKeyList] of Object.entries(SHARD_KEYS) as Array<[keyof typeof SHARD_KEYS, readonly string[]]>) {
    const incomingForShard = pickShardKeys(partialState, shardKeyList);
    if (Object.keys(incomingForShard).length > 0) {
      const mergedShard = {
        ...pickShardKeys(nextState, shardKeyList),
        ...incomingForShard,
      };
      writes.push(writeShardDoc(`t2_erp_${key}__${shardName}`, key, shardName, mergedShard));
    }
  }
  if (partialState.__auth && typeof partialState.__auth === 'object') {
    writes.push(writeShardDoc(`t2_erp_${key}__auth`, key, 'auth', partialState.__auth));
  }

  if (writes.length > 0) {
    await Promise.all(writes);
  }

  return nextState;
}

export async function deleteTenantErpState(slug: string): Promise<void> {
  const key = normalizeSlugKey(slug);
  for (const fp of [
    path.join(getLocalDir(), `${key}.json`),
    path.join(LEGACY_LOCAL_DIR, `${key}.json`),
  ]) {
    try {
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    } catch {}
  }

  if (isPostgresConfigured()) {
    await pgDeleteTenantErp(key).catch(() => false);
  }

  try {
    const token = await getTitoStudioAuthToken().catch(() => null);
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    const shards = ['catalog', 'orders', 'sales', 'ops', 'auth'];
    await Promise.allSettled(
      shards.map((shardName) =>
        fetch(`${FIRESTORE_SETTINGS_URL}/${encodeURIComponent(`t2_erp_${key}__${shardName}`)}`, {
          method: 'DELETE',
          headers,
          signal: AbortSignal.timeout(5000),
        })
      )
    );
  } catch {}
}

export async function getTenantPasswordRecord(slug: string): Promise<{ hash: string; salt: string; updatedAt?: string } | null> {
  const key = normalizeSlugKey(slug);
  if (isPostgresConfigured()) {
    const pgRec = await pgLoadTenantErp(key);
    if (pgRec?.authRecord?.hash && pgRec?.authRecord?.salt) {
      return pgRec.authRecord as { hash: string; salt: string; updatedAt?: string };
    }
  }
  const [remoteAuth, state] = await Promise.all([
    readShardDoc(`t2_erp_${key}__auth`),
    loadTenantErpState(slug),
  ]);
  const localAuth = state?.__auth;
  const localMs = localAuth?.updatedAt ? new Date(String(localAuth.updatedAt)).getTime() || 0 : 0;
  const remoteMs = remoteAuth?.updatedAt ? new Date(String(remoteAuth.updatedAt)).getTime() || 0 : 0;

  if (localAuth?.hash && localAuth?.salt && (!remoteAuth?.hash || localMs >= remoteMs)) {
    return localAuth;
  }
  if (remoteAuth?.hash && remoteAuth?.salt) {
    return remoteAuth as { hash: string; salt: string; updatedAt?: string };
  }
  return null;
}

export async function setTenantPasswordRecord(slug: string, newPassword: string): Promise<void> {
  const key = normalizeSlugKey(slug);
  const { hash, salt } = hashPassword(newPassword);
  const authRec = { hash, salt, updatedAt: new Date().toISOString() };
  await saveTenantErpState(slug, { __auth: authRec });
  await writeShardDoc(`t2_erp_${key}__auth`, key, 'auth', authRec);
}

export async function sendZeroTouchOnboardingPacket(input: {
  brandId: string;
  slug: string;
  brandName: string;
  phone?: string;
  liveAppUrl: string;
  adminEmail: string;
  tempPassword?: string;
}): Promise<{ whatsappSent: boolean; telegramSent: boolean }> {
  const { signClientPortalToken } = await import('../routes/tenantErpRoutes');
  const portalToken = signClientPortalToken(input.brandId);
  const studioPortalUrl = `${(process.env.TITO_STUDIO_PUBLIC_URL || 'https://studio.t2os.app').replace(/\/$/, '')}/?view=clientPortal&brandId=${encodeURIComponent(input.brandId)}&embed=1`;
  const agentPortalUrl = `https://agent.t2os.app/embed/crm?brandId=${encodeURIComponent(input.brandId)}&embed=1`;
  const unifiedPortalUrl = `https://t2os.app/client/${encodeURIComponent(input.brandId)}?token=${encodeURIComponent(portalToken)}`;
  const message =
    `🎉 *تم تفعيل وإطلاق منظومة ${input.brandName} بالكامل!*\n\n` +
    `🧭 *بوابة العميل الموحدة (الدخول المباشر SSO + الشوروم + الأيجنت):*\n${unifiedPortalUrl}\n\n` +
    `🌐 *رابط المتجر وتطبيق الإدارة:*\n${input.liveAppUrl}\n\n` +
    `🔐 *حساب الإدارة الموثّق:*\n` +
    `• البريد الإلكتروني: \`${input.adminEmail}\`\n` +
    `• 🔒 محمي بكلمة مرور عشوائية مشفّرة (ادخل مباشرة بضغطة واحدة عبر زر SSO في بوابة العميل أعلاه، أو عيّن كلمة مرورك الخاصة من إعدادات اللوحة).\n\n` +
    `🎨 *صالة العرض والاعتماد (Showroom):* ${studioPortalUrl}\n` +
    `🤖 *لوحة الوكيل الذكي:* ${agentPortalUrl}`;

  let whatsappSent = false;
  let telegramSent = false;

  try {
    const { titoStudioApi } = await import('./titoStudioApiClient');
    const { t2AgentApi } = await import('./t2AgentApiClient');
    if (input.phone && typeof (t2AgentApi as any)?.sendManualReply === 'function') {
      await t2AgentApi.sendManualReply(input.brandId, input.phone, message)
        .then(() => { whatsappSent = true; })
        .catch(() => {});
    }
    await titoStudioApi.sendAlertTest(input.brandId, message, 'onboarding')
      .then(() => { telegramSent = true; })
      .catch(() => {});
  } catch {}

  return { whatsappSent, telegramSent };
}
