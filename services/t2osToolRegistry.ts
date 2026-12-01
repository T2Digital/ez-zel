import { z } from "zod";
import { classifyBrandArchetype, getArchetypeLabels, getCanonicalAppUrl } from "./appArchetypeClassifier";
import { areBrandIdsEquivalent } from "./brandIdentityNormalizer";
import { titoStudioApi } from "./titoStudioApiClient";
import { getT2AgentBrandStatus } from "./titoAgentBridgeService";

export type UnderCoreTarget =
  | "brand_hub"
  | "catalog"
  | "studio_calendar"
  | "agent_fleet"
  | "ad_launcher";

export interface T2OSAccessContext {
  ok?: boolean;
  isAdmin?: boolean;
  isService?: boolean;
  isServiceKey?: boolean;
  brandKey?: string;
  email?: string;
}

export interface T2OSBusinessToolContext {
  access: T2OSAccessContext;
  getUnifiedGrowthBrands: () => any[];
}

export interface T2OSBusinessToolDef<TInput extends z.ZodRawShape = any> {
  name: string;
  title: string;
  description: string;
  roleGuard: "admin" | "owner";
  underCoreTarget: UnderCoreTarget;
  inputShape: TInput;
  execute: (args: Record<string, any>, ctx: T2OSBusinessToolContext) => Promise<any>;
}

function brandMatchesAccess(brand: any, access: T2OSAccessContext): boolean {
  if (access.isAdmin || access.isService || access.isServiceKey) return true;
  if (access.brandKey) {
    if (
      areBrandIdsEquivalent(String(brand?.id || ""), access.brandKey) ||
      areBrandIdsEquivalent(String(brand?.slug || ""), access.brandKey)
    ) {
      return true;
    }
  }
  const normalized = String(access.email || "").trim().toLowerCase();
  if (!normalized) return false;
  const candidate = String(
    brand?.ownerEmail || brand?.email || brand?.clientEmail || brand?.userEmail || ""
  )
    .trim()
    .toLowerCase();
  return Boolean(candidate && candidate === normalized);
}

function findBrandScoped(brands: any[], brandKey: string, ctx: T2OSBusinessToolContext): any | null {
  const key = String(brandKey || "").trim().toLowerCase();
  const matched =
    brands.find(
      (b) =>
        String(b?.id || "").trim().toLowerCase() === key ||
        String(b?.slug || "").trim().toLowerCase() === key ||
        String(b?.name || "").trim().toLowerCase() === key ||
        areBrandIdsEquivalent(String(b?.slug || b?.id || ""), key)
    ) || null;
  if (!matched) return null;
  if (brandMatchesAccess(matched, ctx.access)) return matched;
  throw Object.assign(new Error("Forbidden: brand does not belong to your account"), { statusCode: 403 });
}

