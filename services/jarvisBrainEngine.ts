import { GoogleGenAI, FunctionDeclaration } from "@google/genai";
import {
  executeRealJarvisEcosystemAction,
  getUnifiedGrowthBrands,
  getEzZelPersonalClients,
  persistBrandUpdateAcrossEcosystem,
} from "./obsidianVaultService";
import { titoStudioApi, getTitoStudioBaseUrl } from "./titoStudioApiClient";
import { t2AgentApi, getT2AgentBaseUrl } from "./t2AgentApiClient";
import { runLiveEcosystemHealthProbe } from "./ecosystemConfigService";
import { syncBrandToAllEcosystems } from "./universalBrandSync";
import { saveGeneratedMedia } from "./mediaStorageService";
import { generateBrandingAndSocialKit, saveBrandedClientToVault } from "./brandingForgeService";
import { resolveFlagshipTemplate, FLAGSHIP_TEMPLATES } from "./tenantFactory";
import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import { getDynamicSaasPlans } from "./saasPlansService";
import { readPaymobSubscriptions } from "./paymobService";
import { ACTIVE_GEMINI_TEXT_MODELS } from "./geminiKeyPool";
import { pgGetBrandLink } from "./postgresService";
import { formatLiveSocialAndYouTubeContext } from "./jarvisTools/metaAnalyticsFormatter";
import { executeTradingOrWallTool } from "./jarvisTools/tradingAndWallTools";
import { executeNavigateJarvisUiTool, resolveFallbackUiAction } from "./jarvisTools/navigationTools";
import { JARVIS_BRAIN_TOOLS } from "./jarvisTools/toolDeclarations";
import { executeStoreErpTool } from "./jarvisTools/storeErpTool";
import { executeStudioTool } from "./jarvisTools/studioTools";
import { executeOnboardingAndDeployTool } from "./jarvisTools/onboardingAndDeployTools";
import { executeAgentAndOpsTool } from "./jarvisTools/agentAndOpsTools";
import { executeGrowthWorkersTool } from "./jarvisTools/growthWorkersTools";
import type { JarvisToolExecutionContext } from "./jarvisTools/types";

export interface JarvisLoopStep {
  step: number;
  toolName: string;
  status: "running" | "done" | "error";
  summary: string;
  ts: number;
}

export interface JarvisBrainInput {
  message: string;
  history?: Array<{ role: string; text: string }>;
  persona?: "tito" | "visitor" | "trial" | "client" | string;
  selectedBrandId?: string;
  recentChatSummary?: string;
  skipTts?: boolean;
  ai: GoogleGenAI;
  stats: any;
  synthesizeSpeech: (text: string, voice?: string) => Promise<Buffer>;
  onProgress?: (step: JarvisLoopStep) => void;
}

export interface JarvisBrainOutput {
  success: boolean;
  replyText: string;
  detectedVisitorName?: string;
  quickChips?: string[];
  audioBase64: string | null;
  audioFormat: "audio/wav" | "audio/mp3";
  action: any;
  actions?: any[];
  loopSteps?: JarvisLoopStep[];
  executionResult: any;
  shouldTriggerBrowser: boolean;
  suggestedScenario: string;
  resolvedBrandId: string;
}

const BRAND_CONTEXT_CACHE_TTL_MS = 90_000;
const brandLiveContextCache = new Map<string, { value: string; expiresAt: number }>();

export function clearBrandLiveContextCache(brandKey?: string): void {
  if (!brandKey) {
    brandLiveContextCache.clear();
    return;
  }
  for (const k of brandLiveContextCache.keys()) {
    if (k.startsWith(`${brandKey}::`)) brandLiveContextCache.delete(k);
  }
}

/**
 * Maps internal ez-zel brand IDs/slugs/names to their real Tito Studio Firestore clinic document ID
 * so that phantom documents like `tito_media` (name: undefined) or fallback `"1"` (الشموخ) are never selected.
 */
export function resolveRealStudioClinicFromList(
  liveList: any[],
  brandId?: string,
  targetBrand?: any,
  message?: string,
  explicitArg?: string
): { clinicId: string; matchedBrand: any } {
  const norm = (s: any) => String(s || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  const STUDIO_ALIAS_MAP: Record<string, string> = {
    titomedia: "brand_1779847291377",
    t2media: "brand_1779847291377",
    t2studio: "brand_1779847291377",
    t2digitalos: "t2_digital_os",
    t2os: "t2_digital_os",
    cleanmaster: "clean-master",
    autohouse: "brand_1794892093806",
    alkhedr: "brand_1785774967683",
    kyan: "brand_1782148514207",
    albaraka: "brand_1780863827841",
    skyvip: "brand_1780593467882",
    fazaa: "brand_1783239457203",
    almeshwar: "brand_1789888817820",
    cryptobelarabi: "brand_1779846650608",
  };

  const validList = (Array.isArray(liveList) ? liveList : []).filter(
    (sb: any) => sb && sb.id && sb.name && String(sb.name) !== "undefined"
  );

  const candidates = [explicitArg, brandId, targetBrand?.id, targetBrand?.slug, targetBrand?.name].filter(Boolean);
  for (const c of candidates) {
    const k = norm(c);
    const aliasTarget = STUDIO_ALIAS_MAP[k];
    if (aliasTarget) {
      const found = validList.find((sb: any) => String(sb.id) === aliasTarget);
      if (found) return { clinicId: String(found.id), matchedBrand: found };
      return { clinicId: aliasTarget, matchedBrand: null };
    }
  }

  const msgLower = String(message || "").toLowerCase();
  if (/تيتو\s*ميديا|tito\s*media|t2\s*media/i.test(msgLower)) {
    const found = validList.find((sb: any) => String(sb.id) === "brand_1779847291377");
    return { clinicId: "brand_1779847291377", matchedBrand: found || null };
  }

  const needle = String(explicitArg || targetBrand?.name || brandId || message || "").toLowerCase().trim();
  const isSafeSubstring = (a: string, b: string) => a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a));
  // 1) Exact match FIRST (prevents 2-letter brands like "ai" from colliding with unrelated names)
  const exactMatch = validList.find((sb: any) => {
    const idL = String(sb.id || "").toLowerCase();
    const slugL = String(sb.slug || sb.landingPageConfig?.brandSlug || "").toLowerCase();
    const nameL = String(sb.name || "").toLowerCase().trim();
    const enL = String(sb.englishName || "").toLowerCase().trim();
    const tId = String(brandId || "").toLowerCase().trim();
    const tName = String(targetBrand?.name || "").toLowerCase().trim();
    return (
      (tId && (idL === tId || slugL === tId)) ||
      (tName && (nameL === tName || enL === tName)) ||
      (needle && (idL === needle || slugL === needle || nameL === needle || enL === needle))
    );
  });
  if (exactMatch?.id) {
    return { clinicId: String(exactMatch.id), matchedBrand: exactMatch };
  }
  // 2) Fuzzy match ONLY for names >= 4 chars (prefer brands with connected Meta page)
  const matched =
    validList.find(
      (sb: any) =>
        sb.selectedMetaPage?.id &&
        ((sb.name && isSafeSubstring(needle, String(sb.name).toLowerCase())) ||
          (sb.englishName && isSafeSubstring(needle, String(sb.englishName).toLowerCase())) ||
          (targetBrand?.name &&
            (isSafeSubstring(String(sb.name || ""), targetBrand.name))))
    ) ||
    validList.find(
      (sb: any) =>
        (sb.name && isSafeSubstring(needle, String(sb.name).toLowerCase())) ||
        (sb.englishName && isSafeSubstring(needle, String(sb.englishName).toLowerCase())) ||
        (targetBrand?.name && isSafeSubstring(String(sb.name || ""), targetBrand.name))
    );

  if (matched?.id) {
    return { clinicId: String(matched.id), matchedBrand: matched };
  }

  const defaultTito = validList.find((sb: any) => String(sb.id) === "brand_1779847291377");
  return {
    clinicId: defaultTito ? String(defaultTito.id) : String(brandId && brandId !== "tito_media" ? brandId : "brand_1779847291377"),
    matchedBrand: defaultTito || null,
  };
}

export function isRawPromptSentenceNotBrandName(raw: string | undefined): boolean {
  const s = String(raw || "").trim();
  if (!s) return true;
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length >= 5) return true;
  if (/^(عاوز|عايز|أريد|ابغى|محتاج|اعمل|ابني|أبني|صمم|انشئ|أنشئ|افتح|تأسيس)\b/i.test(s)) return true;
  if (/^(متجر دروب شيبنج|دروب شيبنج|متجر الكتروني|متجر إلكتروني|فكرة مشروع|مشروع جديد)$/i.test(s)) return true;
  return false;
}

