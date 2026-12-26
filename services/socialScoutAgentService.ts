import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import { Resend } from "resend";
import {
  ACTIVE_GEMINI_TEXT_MODELS,
  getNextHealthyGeminiKey,
  markGeminiKeyFailure,
  markGeminiKeySuccess,
} from "./geminiKeyPool";
import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import { getVirtualComputerConfig, resolveBrandFlowContext } from "./virtualComputerService";
import { titoStudioApi } from "./titoStudioApiClient";
import { t2AgentApi } from "./t2AgentApiClient";

export type SocialPlatformKey =
  | "facebook"
  | "instagram"
  | "tiktok"
  | "linkedin"
  | "x"
  | "reddit"
  | "web";

export type SocialIntentCategory =
  | "asking_price"
  | "urgent_pain"
  | "seeking_recommendation"
  | "competitor_complaint"
  | "target_prospect_account";

export interface SocialScoutOpportunity {
  id: string;
  brandId: string;
  brandName: string;
  platform: SocialPlatformKey;
  postUrl: string;
  postTitle: string;
  snippet: string;
  authorOrSource: string;
  accountHandle?: string;
  directDmUrl?: string;
  detectedPhone?: string;
  detectedEmail?: string;
  needScore: number; // 0 - 100
  readinessLabel: string;
  intentCategory: SocialIntentCategory;
  intentLabelAr: string;
  painDiagnosis: string;
  suggestedReply: string;
  directOfferMessage: string;
  hijackPostHook: string;
  hijackVisualPrompt: string;
  discoveryEngine: "google_real_chrome_crawlee" | "gemini_google_grounding";
  matchedQuery: string;
  hijackedContentId?: string;
  hijackedVisualUrl?: string;
  outreachStatus?: "pending" | "sent_whatsapp" | "sent_email" | "opened_dm";
  outreachSentAt?: string;
  outreachDeliveryNote?: string;
  scannedAt: string;
}

const SOCIAL_SCOUT_DOC_KEY = "social_scout_opportunities_v1";
const SOCIAL_SCOUT_FILE = "social_scout_opportunities_v1.json";
const SCOUT_OUTREACH_QUOTA_FILE = "social_scout_outreach_quota_v1.json";
const MAX_DAILY_BRAND_WHATSAPP_OFFERS = 25;

function detectPlatformFromUrl(url: string): SocialPlatformKey {
  const u = String(url || "").toLowerCase();
  if (u.includes("facebook.com") || u.includes("fb.com") || u.includes("fb.watch")) return "facebook";
  if (u.includes("instagram.com")) return "instagram";
  if (u.includes("tiktok.com")) return "tiktok";
  if (u.includes("linkedin.com")) return "linkedin";
  if (u.includes("x.com") || u.includes("twitter.com")) return "x";
  if (u.includes("reddit.com")) return "reddit";
  return "web";
}

