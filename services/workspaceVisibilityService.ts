import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import {
  pgGetBrandLink,
  pgGetWorkspaceVisibility,
  pgListWorkspaceVisibility,
  pgUpsertBrandLink,
  pgUpsertWorkspaceVisibility,
} from "./postgresService";

export const ALL_STUDIO_VIEWS = [
  { id: "calendar", label: "التقويم والجدولة" },
  { id: "showroom", label: "صالة الاعتماد" },
  { id: "ideas", label: "بنك الأفكار" },
  { id: "generator", label: "صانع المحتوى" },
  { id: "videoHub", label: "مركز الفيديو" },
  { id: "dramaFilm", label: "الفيلم الدرامي" },
  { id: "workflowStudio", label: "الأوتوبايلوت" },
  { id: "marketResearch", label: "أبحاث السوق" },
  { id: "metaAds", label: "إعلانات ميتا" },
  { id: "settings", label: "قنوات النشر" },
  { id: "analytics", label: "التحليلات" },
] as const;

export const ALL_AGENT_WINDOWS = [
  { id: "crm", label: "المحادثات CRM" },
  { id: "qr", label: "واتساب QR" },
  { id: "calendar", label: "الحجوزات" },
  { id: "catalog", label: "الكتالوج والأسعار" },
  { id: "broadcast-whatsapp", label: "حملات واتساب" },
  { id: "omnichannel", label: "المنصات" },
  { id: "playground", label: "تدريب البوت" },
  { id: "brands", label: "البراندات" },
] as const;

export interface VisibilityConfig {
  studioViews: string[];
  agentWindows: string[];
}

export type VisibilityPlanKey = "trial" | "starter" | "growth" | "agency";

const ALL_STUDIO_IDS = ALL_STUDIO_VIEWS.map((v) => v.id);
const ALL_AGENT_IDS = ALL_AGENT_WINDOWS.map((w) => w.id);

export const DEFAULT_PLAN_VISIBILITY_PRESETS: Record<VisibilityPlanKey, VisibilityConfig> = {
  trial: {
    studioViews: ["calendar", "showroom", "generator", "settings"],
    agentWindows: ["crm", "qr", "calendar", "catalog", "playground"],
  },
  starter: {
    studioViews: ["calendar", "showroom", "generator", "settings"],
    agentWindows: ["crm", "qr", "calendar", "catalog", "playground"],
  },
  growth: {
    studioViews: ["calendar", "showroom", "ideas", "generator", "videoHub", "metaAds", "settings", "analytics"],
    agentWindows: ["crm", "qr", "calendar", "catalog", "broadcast-whatsapp", "omnichannel", "playground"],
  },
  agency: {
    studioViews: [...ALL_STUDIO_IDS],
    agentWindows: ALL_AGENT_IDS.filter((id) => id !== "brands"),
  },
};

const VISIBILITY_DOC_KEY = "workspace_visibility_v1";
const VISIBILITY_FILE = "workspace_visibility_v1.json";

export function normalizePlanKey(planId?: string): VisibilityPlanKey {
  const p = String(planId || "").trim().toLowerCase();
  if (!p || p.includes("trial") || p === "free") return "trial";
  if (p.includes("starter") || p.includes("1750") || p.includes("2500") || p.includes("tier_5000") || p === "basic") {
    return "starter";
  }
  if (p.includes("growth") || p.includes("8500") || p === "pro") return "growth";
  if (p.includes("agency") || p.includes("12500") || p.includes("enterprise") || p.includes("sovereign")) {
    return "agency";
  }
  return "trial";
}

function sanitizeConfig(raw: any, fallback: VisibilityConfig): VisibilityConfig {
  const studioSet = new Set<string>(ALL_STUDIO_IDS);
  const agentSet = new Set<string>(ALL_AGENT_IDS);
  const studioViews = Array.isArray(raw?.studioViews)
    ? raw.studioViews.map((x: any) => String(x)).filter((x: string) => studioSet.has(x))
    : fallback.studioViews;
  const agentWindows = Array.isArray(raw?.agentWindows)
    ? raw.agentWindows.map((x: any) => String(x)).filter((x: string) => agentSet.has(x))
    : fallback.agentWindows;
  return {
    studioViews: studioViews.length > 0 ? studioViews : [...fallback.studioViews],
    agentWindows: agentWindows.length > 0 ? agentWindows : [...fallback.agentWindows],
  };
}

