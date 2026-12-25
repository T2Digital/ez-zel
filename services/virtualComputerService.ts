import crypto from "crypto";
import http from "http";
import https from "https";
import {
  pgListFlowJobs,
  pgListFlowTools,
  pgUpsertFlowJob,
  pgUpsertFlowTool,
  type PgFlowJobRecord,
  type PgFlowToolRecord,
} from "./postgresService";
import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import { titoStudioApi } from "./titoStudioApiClient";
import { getUnifiedGrowthBrands } from "./obsidianVaultService";
import { broadcastGatewayEvent } from "./microservicesGateway";

export type FlowToolConfig = PgFlowToolRecord;
export type FlowJobRecord = PgFlowJobRecord;

const FLOW_TOOLS_FILE = "flow_tools.json";
const FLOW_JOBS_FILE = "flow_jobs.json";

const DEFAULT_FLOW_TOOLS: FlowToolConfig[] = [
  {
    id: "flow_tool_1",
    name: "ستوديو ميديا | Logo Fusion Engine v3 (أداة فلو 1)",
    description: "الأداة المخصّصة الأولى داخل Google Flow: إنتاج تلقائي (إعداد + سيناريو + تصوير + نهائي) مع دمج الشعار والممثل والموقع والمنتج.",
    toolUrl: "https://flow.google.com/shared/tool/7805d68f-1983-4937-982c-c72e33d41810",
    inputSelector: 'textarea[placeholder*="اوصف فكرة الإعلان"], textarea[placeholder], textarea',
    submitSelector: 'button:has-text("توليد الإعلان المدمج"), button:has-text("Generate"), button[type="submit"]',
    downloadSelector: 'button:has-text("تحميل"), button:has-text("Download"), a[download]',
    defaultAspectRatio: "9:16",
    timeoutSec: 360,
    enabled: true,
  },
  {
    id: "flow_tool_2",
    name: "استوديو إعلانات عيادات الأسنان الـ 6 (أداة فلو 2)",
    description: "أداة حملة الـ 6 عيادات المجمعة (مكة، كريستال، الشموخ، الخليج، سقطرى، حي الأسنان) — إنتاج فيديو لعيادة واحدة أو أوتوميشن كامل للـ 6 عيادات بضغطة واحدة.",
    toolUrl: "https://flow.google.com/shared/tool/953ba867-edb7-4326-a609-3580ed36277d",
    inputSelector: 'input[placeholder*="خصم"], input[type="text"], textarea',
    submitSelector: 'button:has-text("أوتوميشن كامل للـ 6 عيادات"), button:has-text("إنتاج فيديو العيادة بالكامل")',
    downloadSelector: 'button:has-text("دمج وتصدير الفيديو"), button:has-text("تحميل"), a[download]',
    defaultAspectRatio: "9:16",
    timeoutSec: 420,
    enabled: true,
  },
];