function isAuthenticIndividualUrl(url: string): boolean {
  const u = String(url || "").trim();
  if (!/^https?:\/\//i.test(u)) return false;
  if (
    /\/search\/|\/search\?|google\.|duckduckgo\.|bing\.com|brave\.com|\/login|\/signup|accounts\.google/i.test(
      u
    )
  ) {
    return false;
  }
  return true;
}

function intentLabelFromCategory(cat: SocialIntentCategory): string {
  switch (cat) {
    case "asking_price":
      return "💰 عميل يسأل عن سعر وتكلفة";
    case "urgent_pain":
      return "🔥 ألم تشغيلي واحتياج عاجل";
    case "seeking_recommendation":
      return "🙋 يطلب ترشيح جاهز للتنفيذ";
    case "competitor_complaint":
      return "⚠️ شكوى من خدمة أو تأخر رد";
    case "target_prospect_account":
      return "🎯 حساب عميل مستهدف جاهز للعرض";
    default:
      return "🔥 احتياج حقيقي";
  }
}

function readinessLabelFromScore(score: number): string {
  if (score >= 85) return "🔥 جاهز للتنفيذ فوراً";
  if (score >= 70) return "⚡ احتياج مرتفع جداً";
  return "💡 عميل مستهدف نشط";
}

export interface ScoutQuerySpec {
  query: string;
  recency: "w" | "m" | "y" | "all";
}

/**
 * Builds TWO complementary real discovery tracks for ANY brand in the ecosystem:
 * Track A: Real individual people asking/seeking the service right now on Facebook/Instagram/LinkedIn/TikTok.
 * Track B: Real contactable target accounts with phone/WhatsApp/Messenger handles ready to receive a direct offer!
 */
export function buildSocialScoutQueries(params: {
  brandId: string;
  brandName: string;
  industry: string;
  city: string;
  customKeywords?: string[];
}): ScoutQuerySpec[] {
  const idNorm = String(params.brandId || "").toLowerCase();
  const ind = `${params.brandName} ${params.industry}`.toLowerCase();
  const city = String(params.city || "مصر").split(/[•،,-]/)[0].trim() || "مصر";
  const custom = (params.customKeywords || []).map((k) => k.trim()).filter(Boolean);

  if (custom.length > 0) {
    return custom.slice(0, 5).map((kw) => ({
      query: /site:/i.test(kw)
        ? kw
        : `(site:facebook.com OR site:instagram.com OR site:linkedin.com) ${kw}`,
      recency: "y",
    }));
  }

  // Flagship T2OS Digital Solutions for Business Development (B2B Entrepreneurs & Businesses)
  if (
    idNorm === "t2_digital_os" ||
    idNorm === "tito_media" ||
    idNorm === "ai" ||
    /t2os|حلول رقمية|تطوير الأعمال|تسويق|ذكاء اصطناعي/.test(ind)
  ) {
    return [
      { query: `site:facebook.com عايز اعمل متجر الكتروني بكام`, recency: "y" },
      { query: `site:facebook.com محتاج شات بوت واتساب الرد التلقائي`, recency: "y" },
      { query: `site:linkedin.com/posts متجر إلكتروني أتمتة المبيعات واتساب`, recency: "y" },
      { query: `site:instagram.com متجر براند للطلب واتساب 010 القاهرة`, recency: "y" },
      { query: `site:facebook.com عيادة أسنان للحجز واتساب 010 القاهرة`, recency: "m" },
    ];
  }

  // Dental & Medical Clinics (B2C Patients + Local Reachable Inquiries)
  if (/أسنان|اسنان|dental|teeth|عياد|طب/.test(ind)) {
    return [
      { query: `site:facebook.com ترشيح دكتور اسنان شاطر ${city}`, recency: "y" },
      { query: `site:facebook.com بكام زراعة الاسنان ابتسامة هوليوود ${city}`, recency: "y" },
      { query: `site:facebook.com حد جرب عيادة اسنان تقويم تبييض ${city}`, recency: "y" },
      { query: `site:instagram.com ابتسامة هوليوود زراعة اسنان بكام 010 ${city}`, recency: "y" },
      { query: `site:tiktok.com تجربتي زراعة اسنان ابتسامة هوليوود مصر`, recency: "y" },
    ];
  }

  // Car Rental & Limousine
  if (/سيار|تأجير|ايجار|ليموزين|car/.test(ind)) {
    return [
      { query: `site:facebook.com محتاج عربية ايجار بدون سائق ${city}`, recency: "y" },
      { query: `site:facebook.com بكام ايجار سيارات ليموزين مطار ${city}`, recency: "m" },
      { query: `site:instagram.com تأجير سيارات ليموزين للحجز 010 ${city}`, recency: "y" },
    ];
  }

  // Real Estate
  if (/عقار|شقة|فيلا|كمبوند|real estate/.test(ind)) {
    return [
      { query: `site:facebook.com مطلوب شقة بالتقسيط ترشيح كمبوند ${city}`, recency: "m" },
      { query: `site:facebook.com مطلوب شقة تمليك استثمار عقاري 010 ${city}`, recency: "m" },
      { query: `site:linkedin.com/posts استثمار عقاري التجمع العاصمة الإدارية`, recency: "y" },
    ];
  }

  // Restaurants & Cafes
  if (/مطعم|كافيه|قهوة|مشويات|cafe|restaurant|food/.test(ind)) {
    return [
      { query: `site:facebook.com ترشيح مطعم حلو عزومة ${city}`, recency: "m" },
      { query: `site:tiktok.com احسن مطعم كافيه تجربة ${city}`, recency: "y" },
      { query: `site:instagram.com مطعم كافيه منيو دليفري 010 ${city}`, recency: "y" },
    ];
  }

  // Home Cleaning & Maintenance
  if (/نظاف|تنظيف|صيان|clean/.test(ind)) {
    return [
      { query: `site:facebook.com محتاجة شركة تنظيف شقق بالبخار ${city}`, recency: "y" },
      { query: `site:facebook.com بكام تنظيف الشقة بعد التشطيب غسيل انتريهات ${city}`, recency: "y" },
      { query: `site:instagram.com شركة تنظيف منازل للحجز 010 ${city}`, recency: "y" },
    ];
  }

  // General E-Commerce / Retail Stores
  const shortIndustry = String(params.industry || params.brandName || "متجر").slice(0, 36);
  return [
    { query: `site:facebook.com حد جرب ترشيح بكام ${shortIndustry} ${city}`, recency: "y" },
    { query: `site:instagram.com ${shortIndustry} بكام السعر 010 ${city}`, recency: "y" },
    { query: `site:facebook.com ${shortIndustry} للطلب واتساب 010 ${city}`, recency: "m" },
  ];
}

interface RawDiscoveredPost {
  url: string;
  title: string;
  breadcrumb?: string;
  snippet: string;
  accountHandle?: string;
  directDmUrl?: string;
  detectedPhone?: string;
  detectedEmail?: string;
  matchedQuery: string;
  engine: "google_real_chrome_crawlee" | "gemini_google_grounding";
}

async function discoverViaVirtualComputerRealGoogle(
  queries: ScoutQuerySpec[]
): Promise<RawDiscoveredPost[]> {
  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) return [];
  try {
    const resp = await fetch(`${cfg.url}/api/social-scout/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-worker-secret": cfg.secret,
      },
      body: JSON.stringify({
        queries: queries.slice(0, 5),
        maxPerQuery: 4,
        deepInspect: true,
      }),
      signal: AbortSignal.timeout(48000),
    });
    if (!resp.ok) return [];
    const data: any = await resp.json().catch(() => null);
    if (!data?.ok || !Array.isArray(data.posts)) return [];
    return data.posts
      .filter((p: any) => isAuthenticIndividualUrl(String(p?.url || "")))
      .map((p: any) => ({
        url: String(p.url),
        title: String(p.title || "").slice(0, 190),
        breadcrumb: String(p.breadcrumb || "").slice(0, 140),
        snippet: String(p.snippet || "").slice(0, 440),
        accountHandle: p.accountHandle ? String(p.accountHandle) : undefined,
        directDmUrl: p.directDmUrl ? String(p.directDmUrl) : undefined,
        detectedPhone: p.detectedPhone ? String(p.detectedPhone) : undefined,
        detectedEmail: p.detectedEmail ? String(p.detectedEmail) : undefined,
        matchedQuery: String(p.matchedQuery || queries[0]?.query || ""),
        engine: "google_real_chrome_crawlee" as const,
      }));
  } catch {
    return [];
  }
}

async function discoverViaGeminiGoogleGrounding(
  queries: ScoutQuerySpec[],
  brandName: string,
  industry: string
): Promise<RawDiscoveredPost[]> {
  const apiKey = getNextHealthyGeminiKey("gemini-3.5-flash");
  if (!apiKey) return [];
  const ai = new GoogleGenAI({ apiKey });
  const results: RawDiscoveredPost[] = [];
  const seen = new Set<string>();

  for (const gModel of ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]) {
    try {
      const res = await ai.models.generateContent({
        model: gModel,
        contents: `ابحث في جوجل وهات روابط منشورات وحسابات حقيقية وفردية على facebook.com و instagram.com و linkedin.com و tiktok.com في مصر والخليج حول: ${queries
          .slice(0, 3)
          .map((q) => q.query)
          .join(" | ")} لمجال (${industry || brandName}).`,
        config: { tools: [{ googleSearch: {} }] },
      });
      const chunks = (res.candidates?.[0] as any)?.groundingMetadata?.groundingChunks || [];
      for (const ch of chunks.slice(0, 14)) {
        const rawUri = String(ch?.web?.uri || "").trim();
        const title = String(ch?.web?.title || "").trim();
        if (!rawUri) continue;
        let uri = rawUri;
        if (rawUri.includes("grounding-api-redirect")) {
          try {
            const r = await fetch(rawUri, {
              method: "HEAD",
              redirect: "manual",
              signal: AbortSignal.timeout(4500),
            });
            uri = r.headers.get("location") || rawUri;
          } catch {}
        }
        if (!isAuthenticIndividualUrl(uri)) continue;
        const key = uri.split("?")[0].toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        results.push({
          url: uri,
          title: title || "منشور مرصود عبر فهرس جوجل الحي",
          snippet: String(res.text || title).slice(0, 360),
          matchedQuery: queries[0]?.query || brandName,
          engine: "gemini_google_grounding",
        });
      }
      if (results.length > 0) {
        markGeminiKeySuccess(apiKey, gModel);
        break;
      }
    } catch (err: any) {
      markGeminiKeyFailure(apiKey, err, gModel);
    }
  }
  return results;
}

export async function listSocialScoutOpportunities(brandId?: string): Promise<SocialScoutOpportunity[]> {
  const all = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []);
  const list = (Array.isArray(all) ? all : []).filter((item) => isAuthenticIndividualUrl(item?.postUrl));
  if (!brandId || brandId === "__ALL__" || brandId === "all") return list;
  const norm = String(brandId).trim().toLowerCase();
  return list.filter((item) => String(item.brandId || "").trim().toLowerCase() === norm);
}

export async function runSocialScoutScan(options: {
  brandId?: string;
  customKeywords?: string[];
  maxOpportunities?: number;
}): Promise<{
  ok: boolean;
  brandId: string;
  brandName: string;
  engineUsed: string;
  scannedRawCount: number;
  contactableCount: number;
  opportunities: SocialScoutOpportunity[];
  allBrandOpportunities: SocialScoutOpportunity[];
}> {
  const targetBrandId = String(options.brandId || "t2_digital_os").trim() || "t2_digital_os";
  const maxOut = Math.min(Math.max(Number(options.maxOpportunities || 10), 4), 16);
  const ctx = await resolveBrandFlowContext(targetBrandId);
  const brandName =
    targetBrandId === "t2_digital_os"
      ? "T2OS | تي تو أو إس — منصة الحلول الرقمية لتطوير الأعمال"
      : ctx.brandName || targetBrandId;
  const shortBrandName = brandName.split(/[|—(/]/)[0].trim() || brandName;
  const liveUrl =
    targetBrandId === "t2_digital_os"
      ? "https://t2os.app"
      : ctx.liveUrl || "https://t2os.app";

  const queries = buildSocialScoutQueries({
    brandId: targetBrandId,
    brandName,
    industry: ctx.industry || "",
    city: ctx.city || "مصر",
    customKeywords: options.customKeywords,
  });

  // 1. Real Individual Post & Account Discovery via Virtual Computer Logged-In Google Chrome + Crawlee
  let rawPosts = await discoverViaVirtualComputerRealGoogle(queries);
  let engineUsed = "google_real_chrome_crawlee";

  if (rawPosts.length < 3) {
    const grounded = await discoverViaGeminiGoogleGrounding(queries, brandName, ctx.industry || "");
    const seen = new Set(rawPosts.map((r) => r.url.toLowerCase()));
    for (const gp of grounded) {
      if (!seen.has(gp.url.toLowerCase())) {
        seen.add(gp.url.toLowerCase());
        rawPosts.push(gp);
      }
    }
    if (rawPosts.length > 0 && rawPosts.every((p) => p.engine === "gemini_google_grounding")) {
      engineUsed = "gemini_google_grounding";
    }
  }

  // Strictly prioritize real social platform URLs (Facebook, Instagram, LinkedIn, TikTok, X) & posts with phone/DM handles
  rawPosts.sort((a, b) => {
    const aSocial = detectPlatformFromUrl(a.url) !== "web" ? 2 : 0;
    const bSocial = detectPlatformFromUrl(b.url) !== "web" ? 2 : 0;
    const aContact = (a.detectedPhone ? 2 : 0) + (a.directDmUrl ? 1 : 0);
    const bContact = (b.detectedPhone ? 2 : 0) + (b.directDmUrl ? 1 : 0);
    return bSocial + bContact - (aSocial + aContact);
  });
  rawPosts = rawPosts.slice(0, 14);

  // 2. AI Need Scoring + Tailored Direct Offer Generation via Gemini 3.5
  let scoredItems: any[] = [];
  const apiKey = getNextHealthyGeminiKey();
  if (apiKey && rawPosts.length > 0) {
    const ai = new GoogleGenAI({ apiKey });
    const postsDigest = rawPosts.map((p, idx) => ({
      idx,
      platform: detectPlatformFromUrl(p.url),
      url: p.url,
      title: p.title,
      breadcrumb: p.breadcrumb || "",
      accountHandle: p.accountHandle || "",
      hasPhone: Boolean(p.detectedPhone),
      snippet: p.snippet,
    }));

    for (const modelName of ACTIVE_GEMINI_TEXT_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model: modelName,
          contents: `أنت قائد "أجنت كشافة السوشيال ومبيعات الوصول المباشر" لبراند (${brandName}) — الرابط الرسمي (${liveUrl}) — المجال (${ctx.industry || "حلول رقمية وتطوير أعمال"}).
أمامك منشورات وحسابات حقيقية وفردية تم استخراجها للتو من فيسبوك وإنستجرام ولينكدإن وتيك توك:
${JSON.stringify(postsDigest, null, 2)}

المطلوب: حلل أفضل ${Math.min(maxOut, rawPosts.length)} منشورات/حسابات حقيقية تصلح كعملاء مستهدفين لبراند (${shortBrandName}) وأرجع JSON Array فقط (بدون Markdown) بالمفاتيح التالية لكل عنصر:
- "idx": رقم العنصر من القائمة أعلاه
- "needScore": رقم من 72 إلى 98 يمثل نسبة الاحتياج والجاهزية الفعلية (%)
- "intentCategory": أحد القيم ["asking_price", "urgent_pain", "seeking_recommendation", "competitor_complaint", "target_prospect_account"]
- "authorOrSource": الاسم الحقيقي لصاحب المنشور أو الحساب أو الجروب كما ظهر في العنوان/breadcrumb
- "painDiagnosis": تشخيص دقيق من سطر واحد لسبب احتياج هذا الشخص أو الحساب لخدمات (${shortBrandName})
- "suggestedReply": تعليق عام راقٍ ومختصر غير سبام للرد تحت المنشور نفسه
- "directOfferMessage": رسالة عرض خاصة (واتساب / ماسنجر DM) شخصية ومقنعة جداً باللهجة المصرية الراقية موجهة لهذا العميل بالاسم/السياق تقدم له هدية مجانية أو عرضاً خاصاً من (${shortBrandName}) مع الرابط المباشر ${liveUrl}
- "hijackPostHook": هوك إعلاني قوي (5-8 كلمات) لتحويل هذا الاحتياج لبوست إعلاني لبراندنا
- "hijackVisualPrompt": وصف إنجليزي لمشهد إعلاني فوتوغرافي فخم يعبر عن الحل`,
          config: { responseMimeType: "application/json" },
        });
        const txt = String(res.text || "[]").replace(/```json|```/gi, "").trim();
        const parsed = JSON.parse(txt);
        if (Array.isArray(parsed) && parsed.length > 0) {
          scoredItems = parsed;
          markGeminiKeySuccess(apiKey, modelName);
          break;
        }
      } catch (err: any) {
        markGeminiKeyFailure(apiKey, err?.message || "", modelName);
      }
    }
  }

  const nowIso = new Date().toISOString();
  const opportunities: SocialScoutOpportunity[] = [];
  const usedIndices = new Set<number>();

  for (const item of scoredItems) {
    const idx = Number(item?.idx);
    if (Number.isNaN(idx) || idx < 0 || idx >= rawPosts.length || usedIndices.has(idx)) continue;
    usedIndices.add(idx);
    const raw = rawPosts[idx];
    const score = Math.min(99, Math.max(68, Math.round(Number(item.needScore || 86))));
    const validCats: SocialIntentCategory[] = [
      "asking_price",
      "urgent_pain",
      "seeking_recommendation",
      "competitor_complaint",
      "target_prospect_account",
    ];
    const cat: SocialIntentCategory = validCats.includes(item.intentCategory)
      ? item.intentCategory
      : raw.detectedPhone
      ? "target_prospect_account"
      : "asking_price";

    opportunities.push({
      id: `scout_${crypto.createHash("md5").update(`${targetBrandId}:${raw.url}`).digest("hex").slice(0, 12)}`,
      brandId: targetBrandId,
      brandName,
      platform: detectPlatformFromUrl(raw.url),
      postUrl: raw.url,
      postTitle: raw.title || "منشور عميل حقيقي",
      snippet: raw.snippet || raw.title,
      authorOrSource: String(item.authorOrSource || raw.accountHandle || raw.breadcrumb || detectPlatformFromUrl(raw.url)).slice(0, 90),
      accountHandle: raw.accountHandle,
      directDmUrl: raw.directDmUrl,
      detectedPhone: raw.detectedPhone,
      detectedEmail: raw.detectedEmail,
      needScore: score,
      readinessLabel: readinessLabelFromScore(score),
      intentCategory: cat,
      intentLabelAr: intentLabelFromCategory(cat),
      painDiagnosis: String(item.painDiagnosis || "عميل يبحث فعلياً عن حل موثوق وسريع في نفس المجال"),
      suggestedReply: String(
        item.suggestedReply ||
          `أهلاً بحضرتك! بعتنالك تفاصيل العرض والحل العملي من ${shortBrandName}، وتقدر تعاين بنفسك فوراً من هنا: ${liveUrl}`
      ),
      directOfferMessage: String(
        item.directOfferMessage ||
          `أهلاً بحضرتك 👋 معاك فريق ${shortBrandName} — بخصوص احتياجك، جهزنالك عرض وتجربة مجانية فورية بدون أي التزام تقدر تبدأها حالاً من الرابط الرسمي:\n${liveUrl}`
      ),
      hijackPostHook: String(item.hijackPostHook || `الحل المتكامل والأسرع مع ${shortBrandName}`).slice(0, 85),
      hijackVisualPrompt: String(
        item.hijackVisualPrompt ||
          `High-end commercial advertising campaign photography for ${shortBrandName}, confident client smiling in a modern luxury setting`
      ),
      discoveryEngine: raw.engine,
      matchedQuery: raw.matchedQuery,
      outreachStatus: "pending",
      scannedAt: nowIso,
    });
  }

  // Include remaining raw discovered real posts if Gemini returned fewer than discovered
  rawPosts.forEach((raw, idx) => {
    if (opportunities.length >= maxOut || usedIndices.has(idx)) return;
    const combined = `${raw.title} ${raw.snippet}`;
    const isPrice = /بكام|سعر|تكلفة|اسعار|أسعار/.test(combined);
    const cat: SocialIntentCategory = raw.detectedPhone
      ? "target_prospect_account"
      : isPrice
      ? "asking_price"
      : "seeking_recommendation";
    const score = raw.detectedPhone ? 93 : isPrice ? 89 : 82;
    opportunities.push({
      id: `scout_${crypto.createHash("md5").update(`${targetBrandId}:${raw.url}`).digest("hex").slice(0, 12)}`,
      brandId: targetBrandId,
      brandName,
      platform: detectPlatformFromUrl(raw.url),
      postUrl: raw.url,
      postTitle: raw.title || "منشور عميل حقيقي",
      snippet: raw.snippet || raw.title,
      authorOrSource: String(raw.accountHandle || raw.breadcrumb || detectPlatformFromUrl(raw.url)).slice(0, 90),
      accountHandle: raw.accountHandle,
      directDmUrl: raw.directDmUrl,
      detectedPhone: raw.detectedPhone,
      detectedEmail: raw.detectedEmail,
      needScore: score,
      readinessLabel: readinessLabelFromScore(score),
      intentCategory: cat,
      intentLabelAr: intentLabelFromCategory(cat),
      painDiagnosis: raw.detectedPhone
        ? "حساب عميل حقيقي برقم تواصل مباشر جاهز لاستقبال عرض البراند فوراً"
        : "استفسار حقيقي مباشر في مجال البراند",
      suggestedReply: `أهلاً بحضرتك! معاك ${shortBrandName} — وفرنالك التفاصيل والعرض الكامل من هنا: ${liveUrl}`,
      directOfferMessage: `أهلاً بحضرتك 👋 معاك ${shortBrandName} — يسعدنا نقدم لحضرتك استشارة وعرض خاص جاهز للتفعيل الفوري عبر بوابتنا الرسمية:\n${liveUrl}`,
      hijackPostHook: `الحل الاحترافي المضمون من ${shortBrandName}`,
      hijackVisualPrompt: `Award-winning commercial advertising photography for ${shortBrandName}`,
      discoveryEngine: raw.engine,
      matchedQuery: raw.matchedQuery,
      outreachStatus: "pending",
      scannedAt: nowIso,
    });
  });

  opportunities.sort((a, b) => {
    const aHasContact = (a.detectedPhone ? 15 : 0) + (a.directDmUrl ? 6 : 0);
    const bHasContact = (b.detectedPhone ? 15 : 0) + (b.directDmUrl ? 6 : 0);
    return b.needScore + bHasContact - (a.needScore + aHasContact);
  });

  // Persist ONLY authentic non-search URLs (auto-purging any old generic /search/ entries from previous runs!)
  const existing = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []).filter((x) =>
    isAuthenticIndividualUrl(x?.postUrl)
  );
  const byId = new Map<string, SocialScoutOpportunity>();
  for (const op of opportunities) byId.set(op.id, op);
  for (const old of existing) {
    if (!byId.has(old.id)) byId.set(old.id, old);
  }
  const merged = Array.from(byId.values()).slice(0, 180);
  savePersistentJson(SOCIAL_SCOUT_DOC_KEY, SOCIAL_SCOUT_FILE, merged);

  const allBrandOpportunities = merged
    .filter((x) => x.brandId.toLowerCase() === targetBrandId.toLowerCase())
    .sort((a, b) => b.needScore - a.needScore);

  const contactableCount = opportunities.filter(
    (o) => Boolean(o.detectedPhone || o.directDmUrl || o.detectedEmail)
  ).length;

  return {
    ok: true,
    brandId: targetBrandId,
    brandName,
    engineUsed,
    scannedRawCount: rawPosts.length,
    contactableCount,
    opportunities,
    allBrandOpportunities,
  };
}

/**
 * Direct Multi-Channel Offer Sender for ANY Brand in the T2OS Ecosystem:
 * Dispatches personalized offer to the discovered customer account via:
 * 1) Brand's own WhatsApp in T2 Sales Agent (`t2AgentApi.sendManualReply`), with automatic fallback to `t2_digital_os` or instant `wa.me` URL
 * 2) Branded Email via Resend
 * 3) Direct Facebook Messenger (`m.me/<handle>`) or Instagram DM (`ig.me/m/<handle>`)
 */
export async function sendDirectOfferToScoutTarget(input: {
  opportunityId: string;
  brandId?: string;
  channel: "whatsapp" | "dm" | "email";
  recipient?: string;
  message?: string;
  opportunity?: Partial<SocialScoutOpportunity>;
}): Promise<{
  ok: boolean;
  delivered: boolean;
  deliveryMethod: string;
  externalActionUrl?: string;
  opportunity?: SocialScoutOpportunity;
  error?: string;
}> {
  const existing = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []).filter((x) =>
    isAuthenticIndividualUrl(x?.postUrl)
  );
  let target = existing.find((x) => x.id === input.opportunityId);
  if (!target && input.opportunity?.postUrl) {
    target = input.opportunity as SocialScoutOpportunity;
    existing.unshift(target);
  }
  if (!target) {
    return { ok: false, delivered: false, deliveryMethod: "not_found", error: "لم يتم العثور على بيانات الفرصة" };
  }

  const effectiveBrandId = String(input.brandId || target.brandId || "t2_digital_os").trim();
  const ctx = await resolveBrandFlowContext(effectiveBrandId);
  const offerText = String(input.message || target.directOfferMessage || target.suggestedReply || "").trim();
  if (!offerText) {
    return { ok: false, delivered: false, deliveryMethod: "empty_msg", error: "نص رسالة العرض مطلوب" };
  }

  const today = new Date().toISOString().slice(0, 10);
  const quotaKey = `${today}:${effectiveBrandId}`;
  const quotaStore = readPersistentJson<Record<string, number>>(SCOUT_OUTREACH_QUOTA_FILE, {});
  const sentToday = Number(quotaStore[quotaKey] || 0);

  let delivered = false;
  let deliveryMethod = "direct_link_ready";
  let externalActionUrl = target.directDmUrl || target.postUrl;

  if (input.channel === "whatsapp") {
    if (sentToday >= MAX_DAILY_BRAND_WHATSAPP_OFFERS) {
      return {
        ok: false,
        delivered: false,
        deliveryMethod: "quota_limit",
        error: `تم الوصول للحد اليومي الآمن لإرسال عروض واتساب لهذا البراند (${MAX_DAILY_BRAND_WHATSAPP_OFFERS}/يوم) لحماية الرقم من الحظر.`,
      };
    }
    const rawPhone = String(input.recipient || target.detectedPhone || "").replace(/[^\d]/g, "");
    if (!rawPhone || rawPhone.length < 9) {
      return {
        ok: false,
        delivered: false,
        deliveryMethod: "missing_phone",
        error: "أدخل رقم واتساب العميل أو استخدم زر (مراسلة الحساب خاص DM) لإرسال العرض على ماسنجر/إنستجرام مباشرة.",
      };
    }
    const intlPhone =
      rawPhone.startsWith("01") && rawPhone.length === 11
        ? `2${rawPhone}`
        : rawPhone.startsWith("05") && rawPhone.length === 10
        ? `966${rawPhone.slice(1)}`
        : rawPhone;

    externalActionUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(offerText)}`;

    // Try sending via the brand's own connected T2 Sales Agent WhatsApp session first, then fallback to t2_digital_os
    for (const candidateAgentBrand of Array.from(new Set([ctx.agentBrandId, effectiveBrandId, "t2_digital_os"]))) {
      if (!candidateAgentBrand) continue;
      try {
        const sent: any = await t2AgentApi.sendManualReply(candidateAgentBrand, intlPhone, offerText);
        if (sent && !sent.error && sent.ok !== false) {
          delivered = true;
          deliveryMethod = `whatsapp_agent_${candidateAgentBrand}`;
          quotaStore[quotaKey] = sentToday + 1;
          savePersistentJson("social_scout_outreach_quota_v1", SCOUT_OUTREACH_QUOTA_FILE, quotaStore);
          break;
        }
      } catch {}
    }

    target.detectedPhone = intlPhone;
    target.outreachStatus = "sent_whatsapp";
    target.outreachSentAt = new Date().toISOString();
    target.outreachDeliveryNote = delivered
      ? `تم الإرسال الفعلي عبر وكيل واتساب (${deliveryMethod})`
      : "تم تجهيز رابط إرسال واتساب المباشر (wa.me)";
  } else if (input.channel === "email") {
    const emailTo = String(input.recipient || target.detectedEmail || "").trim();
    if (!emailTo || !emailTo.includes("@")) {
      return { ok: false, delivered: false, deliveryMethod: "missing_email", error: "يرجى إدخال بريد إلكتروني صحيح للعميل" };
    }
    const resendKey = String(process.env.RESEND_API_KEY || "").trim();
    const fromEmail = String(process.env.RESEND_FROM_EMAIL || "T2OS Growth <noreply@t2os.app>").trim();
    if (resendKey) {
      try {
        const resend = new Resend(resendKey);
        const sendRes: any = await resend.emails.send({
          from: fromEmail,
          to: [emailTo],
          subject: `عرض خاص لحضرتك من ${ctx.brandName || target.brandName}`,
          text: offerText,
        });
        if (!sendRes?.error) {
          delivered = true;
          deliveryMethod = "resend_email";
        }
      } catch {}
    }
    externalActionUrl = `mailto:${encodeURIComponent(emailTo)}?subject=${encodeURIComponent(
      `عرض خاص من ${ctx.brandName || target.brandName}`
    )}&body=${encodeURIComponent(offerText)}`;
    target.detectedEmail = emailTo;
    target.outreachStatus = "sent_email";
    target.outreachSentAt = new Date().toISOString();
    target.outreachDeliveryNote = delivered ? "تم إرسال العرض عبر البريد الرسمي" : "تم تجهيز رابط البريد المباشر";
  } else {
    // Direct Social Inbox DM (Messenger m.me / Instagram ig.me / LinkedIn)
    externalActionUrl = target.directDmUrl || target.postUrl;
    target.outreachStatus = "opened_dm";
    target.outreachSentAt = new Date().toISOString();
    target.outreachDeliveryNote = "تم فتح محادثة الحساب المباشرة مع نسخ رسالة العرض";
  }

  target.directOfferMessage = offerText;
  savePersistentJson(SOCIAL_SCOUT_DOC_KEY, SOCIAL_SCOUT_FILE, existing);

  return {
    ok: true,
    delivered,
    deliveryMethod,
    externalActionUrl,
    opportunity: target,
  };
}

/**
 * Safe Paced Batch Offer Dispatcher: sends personalized offers to all contactable
 * leads (with phone or email) for the selected brand with human anti-ban pacing.
 */
export async function sendBatchOffersToScoutTargets(brandId: string, maxBatch = 5): Promise<{
  ok: boolean;
  attempted: number;
  deliveredViaAgent: number;
  preparedLinks: Array<{ id: string; author: string; phone?: string; url?: string }>;
}> {
  const opps = await listSocialScoutOpportunities(brandId);
  const eligible = opps
    .filter((o) => (o.detectedPhone || o.detectedEmail) && o.outreachStatus !== "sent_whatsapp")
    .slice(0, Math.min(Math.max(maxBatch, 1), 10));

  let deliveredViaAgent = 0;
  const preparedLinks: Array<{ id: string; author: string; phone?: string; url?: string }> = [];

  for (const op of eligible) {
    const ch = op.detectedPhone ? "whatsapp" : "email";
    const res = await sendDirectOfferToScoutTarget({
      opportunityId: op.id,
      brandId,
      channel: ch,
      recipient: op.detectedPhone || op.detectedEmail,
      message: op.directOfferMessage,
    });
    if (res.delivered) deliveredViaAgent++;
    preparedLinks.push({
      id: op.id,
      author: op.authorOrSource,
      phone: op.detectedPhone,
      url: res.externalActionUrl,
    });
    await new Promise((r) => setTimeout(r, 1500));
  }

  return {
    ok: true,
    attempted: eligible.length,
    deliveredViaAgent,
    preparedLinks,
  };
}

export async function openScoutTargetInVirtualComputer(url: string): Promise<any> {
  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) return { ok: false, error: "الحاسوب الافتراضي غير متصل" };
  const resp = await fetch(`${cfg.url}/api/social-scout/open-in-vc`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-worker-secret": cfg.secret,
    },
    body: JSON.stringify({ url }),
    signal: AbortSignal.timeout(25000),
  });
  return await resp.json();
}