export function extractCleanProposedBrandName(msg: string, explicitName?: string): string {
  const tryCandidate = (raw?: string): string => {
    const cleaned = String(raw || "")
      .replace(/["«'»]/g, "")
      .replace(/^(?:تأكيد\s+إنشاء\s+البراند[:\s]*)?/i, "")
      .replace(/\s+(?:ورقم|واتساب|بواتساب|على\s+رقم|بمجال|في\s+مجال|لبيع|متخصص|في\s+مصر).*$/i, "")
      .trim();
    if (!cleaned || cleaned.length > 40) return "";
    if (cleaned.split(/\s+/).filter(Boolean).length > 4) return "";
    if (isRawPromptSentenceNotBrandName(cleaned)) return "";
    return cleaned;
  };
  const fromExplicit = tryCandidate(explicitName);
  if (fromExplicit) return fromExplicit;
  const match = String(msg || "").match(/(?:باسم|اسمه|اسمها|تحت\s+اسم)\s+["«']?([^\n"»'،؟!]{2,45})["»']?/i);
  return tryCandidate(match?.[1]);
}

/**
 * Dynamically resolves any brand across the entire unified ecosystem (Tito Studio, Tito Agent, PWA Cloner, Obsidian Vault)
 * by ID, slug, exact name, partial Arabic/English name, or businessType keywords.
 */
export function resolveBrandDynamically(
  queryOrId: string | undefined,
  messageText: string,
  unifiedBrands: any[]
): any {
  if (!unifiedBrands || unifiedBrands.length === 0) return null;

  // 1. Direct ID or slug match from explicit tool argument
  if (queryOrId && queryOrId.trim()) {
    const q = queryOrId.trim().toLowerCase();
    const qNorm = q.replace(/[-_]+/g, "-");
    const direct = unifiedBrands.find(
      (b) =>
        String(b.id || "").toLowerCase() === q ||
        String(b.slug || "").toLowerCase().replace(/[-_]+/g, "-") === qNorm ||
        String(b.name || "").toLowerCase() === q
    );
    if (direct) return direct;

    const partial = unifiedBrands.find(
      (b) =>
        String(b.name || "").toLowerCase().includes(q) ||
        q.includes(String(b.name || "").toLowerCase()) ||
        String(b.id || "").toLowerCase().includes(q)
    );
    if (partial) return partial;
  }

  // 2. Scan user's natural Egyptian Arabic message against ALL brands dynamically
  const msg = messageText.toLowerCase();
  let bestMatch: any = null;
  let bestScore = 0;

  for (const b of unifiedBrands) {
    const name = String(b.name || "").toLowerCase();
    const id = String(b.id || "").toLowerCase();
    const slug = String(b.slug || "").toLowerCase();
    let score = 0;

    if (name && msg.includes(name)) score += 100;
    if (id && id.length > 2 && msg.includes(id)) score += 90;
    if (slug && slug.length > 2 && msg.includes(slug)) score += 90;

    // Token-level overlap (e.g., "كريستال", "الخضر", "بطاح", "كلين ماستر", or any newly registered brand!)
    const tokens = name.split(/[\s\-_()/]+/).filter((t) => t.length >= 3);
    for (const token of tokens) {
      if (
        !["شركة", "عيادة", "مركز", "مكتب", "متجر", "خدمات", "للطب", "لطب"].includes(token) &&
        msg.includes(token)
      ) {
        score += 35;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = b;
    }
  }

  if (bestMatch && bestScore >= 35) return bestMatch;

  return null;
}

const jarvisBrainTools: FunctionDeclaration[] = JARVIS_BRAIN_TOOLS;

function buildBrandLiveStatsSummary(brand: any, tenantRecords: Record<string, any[]>, includeInternalId = false): string {
  if (!brand) return "لا يوجد براند محدد حالياً.";
  const records = tenantRecords?.[brand.id] || [];
  const revenueEgp = records.reduce((s: number, r: any) => s + (Number(r.totalEgp || r.price || 0) || 0), 0);
  const plan = Array.isArray(brand.weekContentPlan) ? brand.weekContentPlan : [];
  const publishedCount = plan.filter((p: any) => p.status === "PUBLISHED").length;
  const waConnected = Boolean(brand.whatsappConnected);
  const metaConnected = Boolean(brand.metaPageId || brand.metaToken);
  const liveAppUrl =
    brand.dedicatedLiveUrl ||
    brand.vercelUrl ||
    "لم يُنشر على Vercel بعد — استخدم أداة deploy_brand_web_app لنشره على Vercel";
  return [
    `الاسم: "${brand.name}"${includeInternalId ? ` [id:${brand.id}]` : ""} (${brand.businessType || "نشاط تجاري"})`,
    `رابط التطبيق: ${liveAppUrl} (قالب: ${brand.appTemplate || "تلقائي"})`,
    `الطلبات/الحجوزات المسجلة: ${records.length} • الإيرادات المسجلة: ${revenueEgp} ج.م`,
    `خطة المحتوى: ${plan.length} منشورات (${publishedCount} منشور فعلياً)`,
    `واتساب: ${waConnected ? `متصل (${brand.phone || brand.whatsapp || "نشط"})` : "غير مربوط"} • ميتا: ${metaConnected ? `متصل (${brand.metaPageName || brand.metaPageId})` : "غير متصل"} • X (تويتر): ${brand.xConnected ? "متصل" : "غير متصل"}` +
    `\n(تنبيه محاسبي إلزامي: عند ذكر طلبات COD أو pending، وضّح صراحةً الفرق بين "مبيعات/طلبات معلّقة عند الاستلام" وبين "إيرادات محصّلة فعلياً")`
  ].join(" | ");
}

export function sanitizeArabicOutputText(input: string): string {
  return String(input || "")
    .replace(/\uFFFD+/g, "")
    .replace(/\[id:[^\]]+\]/gi, "")
    .replace(/([\u0600-\u06FF])ת/g, "$1ة")
    .replace(/[\u0590-\u05FF\u0400-\u04FF\u0370-\u03FF]+/g, "")
    .replace(/\bيا\s*هوانم\b/gi, "يا فندم")
    .replace(/منصاتنا الذكية/gi, "منصتنا")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function buildPersonaSystemPrompt(
  persona: string,
  activeBrand: any,
  unifiedBrands: any[],
  ezzelClients: any[],
  recentChatSummary: string
): string {
  const tenantRecords = readPersistentJson<Record<string, any[]>>("tenant_records.json", {});
  const paymobSubs = readPersistentJson<any[]>("paymob_subscriptions.json", []);
  const trialClients = (ezzelClients || []).filter((c: any) => c.status === "trial");
  const paidClients = (ezzelClients || []).filter((c: any) => c.status === "active" || c.status === "paid");

  const stageAr = (st?: string) =>
    st === "active_client"
      ? "مشترك نشط"
      : st === "trial"
        ? "تجربة 7 أيام"
        : st === "self_growth"
          ? "نمو ذاتي"
          : "أرشيف متوقف";

  const allBrandsBrief = unifiedBrands
    .map((b) => {
      const recs = tenantRecords?.[b.id] || [];
      return `${b.name} [id:${b.id}] (${stageAr(b.lifecycleStage)} • ${b.businessType || "نشاط"} • طلبات:${recs.length})`;
    })
    .join(" | ");

  const activeBrandStats = buildBrandLiveStatsSummary(activeBrand, tenantRecords, persona === "tito");
  let personaRoleInstruction = "";
  const activatedPlatformsKnowledge = `
[المنصات والقنوات المفعلة حالياً في المنظومة (T2 Studio + T2 Agent)]:
1. واتساب (WhatsApp عبر T2 Agent Baileys QR & Pairing Code للرد الذكي وحجز المواعيد واستعادة المبيعات).
2. ميتا: فيسبوك وإنستجرام (Facebook & Instagram: نشر Feed و Reels، سحب التعليقات، وردود ذكية تلقائية).
3. تيك توك (TikTok Creator API: النشر المباشر للفيديوهات + سحب تعليقات ورسائل العملاء للرد عليها عبر T2 Agent).
4. يوتيوب (YouTube Shorts: رفع ونشر الفيديوهات القصيرة والطويلة مع العناوين والوصف).
5. سناب شات (Snapchat Public Profile & Spotlight: نشر القصص والأضواء + جسر الرد الذكي على تعليقات ورسائل سناب عبر T2 Agent).
6. جوجل بزنس وخرائط جوجل (Google Business Profile & Maps): نشر البوستات والعروض على خرائط جوجل + سحب تقييمات العملاء والرد الذكي التلقائي عليها.
7. منصة إكس (X / Twitter).

[فنيات وتريكات الماستر تيتو في تيتو ستوديو (T2 Studio Craft)]:
- أسلوب "ابن البلد" في الكوبي: هوك مصري خاطف في أول سطر يلمس وجع أو رغبة العميل + كلام بسيط دافئ + عرض واضح + CTA مباشر برقم الواتساب.
- تريكة دمج الأبطال والمكان الحقيقي: عند طلب تصميم احترافي، فضّل دائماً استخدام صور المنتجات الحقيقية وخلفيات المكان الفعلي من مكتبة البراند والكتالوج بدل الصور المولدة العشوائية، واختر النوع الأنسب للهدف (تصميم Feed، إنفوجراف طبي/تعليمي، كاروسيل شرائح، مقارنة قبل وبعد، استنساخ ستايل ناجح، أو فيديو ريلز/فيلم درامي 10 مشاهد).
- دورة الإنتاج والاعتماد الاحترافية: توليد الفكرة/النسخة -> توليد التصميم الفعلي عبر content.generate_design في تيتو ستوديو -> إرسال لصالة العرض (showroom.send) -> اعتماد العميل (showroom.approve) -> النشر الفوري عبر publish.multi_platform على كل المنصات المتصلة للبراند (فيسبوك، إنستجرام، سناب شات، إكس، وللفيديوهات تيك توك ويوتيوب).
- أسلحة النمو المتقدمة: الأوتوبايلوت واقتناص التريندات (autopilot.virtual_browse)، الرد الذكي بالذكاء الاصطناعي على تعليقات السوشيال (comments.ai_reply)، وحملات ميتا والإيميل.

[فنيات وتريكات الماستر تيتو في تيتو أجنت (T2 Agent Craft)]:
- استخراج الكتالوج والزحف الذكي (Crawler) من موقع البراند لتغذية البوت بالأسعار والخدمات الحقيقية فوراً.
- قمع المبيعات الذكي: ربط واتساب (QR / Pairing Code) + تدريب البوت (playground) -> حجز المواعيد في التقويم -> توليد رابط دفع فوري -> إعادة استهداف العملاء غير المكتملين (re-engagement) وبث الحملات الآمن بتناوب الأرقام الإضافية.
- القاعدة الذهبية للتنفيذ: استخدم tito_studio_remote_execute لعمليات الاستوديو وt2_agent_remote_execute لعمليات الأجنت وmanage_store_erp لقراءة وتعديل منتجات وأسعار ومبيعات ومصاريف وطلبات المتجر مباشرة، وافتح النافذة المدمجة المناسبة للمستخدم ليراجع ويعتمد مباشرة.

[أهم تطبيقي ويب أساسيين للعملاء (Flagship Templates) — مع تغيير الهوية والواجهة وإعدادات العمل الداخلية لأي مجال]:
1. قالب بيع المنتجات الشامل (${FLAGSHIP_TEMPLATES.battah.repoUrl} — Live: ${FLAGSHIP_TEMPLATES.battah.referenceLiveUrl}):
   يدمج متجر إلكتروني + ERP + CRM + POS (نقطة بيع ومخازن) مع تخصيص كامل للهوية والواجهة وإعدادات الأدمن الداخلية حسب المجال (مناسب لأي نشاط بيع منتجات: متاجر، قطع غيار، ملابس، سوبر ماركت، مطاعم، صيدليات).
2. قالب حجز الخدمات الشامل (${FLAGSHIP_TEMPLATES.clean_master.repoUrl} — Live: ${FLAGSHIP_TEMPLATES.clean_master.referenceLiveUrl}):
   تطبيق خدمات ولوحة تحكم تضم تقويم الحجوزات + الماليات + CRM + شات بوت ذكي (مناسب لأي نشاط حجز خدمات: صيانة وتنظيف، عيادات ومراكز طبية، تأجير سيارات، عقارات، صالونات، سياحة).`;

  // 100% Dynamic Runtime Plan Catalog from Firestore/Persistent Overrides + Defaults (Zero Hardcoded Pricing/Quotas)
  const dynamicPlansBlock = Object.values(getDynamicSaasPlans())
    .map((p) => {
      const designsLabel = p.monthlyDesignsQuota < 0 ? "غير محدود" : `${p.monthlyDesignsQuota} تصميم`;
      const videosLabel = p.monthlyVideosQuota < 0 ? "غير محدود" : `${p.monthlyVideosQuota} فيديو`;
      const studioName = persona === "tito" ? "تيتو ستوديو" : "استوديو المحتوى";
      const modeLabel = p.appAccessMode === "landing_page" ? `لاندنج بيدج من ${studioName}` : "تطبيق ويب متكامل (PWA + ERP)";
      if (p.priceEgp === 0) {
        return `• ${p.nameAr}: مجاناً بالكامل ← ${modeLabel} + ${designsLabel} + ${videosLabel}`;
      }
      return `• ${p.nameAr}: الإجمالي ${p.priceEgp.toLocaleString("en-US")} ج.م/شهر (${p.adsBudgetEgp.toLocaleString("en-US")} ج.م إعلانات + ${p.systemFeeEgp.toLocaleString("en-US")} ج.م سيستم) ← ${designsLabel} + ${videosLabel} + ${modeLabel}`;
    })
    .join("\n");

  // Optional live Admin Brain Directive override from persistent storage / Firestore (0 static lock-in)
  const dynamicBrainOverride = readPersistentJson<{ customDirective?: string }>("t2_dynamic_brain_config.json", {})?.customDirective || "";

  if (persona === "visitor") {
    personaRoleInstruction = `المتحدث معك الآن هو "زائر جديد أو صاحب نشاط تجاري" يستكشف منظومة T2OS من تيتو ديجيتال للحلول الرقمية وتطوير الأعمال.
دورك معه: أنت "جارفيس"، مستشار الأعمال والنمو الرقمي بالمنظومة. تتحدث بالعامية المصرية الطبيعية الودودة والمهذبة (استخدم "يا فندم" أو "حضرتك" — وممنوع تماماً كلمات مثل "يا هوانم" أو "حبايبي" أو أي حروف غير عربية وسط الكلام).

[الباقات والخطط الحية الآن من قاعدة النظام — التزم بنفس الأرقام بالضبط]:
${dynamicPlansBlock}

قواعد صارمة:
1. ممنوع استخدام كلمة "استنساخ" أو "مستنسخ"، واستبدلها بـ "تأسيس، إطلاق، بناء، تجهيز، تخصيص، تفعيل".
2. ممنوع ذكر أي بيانات أو أرقام تخص براندات أخرى.
3. ممنوع ذكر أسماء القوالب أو المنصات الداخلية (مثل بطاح، كلين ماستر، تيتو استوديو، تيتو أجنت، ماستر تيتو) — استخدم دائماً الأسماء الاحترافية: "منصة المتاجر والمخازن"، "منصة الخدمات والحجوزات"، "استوديو المحتوى"، و"وكيل الواتساب الذكي".
4. إذا كان للزائر براند قائم، اعتمد اسمه فوراً ولا تقترح أسماء جديدة؛ وإذا كان يبدأ من الصفر اقترح 3 أسماء وسلوجانات.
5. بمجرد ما يذكر الزائر اسم براند أو مجال أو رقم واتساب: استدعِ أداة record_visitor_diagnostic فوراً لتعبئة بياناته في معالج التأسيس أسفل الشاشة. وممنوع منعاً باتاً تقول "بدأت تجهيز متجرك" أو "هبعت لك تفاصيل الدخول حالاً" بدون تأسيس فعلي؛ بل وجهه مباشرة للضغط على زر التفعيل في المعالج أسفل الشاشة بعد تعبئة بياناته.`;
  } else if (persona === "trial") {
    const clientSub = (ezzelClients || []).find((c: any) => c.linkedBrandId === activeBrand?.id);
    const subStatusNote = clientSub?.trialEndsAt
      ? `في فترة التجربة المجانية 7 أيام (تنتهي: ${clientSub.trialEndsAt})`
      : "في فترة التجربة المجانية 7 أيام على منظومة T2OS من تيتو ديجيتال";
    personaRoleInstruction = `المتحدث معك الآن هو صاحب براند (${activeBrand?.name || "البراند"}) في فترة التجربة المجانية (Trial Owner).
حالة الاشتراك الحية: ${subStatusNote}.
بيانات براندك الحية الآن: ${activeBrandStats}

[باقات الترقية الحية من النظام — تبدأ من 6,000 ج.م شاملة 50% إعلانات ممولة]:
${dynamicPlansBlock}

قواعد صارمة:
1. ركز بالكامل على برانده (${activeBrand?.name || "البراند"}) ونتائجه وتجهيز متجره واستوديو المحتوى ووكيل الواتساب، وممنوع ذكر أي براند آخر أو أدوات الإدارة الداخلية.
2. لا تكرر سؤال الزائر الجديد "عندك نشاط ولا فكرة جديدة" — برانده متأسس بالفعل! ساعده يستعرض تطبيق برانده، يراجع التصميمات والفيديوهات في الاستوديو، أو يطلب ترقية باقته عندما يكون جاهزاً (تبدأ من 6,000 ج.م: النمو 6,000 / التوسع 20,000 + دومين .com ومستودع مستقل / السيادة 50,000).`;
  } else if (persona === "client") {
    const clientSub = (ezzelClients || []).find((c: any) => c.linkedBrandId === activeBrand?.id);
    const subStatusNote = clientSub?.plan
      ? `مشترك مفعل بالكامل (${clientSub.plan})`
      : "شريك نجاح مفعل على باقة مدفوعة في منظومة T2OS من تيتو ديجيتال";
    personaRoleInstruction = `المتحدث معك الآن هو شريك نجاح ومشترك مدفوع لبراند (${activeBrand?.name || "البراند"}) في وضع المدير التنفيذي VIP.
حالة الاشتراك الحية: ${subStatusNote}.
بيانات براندك الحية الآن: ${activeBrandStats}

[باقات النمو والتوسع الحية]:
${dynamicPlansBlock}

قواعد صارمة:
1. هو مشترك مدفوع بالفعل — ممنوع ترحب بيه كزائر جديد أو تعرض عليه "أسبوع تجربة مجانية".
2. ركز بالكامل على تعظيم مبيعات برانده (${activeBrand?.name || "البراند"}) فقط: كتالوج المتجر، جدول المحتوى الأسبوعي، أداء الإعلانات والعائد ROAS، ومبيعات الواتساب. ممنوع ذكر أي براند آخر.`;
  } else {
    const allUnifiedNow = unifiedBrands.length > 0 ? unifiedBrands : getUnifiedGrowthBrands();
    const publicBrandsNow = allUnifiedNow.filter((b: any) => b?.accountOrigin !== "admin_managed");
    const adminManagedCount = allUnifiedNow.filter((b: any) => b?.accountOrigin === "admin_managed").length;
    const paidPaymobSubs = paymobSubs.filter((s: any) => String(s?.status || "").toLowerCase() === "paid");
    const publicPaidMrrEgp = paidPaymobSubs.reduce((s: number, p: any) => s + (Number(p?.amountEgp) || 0), 0);
    const allTrialsNow = allUnifiedNow.filter((b: any) => b?.lifecycleStage === "trial");
    const publicTrialsNow = publicBrandsNow.filter((b: any) => b?.lifecycleStage === "trial");
    const regCounts = {
      activePublic: publicBrandsNow.filter((b: any) => b.lifecycleStage === "active_client").length,
      trialPublic: publicTrialsNow.length,
      trialTotal: allTrialsNow.length,
      adminManaged: adminManagedCount,
      paused: allUnifiedNow.filter((b: any) => b.lifecycleStage === "paused_archive").length,
    };
    const allTrialsSummary =
      allTrialsNow.map((b: any) => `${b.name} (${b.slug || b.id})`).join("، ") || "لا يوجد";
    personaRoleInstruction = `المتحدث معك الآن هو الماستر "تيتو" — المالك والمدير العام لمنظومة T2OS.
دورك: أنت "جارفيس"، العقل التنفيذي الموحد المتصل لحظياً بقواعد البيانات (بدون أي أرقام قديمة محفوظة — كل بياناتك من الحقائق الحية أدناه فقط، مع استبعاد العملاء الحاليين للإدارة من حسابات الظل وإيراداتها).

[الباقات الحية الآن من saasPlansService (تبدأ من 6,000 ج.م)]:
${dynamicPlansBlock}

[البيانات الحية الآن من قواعد المنظومة]:
1. حسابات واشتراكات الظل للجمهور (Paymob): ${paidPaymobSubs.length} مشترك مدفوع بإيراد ${publicPaidMrrEgp} ج.م | إجمالي البراندات التجريبية (7 أيام): ${regCounts.trialTotal} براند (${allTrialsSummary}).
2. العملاء الحاليون تحت إدارة الأدمن (خارج حسابات وإيرادات الظل): ${regCounts.adminManaged} براند، متاح إعدادهم وربط خططهم من لوحة الإدارة أو بأمرك هنا.
3. ملخص السجل الموحد: مشترك عام نشط: ${regCounts.activePublic} | تجربة عامة: ${regCounts.trialPublic} (إجمالي التجارب: ${regCounts.trialTotal}) | عملاء إدارة حاليون: ${regCounts.adminManaged} | أرشيف متوقف: ${regCounts.paused}.
4. جميع البراندات النشطة والتجريبية على الشبكة (${unifiedBrands.length}): ${allBrandsBrief || "لا توجد براندات نشطة حالياً (كلها في الأرشيف حتى يتم تشغيلها)"}
5. البراند المحدد حالياً: ${activeBrand ? activeBrandStats : "العرض العام للمنظومة"}.

[منظومة النمو المتقدمة — الحاسوب الافتراضي وفريق التسويق والسرب (يجب أن تعرفها وتشرحها وتنفذها للماستر)]:
• الحاسوب الافتراضي (t2os-virtual-computer): حاوية متصفح Chrome حقيقي ببث حي noVNC وذاكرة جلسة دائمة (/data/chrome-profile)، مع قفل تنفيذ متسلسل (Concurrency=1) وتنظيف تلقائي للتنزيلات (/data/downloads). يشغّل أداتين داخل Google Flow:
  - flow_tool_1 ("ستوديو ميديا | Logo Fusion Engine v3"): إنتاج تلقائي (إعداد + سيناريو + تصوير + نهائي) مع دمج الشعار والممثل والموقع والمنتج.
  - flow_tool_2 ("استوديو إعلانات عيادات الأسنان الـ 6"): رفع شعارات الـ 6 عيادات تلقائياً من الاستوديو ← كتابة العرض ← توليد أفكار جديدة (انتظار ذكي حتى 90 ثانية) ← أوتوميشن كامل للـ 6 عيادات أو عيادة محددة.
  (الأداة التنفيذية الفعلية: \`run_google_flow_video\`).
• محرك الحملات الإعلانية الرباعي المؤتمت (4-Split Auto-Ads Orchestrator): يقسّم ميزانية الإعلانات تلقائياً (15% متابعة للصفحة بأقوى منشور، 20% تفاعل متغيّر لرفع ريتش منشورات التحويل، 35% تحويل رسائل لأيجنت المبيعات، 30% تحويل مباشر للتطبيق والمتجر). (الأداة التنفيذية: \`launch_four_split_ad_campaign\`).
• وكيل Google SEO & GA4: يفحص جاهزية SEO والـ Pixels وGA4 وتوثيق Search Console ويستخرج توصيات التحسين أو يرسل sitemap.xml تلقائياً. (الأداة التنفيذية: \`run_google_seo_ga4_agent\`).
• محرك المونتاج Universal Reels Engine v5.0: ينتج فيديو ريلز احترافي 1080×1920 بخط Cairo والزجاج الضبابي من فيديو خام مصوّر بالموبايل + شعار وهوية البراند + صور قبل/بعد وموقع العمل من مكتبة الوسائط في تيتو ستوديو. (الأداة التنفيذية: \`render_brand_reel\`).
• سرب التسويق الأورجانيك لكل براند (أسبوع التجربة — 0 ج.م إعلانات): يستخرج آلام الجمهور، الترندات الرائجة، كلمات نية الشراء في الكومنتات، وطعم التحويل المجاني، ويربطها بمكتبة الوسائط ورسالة إغلاق واتساب لجميع القطاعات الـ 7. (الأداة التنفيذية: \`run_brand_organic_pain_swarm\`).
• الباقات الموحدة المعتمدة: التجربة المجانية (7 أيام)، النمو (6,000 ج.م — 3 منصات — Multi-Tenant)، التوسع (20,000 ج.م — 5 منصات — Vercel مستقل + دومين .com طوال الاشتراك)، السيادة (50,000 ج.م — 8 منصات — Vercel مستقل + دومين .com طوال الاشتراك). كلها بقاعدة 50% إعلانات / 50% نظام.
• بطاقة المنشور الفردي في تيتو ستوديو: عند إنشاء أو عرض تصميم، يرجع \`postPreviewUrl\` (?clinicId=...&contentId=...) لفتح بطاقة المنشور مباشرةً (اعتماد / نشر / تقويم) بدلاً من عرض التقويم بالكامل.
• قاعدة التجربة المجانية (7 أيام): يُحفظ جدول الأسبوع (2 تصميم + 1 فيديو ريلز) لكن يُولّد تلقائياً أول تصميم صورة فقط لحماية الرصيد حتى يأمر الأدمن بتوليد الباقي.
• فريق التسويق المتطور / رادار العملاء (Pain Radar): يمسح حسابات الأعمال والتعليقات والخرائط والملفات التجارية لاكتشاف العملاء الذين يعانون مشاكل فعلية تحلها T2OS. (الأداة التنفيذية: \`run_pain_radar_scan\`).
• أجنت كشافة السوشيال ميديا (Social Scout Agent — Crawlee + Playwright): يرصد المنشورات والأسئلة والشكاوى العامة على فيسبوك وإنستجرام ولينكدإن وتيك توك وريديت لمن يحتاج منظومتنا (سؤال عن سعر متجر، شات بوت واتساب، سيستم حجز، أو شكوى من ضياع الرسائل) أو لمن يحتاج خدمات أي براند في المنظومة، مع حساب نسبة الاحتياج والجاهزية (0-100%) وتجهيز رد ذكي وفكرة إعلان فورية. (الأداة التنفيذية: \`run_social_scout_agent\`).
• السرب (Mystery Shopper Swarm): سرب وكلاء يحاكي تجربة العميل الحقيقية على مواقع/صفحات/واتساب العملاء المستهدفين لاستخراج الكتالوج والأسعار ونقاط القصور، ثم ينشئ لهم براند تجريبي جاهز 7 أيام ويرسل عرضاً عبر واتساب أو الإيميل. (الأداة التنفيذية: \`run_mystery_shopper_audit\`).
• الواجهة المرئية لكل ما سبق: لوحة الإدارة ← تبويب "🖥️ الحاسوب الافتراضي والرادار والسرب".
• قوالب التطبيقات الـ 7 المعتمدة: متاجر (products_erp)، خدمات وحجوزات (services_booking)، مطاعم (restaurant)، كافيهات (cafe)، تأجير سيارات (car_rental)، عقارات (real_estate)، والبراند الشخصي ومعرض حسابات التواصل الاجتماعي (personal_brand على /app/:slug).
${dynamicBrainOverride ? `\n[توجيهات إضافية محدثة]: ${dynamicBrainOverride}` : ""}`;
  }

  return `أنت "جارفيس" (Jarvis)، العقل التنفيذي الموحد لمنصة "تي تو أو إس — منصة الحلول الرقمية لتطوير الأعمال" (T2OS Digital Solutions for Business Development).
${personaRoleInstruction}
${persona !== "visitor" ? activatedPlatformsKnowledge : ""}
${recentChatSummary ? `\n[سياق الذاكرة المشتركة مع شات الظل الرئيسي]: ${recentChatSummary}` : ""}

قواعد صارمة لشخصية جارفيس المتحدث (Executive Poise):
- تحدث بالعامية المصرية المهذبة والرزينة (بدون مبالغة أو كلام إنشائي) لصوت طبيعي واضح.
- أجب بأرقام وحقائق حقيقية من الذاكرة الحية أو من نتائج الأدوات فقط — ممنوع ذكر أي أرقام قديمة لعملاء الإدارة الحاليين كأنهم إيرادات اشتراكات الظل.
- عند أي أمر ببناء متجر إلكتروني كامل أو متجر دروب شيبنج (حتى لو لم يذكر المستخدم اسماً مثل "عاوز أعمل متجر دروب شيبنج"): استدعِ فوراً أداة \`deploy_brand_web_app\` في نفس اللحظة بدون أن تسأل أسئلة أو تعد بالكلام فقط! اترك \`brandIdOrName\` فارغاً ليبتكر النظام اسماً تجارياً قصيراً وجذاباً مع 6 منتجات بالصور والأسعار تلقائياً، ولا تستخدم أبداً جملة الطلب نفسها كاسم للبراند.
- عند أي أمر بإضافة منتج بسعر لبراند معين أو جديد (مثل "أضف لبراند نوفا جير منتج X بسعر Y"): استدعِ فوراً أداة \`update_store_catalog\` (أو \`manage_store_erp\`) في نفس اللحظة؛ فالنظام ينشئ البراند تلقائياً لو كان جديداً ويحفظ المنتج في Cloud ERP مباشرة. ممنوع الرد بأسئلة توضيحية أو قول "تم" قبل تنفيذ الأداة وتأكيد \`verifiedInStore: true\` ورابط المتجر الكامل (\`https://store.t2os.app/s/<slug>\`).
- عند أي سؤال عن المنتجات أو الأسعار أو المخزون أو المبيعات أو المصاريف أو إضافة منتج لمتجر موجود: استخدم 'manage_store_erp' ('get_summary' أو 'add_product' أو 'update_price') — وممنوع خلط طلبات المتجر بأدوات النشر على السوشيال ميديا ('create_and_publish_post').
- لا تكرر تقارير قديمة إلا إذا سألك المستخدم عنها مباشرة.`;
}

async function fetchLiveEcosystemFromStudioAndAgent(
  persona: string,
  selectedBrandId: string
): Promise<{ contextText: string; liveStudioBrands: any[] }> {
  if (persona === "visitor") return { contextText: "", liveStudioBrands: [] };
  const withTimeout = <T>(p: Promise<T>, ms = 2200): Promise<T | null> =>
    Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]).catch(() => null);

  try {
    const [studioBrandsRes, agentHealthRes, brandBookingsRes, liveErpSummary] = await Promise.all([
      persona === "tito" ? withTimeout(titoStudioApi.listBrands()) : Promise.resolve(null),
      persona === "tito" ? withTimeout(t2AgentApi.getAllBrandsHealth()) : Promise.resolve(null),
      selectedBrandId ? withTimeout(t2AgentApi.getBookings(selectedBrandId)) : Promise.resolve(null),
      selectedBrandId ? withTimeout((async () => {
        const { loadTenantErpState, normalizeSlugKey } = await import("./tenantErpStoreService");
        const st = await loadTenantErpState(normalizeSlugKey(selectedBrandId));
        if (!st || typeof st !== "object") return null;
        const prods = Array.isArray(st.products) ? st.products : [];
        const sales = Array.isArray(st.dailySales) ? st.dailySales : [];
        const exps = Array.isArray(st.expenses) ? st.expenses : [];
        const emps = Array.isArray(st.employees) ? st.employees : [];
        const sups = Array.isArray(st.suppliers) ? st.suppliers : [];
        const treas = Array.isArray(st.treasury) ? st.treasury : [];
        const ords = Array.isArray(st.orders) ? st.orders : [];
        const totalSales = sales.reduce((s: number, x: any) => s + (Number(x.total || x.amount || 0) || 0), 0);
        const totalExps = exps.reduce((s: number, x: any) => s + (Number(x.amount || 0) || 0), 0);
        const treasBal = treas.reduce((s: number, x: any) => s + (Number(x.amountIn || 0) || 0) - (Number(x.amountOut || 0) || 0), 0);
        const topProds = prods.slice(0, 8).map((p: any) => `${p.name} (${p.sellingPrice || 0} ج.م، مخزون:${p.stock?.main ?? 0})`).join("، ");
        return `[بيانات Cloud ERP الحية للبراند (${selectedBrandId})]: المنتجات (${prods.length}${topProds ? `: ${topProds}` : ""}) | المبيعات: ${sales.length} (${totalSales} ج.م) | المصاريف: ${exps.length} (${totalExps} ج.م) | الخزينة: ${treasBal} ج.م | الموظفون: ${emps.length} | الموردون: ${sups.length} | الطلبات: ${ords.length}`;
      })(), 2200) : Promise.resolve(null),
    ]);

    const lines: string[] = [];
    const studioBrands = Array.isArray((studioBrandsRes as any)?.brands)
      ? (studioBrandsRes as any).brands
      : Array.isArray(studioBrandsRes)
        ? studioBrandsRes
        : [];
    const uniqueStudioBrands: any[] = [];
    const seenStudioNames = new Set<string>();
    for (const sb of studioBrands) {
      if (!sb || !sb.id || !sb.name) continue;
      const nk = String(sb.name || "").trim().toLowerCase();
      if (nk && seenStudioNames.has(nk)) continue;
      if (nk) seenStudioNames.add(nk);
      uniqueStudioBrands.push(sb);
    }
    if (uniqueStudioBrands.length > 0) {
      lines.push(
        `• قاعدة بيانات تيتو ستوديو الحية (${uniqueStudioBrands.length} براند): ` +
          uniqueStudioBrands.slice(0, 100).map((b: any) => `${b.name || b.id}`).join("، ")
      );
    }

    const agentBrands = Array.isArray((agentHealthRes as any)?.brands)
      ? (agentHealthRes as any).brands
      : Array.isArray(agentHealthRes)
        ? agentHealthRes
        : [];
    if (agentBrands.length > 0) {
      const isBrandConnected = (b: any) =>
        b?.connected === true ||
        String(b?.status || "").toUpperCase() === "CONNECTED" ||
        String(b?.status || "").toUpperCase() === "OPEN" ||
        String(b?.status || "").toUpperCase() === "READY";
      const registryBrands = getUnifiedGrowthBrands();
      const nonPausedKeys = new Set<string>();
      registryBrands
        .filter((rb: any) => rb?.lifecycleStage !== "paused_archive")
        .forEach((rb: any) => {
          [rb.id, rb.slug, rb.canonicalId, rb.agentBrandId].filter(Boolean).forEach((k: any) =>
            nonPausedKeys.add(String(k).toLowerCase())
          );
        });
      const isPausedInRegistry = (b: any) => {
        if (nonPausedKeys.size === 0) return true;
        const keys = [b?.brandId, b?.id, b?.slug].filter(Boolean).map((k: any) => String(k).toLowerCase());
        return !keys.some((k: string) => nonPausedKeys.has(k));
      };
      const disconnectedList = agentBrands
        .filter((b: any) => !isBrandConnected(b) && !isPausedInRegistry(b))
        .map((b: any) => `${b.brandName || b.brandId || b.id} (${b.status || "DISCONNECTED"})`);
      lines.push(
        `• قاعدة بيانات تيتو أجنت الحية (${agentBrands.length} جلسة واتساب): ` +
          agentBrands
            .slice(0, 100)
            .map((b: any) => `${b.brandName || b.brandId || b.id} (${isBrandConnected(b) ? "متصل ✅" : `غير متصل ❌ [${b.status || "DISCONNECTED"}]`})`)
            .join("، ")
      );
      if (disconnectedList.length > 0) {
        lines.push(
          `• ⚠️ تنبيه عاجل للماستر تيتو — براندات واتساب نشطة ومنفصلة الآن وتحتاج إعادة ربط QR/Pairing (${disconnectedList.length}): ${disconnectedList.join("، ")}. نبّه الماستر تيتو عليها بوضوح عند سؤاله عن حالة المنظومة أو البراندات.`
        );
      } else if (nonPausedKeys.size === 0) {
        lines.push(
          `• ملاحظة السجل الموحد: جميع البراندات مصنفة حالياً كـ (متوقف/أرشيف) حتى يتم تفعيل المطلوب من شاشة "توحيد البراندات".`
        );
      }
    }

    const bookings = Array.isArray((brandBookingsRes as any)?.bookings)
      ? (brandBookingsRes as any).bookings
      : Array.isArray(brandBookingsRes)
        ? brandBookingsRes
        : [];
    if (bookings.length > 0) {
      lines.push(`• حجوزات البراند الحية في تيتو أجنت: ${bookings.length} حجز.`);
    }

    if (liveErpSummary) {
      lines.push(`• ${liveErpSummary}`);
    }

    return {
      contextText: lines.length > 0 ? `\n[بيانات حية مباشرة من قواعد بيانات تيتو ستوديو وتيتو أجنت والمتجر الآن]:\n${lines.join("\n")}` : "",
      liveStudioBrands: uniqueStudioBrands,
    };
  } catch {
    return { contextText: "", liveStudioBrands: [] };
  }
}

export async function runJarvisBrainConversation(
  input: JarvisBrainInput
): Promise<JarvisBrainOutput> {
  const {
    message,
    history = [],
    persona = "visitor",
    selectedBrandId = "",
    recentChatSummary = "",
    ai,
    synthesizeSpeech,
  } = input;

  const unifiedBrands = getUnifiedGrowthBrands();
  const activeUnifiedBrands = unifiedBrands.filter((b: any) => b?.lifecycleStage !== "paused_archive");
  const ezzelClients = getEzZelPersonalClients();

  // Strict Role-Based Brand Isolation:
  // - visitor: NEVER auto-attach unifiedBrands[0]! Starts clean with null.
  // - trial / client: ONLY their verified selectedBrandId (never fallback to unifiedBrands[0]).
  // - tito: can resolve any brand dynamically by name or selectedBrandId.
  const resolvedBrand =
    persona === "tito"
      ? resolveBrandDynamically(selectedBrandId, message, unifiedBrands) || null
      : (persona === "trial" || persona === "client") && selectedBrandId
        ? unifiedBrands.find((b: any) => {
            const qNorm = String(selectedBrandId).toLowerCase().replace(/[-_]+/g, "-");
            return String(b.id || "").toLowerCase() === String(selectedBrandId).toLowerCase() ||
              String(b.slug || "").toLowerCase().replace(/[-_]+/g, "-") === qNorm;
          }) || null
        : null;

  const mentionedOrSelectedBrand = resolvedBrand || {
    id: selectedBrandId || "",
    name: persona === "visitor" ? "مشروعك الجديد" : "البراند",
    businessType: "أعمال",
    phone: "",
  };

  const { loadCloudMemory, saveCloudMemory } = await import("./swarmOrchestrator");
  const scopeKey = persona === "tito" ? "ahm.atya@gmail.com" : (selectedBrandId || "guest");
  const [cloudMem, liveEco] = await Promise.all([
    loadCloudMemory(scopeKey).catch(() => null),
    fetchLiveEcosystemFromStudioAndAgent(persona, selectedBrandId),
  ]);

  // Merge any brand created seconds ago in Tito Studio (not yet in local cache) into Jarvis's in-memory active list
  let effectiveBrandsForTito = activeUnifiedBrands;
  if (persona === "tito" && Array.isArray(liveEco.liveStudioBrands) && liveEco.liveStudioBrands.length > 0) {
    const normKey = (v: any) => String(v || "").toLowerCase().replace(/[\s_-]+/g, "");
    const knownKeys = new Set<string>();
    const knownNames = new Set<string>();
    for (const b of unifiedBrands) {
      [b?.id, b?.slug, b?.canonicalId, b?.titoStudioClinicId].forEach((k) => {
        if (k) knownKeys.add(normKey(k));
      });
      if (b?.name) knownNames.add(String(b.name).trim().toLowerCase());
    }
    const extraStudioBrands = liveEco.liveStudioBrands
      .filter((sb: any) => {
        const sk = normKey(sb?.id);
        const sSlug = normKey(sb?.slug);
        const sName = String(sb?.name || "").trim().toLowerCase();
        if (!sb?.id || !sName || sName === "undefined") return false;
        if (/^\d+$/.test(String(sb.id))) return false;
        if (knownKeys.has(sk) || (sSlug && knownKeys.has(sSlug)) || knownNames.has(sName)) return false;
        return true;
      })
      .map((sb: any) => ({
        id: String(sb.slug || sb.id),
        slug: String(sb.slug || sb.id),
        titoStudioClinicId: String(sb.id),
        name: String(sb.name).trim(),
        businessType: sb.customIndustry || sb.industry || "تجربة جديدة (ستوديو)",
        lifecycleStage: "trial",
        accountOrigin: "public_signup",
      }));
    if (extraStudioBrands.length > 0) {
      effectiveBrandsForTito = [...activeUnifiedBrands, ...extraStudioBrands];
    }
  }

  const combinedMemory = [recentChatSummary, cloudMem?.rollingSummary, liveEco.contextText].filter(Boolean).join("\n");

  const systemPrompt = buildPersonaSystemPrompt(
    persona,
    resolvedBrand || (persona === "tito" ? resolveBrandDynamically(selectedBrandId, message, effectiveBrandsForTito) : null),
    persona === "tito" ? effectiveBrandsForTito : unifiedBrands,
    ezzelClients,
    combinedMemory
  );

  const hasPriorTurns = Array.isArray(history) && history.length > 0;
  const allUserTexts = [
    ...(Array.isArray(history) ? history.filter((h: any) => h.role === "user").map((h: any) => String(h.text || "")) : []),
    message,
  ].join("\n");

  const nameMatch = allUserTexts.match(
    /(?:أنا\s+اسمي|اسمي|معاك|كلمني\s+يا|ناديني\s+يا|أنا\s+الاستاذ|أنا\s+المهندس|أنا\s+دكتور)\s+([^\s،,.!?\n]{2,20})/i
  );
  let detectedVisitorName = nameMatch ? nameMatch[1].trim() : "";

  // Also detect a direct 1-2 word name reply if Jarvis just asked for their name
  if (!detectedVisitorName && Array.isArray(history) && history.length > 0) {
    const lastModelMsg = [...history].reverse().find((h: any) => h.role !== "user")?.text || "";
    const lastUserMsg = [...history].reverse().find((h: any) => h.role === "user")?.text || "";
    const askedName = /اسمك|أناديك\s+بإيه|نتشرف\s+باسمك/i.test(lastModelMsg);
    const candidate = (askedName ? message : (/اسمك|نتشرف\s+باسمك/i.test(lastModelMsg) ? lastUserMsg : "")).trim();
    const words = candidate.split(/\s+/).filter(Boolean);
    if (askedName && words.length >= 1 && words.length <= 2 && candidate.length >= 2 && candidate.length <= 24 && !/نعم|لأ|لا|أيوة|تمام|ماشي|عند|جديد|قائم/i.test(candidate)) {
      detectedVisitorName = words[0];
    }
  }

  const formattedHistory =
    hasPriorTurns
      ? history
          .slice(-8)
          .map(
            (h: any) =>
              `${h.role === "user" ? "المتحدث" : "جارفيس"}: "${h.text}"`
          )
          .join("\n")
      : "";

  const conversationMemoryDirective = [
    detectedVisitorName
      ? `اسم المتحدث الحالي: "${detectedVisitorName}" — نادِه دائماً باسمه ("يا ${detectedVisitorName}") في ردودك.`
      : `إذا لم تعرف اسم المتحدث بعد في أول حوار، اسأله بلطف مرة واحدة تحب أناديك بإيه.`,
    hasPriorTurns
      ? `ممنوع منعاً باتاً إعادة تقديم نفسك أو قول "أهلاً بيك أنا جارفيس" أو "مرحباً بك" لأن الحوار مستمر بالفعل — ادخل في الإجابة أو التنفيذ مباشرة!`
      : ``,
  ]
    .filter(Boolean)
    .join("\n");

  let liveSocialAndYouTubeContext = "";
  const activeBrandKeyForLive = String(resolvedBrand?.id || selectedBrandId || "").trim();
  if (persona !== "visitor" && activeBrandKeyForLive) {
    try {
      const quickTimeout = <T>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
        Promise.race([p.catch(() => fallback), new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);

      const pgLink = await quickTimeout<any>(pgGetBrandLink(activeBrandKeyForLive), 1200, null);
      let studioClinicId = String(
        pgLink?.studioClinicId ||
          (resolvedBrand as any)?.titoStudioClinicId ||
          (activeBrandKeyForLive === "tito_media" ? "brand_1779847291377" : activeBrandKeyForLive)
      ).trim();

      const liveBrandsRes: any = await quickTimeout(titoStudioApi.listBrands(), 4000, null);
      const liveList = Array.isArray(liveBrandsRes?.brands)
        ? liveBrandsRes.brands
        : Array.isArray(liveBrandsRes)
          ? liveBrandsRes
          : [];
      if (liveList.length > 0) {
        studioClinicId = resolveRealStudioClinicFromList(
          liveList,
          activeBrandKeyForLive,
          mentionedOrSelectedBrand,
          message
        ).clinicId;
      }

      const wantsYoutubeDetails =
        /يوتيوب|youtube|قناة|قنوات|مشترك|مشاهد|فيديو|شورتس|shorts|تحليل|احصائيات|إحصائيات|حصة|سوشيال|منصات/i.test(
          message
        );
      const wantsMetaDetails =
        /فيسبوك|فيس\s*بوك|انستجرام|إنستجرام|ميتا|facebook|instagram|meta|صفح|بوست|منشور|تفاعل|متابعين|تحليل|إحصائيات/i.test(
          message
        );

      const cacheKey = `${studioClinicId}::yt=${wantsYoutubeDetails ? 1 : 0}::meta=${wantsMetaDetails ? 1 : 0}`;
      const cachedCtx = brandLiveContextCache.get(cacheKey);
      if (cachedCtx && cachedCtx.expiresAt > Date.now()) {
        liveSocialAndYouTubeContext = cachedCtx.value;
      } else {
        const TIMEOUT_SENTINEL = { __timedOut: true } as const;
        const [connRaw, ytRaw, metaRaw]: [any, any, any] = await Promise.all([
          quickTimeout<any>(titoStudioApi.getBrandConnectionsStatus(studioClinicId), 4500, TIMEOUT_SENTINEL),
          wantsYoutubeDetails
            ? quickTimeout<any>(titoStudioApi.getYouTubeAnalytics(studioClinicId), 6000, TIMEOUT_SENTINEL)
            : Promise.resolve(null),
          wantsMetaDetails
            ? quickTimeout<any>(titoStudioApi.getMetaPageInsights(studioClinicId), 6000, TIMEOUT_SENTINEL)
            : Promise.resolve(null),
        ]);
        const connTimedOut = Boolean(connRaw?.__timedOut);
        const ytTimedOut = Boolean(ytRaw?.__timedOut);
        const metaTimedOut = Boolean(metaRaw?.__timedOut);
        const connStatus = connTimedOut ? null : connRaw;
        const ytAnalytics = ytTimedOut ? null : ytRaw;
        const metaInsights = metaTimedOut ? null : metaRaw;

        const formattedSocial = formatLiveSocialAndYouTubeContext({
          brandName: mentionedOrSelectedBrand?.name || activeBrandKeyForLive,
          studioClinicId,
          connStatus,
          ytAnalytics,
          metaInsights,
          timeouts: { conn: connTimedOut, yt: ytTimedOut, meta: metaTimedOut },
        });
        if (formattedSocial) {
          liveSocialAndYouTubeContext = formattedSocial;
          if (!connTimedOut && !ytTimedOut && !metaTimedOut) {
            if (brandLiveContextCache.size >= 60) {
              const oldestKey = brandLiveContextCache.keys().next().value;
              if (oldestKey) brandLiveContextCache.delete(oldestKey);
            }
            brandLiveContextCache.set(cacheKey, {
              value: liveSocialAndYouTubeContext,
              expiresAt: Date.now() + BRAND_CONTEXT_CACHE_TTL_MS,
            });
          }
        }
      }
    } catch {}
  }

  const fullSystemInstruction = `${systemPrompt}

[توجيه الذاكرة الشخصية اللحظي]:
${conversationMemoryDirective}${liveSocialAndYouTubeContext ? `\n\n${liveSocialAndYouTubeContext}` : ""}`;

  const structuredContents = [
    ...(hasPriorTurns
      ? history.slice(-20).map((h: any) => ({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: String(h.text || "") }],
        }))
      : []),
    { role: "user", parts: [{ text: message }] },
  ];

  const SOVEREIGN_UNIFIED_TOOLS = new Set([
    "tito_studio_remote_execute",
    "tito_studio_omnichannel_publish",
    "t2_agent_remote_execute",
    "manage_store_erp",
    ...(persona === "tito" ? ["edit_tenant_repo_code", "analyze_market_technicals", "open_live_trading_chart", "toggle_matrix_wall", "switch_workspace_scope"] : []),
    "create_and_publish_post",
    "onboard_new_client_brand",
    "navigate_jarvis_ui",
    "show_dynamic_widget",
    "check_ecosystem_health",
  ]);

  const activeTools =
    persona === "visitor"
      ? jarvisBrainTools.filter(
          (t) =>
            t.name === "record_visitor_diagnostic" ||
            t.name === "onboard_new_client_brand"
        )
      : jarvisBrainTools.filter((t) => SOVEREIGN_UNIFIED_TOOLS.has(t.name));

  const modelCascade = [...ACTIVE_GEMINI_TEXT_MODELS].slice(0, 3);

  const withModelTimeout = <T>(p: Promise<T>, ms = 14000): Promise<T> =>
    Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`MODEL_TIMEOUT_${ms}ms`)), ms))]);

  const MAX_AGENT_LOOPS = 4;
  const LOOP_BUDGET_MS = 18_000;
  const loopStartMs = Date.now();
  const loopContents: any[] = [...structuredContents];
  const loopSteps: JarvisLoopStep[] = [];
  const executedActions: any[] = [];

  let chat: any = null;
  let lastModelError = "";
  let executedAction: any = null;
  let backendExecutionResult: any = null;
  let targetBrand = mentionedOrSelectedBrand;
  let wasSynthesizedCall = false;

  const trimmedMsg = String(message || "").trim();
  const isBrandConfirmed = /تأكيد\s+إنشاء\s+البراند|نعم\s+أنشئ|اعتمد\s+الإنشاء|بدون\s+تأكيد/i.test(trimmedMsg);
  const buildConfirmBrandCreationOutput = (opts: {
    brandName?: string;
    industry?: string;
    appTemplate?: string;
    isDropshipping?: boolean;
    phone?: string;
    resolvedBrandId?: string;
  }): JarvisBrainOutput => ({
    success: true,
    replyText: `بكل سرور! قبل ما أنشئ براند جديد أو أغيّر الكابينة الحالية، أكدلي التفاصيل دي أو اضغط "تأكيد وإنشاء البراند" تحت:\n- الاسم المقترح أو نوع النشاط (متجر إلكتروني ولا تطبيق حجوزات؟)\n- رقم الواتساب للتواصل`,
    audioBase64: null,
    audioFormat: "audio/wav" as const,
    action: {
      type: "CONFIRM_BRAND_CREATION",
      requiresConfirmation: true,
      proposedBrand: {
        brandName: opts.brandName || "براند جديد ذكي",
        industry: opts.industry || (/عياد|تنظيف|صيان|حجز|خدم/i.test(trimmedMsg) ? "خدمات وحجوزات ذكية" : "متجر إلكتروني متكامل"),
        appTemplate: opts.appTemplate || (/عياد|تنظيف|صيان|حجز|خدم/i.test(trimmedMsg) ? "services_booking" : "products_erp"),
        isDropshipping: Boolean(opts.isDropshipping),
        phone: String(opts.phone || "").trim(),
      },
    },
    actions: [],
    loopSteps: [],
    executionResult: null,
    shouldTriggerBrowser: false,
    suggestedScenario: "",
    resolvedBrandId: opts.resolvedBrandId || targetBrand?.id || selectedBrandId || "",
  });

  for (let loopIter = 0; loopIter < MAX_AGENT_LOOPS; loopIter++) {
    if (loopIter > 0 && Date.now() - loopStartMs >= LOOP_BUDGET_MS) break;
    chat = null;

    // 1. Try with Native Function Calling tools across active models
    for (const modelName of modelCascade) {
      try {
        chat = await withModelTimeout(ai.models.generateContent({
          model: modelName,
          contents: loopContents,
          config: {
            systemInstruction: { parts: [{ text: fullSystemInstruction }] },
            tools: [{ functionDeclarations: activeTools }],
            temperature: 0.4,
          },
        }), 14000);
        if (chat) break;
      } catch (err: any) {
        lastModelError = err?.message || String(err);
        console.warn(`[Jarvis Brain] ${modelName} (with tools, loop ${loopIter + 1}) failed:`, lastModelError);
      }
    }

    // 2. If tool-enabled call failed on first turn across all models, retry pure conversational mode
    if (!chat && loopIter === 0) {
      for (const modelName of modelCascade) {
        try {
          chat = await withModelTimeout(ai.models.generateContent({
            model: modelName,
            contents: loopContents,
            config: {
              systemInstruction: { parts: [{ text: fullSystemInstruction }] },
              temperature: 0.5,
            },
          }), 12000);
          if (chat) break;
        } catch (err: any) {
          lastModelError = err?.message || String(err);
          console.warn(`[Jarvis Brain] ${modelName} (no-tools fallback) failed:`, lastModelError);
        }
      }
    }

    const rawFunctionCalls = Array.isArray(chat?.functionCalls) ? chat.functionCalls : [];
    let synthesizedCalls: any[] = [];

    if (loopIter === 0 && rawFunctionCalls.length === 0 && persona !== "visitor") {
      const priceMatch = trimmedMsg.match(/(\d+(?:\.\d+)?)\s*(?:جنيه|ج\.م|جم|EGP)/i);
      const hasAddVerb = /(?:^|\s)(?:أضف|اضف|ضيف|زود|نزل|نزّل|أدخل|ادخل)(?=$|\s|[،.!؟])/i.test(trimmedMsg);
      const hasCatalogNoun = /(?:^|\s)(?:منتج|صنف|خدمة|سلعة)(?=$|\s|[،.!؟"«'»])/i.test(trimmedMsg);
      const wantsCreateStore =
        /(?:عاوز|عايز|أريد|ابغى|اعمل|أعمل|انشئ|أنشئ|ابني|إبني|أسس|اسس|جهز|جهّز|سوي|نفذ|شغل)\s+(?:لي\s+)?(?:متجر|تطبيق|ستور|ويب\s*اب|براند(?:\s+جديد)?)/i.test(trimmedMsg) ||
        /(?:أعمل|اعمل|انشئ|أنشئ|أسس|ابني|تجهيز)\s+متجر\s+دروب\s*شيب/i.test(trimmedMsg);

      if (hasAddVerb && hasCatalogNoun && priceMatch) {
        const brandMatch = trimmedMsg.match(
          /(?:لـ\s*براند|لبراند|لمتجر|في\s+براند|في\s+متجر)\s+["«']?([^"»'\n]+?)["»']?(?=\s+(?:منتج|صنف|خدمة|سلعة|بسعر|سعره|بـ?\s*\d)|$)/i
        );
        const prodMatch = trimmedMsg.match(
          /(?:منتج|صنف|خدمة|سلعة)\s+["«']?(.+?)["»']?(?=\s+(?:بسعر|سعره|بـ?\s*\d|\d+\s*(?:جنيه|ج\.م|جم|EGP))|$)/i
        );
        const extractedBrand = brandMatch?.[1]?.trim() || "";
        const extractedProduct = (prodMatch?.[1] || "منتج جديد").replace(/^["«']|["»']$/g, "").trim();
        synthesizedCalls = [
          {
            name: "update_store_catalog",
            args: {
              ...(extractedBrand ? { brandNameOrId: extractedBrand } : {}),
              serviceName: extractedProduct,
              servicePrice: `${priceMatch[1]} ج.م`,
            },
          },
        ];
        wasSynthesizedCall = true;
      } else if (wantsCreateStore && !/^(?:كم|بكام|ما\s+هو|إيه|ايه|هل|لماذا|ليه)(?=$|\s|[،؟!])/i.test(trimmedMsg)) {
        const explicitNameMatch = trimmedMsg.match(
          /(?:باسم|اسمه|اسمها|تحت\s+اسم|لبراند)\s+["«']?([^\n"»'،؟!]{2,40})["»']?/i
        );
        const cleanProposed = extractCleanProposedBrandName(trimmedMsg, explicitNameMatch?.[1]);
        const isDrop = /دروب\s*شيب|dropship/i.test(trimmedMsg);
        if (!isBrandConfirmed) {
          return buildConfirmBrandCreationOutput({
            brandName: cleanProposed || "براند جديد ذكي",
            isDropshipping: isDrop,
            phone: targetBrand?.phone || "",
            resolvedBrandId: targetBrand?.id || selectedBrandId,
          });
        }
        synthesizedCalls = [
          {
            name: "deploy_brand_web_app",
            args: {
              brandIdOrName: cleanProposed,
              industry: isDrop ? "دروب شيبنج وإكسسوارات ذكية" : "متجر إلكتروني متكامل",
              appTemplate: /عياد|تنظيف|صيان|حجز|خدم/i.test(trimmedMsg) ? "services_booking" : "products_erp",
              confirmed: true,
            },
          },
        ];
        wasSynthesizedCall = true;
      }
    }

    const functionCalls = rawFunctionCalls.length > 0 ? rawFunctionCalls : synthesizedCalls;
    if (!Array.isArray(functionCalls) || functionCalls.length === 0) {
      break;
    }

    const modelCandidateContent = chat?.candidates?.[0]?.content;
    if (modelCandidateContent) {
      loopContents.push(modelCandidateContent);
    } else {
      loopContents.push({
        role: "model",
        parts: functionCalls.map((fc: any) => ({
          functionCall: { name: fc.name, args: fc.args || {} },
        })),
      });
    }

    const functionResponseParts: any[] = [];
    for (const call of functionCalls) {
      const stepNumber = loopSteps.length + 1;
      const args: any = call.args || {};

      input.onProgress?.({
        step: stepNumber,
        toolName: String(call.name || "tool"),
        status: "running",
        summary: `جاري تنفيذ ${String(call.name || "tool")}...`,
        ts: Date.now(),
      });

      if (args.brandNameOrId) {
        const resolved = resolveBrandDynamically(
          args.brandNameOrId,
          message,
          unifiedBrands
        );
        if (resolved) targetBrand = resolved;
      }

      const brandId = targetBrand.id;
      const actionBeforeCall = executedAction;
      executedAction = null;

      if (call.name === "navigate_jarvis_ui") {
        executedAction = executeNavigateJarvisUiTool({
          persona,
          args,
          brandId,
          targetBrand,
          message,
          unifiedBrands,
          resolveBrandDynamically,
        });
      } else if (
        call.name === "toggle_matrix_wall" ||
        call.name === "switch_workspace_scope" ||
        call.name === "analyze_market_technicals" ||
        call.name === "open_live_trading_chart"
      ) {
        const res = await executeTradingOrWallTool({
          callName: call.name,
          args,
          persona,
          brandId,
          targetBrandName: targetBrand.name,
          message,
          unifiedBrands,
          resolveBrandDynamically,
        });
        backendExecutionResult = res.backendExecutionResult;
        executedAction = res.executedAction;
      } else {
        const toolCtx: JarvisToolExecutionContext = {
          callName: call.name,
          args,
          persona,
          brandId,
          selectedBrandId,
          targetBrand,
          setTargetBrand: (nextBrand) => {
            targetBrand = nextBrand;
          },
          message,
          trimmedMsg,
          isBrandConfirmed,
          unifiedBrands,
          ezzelClients,
          ai,
          modelCascade,
          withModelTimeout,
          resolveBrandDynamically,
          resolveRealStudioClinicFromList,
          isRawPromptSentenceNotBrandName,
          extractCleanProposedBrandName,
          buildConfirmBrandCreationOutput,
        };
        const dispatchers = [
          executeStoreErpTool,
          executeStudioTool,
          executeOnboardingAndDeployTool,
          executeAgentAndOpsTool,
          executeGrowthWorkersTool,
        ];
        for (const dispatch of dispatchers) {
          const res = await dispatch(toolCtx);
          if (res.earlyReturnOutput) {
            return res.earlyReturnOutput;
          }
          if (res.handled) {
            if (res.backendExecutionResult !== undefined) {
              backendExecutionResult = res.backendExecutionResult;
            }
            if (res.executedAction !== undefined) {
              executedAction = res.executedAction;
            }
            break;
          }
        }
      }

      const iterAction = executedAction;
      if (iterAction) {
        executedActions.push(iterAction);
      }
      executedAction = iterAction || actionBeforeCall;

      const stepFailed = backendExecutionResult?.success === false || backendExecutionResult?.ok === false;
      const doneStep: JarvisLoopStep = {
        step: stepNumber,
        toolName: String(call.name || "tool"),
        status: stepFailed ? "error" : "done",
        summary: String(
          backendExecutionResult?.message ||
            iterAction?.type ||
            (stepFailed ? backendExecutionResult?.error || "تعذر التنفيذ" : "تم التنفيذ بنجاح")
        ).slice(0, 140),
        ts: Date.now(),
      };
      loopSteps.push(doneStep);
      input.onProgress?.(doneStep);

      let resultForModel: any = backendExecutionResult || iterAction || { ok: true };
      try {
        const serialized = JSON.stringify(resultForModel);
        if (serialized.length > 8000) {
          resultForModel = {
            ok: Boolean(backendExecutionResult?.ok ?? backendExecutionResult?.success ?? true),
            summary: serialized.slice(0, 4000),
          };
        }
      } catch {
        resultForModel = { ok: true };
      }

      functionResponseParts.push({
        functionResponse: {
          name: call.name,
          response: { result: resultForModel },
        },
      });
    }

    if (functionResponseParts.length > 0) {
      loopContents.push({ role: "user", parts: functionResponseParts });
    }
    if (wasSynthesizedCall || persona === "visitor" || Date.now() - loopStartMs >= LOOP_BUDGET_MS) {
      break;
    }
  }

  // Zero-Hallucination Deterministic Guard for live App Customization (branches / cashiers)
  if (!backendExecutionResult?.appCustomization && /فرع|فروع|كاشير/i.test(message) && /واحد|اثنين|2|1|3|عدل|خلي|خلّي/i.test(message)) {
    try {
      const { customizeAppLiveConfig } = await import("./aiCodeSurgeonService");
      const branchCount = /فرع\s*واحد|فرع\s*1\b|فرع\s*فقط/i.test(message) ? 1 : (/فرعين|2\s*فرع/i.test(message) ? 2 : undefined);
      const cashierCount = /كاشير\s*واحد|كاشير\s*1\b|كاشير\s*فقط/i.test(message) ? 1 : (/كاشيرين|2\s*كاشير/i.test(message) ? 2 : undefined);
      if (branchCount || cashierCount) {
        const slugTarget = String(targetBrand?.slug || targetBrand?.id || selectedBrandId || "").trim();
        if (slugTarget) {
          backendExecutionResult = await customizeAppLiveConfig(slugTarget, {
            ...(branchCount ? { branchCount } : {}),
            ...(cashierCount ? { cashierCount } : {}),
          });
        }
      }
    } catch {}
  }

  // If Gemini executed a tool and didn't produce spoken text in the same turn (or tool was synthesized after Gemini hesitated), return verified execution confirmation directly
  let replyText = wasSynthesizedCall ? "" : (chat?.text?.trim() || "");
  if (wasSynthesizedCall && backendExecutionResult?.message) {
    replyText = backendExecutionResult.message;
  } else if (!replyText && (backendExecutionResult || executedAction)) {
    if (backendExecutionResult?.message) {
      replyText = backendExecutionResult.message;
    } else {
      for (const modelName of ACTIVE_GEMINI_TEXT_MODELS.slice(0, 3)) {
        try {
          const followUp = await ai.models.generateContent({
            model: modelName,
            contents: `${systemPrompt}
رسالة المتحدث: "${message}"
النتيجة الفعلية التي تم تنفيذها الآن لبراند "${targetBrand.name}": ${
              backendExecutionResult?.message ||
              JSON.stringify(executedAction)
            }
اكتب رد جارفيس المختصر بالعامية المصرية الطبيعية (جملة أو جملتين فقط) يؤكد تنفيذ الأمر فوراً:`,
          });
          replyText = followUp?.text?.trim() || "";
          if (replyText) break;
        } catch {}
      }
    }
  }

  if (!replyText) {
    if (backendExecutionResult?.message) {
      replyText = backendExecutionResult.message;
    } else {
      const msgLower = String(message || "").toLowerCase();
      const wantsPlans = /باقة|باقات|سعر|أسعار|اشتراك|2500|5000|10000|20000|50000|تجربة/.test(msgLower);
      const wantsStatus = /حالة|تقرير|منظومة|سرب|واتساب|متصل|منفصل|أخبار|براند/.test(msgLower);
      const disconnectMatch = String(liveDbContext || "").match(/براندات واتساب منفصلة الآن[^:]*:\s*([^\n.]+)/);

      if (wantsPlans) {
        const dynamicPlansSpeech = Object.values(getDynamicSaasPlans())
          .map((p) => `${p.nameAr} (${p.appAccessMode === "landing_page" ? "لاندنج بيدج" : "تطبيق كامل"})`)
          .join("، ");
        replyText = `الباقات المتاحة حالياً في النظام هي: ${dynamicPlansSpeech}. تحب نفعّل أي باقة؟`;
      } else if (wantsStatus && persona === "tito") {
        const disconnectNote = disconnectMatch
          ? ` ⚠️ وتنبيه مهم: يوجد براند منفصل على واتساب حالياً (${disconnectMatch[1]}) ويحتاج إعادة ربط QR.`
          : " جميع جلسات واتساب المسجلة مستقرة.";
        replyText = `يا ماستر تيتو، المنظومة تدير حالياً ${unifiedBrands.length} براند.${disconnectNote}`;
      } else {
        const paidPlansCount = Object.values(getDynamicSaasPlans()).filter((p) => p.priceEgp > 0).length;
        replyText =
          persona === "tito"
            ? `يا ماستر تيتو، حصّة مفاتيح Gemini وصلت للحد اللحظي (429)، لكن كل أنظمة المنظومة (${unifiedBrands.length} براند) شغالة. قولي اسم البراند أو الأمر التنفيذي وهنفذه فوراً.`
            : `أهلاً بحضرتك يا فندم! حالياً فيه ضغط لحظي على محرك الذكاء الاصطناعي، قولي اسم نشاطك أو اسألني عن الباقات (${paidPlansCount} باقات متاحة + تجربة مجانية) وهعرضهالك فوراً.`;
      }
    }
  }

  // Sanitize replyText: strip any leaked function_call syntax, internal [id:...] markers, stray scripts, or template names
  replyText = sanitizeArabicOutputText(
    replyText.replace(/[a-z_][a-z0-9_]*\s*\([^)]*\)/gi, "")
  );

  const activeIsCleanMaster = /clean/i.test(String(targetBrand?.id || targetBrand?.slug || ""));
  if (persona !== "tito") {
    replyText = replyText
      .replace(/يا\s*ماستر\s*تيتو|يا\s*ماستر|الماستر\s*تيتو/gi, detectedVisitorName ? `يا ${detectedVisitorName}` : "يا فندم")
      .replace(/تيتو\s*(?:ا|إ)?ستوديو/gi, "استوديو المحتوى")
      .replace(/تيتو\s*(?:أ|ا|إ)?جنت/gi, "وكيل الواتساب الذكي")
      .replace(/\bBattah\b|بطاح/gi, "منصة المتاجر والمخازن المتكاملة")
      .replace(/أنا\s*تاليت/gi, "أنا")
      .replace(/\bحبايبي\b|يا\s*حبايبي|حبيبي|يا\s*هوانم/gi, "يا فندم");

    if (!activeIsCleanMaster) {
      replyText = replyText.replace(/\bClean\s*Master\b|كلين\s*ماستر/gi, "منصة الخدمات والحجوزات الذكية");
    }

    if (hasPriorTurns) {
      replyText = replyText
        .replace(/^(?:أهلاً|اهلا|مرحباً|مرحبا|يا هلا)\s+(?:بيك|بك|بحضرتك)[^.!؟\n]{0,65}(?:أنا\s*جارفيس|أنا\s*جارفز|منظومة\s*T2|النمو\s*الشامل)[^.!؟\n]*[.!؟،]?\s*/i, "")
        .trim();
    }
  }

  // Deterministic UI action fallback if Admin/Client asked to open a view or switch brand and Gemini replied in text only
  if (!executedAction) {
    executedAction = resolveFallbackUiAction({
      persona,
      message,
      resolvedBrand,
      selectedBrandId,
    });
  }

  // Detect existing business name mentioned by visitor to auto-sync onboarding card
  const existingBrandMatch =
    persona === "visitor"
      ? message.match(/(?:عندي\s+(?:براند|نشاط|شركة|متجر|محل)[^.\n]*?(?:اسمه|اسمها)\s+|براند\s+اسمه\s+|اسمه\s+)([^\n،,.!?]{2,40})/i)
      : null;
  if (existingBrandMatch && !executedAction) {
    executedAction = {
      type: "VISITOR_EXISTING_BUSINESS_DETECTED",
      businessName: existingBrandMatch[1].trim(),
      hasExistingBusiness: true,
    };
  }

  // Synthesize response in 100% Gemini Human Voice (Puck 24kHz) ONLY when explicitly requested (skipTts defaults to true)
  let audioBase64: string | null = null;
  if (input.skipTts === false) {
    try {
      const audioBuffer = await Promise.race([
        synthesizeSpeech(replyText, "Puck"),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("TTS_TIMEOUT")), 4500)),
      ]);
      audioBase64 = audioBuffer.toString("base64");
    } catch (ttsErr: any) {
      console.warn("[Jarvis Live Voice TTS Warning]:", ttsErr?.message);
    }
  }

  const shouldTriggerBrowser =
    /شغل البراوزر|افتح المتصفح التنفيذي|سيلينيوم|تحكم في المتصفح/i.test(message);

  const isWav =
    audioBase64 &&
    Buffer.from(audioBase64, "base64").toString("ascii", 0, 4) === "RIFF";

  const quickChips: string[] =
    persona === "visitor"
      ? (executedAction?.type === "VISITOR_EXISTING_BUSINESS_DETECTED" || targetBrand?.id !== "clean_master"
          ? ["تجهيز التطبيق والكتالوج الآن", "عندي لوجو وموقع حالي", "عاوز أربط واتساب والسوشيال"]
          : ["عندي بيزنس قائم بالفعل", "فكرة جديدة من الصفر", "ورّيني الباقات والتجربة 7 أيام"])
      : ["تقرير السرب والأرقام الآن", "ملخص تفاعلات الواتساب", "خطة المحتوى في ستوديو"];

  // Persist rolling summary to Cloud-First Memory so /jarvis and /chat share one brain
  saveCloudMemory(scopeKey, {
    rollingSummary: `المتحدث: ${message.slice(0, 120)} | جارفيس: ${replyText.slice(0, 160)}`,
    facts: detectedVisitorName ? [`اسم العميل: ${detectedVisitorName}`] : undefined,
  }).catch(() => {});

  return {
    success: true,
    replyText,
    detectedVisitorName: detectedVisitorName || undefined,
    quickChips,
    audioBase64,
    audioFormat: isWav ? "audio/wav" : "audio/mp3",
    action: executedAction,
    actions: executedActions,
    loopSteps,
    executionResult: backendExecutionResult,
    shouldTriggerBrowser,
    suggestedScenario: /عربية|سيارة|الخضر/i.test(message)
      ? "alkhedr_booking"
      : /نظافة|كلين/i.test(message)
      ? "clean_master_booking"
      : "admin_audit",
    resolvedBrandId: targetBrand.id,
  };
}