export function getVirtualComputerConfig() {
  const url = String(process.env.VIRTUAL_COMPUTER_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const secret =
    String(
      process.env.VIRTUAL_COMPUTER_SECRET ||
        process.env.ADMIN_API_SECRET ||
        process.env.TENANT_AUTH_SECRET ||
        ""
    ).trim() || "dev_vc_ephemeral_secret";
  return {
    configured: Boolean(url),
    url,
    secret,
  };
}

export function signVncToken(ttlMs = 15 * 60 * 1000): string {
  const { secret } = getVirtualComputerConfig();
  const payload = {
    role: "admin",
    nonce: crypto.randomBytes(8).toString("hex"),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyVncToken(token: string): boolean {
  if (!token) return false;
  const { secret } = getVirtualComputerConfig();
  try {
    const parts = String(token).split(".");
    if (parts.length !== 2) return false;
    const [encoded, sig] = parts;
    const expected = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return Boolean(parsed && typeof parsed.exp === "number" && Date.now() <= parsed.exp);
  } catch {
    return false;
  }
}

export async function listFlowTools(): Promise<FlowToolConfig[]> {
  const migrateLegacyTools = async (arr: FlowToolConfig[]): Promise<FlowToolConfig[]> => {
    let changed = false;
    const next = arr.map((t) => {
      const def = DEFAULT_FLOW_TOOLS.find((d) => d.id === t.id);
      if (def && (!t.toolUrl || t.toolUrl.includes("labs.google/fx/tools/flow"))) {
        changed = true;
        return { ...def, enabled: t.enabled !== false, updatedAt: new Date().toISOString() };
      }
      return t;
    });
    for (const def of DEFAULT_FLOW_TOOLS) {
      if (!next.some((x) => x.id === def.id)) {
        changed = true;
        next.push(def);
      }
    }
    if (changed) {
      for (const u of next) await pgUpsertFlowTool(u).catch(() => false);
      savePersistentJson("t2_flow_tools_v1", FLOW_TOOLS_FILE, next);
    }
    return next;
  };

  const pgList = await pgListFlowTools().catch(() => null);
  if (Array.isArray(pgList) && pgList.length > 0) {
    return await migrateLegacyTools(pgList);
  }
  const local = readPersistentJson<FlowToolConfig[]>(FLOW_TOOLS_FILE, []);
  if (Array.isArray(local) && local.length > 0) {
    return await migrateLegacyTools(local);
  }
  for (const t of DEFAULT_FLOW_TOOLS) {
    await pgUpsertFlowTool(t).catch(() => false);
  }
  savePersistentJson("t2_flow_tools_v1", FLOW_TOOLS_FILE, DEFAULT_FLOW_TOOLS);
  return DEFAULT_FLOW_TOOLS;
}

export async function saveFlowTool(toolId: string, patch: Partial<FlowToolConfig>): Promise<FlowToolConfig> {
  const existing = await listFlowTools();
  const cur = existing.find((t) => t.id === toolId) ||
    DEFAULT_FLOW_TOOLS.find((t) => t.id === toolId) || {
      id: toolId,
      name: patch.name || toolId,
      toolUrl: patch.toolUrl || "https://labs.google/fx/tools/flow",
    };
  const updated: FlowToolConfig = {
    ...cur,
    ...patch,
    id: toolId,
    name: String(patch.name ?? cur.name ?? toolId).trim(),
    toolUrl: String(patch.toolUrl ?? cur.toolUrl ?? "https://labs.google/fx/tools/flow").trim(),
    updatedAt: new Date().toISOString(),
  };
  await pgUpsertFlowTool(updated).catch(() => false);
  const merged = existing.some((t) => t.id === toolId)
    ? existing.map((t) => (t.id === toolId ? updated : t))
    : [...existing, updated];
  savePersistentJson("t2_flow_tools_v1", FLOW_TOOLS_FILE, merged);
  return updated;
}

export async function listFlowJobs(limit = 40): Promise<FlowJobRecord[]> {
  const pgJobs = await pgListFlowJobs(limit).catch(() => null);
  if (Array.isArray(pgJobs) && pgJobs.length > 0) {
    return pgJobs;
  }
  const local = readPersistentJson<FlowJobRecord[]>(FLOW_JOBS_FILE, []);
  return Array.isArray(local) ? local.slice(0, limit) : [];
}

async function saveFlowJobRecord(job: FlowJobRecord): Promise<void> {
  await pgUpsertFlowJob(job).catch(() => false);
  const local = readPersistentJson<FlowJobRecord[]>(FLOW_JOBS_FILE, []);
  const arr = Array.isArray(local) ? local : [];
  const next = [job, ...arr.filter((x) => x.id !== job.id)].slice(0, 100);
  savePersistentJson("t2_flow_jobs_v1", FLOW_JOBS_FILE, next);
}

export async function getVirtualComputerStatus() {
  const cfg = getVirtualComputerConfig();
  const [tools, recentJobs] = await Promise.all([listFlowTools(), listFlowJobs(25)]);

  let online = false;
  let workerHealth: any = null;
  if (cfg.configured) {
    try {
      const resp = await fetch(`${cfg.url}/health`, {
        signal: AbortSignal.timeout(3500),
      });
      if (resp.ok) {
        workerHealth = await resp.json().catch(() => null);
        online = Boolean(workerHealth?.ok);
      }
    } catch {
      online = false;
    }
  }

  const vncToken = signVncToken(20 * 60 * 1000);
  return {
    configured: cfg.configured,
    online,
    workerUrl: cfg.url || null,
    workerHealth,
    vncToken,
    vncProxyPath: `/api/admin/virtual-computer/vnc/vnc.html?autoconnect=true&resize=scale&path=${encodeURIComponent(
      `api/admin/virtual-computer/websockify?vncToken=${vncToken}`
    )}&vncToken=${encodeURIComponent(vncToken)}`,
    tools,
    recentJobs,
  };
}

export async function navigateVirtualComputer(url: string) {
  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      status: "awaiting_worker_setup",
      message: "حاوية الحاسوب الافتراضي غير مربوطة بعد (يرجى ضبط VIRTUAL_COMPUTER_URL).",
    };
  }
  const resp = await fetch(`${cfg.url}/api/navigate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-worker-secret": cfg.secret,
    },
    body: JSON.stringify({ url }),
    signal: AbortSignal.timeout(45000),
  });
  return await resp.json();
}

export async function captureVirtualComputerScreenshot() {
  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      status: "awaiting_worker_setup",
      message: "حاوية الحاسوب الافتراضي غير مربوطة بعد.",
    };
  }
  const resp = await fetch(`${cfg.url}/api/screenshot`, {
    headers: { "x-worker-secret": cfg.secret },
    signal: AbortSignal.timeout(15000),
  });
  return await resp.json();
}

export async function inspectUrlWithVirtualComputer(url: string) {
  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) return null;
  try {
    const resp = await fetch(`${cfg.url}/api/ux/inspect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-worker-secret": cfg.secret,
      },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(35000),
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

function normVcBrandKey(s: any): string {
  return String(s || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
}

const DENTAL_6_CANONICAL_SET = new Set([
  "alshomoukhdentistry",
  "crystalteeth",
  "socotradental",
  "alkhaligdental",
  "dentaldistrict",
  "meccadental",
]);

export interface BrandFlowContext {
  canonicalId: string;
  slug: string;
  brandName: string;
  industry: string;
  phone: string;
  slogan: string;
  city: string;
  dialect: string;
  appTemplate: string;
  liveUrl: string;
  titoStudioClinicId: string;
  agentBrandId: string;
  isDental6Clinic: boolean;
  logoUrl: string;
  productImageUrl: string;
  locationImageUrl: string;
  actorImageUrl: string;
  mediaAssets: {
    products: Array<{ id: string; url: string; name: string; price?: string }>;
    places: Array<{ id: string; url: string; name: string }>;
    staff: Array<{ id: string; url: string; name: string }>;
    other: Array<{ id: string; url: string; name: string }>;
  };
  lastOrganicSwarmAt: string | null;
  organicSwarmSource: string | null;
  organicSwarmPainCount: number;
}

export async function resolveBrandFlowContext(rawBrandId?: string): Promise<BrandFlowContext> {
  const { getBrandRegistryState } = await import("./brandRegistryService");
  const targetQuery = String(rawBrandId || "t2_digital_os").trim() || "t2_digital_os";
  const qKey = normVcBrandKey(targetQuery);

  const regState = getBrandRegistryState();
  const regEntries = Object.values(regState?.brands || {});
  const regEntry = regEntries.find(
    (e) =>
      normVcBrandKey(e.canonicalId) === qKey ||
      normVcBrandKey(e.slug) === qKey ||
      normVcBrandKey(e.titoStudioClinicId) === qKey ||
      normVcBrandKey(e.agentBrandId) === qKey ||
      (Array.isArray(e.mergedFromIds) && e.mergedFromIds.some((m) => normVcBrandKey(m) === qKey))
  );

  const brands = getUnifiedGrowthBrands();
  const matchedBrand: any = brands.find(
    (b: any) =>
      normVcBrandKey(b?.id) === qKey ||
      normVcBrandKey(b?.slug) === qKey ||
      (regEntry &&
        (normVcBrandKey(b?.id) === normVcBrandKey(regEntry.canonicalId) ||
          normVcBrandKey(b?.slug) === normVcBrandKey(regEntry.slug)))
  );

  const canonicalId = String(regEntry?.canonicalId || matchedBrand?.id || matchedBrand?.slug || targetQuery).trim();
  const slug = String(regEntry?.slug || matchedBrand?.slug || canonicalId).trim();
  const titoStudioClinicId = String(regEntry?.titoStudioClinicId || matchedBrand?.titoStudioClinicId || canonicalId).trim();
  const agentBrandId = String(regEntry?.agentBrandId || matchedBrand?.agentBrandId || slug || canonicalId).trim();

  let studioBrand: any = null;
  let mediaAssets: BrandFlowContext["mediaAssets"] = { products: [], places: [], staff: [], other: [] };

  try {
    const [sbRes, mediaRes]: any[] = await Promise.all([
      titoStudioApi.getBrand(titoStudioClinicId).catch(() => null),
      titoStudioApi.getBrandMediaAssets(titoStudioClinicId).catch(() => null),
    ]);
    studioBrand = sbRes?.brand || null;
    if (mediaRes?.grouped) {
      const pick = (arr: any[]) =>
        (Array.isArray(arr) ? arr : [])
          .filter((a) => a?.url && /^https?:\/\//i.test(String(a.url)))
          .slice(0, 12)
          .map((a) => ({
            id: String(a.id || ""),
            url: String(a.url),
            name: String(a.name || ""),
            ...(a.price ? { price: String(a.price) } : {}),
          }));
      mediaAssets = {
        products: pick(mediaRes.grouped.products),
        places: pick(mediaRes.grouped.places),
        staff: pick(mediaRes.grouped.staff),
        other: pick(mediaRes.grouped.other),
      };
    }
  } catch {}

  const brandName = String(studioBrand?.name || regEntry?.name || matchedBrand?.name || canonicalId).trim();
  const industry = String(studioBrand?.industry || regEntry?.businessType || matchedBrand?.businessType || "تجارة وخدمات").trim();
  const phone = String(studioBrand?.whatsappNumber || studioBrand?.phone || matchedBrand?.phone || matchedBrand?.whatsapp || "").trim();
  const slogan = String(studioBrand?.slogan || matchedBrand?.slogan || "").trim();
  const city = String(matchedBrand?.city || matchedBrand?.location || "مصر").trim();
  const dialect = String(matchedBrand?.dialect || "مصري").trim();
  const appTemplate = String(regEntry?.appTemplate || matchedBrand?.appTemplate || "").trim();
  const liveUrl = String(regEntry?.dedicatedLiveUrl || regEntry?.appUrl || matchedBrand?.liveUrl || matchedBrand?.vercelUrl || "https://t2os.app").trim();

  const logoUrl = String(studioBrand?.logoUrl || studioBrand?.logo || matchedBrand?.logoUrl || matchedBrand?.logo || "").trim();
  const catalogImg = String(
    matchedBrand?.productsCatalog?.find((p: any) => p?.imageUrl || p?.image)?.imageUrl ||
      matchedBrand?.productsCatalog?.find((p: any) => p?.image)?.image ||
      ""
  ).trim();
  const productImageUrl = mediaAssets.products[0]?.url || catalogImg || "";
  const locationImageUrl = mediaAssets.places[0]?.url || String(matchedBrand?.heroImage || "").trim() || "";
  const actorImageUrl = mediaAssets.staff[0]?.url || "";

  const isDental6Clinic =
    DENTAL_6_CANONICAL_SET.has(normVcBrandKey(canonicalId)) ||
    DENTAL_6_CANONICAL_SET.has(normVcBrandKey(slug));

  return {
    canonicalId,
    slug,
    brandName,
    industry,
    phone,
    slogan,
    city,
    dialect,
    appTemplate,
    liveUrl,
    titoStudioClinicId: String(studioBrand?.id || titoStudioClinicId),
    agentBrandId,
    isDental6Clinic,
    logoUrl,
    productImageUrl,
    locationImageUrl,
    actorImageUrl,
    mediaAssets,
    lastOrganicSwarmAt: matchedBrand?.lastOrganicSwarmAt ? String(matchedBrand.lastOrganicSwarmAt) : null,
    organicSwarmSource: matchedBrand?.organicSwarm?.source ? String(matchedBrand.organicSwarm.source) : null,
    organicSwarmPainCount: Array.isArray(matchedBrand?.organicSwarm?.painPoints) ? matchedBrand.organicSwarm.painPoints.length : 0,
  };
}

export async function getFlowJobById(jobId: string): Promise<FlowJobRecord | null> {
  const jobs = await listFlowJobs(80);
  return jobs.find((j) => j.id === jobId) || null;
}

export async function startAsyncGoogleFlowVideoJob(input: Parameters<typeof runGoogleFlowVideoJob>[0]) {
  const tools = await listFlowTools();
  const tool = tools.find((t) => t.id === input.toolId) || tools[0];
  const jobId = `flow_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ctx = await resolveBrandFlowContext(input.brandId || "t2_digital_os");

  const queuedJob: FlowJobRecord = {
    id: jobId,
    toolId: tool?.id || input.toolId || "flow_tool_1",
    brandId: ctx.canonicalId,
    clinicId: ctx.titoStudioClinicId,
    prompt: String(input.prompt || "").trim(),
    status: "running",
    logs: [
      `Queued async Flow job (${tool?.name || input.toolId})`,
      `Brand IDs => canonical=${ctx.canonicalId} | studio=${ctx.titoStudioClinicId} | agent=${ctx.agentBrandId}`,
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveFlowJobRecord(queuedJob);

  void runGoogleFlowVideoJob({ ...input, existingJobId: jobId }).catch(async (err: any) => {
    await saveFlowJobRecord({
      ...queuedJob,
      status: "failed",
      errorMessage: err?.message || "Async Flow execution error",
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
  });

  return {
    ok: true,
    accepted: true,
    jobId,
    job: queuedJob,
    message: `بدأ إنتاج الفيديو في الخلفية لـ (${ctx.brandName}) — جاري المتابعة الحية بدون انقطاع الاتصال ⚡`,
  };
}

export async function runGoogleFlowVideoJob(input: {
  existingJobId?: string;
  polishWithReelsEngine?: boolean;
  toolId: string;
  brandId?: string;
  prompt: string;
  title?: string;
  autoUploadToShowroom?: boolean;
  logoUrl?: string;
  actorImageUrl?: string;
  productImageUrl?: string;
  locationImageUrl?: string;
  dialect?: string;
  duration?: string;
  aspectRatio?: string;
  resolution?: string;
  engine?: string;
  logoMode?: string;
  autoProduce?: boolean;
}) {
  const tools = await listFlowTools();
  const tool = tools.find((t) => t.id === input.toolId) || tools[0];
  const jobId = String(input.existingJobId || `flow_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();

  const ctx = await resolveBrandFlowContext(input.brandId || "t2_digital_os");
  const brandId = ctx.canonicalId;
  const clinicId = ctx.titoStudioClinicId;
  const brands = getUnifiedGrowthBrands();

  const initialJob: FlowJobRecord = {
    id: jobId,
    toolId: tool?.id || input.toolId || "flow_tool_1",
    brandId,
    clinicId,
    prompt: String(input.prompt || "").trim(),
    status: "running",
    logs: [
      `Started Flow job for tool (${tool?.name || input.toolId})`,
      `Resolved brand IDs => canonical=${brandId} | studio=${clinicId} | agent=${ctx.agentBrandId}`,
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveFlowJobRecord(initialJob);

  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) {
    const waitingJob: FlowJobRecord = {
      ...initialJob,
      status: "awaiting_worker_setup",
      errorMessage: "لم يتم ربط خادم الحاسوب الافتراضي VIRTUAL_COMPUTER_URL بعد.",
      updatedAt: new Date().toISOString(),
    };
    await saveFlowJobRecord(waitingJob);
    return {
      ok: false,
      job: waitingJob,
      message: "تم تسجيل المهمة، لكن يلزم تشغيل حاوية الحاسوب الافتراضي (t2os-virtual-computer) وضبط VIRTUAL_COMPUTER_URL للتنفيذ الحي.",
    };
  }

function buildBrandVideoDirectorPrompt(ctx: BrandFlowContext, rawPrompt: string): string {
  const cleanRaw = String(rawPrompt || "").trim();
  const isT2Flagship = normVcBrandKey(ctx.canonicalId) === "t2digitalos" || normVcBrandKey(ctx.slug) === "t2digitalos";
  const combined = `${ctx.canonicalId} ${ctx.brandName} ${ctx.industry} ${ctx.appTemplate}`.toLowerCase();
  const shortUrl = String(ctx.liveUrl || (isT2Flagship ? "https://t2os.app" : "https://t2os.app"))
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

  const safePhone =
    isT2Flagship || !ctx.phone || ctx.phone.replace(/\D/g, "") === "01013372674"
      ? ""
      : ctx.phone.trim();

  let sectorEnvironment = "";
  if (isT2Flagship || /t2os|ذكاء اصطناعي|حلول رقمية|تطوير الأعمال/.test(combined)) {
    sectorEnvironment =
      "بيئة التصوير (غرفة قيادة T2OS الهولوجرامية): جدران زجاجية منحنية سوداء وذهبية تنبض في كل ثانية من المشاهد الثلاثة بشاشات ذكاء اصطناعي حية، منحنيات مبيعات ثلاثية الأبعاد، شبكات بيانات عصبية وأيقونات واتساب وإنستجرام وفيسبوك ومتاجر إلكترونية تطير بمسارات ضوئية ذهبية وسماوية متوهجة. ممنوع أي حوائط سادة أو مكاتب تقليدية أو فراغ صامت.";
  } else if (/أسنان|اسنان|dental|teeth|عياد|طب/.test(combined)) {
    sectorEnvironment =
      "بيئة التصوير (عيادة رقمية فاخرة): عيادة حديثة فائقة النظافة والإضاءة مع شاشات مسح رقمي ثلاثية الأبعاد لابتسامات مثالية وأيقونات حجز فوري عائمة بخفة في المشاهد الثلاثة كلها. ممنوع الممرات أو الحوائط الفارغة.";
  } else if (/سيار|تأجير|ايجار|ليموزين|car/.test(combined)) {
    sectorEnvironment =
      "بيئة التصوير (معرض سيارات فاخر وحركة طريق سينمائية): إضاءة ليلية/غروب درامية على سيارات فارهة نظيفة مع واجهات حجز وتأكيد فوري هولوجرامية شفافة تطفو في كل مشهد.";
  } else if (/عقار|شقة|فيلا|كمبوند|real\s*estate/.test(combined)) {
    sectorEnvironment =
      "بيئة التصوير (مشروع عقاري معماري فاخر وقت الغروب): لقطات بانورامية لبنتهاوس وكمبوند عصري مع مخططات 3D ومؤشرات تقسيط وموقع هولوجرامية تتحرك في المشاهد الثلاثة كلها.";
  } else if (/مطعم|كافيه|قهوة|مشويات|cafe|restaurant|food/.test(combined)) {
    sectorEnvironment =
      "بيئة التصوير (مطبخ وضيافة فاخرة حية): لقطات ماكرو شهية بطيئة الحركة للبخار واللهب والتقديم الفني مع أجواء دافئة حيوية وبطاقات طلب فوري عائمة في المشاهد الثلاثة.";
  } else if (/نظاف|تنظيف|صيان|clean/.test(combined)) {
    sectorEnvironment =
      "بيئة التصوير (تحوّل تنظيف وتعقيم لامع بالبخار): مشاهد قبل/بعد مبهرة لأثاث ومنزل مشرق بأشعة الشمس مع أيقونات حجز زيارة منزلية فورية في كل مشهد.";
  } else {
    sectorEnvironment =
      "بيئة التصوير (استوديو عرض منتجات تجاري فاخر): إضاءة إعلانية ماكرو درامية تبرز المنتج والهوية مع إشعارات طلبات مؤكدة وشحن سريع عائمة في الهواء عبر المشاهد الثلاثة.";
  }

  const ctaDirective = safePhone
    ? `الدعوة لاتخاذ إجراء (CTA): اعرض الرابط المختصر (${shortUrl}) واضحاً على الشاشة طوال النهاية. رقم التواصل اختياري كتابةً فقط (${safePhone}) — ممنوع نطق أرقام الهاتف صوتياً بشكل خاطئ.`
    : `الدعوة لاتخاذ إجراء (CTA): وجّه المشاهد إلى (${shortUrl}) فقط. ممنوع نهائياً اختراع أو كتابة أو نطق أي رقم موبايل على الشاشة أو في الصوت!`;

  const headerLines = [
    `البراند: ${ctx.brandName} | المجال: ${ctx.industry}${ctx.slogan ? ` | الرسالة: ${ctx.slogan}` : ""}`,
    sectorEnvironment,
    ctaDirective,
  ];
  return cleanRaw.includes(ctx.brandName) ? `${cleanRaw}\n${sectorEnvironment}\n${ctaDirective}` : [...headerLines, `المشهد المطلوب: ${cleanRaw}`].join("\n");
}

// Auto-enrich prompt with brand brief if not already present (for Tool #1)
  const rawPrompt = String(input.prompt || "").trim();
  const enrichedPrompt =
    tool?.id === "flow_tool_2" ? rawPrompt : buildBrandVideoDirectorPrompt(ctx, rawPrompt);

  let clinicLogos: Array<{ id: string; name: string; logoUrl: string }> | undefined;
  if (tool?.id === "flow_tool_2") {
    const localLogos = brands
      .filter((b: any) => DENTAL_6_CANONICAL_SET.has(normVcBrandKey(b?.id || b?.slug || "")))
      .map((b: any) => ({
        id: String(b?.slug || b?.id || ""),
        name: String(b?.name || ""),
        logoUrl: String(b?.logoUrl || b?.logo || "").trim(),
      }))
      .filter((c: any) => c.logoUrl);

    if (localLogos.length < 6) {
      try {
        const stList: any = await titoStudioApi.listBrands().catch(() => null);
        const arr = Array.isArray(stList?.brands) ? stList.brands : [];
        const seen = new Set(localLogos.map((c) => normVcBrandKey(c.id)));
        for (const sb of arr) {
          const sk = normVcBrandKey(sb?.slug || sb?.id || "");
          const slogo = String(sb?.logoUrl || sb?.logo || "").trim();
          if (slogo && DENTAL_6_CANONICAL_SET.has(sk) && !seen.has(sk)) {
            localLogos.push({ id: String(sb?.slug || sb?.id), name: String(sb?.name || ""), logoUrl: slogo });
            seen.add(sk);
          }
        }
      } catch {}
    }
    clinicLogos = localLogos;
  }

  try {
    // Use native http/https request instead of Node undici fetch() to avoid undici's hardcoded 300s UND_ERR_HEADERS_TIMEOUT
    const reqBodyStr = JSON.stringify({
      jobId,
      toolUrl: tool.toolUrl,
      prompt: enrichedPrompt,
      inputSelector: tool.inputSelector || "",
      submitSelector: tool.submitSelector || "",
      downloadSelector: tool.downloadSelector || "",
      timeoutSec: tool.timeoutSec || 360,
      logoUrl: input.logoUrl || ctx.logoUrl,
      clinicLogos,
      brandMeta: {
        canonicalId: ctx.canonicalId,
        brandName: ctx.brandName,
        titoStudioClinicId: ctx.titoStudioClinicId,
        industry: ctx.industry,
        phone: ctx.phone,
        slogan: ctx.slogan,
        targetClinicName: ctx.isDental6Clinic ? ctx.brandName : "",
      },
      actorImageUrl: input.actorImageUrl || ctx.actorImageUrl,
      productImageUrl: input.productImageUrl || ctx.productImageUrl,
      locationImageUrl: input.locationImageUrl || ctx.locationImageUrl,
      dialect: input.dialect || ctx.dialect || "مصري",
      duration: input.duration || "8 ثوانٍ",
      aspectRatio: input.aspectRatio || tool.defaultAspectRatio || "9:16",
      resolution: input.resolution || "720p",
      engine: input.engine || "Omni 1.2 Flash",
      logoMode: input.logoMode || "دمج ذكي (خام)",
      autoProduce: input.autoProduce !== false,
    });

    const totalTimeoutMs = (Number(tool.timeoutSec || 360) + 45) * 1000;
    const workerRes = await new Promise<{ ok: boolean; status: number; data: any }>((resolve, reject) => {
      const u = new URL(`${cfg.url}/api/flow/run`);
      const transport = u.protocol === "https:" ? https : http;
      const req = transport.request(
        u,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(reqBodyStr),
            "x-worker-secret": cfg.secret,
          },
          timeout: totalTimeoutMs,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          res.on("end", () => {
            const raw = Buffer.concat(chunks).toString("utf8");
            let parsed: any = null;
            try {
              parsed = raw ? JSON.parse(raw) : null;
            } catch {}
            const st = res.statusCode || 500;
            resolve({ ok: st >= 200 && st < 300, status: st, data: parsed });
          });
        }
      );
      req.on("timeout", () => {
        req.destroy(new Error(`Virtual computer Flow request timed out after ${Math.round(totalTimeoutMs / 1000)}s`));
      });
      req.on("error", reject);
      req.write(reqBodyStr);
      req.end();
    });

    const data: any = workerRes.data;
    if (!workerRes.ok || !data?.ok) {
      const pausedJob: FlowJobRecord = {
        ...initialJob,
        status: String(data?.status || "failed"),
        screenshotDataUrl: String(data?.screenshotDataUrl || ""),
        errorMessage: String(data?.message || data?.error || "تعذر تشغيل أداة Google Flow"),
        logs: [...(initialJob.logs || []), ...(Array.isArray(data?.logs) ? data.logs : [])],
        updatedAt: new Date().toISOString(),
      };
      await saveFlowJobRecord(pausedJob);
      return {
        ok: false,
        job: pausedJob,
        message: pausedJob.errorMessage,
      };
    }

    const publicBase = String(process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
    const rawDownload = String(data.downloadUrl || "");
    let proxiedMediaUrl = rawDownload
      ? `${publicBase}/api/admin/virtual-computer/downloads/${encodeURIComponent(rawDownload.split("/").pop() || `${jobId}.mp4`)}?dlToken=${encodeURIComponent(
          signVncToken(7 * 24 * 3600 * 1000)
        )}`
      : "";

    // Optional automated Reels Engine v5.0 luxury 1080x1920 montage pass
    const extraLogs: string[] = [];
    if (input.polishWithReelsEngine && proxiedMediaUrl) {
      try {
        const { enqueueBrandReelRender, getReelsJobStatus } = await import("./reelsEngineClient");
        const safeLogo = ctx.logoUrl && !/\.svg(\?|$)/i.test(ctx.logoUrl) ? ctx.logoUrl : undefined;
        const rJob = await enqueueBrandReelRender({
          videoUrl: proxiedMediaUrl,
          brand: {
            id: ctx.canonicalId,
            industry: ctx.industry,
            name_ar: ctx.brandName,
            subtitle_ar: ctx.slogan || ctx.industry,
            feature_ar: String(input.title || rawPrompt.slice(0, 60)),
            address_ar: ctx.city,
            phone: ctx.phone,
            cta_text: ctx.appTemplate === "services_booking" ? "احجز موعدك الآن" : "اطلب الآن",
            theme: "obsidian_gold",
          },
          logoUrl: safeLogo,
          hookTag: "إعلان حصري",
          hookLine1: String(input.title || ctx.brandName).slice(0, 40),
          hookLine2: rawPrompt.slice(0, 50),
        });
        if (rJob.ok && rJob.jobId) {
          for (let p = 0; p < 28; p++) {
            await new Promise((r) => setTimeout(r, 2500));
            const st = await getReelsJobStatus(rJob.jobId).catch(() => null);
            if (st?.status === "done") {
              proxiedMediaUrl = `${publicBase}/api/admin/reels/download/${encodeURIComponent(rJob.jobId)}?dlToken=${encodeURIComponent(
                signVncToken(7 * 24 * 3600 * 1000)
              )}`;
              extraLogs.push(`Polished via Universal Reels Engine v5.0 (${rJob.jobId})`);
              break;
            }
            if (st?.status === "error") break;
          }
        }
      } catch (reErr: any) {
        extraLogs.push(`Reels montage skipped: ${reErr?.message || reErr}`);
      }
    }

    let studioContentId = "";
    if (input.autoUploadToShowroom !== false && proxiedMediaUrl) {
      try {
        const created: any = await titoStudioApi.createContent({
          clinicId,
          title: String(input.title || `فيديو Google Flow (${ctx.brandName})`),
          type: "video",
          caption: rawPrompt,
          visualUrl: proxiedMediaUrl,
          status: "in_showroom",
          date: new Date().toISOString().slice(0, 10),
          scheduledPlatforms: ["instagram", "tiktok", "facebook", "youtube"],
        });
        studioContentId = String(created?.id || created?.content?.id || created?.data?.id || "");
      } catch {}
    }

    const completedJob: FlowJobRecord = {
      ...initialJob,
      status: "completed",
      videoUrl: proxiedMediaUrl,
      studioContentId,
      screenshotDataUrl: String(data?.screenshotDataUrl || ""),
      logs: [
        ...(initialJob.logs || []),
        ...(Array.isArray(data?.logs) ? data.logs : []),
        ...extraLogs,
        studioContentId ? `Uploaded to Studio Showroom (${studioContentId})` : "Video captured cleanly",
      ],
      updatedAt: new Date().toISOString(),
    };
    await saveFlowJobRecord(completedJob);

    broadcastGatewayEvent("GOOGLE_FLOW_VIDEO_READY", {
      jobId,
      brandId,
      clinicId,
      studioContentId,
      videoUrl: proxiedMediaUrl,
      timestamp: new Date().toISOString(),
    });

    return {
      ok: true,
      job: completedJob,
      message: studioContentId
        ? `تم توليد الفيديو عبر (${tool.name}) ورفعه تلقائياً لصالة الاعتماد في تيتو ستوديو (${studioContentId}) ✅`
        : `تم توليد الفيديو عبر (${tool.name}) بنجاح ✅`,
    };
  } catch (err: any) {
    const failedJob: FlowJobRecord = {
      ...initialJob,
      status: "failed",
      errorMessage: err?.message || "خطأ أثناء الاتصال بخادم الحاسوب الافتراضي",
      updatedAt: new Date().toISOString(),
    };
    await saveFlowJobRecord(failedJob);
    return {
      ok: false,
      job: failedJob,
      message: failedJob.errorMessage,
    };
  }
}