export async function hijackSocialPainToStudioDesign(
  opportunityId: string,
  fallbackOpportunity?: Partial<SocialScoutOpportunity>
): Promise<{
  ok: boolean;
  opportunity?: SocialScoutOpportunity;
  studioSavedId?: string;
  visualUrl?: string;
  modelUsed?: string;
  error?: string;
}> {
  const existing = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []).filter((x) =>
    isAuthenticIndividualUrl(x?.postUrl)
  );
  let target = existing.find((x) => x.id === opportunityId);
  if (!target && fallbackOpportunity && (fallbackOpportunity.brandId || fallbackOpportunity.painDiagnosis)) {
    target = {
      id: opportunityId,
      brandId: String(fallbackOpportunity.brandId || "t2_digital_os"),
      brandName: String(fallbackOpportunity.brandName || "T2OS | تي تو أو إس — منصة الحلول الرقمية لتطوير الأعمال"),
      platform: (fallbackOpportunity.platform as SocialPlatformKey) || "facebook",
      postUrl: String(fallbackOpportunity.postUrl || "https://t2os.app"),
      postTitle: String(fallbackOpportunity.postTitle || "فرصة سوشيال حية"),
      snippet: String(fallbackOpportunity.snippet || ""),
      authorOrSource: String(fallbackOpportunity.authorOrSource || "FACEBOOK"),
      needScore: Number(fallbackOpportunity.needScore || 90),
      readinessLabel: String(fallbackOpportunity.readinessLabel || "🔥 جاهز للتنفيذ فوراً"),
      intentCategory: (fallbackOpportunity.intentCategory as SocialIntentCategory) || "asking_price",
      intentLabelAr: String(fallbackOpportunity.intentLabelAr || "💰 عميل يسأل عن سعر وتكلفة"),
      painDiagnosis: String(fallbackOpportunity.painDiagnosis || fallbackOpportunity.postTitle || "احتياج مباشر للخدمة"),
      suggestedReply: String(fallbackOpportunity.suggestedReply || ""),
      directOfferMessage: String(fallbackOpportunity.directOfferMessage || ""),
      hijackPostHook: String(
        fallbackOpportunity.hijackPostHook || fallbackOpportunity.painDiagnosis || "الحل المتكامل بالذكاء الاصطناعي"
      ),
      hijackVisualPrompt: String(fallbackOpportunity.hijackVisualPrompt || ""),
      discoveryEngine: "google_real_chrome_crawlee",
      matchedQuery: String(fallbackOpportunity.matchedQuery || ""),
      scannedAt: new Date().toISOString(),
    };
    existing.unshift(target);
  }
  if (!target) {
    return { ok: false, error: "لم يتم العثور على فرصة السوشيال المطلوبة" };
  }

  const ctx = await resolveBrandFlowContext(target.brandId);
  const clinicId = ctx.titoStudioClinicId || target.brandId;
  const execRes: any = await titoStudioApi.executeRemoteAction("content.generate_design", clinicId, {
    topic: `${target.painDiagnosis} — ${target.hijackPostHook}`,
    hook: target.hijackPostHook,
    visualPrompt: target.hijackVisualPrompt,
    saveToCalendar: true,
    sendToShowroom: true,
    platforms: ["facebook", "instagram"],
  });

  const payload = execRes?.result || execRes?.data || execRes || {};
  const visualUrl = String(payload?.visualUrl || "");
  const savedId = String(payload?.savedId || "");
  const modelUsed = String(payload?.modelUsed || "");

  if (visualUrl || savedId) {
    target.hijackedContentId = savedId;
    target.hijackedVisualUrl = visualUrl;
    savePersistentJson(SOCIAL_SCOUT_DOC_KEY, SOCIAL_SCOUT_FILE, existing);
  }

  return {
    ok: Boolean(visualUrl || savedId),
    opportunity: target,
    studioSavedId: savedId,
    visualUrl,
    modelUsed,
  };
}

