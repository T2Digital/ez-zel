import type { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { loadTenantErpState, saveTenantErpState, normalizeSlugKey } from "../services/tenantErpStoreService";
import { resolveTenantOwnerCredentials, signClientPortalToken, issueOwnerSsoToken } from "./tenantErpRoutes";
import { t2AgentApi, getT2AgentBaseUrl } from "../services/t2AgentApiClient";
import { getTitoStudioAuthToken } from "../services/titoStudioFirestoreBridge";
import { verifyAdminRequest } from "../services/serverAdminAuth";
import { ACTIVE_GEMINI_TEXT_MODELS } from "../services/geminiKeyPool";
import { calculateCodProfitability } from "../services/dropshippingEngineService";
import { getPersistentDataDir, getPersistentFilePath, readPersistentJson, savePersistentJson } from "../services/persistentStorage";
import { buildFlagshipTenantUrl } from "../services/tenantAppRenderer";
import { readBookings } from "../services/microservicesGateway";
import { areBrandIdsEquivalent, toCanonicalSlug } from "../services/brandIdentityNormalizer";
import { classifyBrandArchetype, getArchetypeLabels, buildSpecializedAdminSsoUrl } from "../services/appArchetypeClassifier";
import { requireAdminOrBrandOwner, requireAdminOrServiceKey } from "../services/tenantAccessAuth";
import { titoStudioApi } from "../services/titoStudioApiClient";
import { getT2AgentPairingQr } from "../services/titoAgentBridgeService";
import {
  ALL_STUDIO_VIEWS,
  ALL_AGENT_WINDOWS,
  getAllPlanVisibilityConfigs,
  savePlanVisibilityConfig,
  saveBrandVisibilityOverride,
  resolveEffectiveVisibility,
  type VisibilityPlanKey,
} from "../services/workspaceVisibilityService";
import { pgListBrandLinks, pgUpsertBrandLink } from "../services/postgresService";

const BUNDLED_HUB_CONFIG_FILE = path.join(process.cwd(), "data", "brand_hub_configs.json");
const PROJECT_ID = process.env.TITO_STUDIO_PROJECT_ID || "t2-content-studio";
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const MASTER_EMAILS = new Set([
  "tito@shadow.com",
  "admin@shadow.com",
  "ahm.atya@gmail.com",
  "ahmed.atya.daif@gmail.com",
]);

interface BrandHubDeps {
  getUnifiedGrowthBrands: () => any[];
  getPersistedTenants: () => any[];
  getClonedBrandByIdOrSlug: (idOrSlug: string) => any;
  getServerAI: () => any;
}

function readLocalHubConfigs(): Record<string, any> {
  try {
    const persistentPath = getPersistentFilePath("brand_hub_configs.json");
    if (fs.existsSync(persistentPath)) {
      return JSON.parse(fs.readFileSync(persistentPath, "utf8")) || {};
    }
    if (fs.existsSync(BUNDLED_HUB_CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(BUNDLED_HUB_CONFIG_FILE, "utf8")) || {};
    }
    return {};
  } catch {
    return {};
  }
}

function writeLocalHubConfigs(data: Record<string, any>): void {
  try {
    savePersistentJson("t2_brand_hub_configs", "brand_hub_configs.json", data);
  } catch (err) {
    console.warn("[BrandHub] Failed writing local cache:", err);
  }
}

async function loadHubConfigPersistent(slug: string): Promise<any> {
  const local = readLocalHubConfigs()[slug] || {};
  try {
    const token = await getTitoStudioAuthToken();
    if (!token) return local;
    const res = await fetch(`${FIRESTORE_BASE}/t2_brand_hub_configs/${encodeURIComponent(slug)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return local;
    const doc = await res.json();
    const rawJson = doc?.fields?.payloadJson?.stringValue;
    if (!rawJson) return local;
    const remote = JSON.parse(rawJson);
    // Keep local cache warm
    const all = readLocalHubConfigs();
    all[slug] = { ...local, ...remote };
    writeLocalHubConfigs(all);
    return { ...local, ...remote };
  } catch {
    return local;
  }
}

async function saveHubConfigPersistent(slug: string, payload: any): Promise<boolean> {
  const all = readLocalHubConfigs();
  all[slug] = payload;
  writeLocalHubConfigs(all);

  try {
    const token = await getTitoStudioAuthToken();
    if (!token) return false;
    const res = await fetch(`${FIRESTORE_BASE}/t2_brand_hub_configs/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fields: {
          slug: { stringValue: slug },
          updatedAt: { stringValue: payload.updatedAt || new Date().toISOString() },
          payloadJson: { stringValue: JSON.stringify(payload) },
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function resolveRequesterContext(req: Request): { authenticated: boolean; isMaster: boolean; email: string } {
  const adminKeyHeader = String(req.headers["x-admin-key"] || req.headers["x-admin-secret"] || "").trim();
  const validSecrets = [
    process.env.ADMIN_API_SECRET,
    process.env.ADMIN_SECRET_KEY,
    process.env.T2_AGENT_ADMIN_KEY,
  ]
    .map((s) => String(s || "").trim())
    .filter(Boolean);
  if (adminKeyHeader && validSecrets.includes(adminKeyHeader)) {
    return { authenticated: true, isMaster: true, email: "master@t2.local" };
  }

  const authHeader = String(req.headers.authorization || "");
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    try {
      const parts = token.split(".");
      if (parts.length >= 2) {
        const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
        const email = String(claims?.email || "").toLowerCase().trim();
        const isMaster = MASTER_EMAILS.has(email) || claims?.role === "admin" || claims?.role === "master";
        return { authenticated: true, isMaster, email };
      }
    } catch {}
  }

  return { authenticated: false, isMaster: false, email: "" };
}

function canMutateBrand(req: Request, brand: any, tenant: any): boolean {
  const ctx = resolveRequesterContext(req);
  if (ctx.isMaster) return true;
  if (!ctx.authenticated || !ctx.email) return false;
  const ownerCandidates = [
    brand?.ownerEmail,
    brand?.adminEmail,
    tenant?.ownerEmail,
    tenant?.adminEmail,
  ]
    .map((e) => String(e || "").toLowerCase().trim())
    .filter(Boolean);
  if (ownerCandidates.length === 0) return true;
  return ownerCandidates.includes(ctx.email);
}

export function resolveBrandRealAppUrl(brand: any, tenant: any): string {
  const candidates = [
    brand?.vercelUrl,
    brand?.deployedUrl,
    brand?.appUrl,
    tenant?.liveUrl,
    tenant?.vercelUrl,
    brand?.websiteUrl,
  ]
    .map((u) => String(u || "").trim())
    .filter((u) => /^https?:\/\//i.test(u) && !u.includes("ez-zel.onrender.com/store") && !u.includes("t2os.app/store"));

  if (candidates.length > 0) return candidates[0];

  const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || "");
  if (slug === "auto-house" || slug.includes("auto_house")) {
    return "https://t2-tenant-auto-house.vercel.app";
  }
  if (slug === "clean_master" || slug === "clean-master") {
    return "https://book.t2os.app/b/clean_master";
  }
  if (slug === "al_genedy" || slug === "al-genedy" || slug.includes("genedy")) {
    return String(process.env.AL_GENEDY_STANDALONE_URL || "https://elgenedy.com").replace(/\/+$/, "");
  }
  const appTpl = classifyBrandArchetype(brand || tenant);
  return buildFlagshipTenantUrl(brand?.slug || brand?.id || slug, appTpl);
}

function findBrandAndTenant(idOrSlug: string, deps: BrandHubDeps) {
  const key = String(idOrSlug || "").trim().toLowerCase();
  const normKey = normalizeSlugKey(idOrSlug);
  const underscoreKey = normKey.replace(/-/g, "_");
  if (!key && !normKey) return { brand: null, tenant: null };

  const unified = deps.getUnifiedGrowthBrands() || [];
  const tenants = deps.getPersistedTenants() || [];

  const matchesKey = (v: any) => {
    const s = String(v || "").trim().toLowerCase();
    return Boolean(s && (s === key || s === normKey || s === underscoreKey || normalizeSlugKey(s) === normKey));
  };

  const brand =
    unified.find(
      (b: any) =>
        matchesKey(b?.id) ||
        matchesKey(b?.slug) ||
        (key.length >= 2 && String(b?.name || "").trim().toLowerCase() === key)
    ) ||
    deps.getClonedBrandByIdOrSlug(idOrSlug) ||
    (normKey ? deps.getClonedBrandByIdOrSlug(normKey) : null) ||
    (underscoreKey ? deps.getClonedBrandByIdOrSlug(underscoreKey) : null);

  const tenant = tenants.find(
    (t: any) =>
      matchesKey(t?.id) ||
      matchesKey(t?.slug) ||
      matchesKey(t?.templateId) ||
      (key.length >= 2 && String(t?.businessName || "").trim().toLowerCase() === key)
  );

  return { brand: brand || null, tenant: tenant || null };
}

export function registerBrandHubRoutes(app: Express, deps: BrandHubDeps) {
  // 0) GET Live Fleet Overview from T2 AI Agent (agent.t2os.app)
  app.get("/api/brand-hub/agent/fleet", requireAdminOrServiceKey, async (req: Request, res: Response) => {
    try {
      const adminAuth = await verifyAdminRequest(req);
      const [brandsHealth, financials] = await Promise.all([
        t2AgentApi.getAllBrandsHealth().catch(() => null),
        adminAuth.ok ? t2AgentApi.getFinancialsSummary().catch(() => null) : Promise.resolve(null),
      ]);
      const unified = deps.getUnifiedGrowthBrands() || [];
      const tenants = deps.getPersistedTenants() || [];
      const liveList = Array.isArray(brandsHealth?.brands)
        ? brandsHealth.brands
        : Array.isArray(brandsHealth)
          ? brandsHealth
          : [];

      // Merge unified active brands with T2 Agent live list so none of the 9 active brands are missing
      const mergedMap = new Map<string, any>();
      for (const b of unified) {
        const key = normalizeSlugKey(b.slug || b.id || "");
        if (!key) continue;
        mergedMap.set(key, {
          id: b.id,
          slug: b.slug || b.id,
          name: b.name,
          businessType: b.businessType,
          phone: b.phone,
          lifecycleStage: b.lifecycleStage,
          planAmount: b.planAmount || (b.lifecycleStage === "active_client" ? 6000 : 0),
          status: b.botPaused ? "paused" : "active",
          conversationsCount: Number(b.conversationsCount || 0),
          whatsappConnected: Boolean(b.whatsappConnected),
          metaConnected: Boolean(b.metaConnected),
          appUrl: resolveBrandRealAppUrl(b, tenants.find((t: any) => t.id === b.id || t.slug === b.slug)),
        });
      }
      for (const lb of liveList) {
        const key = normalizeSlugKey(lb.slug || lb.id || "");
        if (!key) continue;
        const existing = mergedMap.get(key) || {};
        mergedMap.set(key, {
          ...existing,
          ...lb,
          name: existing.name || lb.name,
          businessType: existing.businessType || lb.businessType,
          lifecycleStage: existing.lifecycleStage || lb.lifecycleStage || "active_client",
          planAmount: existing.planAmount || lb.planAmount || 5000,
          appUrl: existing.appUrl || lb.appUrl,
        });
      }
      const mergedList = Array.from(mergedMap.values());

      if (!adminAuth.ok) {
        const activeCount = mergedList.filter((b: any) => b?.status !== "paused" && !b?.botPaused && !b?.isPaused).length;
        return res.json({
          ok: true,
          restricted: true,
          source: liveList.length > 0 ? "t2_ai_agent_live_merged" : "unified_fallback",
          brandsCount: mergedList.length,
          activeBotsCount: activeCount,
          brands: [],
        });
      }

      res.json({
        ok: true,
        source: liveList.length > 0 ? "t2_ai_agent_live_merged" : "unified_fallback",
        agentPortalUrl: `${getT2AgentBaseUrl()}/embed/crm?embed=1`,
        financials: financials || null,
        brands: mergedList,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "Failed loading agent fleet" });
    }
  });

  app.post("/api/brand-hub/:idOrSlug/toggle-bot", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!canMutateBrand(req, brand, tenant)) {
        return res.status(403).json({ ok: false, error: "غير مصرح بتغيير حالة البوت لهذا البراند" });
      }
      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const agentBrandId = brand?.id || tenant?.templateId || slug;
      const result = await t2AgentApi.togglePauseBot(agentBrandId);
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(502).json({ ok: false, error: err?.message || "تعذر تغيير حالة البوت عبر T2 Agent" });
    }
  });

  // 1) GET Unified Brand Hub Payload (App + Social + REAL T2 AI Agent Status & Conversations + Firestore Config)
  app.get("/api/brand-hub/:idOrSlug", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!brand && !tenant) {
        return res.status(404).json({ ok: false, error: "Brand not found" });
      }

      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const agentBrandId = brand?.id || tenant?.templateId || slug;
      const savedHub = await loadHubConfigPersistent(slug);

      const [erpState, liveConversationsRes, liveAgentStatusRes, liveBookingsRes] = await Promise.all([
        loadTenantErpState(slug).catch(() => null),
        t2AgentApi.getConversations(agentBrandId).catch(() => null),
        t2AgentApi.getBrandStatus(agentBrandId).catch(() => null),
        t2AgentApi.getBookings(agentBrandId).catch(() => null),
      ]);

      const storefront = erpState?.storefrontSettings || {};
      const vaultProducts = Array.isArray(brand?.productsCatalog) ? brand.productsCatalog : [];
      const erpProducts = Array.isArray(erpState?.products) ? erpState.products : [];
      const catalogMap = new Map<string, any>();
      for (const p of [...erpProducts, ...vaultProducts]) {
        const keyName = String(p?.name || "").trim().toLowerCase();
        if (!keyName) continue;
        if (!catalogMap.has(keyName)) {
          catalogMap.set(keyName, p);
        }
      }
      const catalog = Array.from(catalogMap.values());
      const appUrl = savedHub.appUrl || resolveBrandRealAppUrl(brand, tenant);

      // Extract real conversations from T2 AI Agent
      const rawConvs = Array.isArray(liveConversationsRes?.conversations)
        ? liveConversationsRes.conversations
        : Array.isArray(liveConversationsRes)
          ? liveConversationsRes
          : [];
      const recentConversations = rawConvs.slice(0, 15).map((c: any, idx: number) => ({
        id: c.id || c.phone || `conv_${idx}`,
        customerName: c.customerName || c.name || c.phone || "عميل",
        phone: c.phone || c.customerPhone || "",
        channel: c.channel || c.platform || "WhatsApp",
        lastMessage: c.lastMessage || c.lastUserMessage || "",
        agentReply: c.lastBotReply || c.agentReply || "",
        isHandover: Boolean(c.isHandover),
        time: c.updatedAt || c.time || "",
      }));

      const hasLiveBookingsPayload = liveBookingsRes !== null;
      const rawBookings = Array.isArray(liveBookingsRes?.bookings)
        ? liveBookingsRes.bookings
        : Array.isArray(liveBookingsRes)
          ? liveBookingsRes
          : [];
      const localBrandBookingsCount = readBookings().filter((bk: any) =>
        areBrandIdsEquivalent(bk?.brandId || "", slug) ||
        areBrandIdsEquivalent(bk?.brandId || "", String(agentBrandId)) ||
        (slug === "clean-master" && String(bk?.brandId || "").toLowerCase().includes("clean"))
      ).length;
      const erpOrders = Array.isArray(erpState?.orders) ? erpState.orders : [];
      const durableBookingsCount = hasLiveBookingsPayload
        ? Math.max(rawBookings.length, localBrandBookingsCount, erpOrders.length)
        : Math.max(Number(savedHub.lastKnownBookingsCount || 0), localBrandBookingsCount, erpOrders.length);
      if (hasLiveBookingsPayload && durableBookingsCount !== Number(savedHub.lastKnownBookingsCount || -1)) {
        saveHubConfigPersistent(slug, { ...savedHub, lastKnownBookingsCount: durableBookingsCount }).catch(() => {});
      }
      const weekContentPlan = Array.isArray(savedHub.weekContentPlan) && savedHub.weekContentPlan.length > 0
        ? savedHub.weekContentPlan
        : Array.isArray(brand?.weekContentPlan)
          ? brand.weekContentPlan
          : [];
      const marketingStrategy = savedHub.marketingStrategy || brand?.marketingStrategy || null;
      const mediaAssets = Array.from(
        new Map(
          [
            ...(brand?.logoUrl ? [{ id: "brand_logo", title: "شعار البراند", url: brand.logoUrl, mediaFormat: "image", status: "brand_asset" }] : []),
            ...weekContentPlan
              .filter((p: any) => p?.visualUrl || p?.imageUrl || p?.videoUrl || p?.mediaUrl)
              .map((p: any, i: number) => ({
                id: p.id || `plan_asset_${i}`,
                title: p.hook || p.title || p.day || `أصل إبداعي #${i + 1}`,
                url: p.videoUrl || p.visualUrl || p.imageUrl || p.mediaUrl,
                mediaFormat: p.mediaFormat || (p.videoUrl ? "video" : "image"),
                status: p.status || "scheduled",
                day: p.day || "",
              })),
            ...(Array.isArray(savedHub.mediaAssets) ? savedHub.mediaAssets : []),
          ].map((item) => [item.url, item])
        ).values()
      );

      const agentConnected = Boolean(
        liveAgentStatusRes?.whatsappConnected === true ||
          liveAgentStatusRes?.connected === true
      );

      const canonicalName = savedHub.name || brand?.name || storefront.companyName || tenant?.businessName || slug;
      const canonicalPhone = savedHub.phone || brand?.phone || storefront.contactPhone || tenant?.whatsappBot || "";
      const resolvedArchetype = classifyBrandArchetype(brand || tenant);
      const archetypeLabels = getArchetypeLabels(resolvedArchetype);
      const isBookingBiz = resolvedArchetype === "services_booking";
      const defaultPolicy = archetypeLabels.defaultAgentPolicy;
      const ownerCreds = resolveTenantOwnerCredentials(brand || tenant, slug);
      const publicBase = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
      const portalTok = signClientPortalToken(slug);
      const ssoTok = issueOwnerSsoToken(brand || tenant, slug);
      const ssoStoreAdminUrl = buildSpecializedAdminSsoUrl(appUrl, resolvedArchetype, ssoTok);

      const payload = {
        id: agentBrandId,
        slug: brand?.slug || tenant?.slug || slug,
        name: canonicalName,
        slogan: savedHub.slogan || brand?.slogan || "",
        businessType: brand?.businessType || tenant?.templateName || "نشاط تجاري",
        appTemplate: resolvedArchetype,
        archetypeLabels,
        logoUrl: savedHub.logoUrl || brand?.logoUrl || "",
        primaryColor: savedHub.primaryColor || storefront.primaryColor || brand?.primaryColor || "#0284c7",
        phone: canonicalPhone,
        address: savedHub.address || storefront.address || brand?.address || "",
        appUrl,
        adminUrl: ssoStoreAdminUrl || `${publicBase}/client/${encodeURIComponent(brand?.slug || slug)}?token=${encodeURIComponent(portalTok)}`,
        ssoStoreAdminUrl: ssoStoreAdminUrl,
        clientPortalUrl: `${publicBase}/client/${encodeURIComponent(brand?.slug || slug)}?token=${encodeURIComponent(portalTok)}`,
        portalToken: portalTok,
        ownerCredentials: {
          email: ownerCreds.email,
          password: null,
          pin: null,
          customPasswordSet: true,
        },
        agentPortalUrl: `${getT2AgentBaseUrl()}/embed/crm?brandId=${encodeURIComponent(brand?.slug || slug)}&embed=1`,
        catalogCount: catalog.length,
        productsCatalog: catalog.slice(0, 30),
        marketingStrategy,
        weekContentPlan,
        lastStrategyAt: savedHub.lastStrategyAt || marketingStrategy?.createdAt || brand?.lastStrategyAt || null,
        lastPlanAt: savedHub.lastPlanAt || brand?.lastPlanAt || null,
        mediaAssets,
        stats: {
          bookingsCount: isBookingBiz ? durableBookingsCount : 0,
          conversationsCount: liveConversationsRes
            ? rawConvs.filter((c: any) =>
                !c?.brandId ||
                areBrandIdsEquivalent(String(c.brandId), slug) ||
                areBrandIdsEquivalent(String(c.brandId), String(agentBrandId))
              ).length
            : Number(brand?.conversationsCount || 0),
          ordersCount: erpOrders.length,
          postsCount: weekContentPlan.length,
          approvedPostsCount: weekContentPlan.filter((p: any) => p?.approved || p?.status === "scheduled" || p?.status === "published" || p?.status === "PUBLISHED").length,
          source: liveAgentStatusRes || liveConversationsRes ? "t2_agent_live" : "unified_cache",
        },
        agentConfig: {
          tone: savedHub.agentConfig?.tone || brand?.toneOfVoice || "ودي واحترافي باللهجة المصرية، يركز على إغلاق البيع بوضوح",
          welcomeMessage: savedHub.agentConfig?.welcomeMessage || `أهلاً بك في ${canonicalName}! كيف نقدر نساعدك اليوم؟`,
          shippingPolicy: savedHub.agentConfig?.shippingPolicy || defaultPolicy,
          forbiddenTopics: savedHub.agentConfig?.forbiddenTopics || "عدم تأكيد أي خصم غير موجود في الكتالوج أو تقديم وعود تسليم فورية خارج ساعات العمل.",
          faq: savedHub.agentConfig?.faq || "",
        },
        knowledgeBase: savedHub.knowledgeBase || brand?.knowledgeBase || brand?.systemPrompt || "",
        socialConnections: {
          whatsapp: agentConnected,
          facebook: Boolean(liveAgentStatusRes?.metaConnected || brand?.metaConnected || brand?.facebookPageId || brand?.socialLinks?.facebook || savedHub.socialConnections?.facebook),
          instagram: Boolean(liveAgentStatusRes?.instagramConnected || brand?.instagramConnected || brand?.instagramAccountId || brand?.socialLinks?.instagram || savedHub.socialConnections?.instagram),
          tiktok: Boolean(liveAgentStatusRes?.tiktokConnected || brand?.socialLinks?.tiktok || savedHub.socialConnections?.tiktok),
          youtube: Boolean(liveAgentStatusRes?.youtubeConnected || brand?.socialLinks?.youtube || savedHub.socialConnections?.youtube),
          telegram: Boolean(liveAgentStatusRes?.telegramConnected || brand?.socialLinks?.telegram || savedHub.socialConnections?.telegram),
        },
        liveAgentSource: liveConversationsRes ? "t2_ai_agent_live" : "cached",
        recentConversations,
        updatedAt: savedHub.updatedAt || erpState?.updatedAt || new Date().toISOString(),
      };

      res.json({ ok: true, brand: payload });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "Failed to load Brand Hub" });
    }
  });

  // 2) POST Live Health Check (App URL Ping + Cloud ERP + Real T2 AI Agent Status & Social Platforms)
  app.post("/api/brand-hub/:idOrSlug/health-check", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!brand && !tenant) {
        return res.status(404).json({ ok: false, error: "Brand not found" });
      }

      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const agentBrandId = brand?.id || tenant?.templateId || slug;
      const savedHub = await loadHubConfigPersistent(slug);
      const appUrl = savedHub.appUrl || resolveBrandRealAppUrl(brand, tenant);

      let appCheck: any = { ok: false, statusCode: 0, latencyMs: 0, url: appUrl, message: "لم يتم الفحص" };
      if (/^https?:\/\//i.test(appUrl)) {
        const started = Date.now();
        try {
          const controller = new AbortController();
          const t = setTimeout(() => controller.abort(), 4500);
          const r = await fetch(appUrl, { method: "HEAD", signal: controller.signal });
          clearTimeout(t);
          appCheck = {
            ok: r.ok || (r.status >= 200 && r.status < 400),
            statusCode: r.status,
            latencyMs: Date.now() - started,
            url: appUrl,
            message: r.ok ? "التطبيق يعمل ومستجيب" : `استجابة HTTP ${r.status}`,
          };
        } catch (pingErr: any) {
          appCheck = {
            ok: false,
            statusCode: 0,
            latencyMs: Date.now() - started,
            url: appUrl,
            message: pingErr?.name === "AbortError" ? "انتهت مهلة الاتصال" : "تعذر الوصول للرابط",
          };
        }
      }

      const [erpState, liveAgentStatus] = await Promise.all([
        loadTenantErpState(slug).catch(() => null),
        t2AgentApi.getBrandStatus(agentBrandId).catch(() => null),
      ]);

      const erpOk = Boolean(erpState);
      const erpProductsCount = Array.isArray(erpState?.products) ? erpState.products.length : 0;
      const hasWhatsapp = Boolean(liveAgentStatus?.whatsappConnected || brand?.phone || tenant?.whatsappBot);
      const metaConnected = Boolean(liveAgentStatus?.metaConnected || brand?.metaConnected || brand?.facebookPageId || savedHub.socialConnections?.facebook);
      const igConnected = Boolean(liveAgentStatus?.instagramConnected || brand?.instagramConnected || brand?.instagramAccountId || savedHub.socialConnections?.instagram);
      const tgConnected = Boolean(liveAgentStatus?.telegramConnected || savedHub.socialConnections?.telegram);

      res.json({
        ok: true,
        checkedAt: new Date().toISOString(),
        checks: {
          app: appCheck,
          cloudErp: {
            ok: erpOk,
            productsCount: erpProductsCount,
            message: erpOk ? `متصل (${erpProductsCount} عنصر متزامن)` : "يعمل بالبيانات الافتراضية",
          },
          whatsappAgent: {
            ok: hasWhatsapp,
            liveFromT2Agent: Boolean(liveAgentStatus),
            phone: brand?.phone || tenant?.whatsappBot || "",
            message: liveAgentStatus?.whatsappConnected
              ? `متصل فعلياً في T2 Agent (${brand?.phone || tenant?.whatsappBot || "نشط"})`
              : hasWhatsapp
                ? `مربوط بالرقم ${brand?.phone || tenant?.whatsappBot}`
                : "لم يتم ربط رقم واتساب بعد",
          },
          social: {
            facebook: { ok: metaConnected, label: metaConnected ? "متصل" : "غير مربوط" },
            instagram: { ok: igConnected, label: igConnected ? "متصل" : "غير مربوط" },
            telegram: { ok: tgConnected, label: tgConnected ? "متصل" : "غير مربوط" },
            tiktok: { ok: Boolean(liveAgentStatus?.tiktokConnected || savedHub.socialConnections?.tiktok), label: (liveAgentStatus?.tiktokConnected || savedHub.socialConnections?.tiktok) ? "متصل" : "غير مربوط" },
            youtube: { ok: Boolean(liveAgentStatus?.youtubeConnected || savedHub.socialConnections?.youtube), label: (liveAgentStatus?.youtubeConnected || savedHub.socialConnections?.youtube) ? "متصل" : "غير مربوط" },
          },
        },
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "Health check failed" });
    }
  });

  // 3) POST Update Unified Brand Hub (Firestore + Cloud ERP + Push Training Directly to T2 AI Agent)
  app.post("/api/brand-hub/:idOrSlug/update", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!canMutateBrand(req, brand, tenant)) {
        return res.status(403).json({ ok: false, error: "غير مصرح بتعديل إعدادات هذا البراند — يلزم تسجيل الدخول كصاحب البراند أو الماستر." });
      }

      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const agentBrandId = brand?.id || tenant?.templateId || slug;

      const {
        name,
        slogan,
        phone,
        address,
        primaryColor,
        appUrl,
        agentConfig,
        knowledgeBase,
        socialConnections,
      } = req.body || {};

      const prev = await loadHubConfigPersistent(slug);
      const next = {
        ...prev,
        ...(name !== undefined ? { name } : {}),
        ...(slogan !== undefined ? { slogan } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(address !== undefined ? { address } : {}),
        ...(primaryColor !== undefined ? { primaryColor } : {}),
        ...(appUrl !== undefined ? { appUrl } : {}),
        ...(agentConfig ? { agentConfig: { ...(prev.agentConfig || {}), ...agentConfig } } : {}),
        ...(knowledgeBase !== undefined ? { knowledgeBase } : {}),
        ...(socialConnections ? { socialConnections: { ...(prev.socialConnections || {}), ...socialConnections } } : {}),
        updatedAt: new Date().toISOString(),
      };

      const firestoreSaved = await saveHubConfigPersistent(slug, next);

      // Sync canonical brand identity across Vault + Obsidian + Public Brand API (Single Source of Truth)
      try {
        const { persistBrandUpdateAcrossEcosystem } = await import("../services/obsidianVaultService");
        persistBrandUpdateAcrossEcosystem(brand?.id || slug, {
          ...(name !== undefined ? { name } : {}),
          ...(slogan !== undefined ? { slogan } : {}),
          ...(phone !== undefined ? { phone } : {}),
          ...(address !== undefined ? { address } : {}),
          ...(primaryColor !== undefined ? { primaryColor } : {}),
          ...(appUrl !== undefined ? { appUrl, vercelUrl: appUrl } : {}),
          ...(knowledgeBase !== undefined ? { knowledgeBase, directKnowledge: knowledgeBase } : {}),
          ...(socialConnections ? { metaConnected: Boolean(socialConnections.facebook), instagramConnected: Boolean(socialConnections.instagram) } : {}),
        });
      } catch {}

      // Sync identity updates straight to Tenant Cloud ERP storefrontSettings
      let erpSynced = false;
      if (name !== undefined || phone !== undefined || address !== undefined || primaryColor !== undefined) {
        try {
          const erpState = (await loadTenantErpState(slug)) || {};
          const prevStorefront = erpState.storefrontSettings || {};
          await saveTenantErpState(slug, {
            ...erpState,
            storefrontSettings: {
              ...prevStorefront,
              ...(name !== undefined ? { companyName: name } : {}),
              ...(phone !== undefined ? { contactPhone: phone } : {}),
              ...(address !== undefined ? { address } : {}),
              ...(primaryColor !== undefined ? { primaryColor } : {}),
            },
          });
          erpSynced = true;
        } catch {}
      }

      // Push training / knowledge base straight to live T2 AI Agent so WhatsApp/Social replies use it immediately
      let agentSynced = false;
      if (agentConfig || knowledgeBase !== undefined) {
        const composedSystemPrompt = [
          knowledgeBase ?? next.knowledgeBase ?? "",
          next.agentConfig?.tone ? `[نبرة الصوت]: ${next.agentConfig.tone}` : "",
          next.agentConfig?.welcomeMessage ? `[رسالة الترحيب]: ${next.agentConfig.welcomeMessage}` : "",
          next.agentConfig?.shippingPolicy ? `[سياسة الشحن]: ${next.agentConfig.shippingPolicy}` : "",
          next.agentConfig?.forbiddenTopics ? `[محظورات الرد]: ${next.agentConfig.forbiddenTopics}` : "",
          next.agentConfig?.faq ? `[الأسئلة الشائعة]: ${next.agentConfig.faq}` : "",
        ]
          .filter(Boolean)
          .join("\n");

        try {
          await t2AgentApi.executeExternalAction(agentBrandId, "brands", "update", {
            name: next.name || brand?.name || agentBrandId,
            systemPrompt: composedSystemPrompt,
            knowledgeText: composedSystemPrompt,
            directKnowledge: knowledgeBase ?? next.knowledgeBase ?? "",
            bookingReceiverPhone: next.phone || brand?.phone || "",
          });
          agentSynced = true;
        } catch {
          try {
            await t2AgentApi.executeExternalAction(agentBrandId, "brands", "create", {
              brandId: agentBrandId,
              name: next.name || brand?.name || agentBrandId,
              businessType: brand?.businessType || tenant?.templateName || "نشاط تجاري",
              systemPrompt: composedSystemPrompt,
              knowledgeText: composedSystemPrompt,
              directKnowledge: knowledgeBase ?? next.knowledgeBase ?? "",
              bookingReceiverPhone: next.phone || brand?.phone || "",
            });
            agentSynced = true;
          } catch {}
        }
      }

      res.json({ ok: true, firestoreSaved, erpSynced, agentSynced, updatedAt: next.updatedAt, config: next });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "Failed to update Brand Hub" });
    }
  });

  // 4) POST Send Manual Reply to a Real Customer Conversation via T2 AI Agent
  app.post("/api/brand-hub/:idOrSlug/reply", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!canMutateBrand(req, brand, tenant)) {
        return res.status(403).json({ ok: false, error: "غير مصرح بإرسال ردود باسم هذا البراند." });
      }
      const { phone, message } = req.body || {};
      if (!phone || !message) {
        return res.status(400).json({ ok: false, error: "رقم العميل ونص الرسالة مطلوبان" });
      }
      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const agentBrandId = brand?.id || tenant?.templateId || slug;
      const result = await t2AgentApi.sendManualReply(agentBrandId, String(phone), String(message));
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(502).json({ ok: false, error: err?.message || "تعذر إرسال الرد عبر T2 AI Agent" });
    }
  });

  // 5) POST Save Playground Correction Directly to T2 AI Agent
  app.post("/api/brand-hub/:idOrSlug/playground-correct", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!canMutateBrand(req, brand, tenant)) {
        return res.status(403).json({ ok: false, error: "غير مصرح بتدريب هذا البراند." });
      }
      const { question, botReply, correctedAnswer } = req.body || {};
      if (!question || !correctedAnswer) {
        return res.status(400).json({ ok: false, error: "السؤال والإجابة المصححة مطلوبان" });
      }
      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const agentBrandId = brand?.id || tenant?.templateId || slug;
      const result = await t2AgentApi.correctPlaygroundReply(
        agentBrandId,
        String(question),
        String(botReply || ""),
        String(correctedAnswer)
      );
      res.json({ ok: true, result });
    } catch (err: any) {
      res.status(502).json({ ok: false, error: err?.message || "تعذر حفظ التصحيح في T2 AI Agent" });
    }
  });

  // 6) POST Test Sales Agent Response with Brand's Training + Knowledge Base + Live Catalog
  app.post("/api/brand-hub/:idOrSlug/test-agent", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "");
      const { customerMessage } = req.body || {};
      if (!customerMessage || !String(customerMessage).trim()) {
        return res.status(400).json({ ok: false, error: "يرجى كتابة رسالة العميل للاختبار" });
      }

      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const savedHub = await loadHubConfigPersistent(slug);
      const erpState = await loadTenantErpState(slug).catch(() => null);
      const mergedCatalogMap = new Map<string, any>();
      for (const p of [
        ...(Array.isArray(erpState?.products) ? erpState.products : []),
        ...(Array.isArray(savedHub?.productsCatalog) ? savedHub.productsCatalog : []),
        ...(Array.isArray(brand?.productsCatalog) ? brand.productsCatalog : []),
      ]) {
        const key = String(p?.name || p?.title || "").trim().toLowerCase();
        if (key && !mergedCatalogMap.has(key)) mergedCatalogMap.set(key, p);
      }
      const products = Array.from(mergedCatalogMap.values());

      const brandName = savedHub.name || brand?.name || tenant?.businessName || slug;
      const phone = savedHub.phone || brand?.phone || tenant?.whatsappBot || "";
      const address = savedHub.address || erpState?.storefrontSettings?.address || brand?.address || "";
      const branchesRaw =
        erpState?.appCustomization?.activeBranches ||
        savedHub.branches ||
        brand?.branches ||
        [];
      const branchesStr = Array.isArray(branchesRaw)
        ? branchesRaw
            .map((b: any) =>
              typeof b === "string"
                ? b
                : [b?.name || b?.key, b?.address || b?.location, b?.phone].filter(Boolean).join(" - ")
            )
            .filter(Boolean)
            .join(" | ")
        : String(branchesRaw || "").trim();
      const tone = savedHub.agentConfig?.tone || "ودي واحترافي بالمصري";
      const shippingPolicy = savedHub.agentConfig?.shippingPolicy || "";
      const forbiddenTopics = savedHub.agentConfig?.forbiddenTopics || "";
      const faq = savedHub.agentConfig?.faq || "";
      const knowledge = savedHub.knowledgeBase || brand?.knowledgeBase || brand?.systemPrompt || "";

      const formatCatalogPrice = (p: any) => {
        const raw = p?.sellingPrice ?? p?.numericPrice ?? p?.price;
        if (raw === undefined || raw === null || String(raw).trim() === "") return "حسب الطلب";
        const s = String(raw).trim();
        return /ج\.م|جنيه|egp/i.test(s) ? s : `${s} ج.م`;
      };

      const catalogLines = products
        .slice(0, 50)
        .map((p: any) => `- ${p.name || p.title}: ${formatCatalogPrice(p)}${p.description || p.details ? ` (${p.description || p.details})` : ""}`)
        .join("\n");

      const ai = deps.getServerAI();
      let replyText = "";

      if (ai) {
        try {
          const prompt = `أنت وكيل المبيعات الذكي لبراند "${brandName}".
النبرة المطلوبة: ${tone}
العنوان الرئيسي: ${address || "غير مسجل"} | الفروع: ${branchesStr || address || "غير مسجلة"} | الهاتف: ${phone || "غير محدد"}
سياسة الشحن والبيع: ${shippingPolicy || "حسب الاتفاق"}
الأسئلة الشائعة: ${faq || "لا توجد"}
محظورات: ${forbiddenTopics || "لا توجد"}
معلومات إضافية من بنك المعرفة:
${knowledge || "لا توجد معلومات إضافية"}

المنتجات/الخدمات المتاحة حالياً (التزم بهذه الأسعار حرفياً دون زيادة أو تقريب):
${catalogLines || "لا توجد منتجات مسجلة بعد"}

رسالة العميل الآن: "${customerMessage}"
تعليمات صارمة:
1) التزم بالسعر المكتوب في الكتالوج حرفياً بدون اختراع أو فرض حد أدنى غير مكتوب.
2) أجب على كل جزء في سؤال العميل (مثل السعر + عنوان الفرع أو مواعيد العمل). وإذا لم تكن بيانات الفرع مسجلة أعلاه، وضّح ذلك بلباقة واطلب منطقته للتوصيل بدلاً من تجاهل السؤال.`;
          const aiRes = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: prompt,
          });
          replyText = aiRes?.text?.trim() || "";
        } catch {}
      }

      if (!replyText) {
        const q = String(customerMessage).toLowerCase();
        const matched = products.filter((p: any) =>
          String(p?.name || p?.title || "").toLowerCase().split(/\s+/).some((w: string) => w.length > 2 && q.includes(w))
        );
        const branchNote = /(فرع|فروع|عنوان|مكان|موقع)/i.test(q)
          ? (branchesStr || address ? ` عنواننا / فروعنا: ${branchesStr || address}.` : " لم يتم تسجيل عنوان فرع محدد بعد — اكتب منطقتك لنخبرك بأقرب تغطية أو التوصيل.")
          : "";
        if (matched.length > 0) {
          const itemsStr = matched.slice(0, 3).map((m: any) => `${m.name || m.title} (${formatCatalogPrice(m)})`).join("، ");
          replyText = `أهلاً بحضرتك في ${brandName}! متاح لدينا الآن: ${itemsStr}.${branchNote} ${shippingPolicy}`.trim();
        } else {
          replyText = `أهلاً بحضرتك في ${brandName}!${branchNote} ${knowledge ? knowledge.slice(0, 140) + " — " : ""}لدينا ${products.length} منتجات/خدمات جاهزة. للتواصل: ${phone}.`.trim();
        }
      }

      res.json({
        ok: true,
        replyText,
        catalogCheckedCount: products.length,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "Agent test failed" });
    }
  });

  // 7) ADK Venture Architect (0 -> 1 Business Invention & Feasibility Blueprint + Dropshipping Engine)
  app.post("/api/adk/invent-business", async (req: Request, res: Response) => {
    try {
      const {
        niche,
        budgetEgp = 50000,
        city = "القاهرة والجيزة",
        fulfillmentMode = "dropshipping",
        supplierWhatsapp = "",
      } = req.body || {};
      if (!niche || !String(niche).trim()) {
        return res.status(400).json({ ok: false, error: "يرجى كتابة مجال أو فكرة المشروع" });
      }

      const isDropshipping = fulfillmentMode === "dropshipping";
      const ai = deps.getServerAI();
      let blueprint: any = null;
      let aiPowered = false;

      if (ai) {
        for (const modelName of ACTIVE_GEMINI_TEXT_MODELS) {
          try {
            const prompt = `أنت مهندس مشاريع وخبير اقتصاديات أسواق ودروبشيبنج (ADK Venture Architect) في منظومة T2OS.
المطلوب اختراع مشروع تجاري واقعي ومحكم بناءً على:
- المجال/الفكرة: "${niche}"
- رأس المال التقريبي: ${budgetEgp} ج.م
- السوق المستهدف: ${city}
- نموذج التوريد والتشغيل: ${isDropshipping ? "دروبشيبنج بدون مخزون مربوط بموردين جاهزين (Dropshipping)" : "منتجات/خدمات ومخزون خاص (Own Inventory)"}

أرجع JSON صالحاً فقط (بدون Markdown) بهذه البنية الدقيقة:
{
  "recommendedBrandName": "اسم عربي/عالمي قوي وجذاب للمشروع",
  "alternativeNames": ["اسم بديل 1", "اسم بديل 2"],
  "slogan": "سلوجان قصير بياع جداً",
  "businessModel": "${isDropshipping ? "products_erp" : "products_erp أو services_booking"}",
  "fulfillmentMode": "${isDropshipping ? "dropshipping" : "own_inventory"}",
  "marketStudy": {
    "opportunity": "تحليل مختصر للفجوة السوقية والطلب في ${city}",
    "targetAudience": "وصف دقيق للعميل المستهدف",
    "usp": "الميزة التنافسية التي تجعل العميل يشتري منك"
  },
  "unitEconomics": {
    "avgOrderValueEgp": 750,
    "estimatedMarginPct": 38,
    "breakEvenOrders": 22
  },
  "dropshippingConfig": {
    "enabled": ${isDropshipping},
    "supplierWhatsapp": "${supplierWhatsapp}",
    "autoForwardOrders": true,
    "hideRetailPriceFromSupplier": true,
    "supplierPartners": [
      { "name": "منصة تاجر (Taager Egypt/KSA)", "type": "دروبشيبنج محلي وشحن وتحصيل فوري", "avgDeliveryDays": "2-4 أيام" },
      { "name": "مورد جملة مباشر + شحن بوسطة (Bosta)", "type": "سحب من تاجر الجملة عند تأكيد الطلب", "avgDeliveryDays": "1-3 أيام" },
      { "name": "CJ Dropshipping / قنوات استيراد سريعة", "type": "منتجات تريند عالية الهامش", "avgDeliveryDays": "4-7 أيام" }
    ]
  },
  "recommendedSaasPlan": "باقة 5,000 ج (تطبيق + أجنت واتساب + 50% إعلانات)",
  "starterCatalog": [
    { "name": "منتج 1", "supplierCostEgp": 240, "numericPrice": 490, "netMarginEgp": 185, "supplierSource": "منصة تاجر / جملة محلي", "description": "وصف مختصر مقنع" },
    { "name": "منتج 2", "supplierCostEgp": 420, "numericPrice": 850, "netMarginEgp": 350, "supplierSource": "منصة تاجر / جملة محلي", "description": "وصف مختصر مقنع" },
    { "name": "منتج 3", "supplierCostEgp": 600, "numericPrice": 1200, "netMarginEgp": 500, "supplierSource": "مورد جملة معتمد", "description": "وصف مختصر مقنع" },
    { "name": "باقة التوفير VIP 4", "supplierCostEgp": 950, "numericPrice": 1950, "netMarginEgp": 850, "supplierSource": "تجميع موردين + شحن بوسطة", "description": "وصف مختصر مقنع" }
  ],
  "launchRoadmap30Days": [
    { "week": "الأسبوع 1", "focus": "تأسيس المتجر وربط كتالوج الدروبشيبنج وواتساب المورد" },
    { "week": "الأسبوع 2", "focus": "إطلاق محتوى تيتو ستوديو وإعلانات المنتج الرابح (Winning Product)" },
    { "week": "الأسبوع 3", "focus": "تأكيد الطلبات آلياً عبر الأجنت وتحويل أمر الشحن للمورد بدون إظهار هامش ربحك" },
    { "week": "الأسبوع 4", "focus": "تحصيل الأرباح الصافية وتوسيع المنتجات الأعلى هامشاً" }
  ]
}`;
            const aiRes = await Promise.race([
              ai.models.generateContent({
                model: modelName,
                contents: prompt,
                config: { responseMimeType: "application/json", temperature: 0.45 },
              }),
              new Promise<never>((_, rej) => setTimeout(() => rej(new Error("ADK_TIMEOUT")), 8000)),
            ]);
            const raw = String(aiRes?.text || "").replace(/```json|```/gi, "").trim();
            const parsed = JSON.parse(raw);
            if (parsed?.recommendedBrandName) {
              blueprint = parsed;
              aiPowered = true;
              break;
            }
          } catch {}
        }
      }

      if (!blueprint) {
        const cleanNiche = String(niche).trim();
        const isProduct = isDropshipping || /متجر|بيع|منتج|قطع|ملابس|قهوة|عطور|أكل|سوبر|دروب/i.test(cleanNiche);
        const budget = Number(budgetEgp) || 50000;
        blueprint = {
          recommendedBrandName: `${cleanNiche} برو`,
          alternativeNames: [`نخبة ${cleanNiche}`, `${cleanNiche} هب`],
          slogan: isDropshipping
            ? `أقوى منتجات ${cleanNiche} لحد باب بيتك في ${city} بدون وسيط`
            : `جودة مضمونة وسرعة تنفيذ في ${city}`,
          businessModel: isProduct ? "products_erp" : "services_booking",
          fulfillmentMode: isDropshipping ? "dropshipping" : "own_inventory",
          marketStudy: {
            opportunity: isDropshipping
              ? `فرصة دروبشيبنج ذهبية في ${city} بمجال ${cleanNiche}: بيع مباشر للعميل بدون تجميد رأس مال في مخزون، مع تحويل الطلب آلياً للمورد فور تأكيد الأجنت.`
              : `طلب متنامٍ في ${city} على ${cleanNiche} مع سرعة رد عبر واتساب وطلب إلكتروني مباشر بدون تعقيد.`,
            targetAudience: `العملاء الباحثون عن جودة موثوقة وسرعة توصيل/حجز داخل ${city}.`,
            usp: isDropshipping
              ? `صفر تكلفة مخزون + تأكيد طلبات بالذكاء الاصطناعي + تحويل أمر الشحن للمورد آلياً مع حفظ صافي ربحك.`
              : `متجر وتطبيق فوري + متابعة واتساب 24/7 + ضمان جودة واضح.`,
          },
          unitEconomics: {
            avgOrderValueEgp: isProduct ? 790 : 950,
            estimatedMarginPct: isDropshipping ? 42 : isProduct ? 35 : 48,
            breakEvenOrders: Math.max(12, Math.round(budget / 3000)),
          },
          dropshippingConfig: {
            enabled: isDropshipping,
            supplierWhatsapp,
            autoForwardOrders: true,
            hideRetailPriceFromSupplier: true,
            supplierPartners: [
              { name: "منصة تاجر (Taager Egypt/KSA)", type: "دروبشيبنج محلي وشحن وتحصيل فوري", avgDeliveryDays: "2-4 أيام" },
              { name: "مورد جملة مباشر + شحن بوسطة (Bosta)", type: "سحب من تاجر الجملة عند تأكيد الطلب", avgDeliveryDays: "1-3 أيام" },
              { name: "CJ Dropshipping / قنوات استيراد سريعة", type: "منتجات تريند عالية الهامش", avgDeliveryDays: "4-7 أيام" },
            ],
          },
          recommendedSaasPlan: budget >= 40000 ? "باقة التوسع 10,000 ج (تطبيق ويب كامل + 50% إعلانات)" : "باقة النمو 5,000 ج (الحد الأدنى: تطبيق ويب متكامل + 2,500 ج إعلانات)",
          starterCatalog: [
            {
              name: `المنتج الرابح الأول — ${cleanNiche}`,
              supplierCostEgp: 220,
              numericPrice: 490,
              netMarginEgp: 205,
              supplierSource: "منصة تاجر / مورد جملة",
              description: "أعلى معدل طلب وتحويل سريع مع الدفع عند الاستلام",
            },
            {
              name: `العرض الأكثر مبيعاً — ${cleanNiche}`,
              supplierCostEgp: 410,
              numericPrice: 890,
              netMarginEgp: 400,
              supplierSource: "منصة تاجر / شحن بوسطة",
              description: "توازن ممتاز بين تكلفة المورد وصافي الربح للقطعة",
            },
            {
              name: `باقة التوفير (قطعتين + شحن مجاني)`,
              supplierCostEgp: 680,
              numericPrice: 1450,
              netMarginEgp: 670,
              supplierSource: "مورد جملة مباشر",
              description: "يرفع متوسط سلة الشراء (AOV) ويضاعف صافي ربحك في الشحنة",
            },
            {
              name: `إصدار البريميوم VIP الشامل`,
              supplierCostEgp: 980,
              numericPrice: 2200,
              netMarginEgp: 1080,
              supplierSource: "مورد معتمد + تغليف باسم البراند",
              description: "أعلى هامش ربح صافي في الطلب الواحد مع ضمان استبدال",
            },
          ],
          launchRoadmap30Days: [
            { week: "الأسبوع 1", focus: "تأسيس المتجر وربط كتالوج الدروبشيبنج ورقم واتساب المورد للتوجيه الآلي" },
            { week: "الأسبوع 2", focus: "نشر محتوى تيتو ستوديو وإطلاق إعلان المنتج الرابح بـ 50% من الباقة" },
            { week: "الأسبوع 3", focus: "تأكيد الطلبات عبر الأجنت وإرسال بوليصة الشحن للمورد بدون كشف سعر البيع" },
            { week: "الأسبوع 4", focus: "مراجعة صافي الأرباح المحصلة وتوسيع المنتجات الأعلى هامشاً" },
          ],
        };
      }

      // Normalize starterCatalog with real COD unit economics (shipping, CPA, 20% returns)
      blueprint.fulfillmentMode = isDropshipping ? "dropshipping" : "own_inventory";
      blueprint.starterCatalog = (blueprint.starterCatalog || []).map((item: any) => {
        const retail = Number(item.numericPrice) || 500;
        const cost = Number(item.supplierCostEgp) || Math.round(retail * 0.48);
        const shipping = 65;
        const cpa = 95;
        const expectedReturnRatePct = 20;
        const codEconomics = calculateCodProfitability({
          sellingPriceEgp: retail,
          supplierCostEgp: cost,
          shippingCostEgp: shipping,
          cpaAdCostEgp: cpa,
          expectedReturnRatePct,
        });
        return {
          ...item,
          numericPrice: retail,
          supplierCostEgp: cost,
          netMarginEgp: codEconomics.realNetProfitPerDeliveredEgp,
          codEconomics,
          supplierSource: item.supplierSource || (isDropshipping ? "منصة تاجر / مورد جملة" : "مخزون البراند"),
        };
      });

      res.json({ ok: true, aiPowered, blueprint });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || "ADK venture invention failed" });
    }
  });

  // 8) Al-Genedy 3D Facade & Neon AI Design Architect Endpoint
  app.post("/api/ai/design-architect", async (req: Request, res: Response) => {
    try {
      const { prompt = "", audioBase64, audioMimeType = "audio/webm", currentConfig = {} } = req.body || {};
      const cleanPrompt = String(prompt || "").trim();

      const buildFallbackDesign = (rawText: string) => {
        const text = rawText || String(currentConfig?.title || "الجنيدي للإعلان");
        const isNeon = /نيون|neon|سكريبت|توقيع|فوميكس|أكليرك|طباعة/i.test(text);
        const category = isNeon ? "neon" : "signboard";
        const nameMatch = text.match(/(?:باسم|اسمه|لـ|شركة|مطعم|كافيه|صيدلية|عيادة)\s+([^\d،,.]+?)(?:\s+عرض|\s+مقاس|\s+بحروف|\s+بخط|\s+خلفية|$)/i);
        const title = (nameMatch ? nameMatch[1].trim() : currentConfig?.title || "الجنيدي للإعلان").slice(0, 32);

        let widthCm = category === "signboard" ? 450 : 120;
        let heightCm = category === "signboard" ? 130 : 65;
        const dimMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:متر|م|سم|cm)?\s*(?:في|×|x|\*)\s*(\d+(?:\.\d+)?)/i);
        if (dimMatch) {
          const rw = Number(dimMatch[1]);
          const rh = Number(dimMatch[2]);
          widthCm = rw <= 15 ? Math.round(rw * 100) : Math.round(rw);
          heightCm = rh <= 6 ? Math.round(rh * 100) : Math.round(rh);
        }

        const backingColorHex = /فضي|رصاصي/i.test(text)
          ? "#94a3b8"
          : /أزرق|ازرق|كحلي/i.test(text)
          ? "#1e3a8a"
          : /أخضر|اخضر|زمردي/i.test(text)
          ? "#064e3b"
          : /نبيتي|برغندي|أحمر/i.test(text)
          ? "#7f1d1d"
          : /أبيض|ابيض/i.test(text)
          ? "#f5f5f4"
          : "#0f172a";

        const ledColorHex = /زمردي|أخضر|اخضر/i.test(text)
          ? "#34d399"
          : /وردي|ماجنتا|بينك|فوشيا/i.test(text)
          ? "#f472b6"
          : /أزرق|سماوي|لبني|سيان/i.test(text)
          ? "#38bdf8"
          : /أحمر/i.test(text)
          ? "#ef4444"
          : "#fbbf24";

        const neonBackingId = /خشب/i.test(text)
          ? "wood_walnut_12mm"
          : /فوميكس أسود/i.test(text)
          ? "forex_black_10mm"
          : /فوميكس/i.test(text)
          ? "forex_white_10mm"
          : /أكليرك أسود|اكريليك اسود/i.test(text)
          ? "black_acrylic_5mm"
          : /أكليرك أبيض|اكريليك ابيض/i.test(text)
          ? "white_acrylic_5mm"
          : "clear_acrylic_5mm";

        const environmentLighting = /نهار/i.test(text) ? "daylight" : /غروب|عصر/i.test(text) ? "dusk" : "night";
        const signLetterId = /أستانلس|استانلس/i.test(text) ? "stainless_halo" : "acrylic_3d";

        return {
          transcript: cleanPrompt || undefined,
          category,
          title,
          subtitle: category === "signboard" ? "واجهات كلادينج - حروف بارزة - شاشات - نيون" : "",
          widthCm,
          heightCm,
          signBackingId: "alucobond",
          signLetterId,
          depthCm: 8,
          backingColorHex,
          letterColorHex: /ذهبي/i.test(text) ? "#eab308" : "#ffffff",
          ledColorHex,
          neonBackingId,
          neonIpRating: "IP67",
          environmentLighting,
          includeInstallation: true,
          architectSummary: `تم تصميم ${category === "signboard" ? "واجهة كلادينج متكاملة 3D بدون إطار وبروز واقعي وعمودين يمين وشمال" : "لافتة نيون فليكس مخصصة"} بمقاس ${widthCm}×${heightCm} سم وإضاءة واقعية.`,
        };
      };

      const ai = deps.getServerAI();
      let design: any = null;
      let aiPowered = false;

      if (ai && (cleanPrompt || audioBase64)) {
        const architectPrompt = `أنت مهندس واجهات كلادينج ولافتات نيون وحروف بارزة 3D في شركة الجنيدي للإعلان.
حوّل طلب العميل التالي إلى JSON صالح فقط (بدون Markdown) يصف المواصفات التقنية للتصميم بدقة:
طلب العميل: "${cleanPrompt || "تصميم واجهة أو نيون من الرسالة الصوتية"}"
الإعداد الحالي: ${JSON.stringify({
          category: currentConfig?.category || "signboard",
          title: currentConfig?.title || "الجنيدي للإعلان",
          widthCm: currentConfig?.widthCm || 450,
          heightCm: currentConfig?.heightCm || 130,
        })}

الحقول المطلوبة في JSON:
{
  "transcript": "نص واضح للطلب بالعربية",
  "category": "signboard أو neon",
  "title": "الاسم التجاري على اللافتة (حد أقصى 32 حرف)",
  "subtitle": "وصف مختصر أسفل الاسم أو فارغ للنيون",
  "widthCm": 450,
  "heightCm": 130,
  "signBackingId": "alucobond",
  "signLetterId": "stainless_halo أو acrylic_3d",
  "depthCm": 8,
  "backingColorHex": "#0f172a",
  "letterColorHex": "#eab308",
  "ledColorHex": "#fbbf24",
  "neonBackingId": "clear_acrylic_5mm أو white_acrylic_5mm أو black_acrylic_5mm أو forex_white_10mm أو forex_black_10mm أو wood_walnut_12mm",
  "neonIpRating": "IP67",
  "environmentLighting": "daylight أو dusk أو night",
  "includeInstallation": true,
  "architectSummary": "ملخص هندسي عربي للخامات والأبعاد والإضاءة"
}`;

        for (const modelName of ACTIVE_GEMINI_TEXT_MODELS) {
          try {
            const parts: any[] = [{ text: architectPrompt }];
            if (audioBase64) {
              parts.push({
                inlineData: {
                  mimeType: String(audioMimeType || "audio/webm"),
                  data: String(audioBase64).replace(/^data:[^;]+;base64,/, ""),
                },
              });
            }
            const aiRes = await Promise.race([
              ai.models.generateContent({
                model: modelName,
                contents: parts,
                config: { responseMimeType: "application/json", temperature: 0.35 },
              }),
              new Promise<never>((_, rej) => setTimeout(() => rej(new Error("AI_DESIGN_TIMEOUT")), 6500)),
            ]);
            const raw = String(aiRes?.text || "").replace(/```json|```/gi, "").trim();
            const parsed = JSON.parse(raw);
            if (parsed && parsed.title) {
              design = parsed;
              aiPowered = true;
              break;
            }
          } catch {}
        }
      }

      if (!design) {
        design = buildFallbackDesign(cleanPrompt);
      }

      return res.json({ ok: true, aiPowered, design });
    } catch (err: any) {
      return res.status(200).json({
        ok: true,
        aiPowered: false,
        design: {
          category: "signboard",
          title: "الجنيدي للإعلان",
          subtitle: "واجهات كلادينج - حروف بارزة - شاشات - نيون",
          widthCm: 450,
          heightCm: 130,
          backingColorHex: "#0f172a",
          letterColorHex: "#eab308",
          ledColorHex: "#fbbf24",
          signLetterId: "stainless_halo",
          environmentLighting: "night",
          includeInstallation: true,
          architectSummary: "تم تجهيز واجهة كلادينج 3D احترافية بالمقاسات القياسية وإضاءة واقعية.",
        },
        note: err?.message || "fallback",
      });
    }
  });

  // Protected safe deletion for trial/test/custom brands from Brand Hub UI
  app.delete("/api/brand-hub/:idOrSlug", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "").trim();
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      const normSlug = toCanonicalSlug(String(brand?.slug || tenant?.slug || brand?.id || idOrSlug), "");
      if (!normSlug) {
        return res.status(400).json({ ok: false, error: "معرف البراند غير صالح" });
      }
      const protectedCoreBrands = new Set([
        "t2-digital-os", "t2_digital_os",
        "tito-media", "tito_media",
        "clean-master", "clean_master",
        "ai",
        "al-shomoukh-dentistry", "al_shomoukh_dentistry",
        "crystal-teeth", "crystal_teeth",
        "mecca-dental", "mecca_dental",
        "alkhalig-dental", "alkhalig_dental",
        "socotra-dental", "socotra_dental",
        "dental-district", "dental_district",
      ]);
      if (protectedCoreBrands.has(normSlug)) {
        return res.status(403).json({
          ok: false,
          error: `لا يمكن حذف البراند الأساسي المحمي (${normSlug}).`,
        });
      }
      if (!brand && !tenant) {
        return res.status(404).json({ ok: false, error: "البراند غير موجود" });
      }
      if (!canMutateBrand(req, brand, tenant)) {
        return res.status(403).json({ ok: false, error: "غير مصرح بحذف هذا البراند" });
      }

      const { deleteBrandRegistryEntry } = await import("../services/brandRegistryService");
      const { deleteBrandVaultState } = await import("../services/obsidianVaultService");
      const { deleteTenantErpState } = await import("../services/tenantErpStoreService");
      const { pgDeleteBrandCostLedger, pgDeleteTenant } = await import("../services/postgresService");

      await deleteBrandRegistryEntry(normSlug).catch(() => {});
      deleteBrandVaultState(normSlug);
      await Promise.allSettled([
        deleteTenantErpState(normSlug),
        pgDeleteTenant(normSlug),
        pgDeleteBrandCostLedger(normSlug),
      ]);

      try {
        const dataDir = getPersistentDataDir();
        const erpFile = path.join(dataDir, "tenant_erp_state", `${normSlug}.json`);
        if (fs.existsSync(erpFile)) fs.unlinkSync(erpFile);
      } catch {}

      try {
        const allConfigs = readLocalHubConfigs();
        let dirty = false;
        for (const k of Object.keys(allConfigs)) {
          if (areBrandIdsEquivalent(k, normSlug)) {
            delete allConfigs[k];
            dirty = true;
          }
        }
        if (dirty) writeLocalHubConfigs(allConfigs);
      } catch {}

      for (const fname of [
        { key: "tenants_vault", file: "tenants.json" },
        { key: "tenant_records", file: "tenant_records.json" },
        { key: "ezzel_clients", file: "ezzel_clients.json" },
        { key: "custom_brands", file: "custom_brands.json" },
      ]) {
        try {
          const arr = readPersistentJson<any[]>(fname.file, []);
          if (Array.isArray(arr)) {
            const filtered = arr.filter(
              (item: any) =>
                !areBrandIdsEquivalent(item?.slug || "", normSlug) &&
                !areBrandIdsEquivalent(item?.id || "", normSlug) &&
                !areBrandIdsEquivalent(item?.brandId || "", normSlug)
            );
            if (filtered.length !== arr.length) {
              savePersistentJson(fname.key, fname.file, filtered);
            }
          }
        } catch {}
      }

      // Cross-app cascade delete (Agent + Studio) unless triggered by cascade
      let cascadeResults: Record<string, any> = {};
      if (String(req.query.cascade || "1") !== "0") {
        const origin = String(req.headers["x-cascade-origin"] || "").toLowerCase();
        const tasks: Array<Promise<[string, any]>> = [];
        if (origin !== "agent") {
          tasks.push(
            t2AgentApi
              .deleteBrand(normSlug, false)
              .then((r) => ["agent", { ok: true, result: r }] as [string, any])
              .catch((e: any) => ["agent", { ok: false, error: e?.message }] as [string, any])
          );
        }
        if (origin !== "studio") {
          tasks.push(
            titoStudioApi
              .deleteBrand(String(brand?.titoStudioClinicId || normSlug), false)
              .then((r) => ["studio", { ok: true, result: r }] as [string, any])
              .catch((e: any) => ["studio", { ok: false, error: e?.message }] as [string, any])
          );
        }
        const settled = await Promise.all(tasks);
        cascadeResults = Object.fromEntries(settled);
      }

      return res.json({
        ok: true,
        deletedId: brand?.id || normSlug,
        deletedSlug: normSlug,
        cascade: cascadeResults,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "تعذر حذف البراند" });
    }
  });

  // Real Social OAuth Connect URL (delegates to Tito Studio OAuth apps with returnUrl back to t2os.app)
  app.post("/api/brand-hub/:idOrSlug/social/connect-url", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "").trim();
      const rawPlatform = String(req.body?.platform || "meta").trim().toLowerCase();
      const platform = rawPlatform === "google-business" ? "google_business" : rawPlatform;
      if (!["meta", "youtube", "tiktok", "x", "snapchat", "google_business"].includes(platform)) {
        return res.status(400).json({ ok: false, error: "Unsupported social platform" });
      }
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      let clinicId = String(brand?.titoStudioClinicId || brand?.id || tenant?.id || idOrSlug).trim();
      const brandName = String(brand?.name || tenant?.businessName || clinicId).trim();

      // Ensure brand exists in Tito Studio before requesting OAuth URL
      try {
        await titoStudioApi.getBrand(clinicId);
      } catch {
        try {
          const created: any = await titoStudioApi.createBrand({
            id: clinicId,
            name: brandName,
            industry: brand?.businessType || "تجارة وخدمات",
            phone: brand?.phone || "",
            primaryColor: brand?.primaryColor || "#06b6d4",
          });
          if (created?.id) clinicId = String(created.id);
        } catch {}
      }

      const publicBase = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
      const returnUrl = String(req.body?.returnUrl || `${publicBase}/client/${encodeURIComponent(brand?.slug || idOrSlug)}`).trim();
      const loginHint = req.body?.loginHint ? String(req.body.loginHint).trim() : "";
      const addChannel = req.body?.addChannel ? "1" : "";
      const oauthRes = await titoStudioApi.getOAuthConnectUrl(
        platform as "meta" | "youtube" | "tiktok" | "x" | "snapchat" | "google_business",
        clinicId,
        brandName,
        returnUrl,
        loginHint || addChannel ? { loginHint: loginHint || undefined, addChannel: addChannel || undefined } : undefined
      );
      return res.json({
        ok: true,
        platform,
        clinicId,
        url: oauthRes?.url,
        redirectUri: oauthRes?.redirectUri,
        hasClientKey: Boolean(oauthRes?.hasClientKey),
      });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر توليد رابط الربط من تيتو ستوديو" });
    }
  });

  // YouTube Multi-Channel Hub Endpoints (manage & broadcast across 10+ Brand Account channels)
  const resolveClinicId = (idOrSlug: string) => {
    const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
    return String(brand?.titoStudioClinicId || brand?.id || tenant?.id || idOrSlug).trim();
  };

  app.get("/api/brand-hub/:idOrSlug/youtube/channels", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const data = await titoStudioApi.getYouTubeChannels(clinicId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر قراءة قنوات يوتيوب" });
    }
  });

  app.get("/api/brand-hub/:idOrSlug/youtube/analytics", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const channelId = req.query.channelId ? String(req.query.channelId).trim() : undefined;
      const data = await titoStudioApi.getYouTubeAnalytics(clinicId, channelId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر جلب تحليلات قنوات يوتيوب" });
    }
  });

  app.get("/api/brand-hub/:idOrSlug/meta/insights", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const data = await titoStudioApi.getMetaPageInsights(clinicId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر جلب إحصائيات فيسبوك وإنستجرام" });
    }
  });

  app.post("/api/brand-hub/:idOrSlug/youtube/channels/default", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const channelId = String(req.body?.channelId || "").trim();
      if (!channelId) return res.status(400).json({ ok: false, error: "channelId مطلوب" });
      const data = await titoStudioApi.setDefaultYouTubeChannel(clinicId, channelId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر تعيين القناة الافتراضية" });
    }
  });

  app.delete("/api/brand-hub/:idOrSlug/youtube/channels/:channelId", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const channelId = String(req.params.channelId || "").trim();
      const data = await titoStudioApi.removeYouTubeChannel(clinicId, channelId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر فصل قناة يوتيوب" });
    }
  });

  app.post("/api/brand-hub/:idOrSlug/youtube/channels/refresh", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const channelId = req.body?.channelId ? String(req.body.channelId).trim() : undefined;
      const data = await titoStudioApi.refreshYouTubeChannels(clinicId, channelId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر تحديث إحصائيات قنوات يوتيوب" });
    }
  });

  app.post("/api/brand-hub/:idOrSlug/youtube/publish", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const clinicId = resolveClinicId(String(req.params.idOrSlug || "").trim());
      const { videoUrl, title, description, channelId, channelIds, scheduledTime, autoDistributeQuota, privacyStatus } = req.body || {};
      if (!videoUrl || !title) {
        return res.status(400).json({ ok: false, error: "رابط الفيديو وعنوان النشر مطلوبان" });
      }
      const data = await titoStudioApi.publishYouTube({
        clinicId,
        videoUrl: String(videoUrl).trim(),
        title: String(title).trim(),
        description: description ? String(description).trim() : undefined,
        channelId: channelId ? String(channelId).trim() : undefined,
        channelIds: Array.isArray(channelIds) ? channelIds.map((c: any) => String(c).trim()).filter(Boolean) : undefined,
        scheduledTime: scheduledTime ? String(scheduledTime).trim() : undefined,
        autoDistributeQuota: autoDistributeQuota !== false,
        privacyStatus: privacyStatus === "unlisted" || privacyStatus === "private" ? privacyStatus : "public",
      });
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر تنفيذ النشر أو الجدولة على يوتيوب" });
    }
  });

  app.delete("/api/brand-hub/:idOrSlug/youtube/queue/:jobId", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const jobId = String(req.params.jobId || "").trim();
      const data = await titoStudioApi.cancelYouTubeQueueJob(jobId);
      return res.json({ ok: true, ...(data || {}) });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر إلغاء المهمة المجدولة" });
    }
  });

  // Real WhatsApp Agent Pairing (Phone Pairing Code or QR Code)
  app.post("/api/brand-hub/:idOrSlug/whatsapp/pair", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "").trim();
      const phoneNumber = String(req.body?.phoneNumber || "").replace(/[^\d+]/g, "").trim();
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      const agentBrandId = String(brand?.agentBrandId || brand?.id || tenant?.templateId || idOrSlug).trim();

      // Ensure brand record exists in T2 Agent before pairing
      await t2AgentApi.executeExternalAction(agentBrandId, "brands", "create", {
        brandId: agentBrandId,
        name: brand?.name || agentBrandId,
        businessType: brand?.businessType || "نشاط تجاري",
        phone: phoneNumber || brand?.phone || "",
        notificationWhatsApp: phoneNumber || brand?.whatsapp || brand?.phone || "",
      }).catch(() => {});

      if (phoneNumber) {
        const pairRes: any = await t2AgentApi.requestPairingCode(agentBrandId, phoneNumber);
        return res.json({
          ok: true,
          mode: "pairing_code",
          agentBrandId,
          pairingCode: pairRes?.pairingCode || pairRes?.code || "",
          status: pairRes?.status || "PAIRING_PENDING",
          message: pairRes?.pairingCode
            ? `أدخل كود الربط (${pairRes.pairingCode}) في تطبيق واتساب > الأجهزة المرتبطة`
            : pairRes?.message || "تم إرسال طلب الربط للواتساب",
          raw: pairRes,
        });
      }

      const qrRes: any = await getT2AgentPairingQr(agentBrandId);
      return res.json({
        ok: Boolean(qrRes?.success),
        mode: "qr",
        agentBrandId,
        qrCode: qrRes?.qrCode || null,
        message: qrRes?.message || qrRes?.error || "امسح كود QR لربط واتساب",
      });
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "تعذر طلب كود ربط واتساب من تيتو أجنت" });
    }
  });

  // Live Multi-Platform Channels Status (Studio Socials + T2 Agent WhatsApp/Messenger/Comments)
  app.get("/api/brand-hub/:idOrSlug/channels-status", requireAdminOrBrandOwner, async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || "").trim();
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      const clinicId = String(brand?.titoStudioClinicId || brand?.id || tenant?.id || idOrSlug).trim();
      const agentBrandId = String(brand?.agentBrandId || brand?.id || tenant?.templateId || idOrSlug).trim();

      const withTimeout = <T>(p: Promise<T>, ms = 5000): Promise<T | null> =>
        Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]).catch(() => null);

      const [studioStatus, agentStatus] = await Promise.all([
        withTimeout(titoStudioApi.getBrandConnectionsStatus(clinicId), 5000),
        withTimeout(t2AgentApi.getBrandStatus(agentBrandId), 5000),
      ]);

      // Background Token Sync Bridge: mirror connected Studio Meta page status into T2 Agent once per 5 min
      if (studioStatus?.facebook || studioStatus?.instagram) {
        const syncKey = `meta_sync:${agentBrandId}`;
        const lastSync = Number((globalThis as any)[syncKey] || 0);
        if (Date.now() - lastSync > 5 * 60 * 1000) {
          (globalThis as any)[syncKey] = Date.now();
          void t2AgentApi
            .executeExternalAction(agentBrandId, "omnichannel", "sync_meta_from_studio", {
              studioClinicId: clinicId,
              facebookConnected: Boolean(studioStatus.facebook),
              instagramConnected: Boolean(studioStatus.instagram),
              metaPageName: studioStatus.accounts?.metaPageName || "",
              instagramUsername: studioStatus.accounts?.instagramUsername || "",
            })
            .catch(() => {});
        }
      }

      return res.json({
        ok: true,
        clinicId,
        agentBrandId,
        studioConnected: Boolean(studioStatus),
        whatsapp: {
          connected: Boolean(agentStatus?.connected || agentStatus?.connectionStatus === "CONNECTED"),
          status: agentStatus?.connectionStatus || (agentStatus?.connected ? "CONNECTED" : "DISCONNECTED"),
          phone: agentStatus?.phone || brand?.phone || "",
          qrAvailable: Boolean(agentStatus?.qrCode || agentStatus?.qr),
        },
        social: studioStatus || {
          facebook: Boolean(brand?.metaToken || brand?.metaPageId),
          instagram: Boolean(brand?.instagramAccountId || brand?.metaToken),
          youtube: false,
          tiktok: false,
          x: false,
          snapchat: false,
          google_business: Boolean(brand?.googleBusinessToken || brand?.googleBusinessTitle),
          accounts: {},
        },
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed reading channels status" });
    }
  });

  // Affiliate ("برنامج اعمل فلوس") Promo Post Publisher — works for active, trial, and expired-trial brands
  app.post("/api/affiliate/publish-promo-post", async (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const brandKey = String(body.brandKey || body.brandId || body.slug || "").trim();
      const rawRef = String(body.referralCode || "").trim();
      const cleanRef = (rawRef || "T2OS").replace(/[^a-zA-Z0-9_-]/g, "") || "T2OS";
      const referralLink = `https://t2os.app/?ref=${encodeURIComponent(cleanRef)}`;
      const format = body.format === "video" ? "video" : "design";
      const platformsRaw = Array.isArray(body.platforms) ? body.platforms : ["facebook", "instagram"];
      const platforms = platformsRaw
        .map((p: any) => String(p || "").trim().toLowerCase())
        .filter((p: string) => ["facebook", "instagram", "tiktok", "youtube", "x", "snapchat"].includes(p));
      const targetPlatforms = platforms.length ? platforms : ["facebook", "instagram"];

      const defaultPromo =
        format === "video"
          ? `🎬 شاهد كيف تدير منظومة T2OS متجرك الذكي، موظف الواتساب الصوتي 24/7، والنشر التلقائي على 8 منصات بضغطة واحدة! جرّب 7 أيام مجاناً عبر رابط الإحالة:`
          : `🚀 امتلك متجرك الذكي + وكيل واتساب صوتي 24/7 + إدارة محتوى على 8 منصات مع منظومة T2OS — ابدأ تجربتك المجانية 7 أيام من هنا:`;
      const baseCaption = String(body.caption || "").trim() || defaultPromo;
      const shareText = baseCaption.includes(referralLink)
        ? baseCaption
        : `${baseCaption}\n\n🔗 ${referralLink}`;

      let clinicId = "";
      let resolvedBrandName = "";
      if (brandKey) {
        const { brand, tenant } = findBrandAndTenant(brandKey, deps);
        clinicId = String(brand?.titoStudioClinicId || brand?.id || tenant?.id || brandKey).trim();
        resolvedBrandName = String(brand?.name || tenant?.name || brandKey).trim();
      }

      const postId = `aff_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let scheduledInStudio = false;
      let studioResult: any = null;

      if (clinicId) {
        try {
          studioResult = await titoStudioApi.createContent({
            clinicId,
            title: format === "video" ? "فيديو ترويجي — منظومة T2OS (إحالة)" : "تصميم ترويجي — منظومة T2OS (إحالة)",
            type: format === "video" ? "video" : "image",
            caption: shareText,
            status: "scheduled",
            date: new Date().toISOString().slice(0, 10),
            scheduledPlatforms: targetPlatforms,
          });
          scheduledInStudio = Boolean(studioResult);
        } catch {
          scheduledInStudio = false;
        }
      }

      const existing = readPersistentJson<any[]>("affiliate_promo_posts.json", []);
      const record = {
        id: postId,
        brandKey: brandKey || null,
        brandName: resolvedBrandName || null,
        clinicId: clinicId || null,
        referralCode: cleanRef,
        referralLink,
        format,
        platforms: targetPlatforms,
        shareText,
        scheduledInStudio,
        createdAt: new Date().toISOString(),
      };
      const updated = [record, ...(Array.isArray(existing) ? existing : [])].slice(0, 200);
      savePersistentJson("t2_affiliate_promo_posts", "affiliate_promo_posts.json", updated);

      const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
      return res.json({
        ok: true,
        postId,
        referralLink,
        format,
        platforms: targetPlatforms,
        scheduledInStudio,
        shareText,
        whatsappShareUrl,
        allowedAfterTrial: true,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed publishing affiliate promo post" });
    }
  });

  // Workspace Visibility Matrix Endpoints (Client + Admin Control)
  app.get("/api/workspace/visibility", async (req: Request, res: Response) => {
    try {
      const brandId = String(req.query?.brandId || "").trim();
      const admin = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
      const { brand } = brandId ? findBrandAndTenant(brandId, deps) : { brand: null };
      const effective = await resolveEffectiveVisibility({
        isMasterAdmin: Boolean(admin.ok),
        planId: String(req.query?.planId || brand?.planId || brand?.subscriptionStatus || "trial"),
        brandSlug: String(brand?.slug || brandId),
      });
      return res.json({
        ok: true,
        isMasterAdmin: Boolean(admin.ok),
        ...effective,
        allStudioViews: ALL_STUDIO_VIEWS,
        allAgentWindows: ALL_AGENT_WINDOWS,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed resolving visibility" });
    }
  });

  app.get("/api/admin/workspace/visibility", async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!admin.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    const [presets, links] = await Promise.all([
      getAllPlanVisibilityConfigs(),
      pgListBrandLinks().catch(() => []),
    ]);
    const brandOverrides: Record<string, any> = {};
    for (const l of links) {
      if (l?.visibilityOverrides && (Array.isArray(l.visibilityOverrides.studioViews) || Array.isArray(l.visibilityOverrides.agentWindows))) {
        brandOverrides[l.canonicalSlug] = l.visibilityOverrides;
      }
    }
    return res.json({
      ok: true,
      presets,
      brandOverrides,
      allStudioViews: ALL_STUDIO_VIEWS,
      allAgentWindows: ALL_AGENT_WINDOWS,
    });
  });

  app.put("/api/admin/workspace/visibility", async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!admin.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      if (body.planKey && ["trial", "starter", "growth", "agency"].includes(String(body.planKey))) {
        const saved = await savePlanVisibilityConfig(String(body.planKey) as VisibilityPlanKey, {
          studioViews: body.studioViews,
          agentWindows: body.agentWindows,
        });
        return res.json({ ok: true, target: `plan:${body.planKey}`, config: saved });
      }
      if (body.brandSlug) {
        const slugKey = normalizeSlugKey(String(body.brandSlug));
        const saved = body.reset
          ? await saveBrandVisibilityOverride(slugKey, null)
          : await saveBrandVisibilityOverride(slugKey, {
              studioViews: body.studioViews,
              agentWindows: body.agentWindows,
            });
        return res.json({ ok: true, target: `brand:${slugKey}`, config: saved });
      }
      return res.status(400).json({ ok: false, error: "planKey or brandSlug is required" });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed saving workspace visibility" });
    }
  });

  // Brand Operational Lifecycle (إدارتي / العملاء + نشط / إيقاف رسمي)
  app.post("/api/admin/brands/:idOrSlug/lifecycle", async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!admin.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const idOrSlug = String(req.params.idOrSlug || "").trim();
      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      if (!slug) return res.status(400).json({ ok: false, error: "Invalid brand identifier" });

      const ownerGroup: "tito_managed" | "client" =
        req.body?.ownerGroup === "client" ? "client" : req.body?.ownerGroup === "tito_managed" ? "tito_managed" : (brand?.ownerGroup === "client" ? "client" : "tito_managed");
      const operationalStatus: "active" | "suspended" =
        req.body?.operationalStatus === "suspended" ? "suspended" : "active";

      const { saveCustomBrandOverride } = await import("../services/obsidianVaultService");
      saveCustomBrandOverride({
        ...(brand || {}),
        id: brand?.id || slug,
        slug,
        name: brand?.name || slug,
        ownerGroup,
        operationalStatus,
        lifecycleStage: operationalStatus === "suspended" ? "paused_archive" : (brand?.lifecycleStage === "paused_archive" ? "active_client" : brand?.lifecycleStage || "active_client"),
        status: operationalStatus === "suspended" ? "موقوف رسمياً" : "شغال",
      });

      await pgUpsertBrandLink({
        canonicalSlug: slug,
        studioClinicId: String(brand?.titoStudioClinicId || brand?.id || slug),
        agentBrandId: String(brand?.agentBrandId || slug),
        ownerGroup,
        operationalStatus,
        ownerEmail: String(brand?.ownerEmail || ""),
        ownerName: String(brand?.name || slug),
        ownerPhone: String(brand?.phone || ""),
      });

      // Best-effort sync pause/resume to T2 Agent & Tito Studio
      const agentId = String(brand?.agentBrandId || brand?.id || slug);
      const clinicId = String(brand?.titoStudioClinicId || brand?.id || slug);
      await Promise.all([
        t2AgentApi
          .executeExternalAction(agentId, "brands", "update", {
            isPaused: operationalStatus === "suspended",
            isAiActive: operationalStatus === "active",
            status: operationalStatus === "suspended" ? "paused" : "active",
          })
          .catch(() => {}),
        titoStudioApi
          .updateBrand(clinicId, {
            autopilotEnabled: operationalStatus === "active",
          })
          .catch(() => {}),
      ]);

      return res.json({
        ok: true,
        slug,
        ownerGroup,
        operationalStatus,
        message:
          operationalStatus === "suspended"
            ? `تم الإيقاف الرسمي لـ (${brand?.name || slug}) وإيقاف البوت والجدولة بنجاح.`
            : `تم إعادة تشغيل (${brand?.name || slug}) بنجاح.`,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed updating brand lifecycle" });
    }
  });

  // One-Click Brand Ownership Handover (تسليم براند من إدارتي لإيميل المالك)
  app.post("/api/admin/brands/:idOrSlug/handover", async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!admin.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const idOrSlug = String(req.params.idOrSlug || "").trim();
      const ownerEmail = String(req.body?.ownerEmail || "").trim().toLowerCase();
      const ownerName = String(req.body?.ownerName || "").trim();
      const ownerPhone = String(req.body?.ownerPhone || "").replace(/[^\d+]/g, "").trim();
      const planId = req.body?.planId ? String(req.body.planId).trim() : undefined;
      if (!ownerEmail || !ownerEmail.includes("@")) {
        return res.status(400).json({ ok: false, error: "يرجى إدخال البريد الإلكتروني الصحيح للمالك" });
      }

      const { brand, tenant } = findBrandAndTenant(idOrSlug, deps);
      if (!brand && !tenant) {
        return res.status(404).json({ ok: false, error: "البراند غير موجود" });
      }
      const slug = normalizeSlugKey(brand?.slug || tenant?.slug || brand?.id || idOrSlug);
      const brandName = String(brand?.name || tenant?.businessName || slug);
      const clinicId = String(brand?.titoStudioClinicId || brand?.id || slug);
      const agentId = String(brand?.agentBrandId || brand?.id || slug);

      const vaultMod = await import("../services/obsidianVaultService");
      const persistMod = await import("../services/persistentStorage");
      vaultMod.saveCustomBrandOverride({
        ...(brand || {}),
        id: brand?.id || slug,
        slug,
        name: brandName,
        ownerGroup: "client",
        operationalStatus: "active",
        lifecycleStage: planId && planId !== "trial_7d" ? "active_client" : (brand?.lifecycleStage || "active_client"),
        accountOrigin: "admin_handover",
        ownerEmail,
        clientEmail: ownerEmail,
        clientName: ownerName || brand?.clientName || brandName,
        ...(ownerPhone ? { phone: ownerPhone, whatsapp: ownerPhone } : {}),
        ...(planId ? { planId } : {}),
      });

      try {
        const clients = vaultMod.getEzZelPersonalClients() || [];
        const updatedClients = Array.isArray(clients) ? [...clients] : [];
        const idx = updatedClients.findIndex((c: any) => normalizeSlugKey(c?.linkedBrandId || c?.slug || c?.id) === slug);
        const clientRec = {
          ...(idx >= 0 ? updatedClients[idx] : {}),
          id: (idx >= 0 ? updatedClients[idx]?.id : undefined) || `client_${slug}`,
          name: ownerName || brandName,
          email: ownerEmail,
          ownerEmail,
          phone: ownerPhone || brand?.phone || "",
          linkedBrandId: brand?.id || slug,
          linkedBrandSlug: slug,
          accountOrigin: "admin_handover",
          updatedAt: new Date().toISOString(),
        };
        if (idx >= 0) updatedClients[idx] = clientRec;
        else updatedClients.unshift(clientRec);
        persistMod.savePersistentJson("ez_zel_clients_v1", "clients.json", updatedClients);
      } catch {}

      await pgUpsertBrandLink({
        canonicalSlug: slug,
        studioClinicId: clinicId,
        agentBrandId: agentId,
        ownerGroup: "client",
        operationalStatus: "active",
        ownerEmail,
        ownerName: ownerName || brandName,
        ownerPhone: ownerPhone || brand?.phone || "",
      });

      await Promise.all([
        t2AgentApi
          .executeExternalAction(agentId, "brands", "update", {
            ownerEmail,
            ...(ownerPhone ? { notificationWhatsApp: ownerPhone, bookingReceiverPhone: ownerPhone } : {}),
          })
          .catch(() => {}),
        titoStudioApi
          .updateBrand(clinicId, {
            ownerEmail,
            ...(ownerPhone ? { phone: ownerPhone } : {}),
          })
          .catch(() => {}),
      ]);

      const portalToken = signClientPortalToken(slug);
      const publicBase = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
      const handoverUrl = `${publicBase}/client/${encodeURIComponent(slug)}?token=${encodeURIComponent(portalToken)}`;
      const whatsappMessage = `أهلاً بك يا ${ownerName || "شريكنا العزيز"} 🤝\nتم تجهيز وتسليم منظومة "${brandName}" إلى حسابك الرسمي (${ownerEmail}).\n\n🔗 رابط بوابتك المباشرة وإدارة المتجر والأجنت والاستوديو:\n${handoverUrl}\n\nسجّل الدخول بحساب Google بنفس البريد الإلكتروني من https://t2os.app وسيظهر براندك فوراً بدون أي خطوات إضافية.`;

      return res.json({
        ok: true,
        slug,
        brandName,
        ownerEmail,
        ownerName: ownerName || brandName,
        handoverUrl,
        whatsappMessage,
        message: `تم تسليم براند (${brandName}) رسمياً للمالك (${ownerEmail}) عبر الـ 3 أنظمة ✅`,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed completing brand handover" });
    }
  });
}