export const T2OS_BUSINESS_TOOLS: T2OSBusinessToolDef[] = [
  {
    name: "brand.list",
    title: "قائمة البراندات الموحدة",
    description: "List unified brands with canonical Store vs Service classification and live URLs.",
    roleGuard: "owner",
    underCoreTarget: "brand_hub",
    inputShape: {
      limit: z.number().int().min(1).max(100).optional().describe("Maximum brands to return (default 50)"),
    },
    async execute(args, ctx) {
      const all = ctx.getUnifiedGrowthBrands();
      const visible = all.filter((b) => brandMatchesAccess(b, ctx.access));
      const limit = Number(args.limit || 50);
      const items = visible.slice(0, limit).map((b) => {
        const archetype = classifyBrandArchetype(b);
        const slug = String(b.slug || b.id || "app");
        return {
          id: b.id,
          slug,
          name: b.name,
          businessType: b.businessType || b.category || "",
          archetype,
          archetypeLabel: getArchetypeLabels(archetype).badgeText,
          canonicalAppUrl: getCanonicalAppUrl(slug, archetype),
          planId: b.planId || "trial",
          whatsappConnected: Boolean(b.whatsappConnected),
          metaConnected: Boolean(b.metaConnected || b.metaPageId),
        };
      });
      return { ok: true, count: items.length, brands: items };
    },
  },
  {
    name: "brand.classify",
    title: "تصنيف نوع التطبيق للبراند",
    description: "Classify a brand strictly into products_erp (store.t2os.app) or services_booking (book.t2os.app).",
    roleGuard: "owner",
    underCoreTarget: "brand_hub",
    inputShape: {
      brandId: z.string().optional().describe("Existing brand id or slug"),
      name: z.string().optional().describe("Brand name"),
      businessType: z.string().optional().describe("Industry / business type"),
      templateId: z.string().optional().describe("Optional templateId"),
      appTemplate: z.string().optional().describe("Optional explicit appTemplate (products_erp or services_booking)"),
    },
    async execute(args, ctx) {
      const existing = args.brandId
        ? findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx)
        : null;
      const target = existing || {
        slug: args.brandId || "preview-brand",
        name: args.name || "",
        businessType: args.businessType || "",
        templateId: args.templateId || "",
        appTemplate: args.appTemplate || "",
      };
      const archetype = classifyBrandArchetype(target);
      const slug = String(target.slug || args.brandId || "preview-brand");
      return {
        ok: true,
        archetype,
        labels: getArchetypeLabels(archetype),
        canonicalAppUrl: getCanonicalAppUrl(slug, archetype),
      };
    },
  },
  {
    name: "brand.channels_status",
    title: "حالة قنوات التواصل والسوشيال",
    description: "Fetch live Tito Studio social OAuth and T2 Agent WhatsApp connection statuses for a brand.",
    roleGuard: "owner",
    underCoreTarget: "brand_hub",
    inputShape: {
      brandId: z.string().min(1).describe("Brand id or slug"),
    },
    async execute(args, ctx) {
      const brand = findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx);
      if (!brand) {
        return { ok: false, error: "Brand not found" };
      }
      const slug = brand.slug || brand.id;
      const clinicId = brand.studioClinicId || slug;
      const [studioRes, agentRes] = await Promise.allSettled([
        titoStudioApi.getBrandConnectionsStatus(clinicId),
        getT2AgentBrandStatus(slug),
      ]);
      return {
        ok: true,
        brandId: brand.id,
        slug,
        studio:
          studioRes.status === "fulfilled"
            ? studioRes.value
            : { ok: false, error: String(studioRes.reason?.message || studioRes.reason) },
        agent:
          agentRes.status === "fulfilled"
            ? agentRes.value
            : { ok: false, error: String(agentRes.reason?.message || agentRes.reason) },
      };
    },
  },
  {
    name: "studio.generate_strategy",
    title: "توليد الاستراتيجية وخطة المحتوى عبر الاستوديو",
    description: "Delegate 100% of market research, marketing strategy, and monthly content plan to Tito Studio.",
    roleGuard: "owner",
    underCoreTarget: "studio_calendar",
    inputShape: {
      brandId: z.string().min(1).describe("Brand id or slug"),
      planMode: z.enum(["trial_3", "paid_monthly"]).optional().describe("Plan mode (default trial_3)"),
      city: z.string().optional().describe("Target city"),
      dialect: z.string().optional().describe("Target dialect (e.g. egyptian)"),
    },
    async execute(args, ctx) {
      const brand = findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx);
      if (!brand) return { ok: false, error: "Brand not found" };
      const archetype = classifyBrandArchetype(brand);
      const clinicId = brand.studioClinicId || brand.slug || brand.id;
      const catalogItems = Array.isArray(brand.productsCatalog)
        ? brand.productsCatalog.map((p: any) => String(p?.name || p?.title || "")).filter(Boolean).slice(0, 8)
        : [];
      return titoStudioApi.generateFullStrategyAndPlan({
        clinicId,
        brandName: brand.name || clinicId,
        industry:
          brand.businessType ||
          brand.category ||
          (archetype === "products_erp" ? "تجارة إلكترونية" : "خدمات وحجوزات"),
        appTemplate: archetype,
        city: args.city || brand.city || "القاهرة",
        dialect: args.dialect || "مصري",
        productsSample: catalogItems,
        planMode: args.planMode || (brand.planId && brand.planId !== "trial" ? "paid_monthly" : "trial_3"),
        planPriceEgp: Number(brand.planPriceEgp || brand.planAmount || 0) || undefined,
      });
    },
  },
  {
    name: "studio.list_content",
    title: "جلب محتوى وتقويم الاستوديو",
    description: "List scheduled and drafted posts from Tito Studio for a brand.",
    roleGuard: "owner",
    underCoreTarget: "studio_calendar",
    inputShape: {
      brandId: z.string().min(1).describe("Brand id or slug"),
      status: z.string().optional().describe("Optional status filter"),
    },
    async execute(args, ctx) {
      const brand = findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx);
      if (!brand) return { ok: false, error: "Brand not found" };
      const clinicId = brand.studioClinicId || brand.slug || brand.id;
      return titoStudioApi.listContent(clinicId, args.status);
    },
  },
  {
    name: "studio.connect_url",
    title: "رابط ربط منصة سوشيال (OAuth)",
    description: "Generate the canonical studio.t2os.app OAuth URL for meta, tiktok, youtube, snapchat, or x.",
    roleGuard: "owner",
    underCoreTarget: "brand_hub",
    inputShape: {
      brandId: z.string().min(1).describe("Brand id or slug"),
      platform: z.enum(["meta", "tiktok", "youtube", "snapchat", "x", "google_business"]).describe("Social platform"),
      returnUrl: z.string().optional().describe("Allowed return URL on t2os.app"),
    },
    async execute(args, ctx) {
      const brand = findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx);
      if (!brand) return { ok: false, error: "Brand not found" };
      const clinicId = brand.studioClinicId || brand.slug || brand.id;
      return titoStudioApi.getOAuthConnectUrl(
        args.platform,
        clinicId,
        brand.name || clinicId,
        args.returnUrl
      );
    },
  },
  {
    name: "agent.brand_status",
    title: "حالة التوأم الرقمي وواتساب في T2 Agent",
    description: "Fetch real-time T2 Agent WhatsApp and automation status for a brand.",
    roleGuard: "owner",
    underCoreTarget: "agent_fleet",
    inputShape: {
      brandId: z.string().min(1).describe("Brand id or slug"),
    },
    async execute(args, ctx) {
      const brand = findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx);
      if (!brand) return { ok: false, error: "Brand not found" };
      return getT2AgentBrandStatus(brand.slug || brand.id);
    },
  },
  {
    name: "factory.resolve_app",
    title: "تحديد رابط وقالب التطبيق الفعلي",
    description: "Resolve the authoritative storefront or service-booking URL and template for a brand.",
    roleGuard: "owner",
    underCoreTarget: "catalog",
    inputShape: {
      brandId: z.string().min(1).describe("Brand id or slug"),
    },
    async execute(args, ctx) {
      const brand = findBrandScoped(ctx.getUnifiedGrowthBrands(), String(args.brandId), ctx);
      if (!brand) return { ok: false, error: "Brand not found" };
      const archetype = classifyBrandArchetype(brand);
      const slug = String(brand.slug || brand.id || "app");
      const labels = getArchetypeLabels(archetype);
      return {
        ok: true,
        brandId: brand.id,
        slug,
        archetype,
        templateRepo: archetype === "products_erp" ? "T2Digital/battah" : "T2Digital/clean-master-egy",
        canonicalAppUrl: getCanonicalAppUrl(slug, archetype),
        labels,
      };
    },
  },
];

export function listBusinessTools() {
  return T2OS_BUSINESS_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    roleGuard: tool.roleGuard,
    underCoreTarget: tool.underCoreTarget,
    inputKeys: Object.keys(tool.inputShape),
  }));
}

export async function executeBusinessTool(
  toolName: string,
  rawArgs: Record<string, any>,
  ctx: T2OSBusinessToolContext
) {
  const def = T2OS_BUSINESS_TOOLS.find((t) => t.name === toolName);
  if (!def) {
    throw Object.assign(new Error(`Unknown Business-Core tool: ${toolName}`), { statusCode: 404 });
  }
  if (def.roleGuard === "admin" && !ctx.access.isAdmin && !ctx.access.isService && !ctx.access.isServiceKey) {
    throw Object.assign(new Error("Forbidden: admin access required"), { statusCode: 403 });
  }
  const schema = z.object(def.inputShape);
  const parsed = schema.parse(rawArgs || {});
  return def.execute(parsed, ctx);
}