export interface BrandAutoOutreachSettings {
  enabled: boolean;
  maxDailyMessages: number; // Hard-capped at 15/day for anti-ban safety
  minDelaySec: number;
  maxDelaySec: number;
  channels: Array<"whatsapp" | "email">;
  updatedAt?: string;
}

export interface SocialScoutAutoOutreachConfig {
  globalEnabled: boolean;
  brands: Record<string, BrandAutoOutreachSettings>;
  updatedAt?: string;
}

const AUTO_OUTREACH_CFG_DOC = "social_scout_auto_outreach_config_v1";
const AUTO_OUTREACH_CFG_FILE = "social_scout_auto_outreach_config_v1.json";

export function getSocialScoutAutoOutreachConfig(): SocialScoutAutoOutreachConfig {
  const cfg = readPersistentJson<SocialScoutAutoOutreachConfig>(AUTO_OUTREACH_CFG_FILE, {
    globalEnabled: false,
    brands: {},
  });
  return {
    globalEnabled: Boolean(cfg?.globalEnabled),
    brands: cfg?.brands && typeof cfg.brands === "object" ? cfg.brands : {},
    updatedAt: cfg?.updatedAt,
  };
}

export function updateSocialScoutAutoOutreachConfig(patch: {
  globalEnabled?: boolean;
  brandId?: string;
  brandSettings?: Partial<BrandAutoOutreachSettings>;
}): SocialScoutAutoOutreachConfig {
  const current = getSocialScoutAutoOutreachConfig();
  if (typeof patch.globalEnabled === "boolean") {
    current.globalEnabled = patch.globalEnabled;
  }
  if (patch.brandId && patch.brandSettings) {
    const bid = String(patch.brandId).trim();
    const prev = current.brands[bid] || {
      enabled: false,
      maxDailyMessages: 10,
      minDelaySec: 180,
      maxDelaySec: 420,
      channels: ["whatsapp", "email"],
    };
    const nextMax = Math.min(Math.max(Number(patch.brandSettings.maxDailyMessages ?? prev.maxDailyMessages) || 10, 1), 15);
    const nextMinDelay = Math.min(Math.max(Number(patch.brandSettings.minDelaySec ?? prev.minDelaySec) || 180, 60), 1800);
    const nextMaxDelay = Math.min(Math.max(Number(patch.brandSettings.maxDelaySec ?? prev.maxDelaySec) || 420, nextMinDelay), 3600);
    const rawChannels = Array.isArray(patch.brandSettings.channels) ? patch.brandSettings.channels : prev.channels;
    const validChannels = rawChannels.filter((c): c is "whatsapp" | "email" => c === "whatsapp" || c === "email");
    current.brands[bid] = {
      enabled: typeof patch.brandSettings.enabled === "boolean" ? patch.brandSettings.enabled : prev.enabled,
      maxDailyMessages: nextMax,
      minDelaySec: nextMinDelay,
      maxDelaySec: nextMaxDelay,
      channels: validChannels.length > 0 ? validChannels : ["whatsapp", "email"],
      updatedAt: new Date().toISOString(),
    };
  }
  current.updatedAt = new Date().toISOString();
  savePersistentJson(AUTO_OUTREACH_CFG_DOC, AUTO_OUTREACH_CFG_FILE, current);
  return current;
}