export async function getAllPlanVisibilityConfigs(): Promise<Record<VisibilityPlanKey, VisibilityConfig>> {
  const pgAll = await pgListWorkspaceVisibility();
  const localAll = readPersistentJson<Record<string, any>>(VISIBILITY_FILE, {});
  const out: Record<VisibilityPlanKey, VisibilityConfig> = {
    trial: { ...DEFAULT_PLAN_VISIBILITY_PRESETS.trial },
    starter: { ...DEFAULT_PLAN_VISIBILITY_PRESETS.starter },
    growth: { ...DEFAULT_PLAN_VISIBILITY_PRESETS.growth },
    agency: { ...DEFAULT_PLAN_VISIBILITY_PRESETS.agency },
  };
  for (const key of ["trial", "starter", "growth", "agency"] as VisibilityPlanKey[]) {
    const scopeKey = `plan:${key}`;
    const stored = pgAll?.[scopeKey] || localAll?.[scopeKey];
    if (stored) {
      out[key] = sanitizeConfig(stored, DEFAULT_PLAN_VISIBILITY_PRESETS[key]);
    }
  }
  return out;
}

export async function savePlanVisibilityConfig(
  planKey: VisibilityPlanKey,
  config: Partial<VisibilityConfig>
): Promise<VisibilityConfig> {
  const scopeKey = `plan:${planKey}`;
  const clean = sanitizeConfig(config, DEFAULT_PLAN_VISIBILITY_PRESETS[planKey]);
  await pgUpsertWorkspaceVisibility(scopeKey, clean);
  const existing = readPersistentJson<Record<string, any>>(VISIBILITY_FILE, {});
  existing[scopeKey] = clean;
  savePersistentJson(VISIBILITY_DOC_KEY, VISIBILITY_FILE, existing);
  return clean;
}

export async function saveBrandVisibilityOverride(
  brandSlug: string,
  config: Partial<VisibilityConfig> | null
): Promise<VisibilityConfig | null> {
  const cleanSlug = String(brandSlug || "").trim().toLowerCase();
  if (!cleanSlug) return null;
  const localAll = readPersistentJson<Record<string, any>>(VISIBILITY_FILE, {});
  const brandKey = `brand:${cleanSlug}`;

  if (!config) {
    await pgUpsertWorkspaceVisibility(brandKey, {});
    await pgUpsertBrandLink({ canonicalSlug: cleanSlug, visibilityOverrides: {} });
    delete localAll[brandKey];
    savePersistentJson(VISIBILITY_DOC_KEY, VISIBILITY_FILE, localAll);
    return null;
  }

  const clean = sanitizeConfig(config, DEFAULT_PLAN_VISIBILITY_PRESETS.starter);
  await pgUpsertWorkspaceVisibility(brandKey, clean);
  await pgUpsertBrandLink({ canonicalSlug: cleanSlug, visibilityOverrides: clean });
  localAll[brandKey] = clean;
  savePersistentJson(VISIBILITY_DOC_KEY, VISIBILITY_FILE, localAll);
  return clean;
}

export async function resolveEffectiveVisibility(params: {
  isMasterAdmin: boolean;
  planId?: string;
  brandSlug?: string;
}): Promise<{ studioViews: string[]; agentWindows: string[]; source: string }> {
  if (params.isMasterAdmin) {
    return {
      studioViews: [...ALL_STUDIO_IDS],
      agentWindows: [...ALL_AGENT_IDS],
      source: "master_admin",
    };
  }

  const cleanSlug = String(params.brandSlug || "").trim().toLowerCase();
  if (cleanSlug) {
    const [linkRec, pgBrandVis] = await Promise.all([
      pgGetBrandLink(cleanSlug),
      pgGetWorkspaceVisibility(`brand:${cleanSlug}`),
    ]);
    const localAll = readPersistentJson<Record<string, any>>(VISIBILITY_FILE, {});
    const override =
      (linkRec?.visibilityOverrides && (Array.isArray(linkRec.visibilityOverrides.studioViews) || Array.isArray(linkRec.visibilityOverrides.agentWindows))
        ? linkRec.visibilityOverrides
        : null) ||
      (pgBrandVis && (Array.isArray(pgBrandVis.studioViews) || Array.isArray(pgBrandVis.agentWindows))
        ? pgBrandVis
        : null) ||
      localAll[`brand:${cleanSlug}`];
    if (override) {
      const cleaned = sanitizeConfig(override, DEFAULT_PLAN_VISIBILITY_PRESETS.starter);
      return { ...cleaned, source: `brand_override:${cleanSlug}` };
    }
  }

  const planKey = normalizePlanKey(params.planId);
  const presets = await getAllPlanVisibilityConfigs();
  return { ...presets[planKey], source: `plan:${planKey}` };
}