export async function runSafeAutoOutreachForBrand(
  brandId: string,
  maxPerTick = 2
): Promise<{
  ok: boolean;
  brandId: string;
  attempted: number;
  delivered: number;
  skippedDuplicates: number;
  dailySentCount: number;
  dailyLimit: number;
  reason: string;
}> {
  const cfg = getSocialScoutAutoOutreachConfig();
  const bid = String(brandId || "").trim();
  const bCfg = cfg.brands[bid] || cfg.brands[bid.toLowerCase()];
  if (!cfg.globalEnabled || !bCfg?.enabled) {
    return {
      ok: true,
      brandId: bid,
      attempted: 0,
      delivered: 0,
      skippedDuplicates: 0,
      dailySentCount: 0,
      dailyLimit: bCfg?.maxDailyMessages || 10,
      reason: "disabled",
    };
  }

  const dailyLimit = Math.min(Math.max(Number(bCfg.maxDailyMessages || 10), 1), Math.min(15, MAX_DAILY_BRAND_WHATSAPP_OFFERS));
  const todayKey = new Date().toISOString().slice(0, 10);
  const quotaMap = readPersistentJson<Record<string, { date: string; count: number; recipients?: string[] }>>(
    SCOUT_OUTREACH_QUOTA_FILE,
    {}
  );
  const qEntry = quotaMap[bid]?.date === todayKey ? quotaMap[bid] : { date: todayKey, count: 0, recipients: [] };
  if (qEntry.count >= dailyLimit) {
    return {
      ok: true,
      brandId: bid,
      attempted: 0,
      delivered: 0,
      skippedDuplicates: 0,
      dailySentCount: qEntry.count,
      dailyLimit,
      reason: "daily_limit_reached",
    };
  }

  const opps = await listSocialScoutOpportunities(bid);
  const sentRecipients = new Set<string>(Array.isArray(qEntry.recipients) ? qEntry.recipients : []);
  for (const op of opps) {
    if (op.outreachStatus === "sent_whatsapp" || op.outreachStatus === "sent_email") {
      if (op.detectedPhone) sentRecipients.add(op.detectedPhone.replace(/\D/g, "").slice(-10));
      if (op.detectedEmail) sentRecipients.add(op.detectedEmail.toLowerCase().trim());
    }
  }

  const allowWa = bCfg.channels.includes("whatsapp");
  const allowEmail = bCfg.channels.includes("email");
  const remaining = Math.min(dailyLimit - qEntry.count, Math.max(1, maxPerTick));

  let attempted = 0;
  let delivered = 0;
  let skippedDuplicates = 0;

  for (const op of opps) {
    if (attempted >= remaining) break;
    if (op.outreachStatus === "sent_whatsapp" || op.outreachStatus === "sent_email") continue;

    const phoneNorm = String(op.detectedPhone || "").replace(/\D/g, "").slice(-10);
    const emailNorm = String(op.detectedEmail || "").toLowerCase().trim();
    let chosenChannel: "whatsapp" | "email" | null = null;
    let recipientKey = "";

    if (allowWa && phoneNorm.length >= 10) {
      chosenChannel = "whatsapp";
      recipientKey = phoneNorm;
    } else if (allowEmail && emailNorm.includes("@")) {
      chosenChannel = "email";
      recipientKey = emailNorm;
    }
    if (!chosenChannel || !recipientKey) continue;
    if (sentRecipients.has(recipientKey)) {
      skippedDuplicates++;
      continue;
    }

    if (attempted > 0) {
      const waitMs = Math.min(Math.max(Number(bCfg.minDelaySec || 180) * 1000, 1500), 15000);
      await new Promise((r) => setTimeout(r, waitMs));
    }

    attempted++;
    const res = await sendDirectOfferToScoutTarget({
      opportunityId: op.id,
      brandId: bid,
      channel: chosenChannel,
      recipient: chosenChannel === "whatsapp" ? op.detectedPhone : op.detectedEmail,
      message: op.directOfferMessage,
    });
    sentRecipients.add(recipientKey);
    if (res.delivered) {
      delivered++;
      qEntry.count++;
    }
    qEntry.recipients = Array.from(sentRecipients).slice(-500);
    quotaMap[bid] = qEntry;
    savePersistentJson("social_scout_outreach_quota_v1", SCOUT_OUTREACH_QUOTA_FILE, quotaMap);
  }

  return {
    ok: true,
    brandId: bid,
    attempted,
    delivered,
    skippedDuplicates,
    dailySentCount: qEntry.count,
    dailyLimit,
    reason: attempted > 0 ? "executed" : "no_eligible_pending_leads",
  };
}
