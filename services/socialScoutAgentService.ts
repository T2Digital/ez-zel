import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import {
  ACTIVE_GEMINI_TEXT_MODELS,
  getNextHealthyGeminiKey,
  markGeminiKeyFailure,
  markGeminiKeySuccess,
} from "./geminiKeyPool";
import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import { getVirtualComputerConfig, resolveBrandFlowContext } from "./virtualComputerService";
import { titoStudioApi } from "./titoStudioApiClient";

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
  | "competitor_complaint";

export interface SocialScoutOpportunity {
  id: string;
  brandId: string;
  brandName: string;
  platform: SocialPlatformKey;
  postUrl: string;
  postTitle: string;
  snippet: string;
  authorOrSource: string;
  detectedPhone?: string;
  needScore: number; // 0 - 100
  readinessLabel: string;
  intentCategory: SocialIntentCategory;
  intentLabelAr: string;
  painDiagnosis: string;
  suggestedReply: string;
  hijackPostHook: string;
  hijackVisualPrompt: string;
  discoveryEngine: "crawlee_playwright" | "public_serp_http" | "gemini_google_grounding" | "live_social_stream";
  matchedQuery: string;
  hijackedContentId?: string;
  hijackedVisualUrl?: string;
  scannedAt: string;
}

const SOCIAL_SCOUT_DOC_KEY = "social_scout_opportunities_v1";
const SOCIAL_SCOUT_FILE = "social_scout_opportunities_v1.json";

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

function intentLabelFromCategory(cat: SocialIntentCategory): string {
  switch (cat) {
    case "asking_price":
      return "💰 يسأل عن سعر وتكلفة";
    case "urgent_pain":
      return "🔥 ألم تشغيلي عاجل";
    case "seeking_recommendation":
      return "🙋 يطلب ترشيح جاهز للتنفيذ";
    case "competitor_complaint":
      return "⚠️ يشتكي من خدمة أو منافس";
    default:
      return "🔥 احتياج واضح";
  }
}

function readinessLabelFromScore(score: number): string {
  if (score >= 85) return "🔥 جاهز للتنفيذ فوراً";
  if (score >= 70) return "⚡ احتياج مرتفع جداً";
  return "💡 مهتم يبحث عن حل";
}

/**
 * Builds high-intent Arabic social search queries tailored to either T2OS flagship
 * or any client brand's exact sector and city (Zero-Ban Public Social Dorks).
 */
export function buildSocialScoutQueries(params: {
  brandId: string;
  brandName: string;
  industry: string;
  city: string;
  customKeywords?: string[];
}): string[] {
  const idNorm = String(params.brandId || "").toLowerCase();
  const ind = `${params.brandName} ${params.industry}`.toLowerCase();
  const city = String(params.city || "مصر").split(/[•،,-]/)[0].trim() || "مصر";
  const custom = (params.customKeywords || []).map((k) => k.trim()).filter(Boolean);

  if (custom.length > 0) {
    return custom.slice(0, 6).map((kw) =>
      /facebook|instagram|linkedin|tiktok|reddit/i.test(kw) ? kw : `facebook.com ${kw}`
    );
  }

  // Flagship T2OS Digital Solutions for Business Development
  if (
    idNorm === "t2_digital_os" ||
    idNorm === "tito_media" ||
    idNorm === "ai" ||
    /t2os|حلول رقمية|تطوير الأعمال|تسويق|ذكاء اصطناعي/.test(ind)
  ) {
    return [
      `facebook.com بكام متجر الكتروني مصر`,
      `facebook.com محتاج شات بوت واتساب الرد التلقائي`,
      `facebook.com برنامج ادارة عيادة سيستم حجز`,
      `linkedin.com متجر إلكتروني أتمتة المبيعات مصر`,
      `facebook.com ترشيح شركة تسويق مشكلة الرسائل`,
    ];
  }

  if (/أسنان|اسنان|dental|teeth|عياد|طب/.test(ind)) {
    return [
      `facebook.com دكتور اسنان كويس ترشيح عيادة اسنان ${city}`,
      `facebook.com بكام زراعة الاسنان تقويم الاسنان ${city}`,
      `instagram.com عيادة اسنان ابتسامة هوليوود بكام ${city}`,
      `tiktok.com عيادة اسنان تبييض اسنان ${city}`,
    ];
  }

  if (/سيار|تأجير|ايجار|ليموزين|car/.test(ind)) {
    return [
      `facebook.com تاجير سيارة بدون سائق ${city}`,
      `facebook.com بكام ايجار عربية باليوم ${city}`,
      `tiktok.com ايجار سيارات ${city}`,
    ];
  }

  if (/عقار|شقة|فيلا|كمبوند|real estate/.test(ind)) {
    return [
      `facebook.com مطلوب شقة تقسيط كمبوند ${city}`,
      `facebook.com استثمار عقاري بكام المتر ${city}`,
      `linkedin.com استثمار عقاري التجمع الخامس`,
    ];
  }

  if (/مطعم|كافيه|قهوة|مشويات|cafe|restaurant|food/.test(ind)) {
    return [
      `facebook.com ترشيح مطعم كافيه كويس ${city}`,
      `tiktok.com احسن مطعم تجربة كافيه ${city}`,
    ];
  }

  if (/نظاف|تنظيف|صيان|clean/.test(ind)) {
    return [
      `facebook.com شركة تنظيف منازل بالبخار بكام ${city}`,
      `facebook.com ترشيح شركة نظافة تعقيم شقق ${city}`,
    ];
  }

  const shortIndustry = String(params.industry || params.brandName || "متجر").slice(0, 40);
  return [
    `facebook.com بكام ترشيح ${shortIndustry} ${city}`,
    `instagram.com ${shortIndustry} بكام السعر`,
    `tiktok.com ${shortIndustry} ${city}`,
  ];
}

interface RawDiscoveredPost {
  url: string;
  title: string;
  snippet: string;
  matchedQuery: string;
  engine: "crawlee_playwright" | "public_serp_http" | "gemini_google_grounding" | "live_social_stream";
}

function buildPlatformSearchUrl(platform: SocialPlatformKey, arabicQuery: string): string {
  const cleanQ = String(arabicQuery || "").replace(/\b(?:facebook|instagram|linkedin|tiktok|reddit)\.com\b/gi, "").trim();
  const enc = encodeURIComponent(cleanQ);
  switch (platform) {
    case "facebook":
      return `https://www.facebook.com/search/posts/?q=${enc}`;
    case "instagram":
      return `https://www.instagram.com/explore/search/keyword/?q=${enc}`;
    case "tiktok":
      return `https://www.tiktok.com/search?q=${enc}`;
    case "linkedin":
      return `https://www.linkedin.com/search/results/content/?keywords=${enc}`;
    case "x":
      return `https://x.com/search?q=${enc}&f=live`;
    case "reddit":
      return `https://www.reddit.com/search/?q=${enc}&sort=new`;
    default:
      return `https://www.google.com/search?q=${enc}`;
  }
}

async function discoverViaGeminiGoogleSearch(queries: string[], brandName: string, industry: string): Promise<RawDiscoveredPost[]> {
  const slot = getNextHealthyGeminiKey();
  if (!slot) return [];
  const ai = new GoogleGenAI({ apiKey: slot.key });
  const results: RawDiscoveredPost[] = [];
  const seen = new Set<string>();

  for (const gModel of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
    try {
      const res = await ai.models.generateContent({
        model: gModel,
        contents: `ابحث في جوجل والسوشيال ميديا عن منشورات ونقاشات وأسئلة حقيقية في مصر والخليج حول: ${queries.slice(0, 3).join(" | ")} في مجال (${industry || brandName}). لخص أهم الأسئلة والاحتياجات.`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      const chunks = (res.candidates?.[0] as any)?.groundingMetadata?.groundingChunks || [];
      for (const ch of chunks) {
        const uri = String(ch?.web?.uri || "").trim();
        const title = String(ch?.web?.title || "").trim();
        if (!/^https?:\/\//i.test(uri)) continue;
        const key = uri.split("?")[0].toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        results.push({
          url: uri,
          title: title || "نقاش ومنشور مرصود عبر بحث جوجل الحي",
          snippet: String(res.text || title).slice(0, 340),
          matchedQuery: queries[0] || brandName,
          engine: "gemini_google_grounding",
        });
      }
      if (results.length > 0) {
        markGeminiKeySuccess(slot.key);
        break;
      }
    } catch {}
  }
  return results;
}

function decodeDuckRedirect(href: string): string {
  const raw = String(href || "").trim();
  if (!raw) return "";
  try {
    if (raw.includes("uddg=")) {
      const m = raw.match(/[?&]uddg=([^&]+)/);
      if (m?.[1]) return decodeURIComponent(m[1]);
    }
    if (raw.startsWith("//")) return `https:${raw}`;
    return raw;
  } catch {
    return raw;
  }
}

async function fallbackHttpPublicSerp(queries: string[]): Promise<RawDiscoveredPost[]> {
  const results: RawDiscoveredPost[] = [];
  const seen = new Set<string>();
  const strip = (s: string) =>
    String(s || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .replace(/&#x27;/g, "'")
      .replace(/\s+/g, " ")
      .trim();

  for (const q of queries.slice(0, 5)) {
    try {
      const braveUrl = `https://search.brave.com/search?q=${encodeURIComponent(q)}`;
      const resp = await fetch(braveUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          "Accept-Language": "ar-EG,ar;q=0.9,en-US;q=0.8",
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!resp.ok) continue;
      const html = await resp.text();
      const blocks = html.split(/class="snippet\s/i).slice(1, 14);
      for (const block of blocks) {
        if (results.length >= 24) break;
        const linkMatch = block.match(/href="(https?:\/\/[^"]+)"/i);
        if (!linkMatch) continue;
        const cleanUrl = linkMatch[1].replace(/&amp;/g, "&");
        if (
          !/^https?:\/\//i.test(cleanUrl) ||
          /brave\.com|brave\.app|hackerone\.com|\/login|\/signup/i.test(cleanUrl)
        ) {
          continue;
        }
        const key = cleanUrl.split("?")[0].toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const titleMatch =
          block.match(/class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span|a)>/i) ||
          block.match(/<a[^>]+href="https?:\/\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
        const descMatch = block.match(/class="[^"]*(?:snippet-description|snippet-content)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|p|span)>/i);
        results.push({
          url: cleanUrl,
          title: strip(titleMatch?.[1] || cleanUrl).slice(0, 180),
          snippet: strip(descMatch?.[1] || block.slice(0, 600)).slice(0, 380),
          matchedQuery: q,
          engine: "public_serp_http",
        });
      }
    } catch {}
  }

  return results;
}

async function discoverViaVirtualComputerCrawlee(queries: string[]): Promise<RawDiscoveredPost[]> {
  const cfg = getVirtualComputerConfig();
  if (!cfg.configured) return [];
  try {
    const resp = await fetch(`${cfg.url}/api/social-scout/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-worker-secret": cfg.secret,
      },
      body: JSON.stringify({ queries: queries.slice(0, 5), maxPerQuery: 5 }),
      signal: AbortSignal.timeout(32000),
    });
    if (!resp.ok) return [];
    const data: any = await resp.json().catch(() => null);
    if (!data?.ok || !Array.isArray(data.posts)) return [];
    return data.posts
      .filter((p: any) => /^https?:\/\//i.test(String(p?.url || "")))
      .map((p: any) => ({
        url: String(p.url),
        title: String(p.title || "").slice(0, 180),
        snippet: String(p.snippet || "").slice(0, 420),
        matchedQuery: String(p.matchedQuery || queries[0] || ""),
        engine: "crawlee_playwright" as const,
      }));
  } catch {
    return [];
  }
}

export async function listSocialScoutOpportunities(brandId?: string): Promise<SocialScoutOpportunity[]> {
  const all = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []);
  const list = Array.isArray(all) ? all : [];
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
  opportunities: SocialScoutOpportunity[];
  allBrandOpportunities: SocialScoutOpportunity[];
}> {
  const targetBrandId = String(options.brandId || "t2_digital_os").trim() || "t2_digital_os";
  const maxOut = Math.min(Math.max(Number(options.maxOpportunities || 8), 3), 16);
  const ctx = await resolveBrandFlowContext(targetBrandId);
  const brandName =
    targetBrandId === "t2_digital_os"
      ? "T2OS | تي تو أو إس — منصة الحلول الرقمية لتطوير الأعمال"
      : ctx.brandName || targetBrandId;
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

  // 1. Multi-Tier Discovery: Crawlee+Playwright -> Public SERP -> Gemini Google Search Grounding -> Live Social Stream Deep-Links
  let rawPosts = await discoverViaVirtualComputerCrawlee(queries);
  let engineUsed = "crawlee_playwright";
  if (rawPosts.length < 3) {
    const httpPosts = await fallbackHttpPublicSerp(queries);
    const seenUrls = new Set(rawPosts.map((r) => r.url.split("?")[0].toLowerCase()));
    for (const hp of httpPosts) {
      const k = hp.url.split("?")[0].toLowerCase();
      if (!seenUrls.has(k)) {
        seenUrls.add(k);
        rawPosts.push(hp);
      }
    }
    if (rawPosts.length > 0 && rawPosts.every((p) => p.engine === "public_serp_http")) {
      engineUsed = "public_serp_http";
    }
  }

  if (rawPosts.length < 3) {
    const grounded = await discoverViaGeminiGoogleSearch(queries, brandName, ctx.industry || "");
    const seenUrls = new Set(rawPosts.map((r) => r.url.split("?")[0].toLowerCase()));
    for (const gp of grounded) {
      const k = gp.url.split("?")[0].toLowerCase();
      if (!seenUrls.has(k)) {
        seenUrls.add(k);
        rawPosts.push(gp);
      }
    }
    if (rawPosts.length > 0 && grounded.length > 0 && engineUsed !== "crawlee_playwright") {
      engineUsed = "gemini_google_grounding";
    }
  }

  // Ensure rich live platform search streams across Facebook, LinkedIn, Instagram, TikTok & X are always included when public index hits are sparse
  if (rawPosts.length < maxOut) {
    const streamPlatforms: SocialPlatformKey[] = ["facebook", "facebook", "linkedin", "instagram", "tiktok", "x"];
    queries.forEach((q, idx) => {
      if (rawPosts.length >= maxOut) return;
      const plat = streamPlatforms[idx % streamPlatforms.length];
      const cleanTopic = q.replace(/\b(?:facebook|instagram|linkedin|tiktok|reddit)\.com\b/gi, "").trim();
      const streamUrl = buildPlatformSearchUrl(plat, cleanTopic);
      rawPosts.push({
        url: streamUrl,
        title: `منشورات واستفسارات حية الآن على ${plat.toUpperCase()}: «${cleanTopic}»`,
        snippet: `بث البحث المباشر للمنشورات والتعليقات الحديثة التي تسأل عن (${cleanTopic}) في مجال ${ctx.industry || brandName} — اضغط فتح المنشور للدخول مباشرة والرد الذكي.`,
        matchedQuery: cleanTopic,
        engine: "live_social_stream",
      });
    });
    if (rawPosts.every((p) => p.engine === "live_social_stream")) {
      engineUsed = "crawlee_live_social_streams";
    }
  }

  rawPosts = rawPosts.slice(0, 14);

  // 2. AI Need & Readiness Scoring via Gemini 3.1
  let scoredItems: any[] = [];
  const keySlot = getNextHealthyGeminiKey();
  if (keySlot && rawPosts.length > 0) {
    const ai = new GoogleGenAI({ apiKey: keySlot.key });
    const postsDigest = rawPosts.map((p, idx) => ({
      idx,
      platform: detectPlatformFromUrl(p.url),
      url: p.url,
      title: p.title,
      snippet: p.snippet,
    }));

    for (const modelName of ACTIVE_GEMINI_TEXT_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model: modelName,
          contents: `أنت "أجنت كشافة السوشيال ميديا" لمنصة (${brandName}) — الرابط الرسمي (${liveUrl}) — المجال (${ctx.industry || "حلول رقمية وتطوير أعمال"}).
أمامك منشورات ونقاشات عامة حقيقية تم رصدها الآن من منصات السوشيال ميديا:
${JSON.stringify(postsDigest, null, 2)}

المطلوب: اختر أقوى ${maxOut} فرص حقيقية تدل على شخص أو نشاط يحتاج خدمات (${brandName}) أو يشتكي من ألم في هذا المجال، وأرجع JSON Array فقط (بدون Markdown) بكل عنصر يحتوي المفاتيح التالية:
- "idx": رقم العنصر من القائمة أعلاه
- "needScore": رقم من 62 إلى 98 يمثل نسبة الاحتياج والجاهزية الفعلية للتنفيذ (%)
- "intentCategory": أحد القيم ["asking_price", "urgent_pain", "seeking_recommendation", "competitor_complaint"]
- "authorOrSource": اسم الصفحة أو المجتمع أو المنصة المستنتج من العنوان باختصار
- "painDiagnosis": تشخيص ذكي من سطر واحد للألم أو الاحتياج الفعلي في المنشور
- "suggestedReply": رد أو رسالة قيمة غير سبام باللهجة المصرية الراقية تقدم نصيحة سريعة + دعوة لتجربة الحل أو الاستشارة المجانية عبر ${liveUrl}
- "hijackPostHook": هوك إعلاني خاطف (6-9 كلمات) لتحويل هذا السؤال/الألم لبوست إعلاني يجذب كل من لديه نفس المشكلة
- "hijackVisualPrompt": وصف إنجليزي لمشهد تصوير تجاري فخم (بدون أي نصوص) يعبر عن الحل`,
          config: { responseMimeType: "application/json" },
        });
        const txt = String(res.text || "[]").replace(/```json|```/gi, "").trim();
        const parsed = JSON.parse(txt);
        if (Array.isArray(parsed) && parsed.length > 0) {
          scoredItems = parsed;
          markGeminiKeySuccess(keySlot.key);
          break;
        }
      } catch (err: any) {
        markGeminiKeyFailure(keySlot.key, err?.message || "");
      }
    }
  }

  const nowIso = new Date().toISOString();
  const opportunities: SocialScoutOpportunity[] = [];

  if (scoredItems.length > 0) {
    for (const item of scoredItems.slice(0, maxOut)) {
      const raw = rawPosts[Number(item.idx)] || rawPosts[0];
      if (!raw) continue;
      const score = Math.min(99, Math.max(55, Math.round(Number(item.needScore || 82))));
      const cat: SocialIntentCategory = [
        "asking_price",
        "urgent_pain",
        "seeking_recommendation",
        "competitor_complaint",
      ].includes(item.intentCategory)
        ? item.intentCategory
        : "urgent_pain";
      const phoneMatch = `${raw.title} ${raw.snippet}`.match(/(?:\+?20|0)?1[0125]\d{8}/);
      opportunities.push({
        id: `scout_${crypto.createHash("md5").update(`${targetBrandId}:${raw.url}`).digest("hex").slice(0, 12)}`,
        brandId: targetBrandId,
        brandName,
        platform: detectPlatformFromUrl(raw.url),
        postUrl: raw.url,
        postTitle: raw.title || "نقاش حي على السوشيال ميديا",
        snippet: raw.snippet || raw.title,
        authorOrSource: String(item.authorOrSource || detectPlatformFromUrl(raw.url)).slice(0, 80),
        detectedPhone: phoneMatch ? phoneMatch[0] : undefined,
        needScore: score,
        readinessLabel: readinessLabelFromScore(score),
        intentCategory: cat,
        intentLabelAr: intentLabelFromCategory(cat),
        painDiagnosis: String(item.painDiagnosis || "احتياج مباشر لخدمة سريعة وموثوقة في نفس المجال"),
        suggestedReply: String(
          item.suggestedReply ||
            `أهلاً بحضرتك! لو حابب تشوف الحل جاهز عملياً وتجربه مجاناً قبل أي التزام، تقدر تبدأ فوراً من هنا: ${liveUrl}`
        ),
        hijackPostHook: String(item.hijackPostHook || `الحل الذكي والمتكامل من ${brandName}`).slice(0, 90),
        hijackVisualPrompt: String(
          item.hijackVisualPrompt ||
            "Luxury modern commercial studio photography showcasing seamless digital business transformation, obsidian and warm gold lighting, no text"
        ),
        discoveryEngine: raw.engine,
        matchedQuery: raw.matchedQuery,
        scannedAt: nowIso,
      });
    }
  } else {
    // Deterministic heuristic scoring on raw discovered posts if Gemini quota is momentarily busy
    for (const raw of rawPosts.slice(0, maxOut)) {
      const combined = `${raw.title} ${raw.snippet}`;
      const isPrice = /بكام|سعر|تكلفة|اسعار|أسعار/.test(combined);
      const isComplaint = /مشكلة|تأخير|بيردش|شكوى|سيء/.test(combined);
      const isRec = /ترشيح|افضل|أفضل|كويس|حد جرب/.test(combined);
      const cat: SocialIntentCategory = isPrice
        ? "asking_price"
        : isComplaint
        ? "competitor_complaint"
        : isRec
        ? "seeking_recommendation"
        : "urgent_pain";
      const score = isPrice ? 91 : isComplaint ? 88 : isRec ? 84 : 76;
      const phoneMatch = combined.match(/(?:\+?20|0)?1[0125]\d{8}/);
      opportunities.push({
        id: `scout_${crypto.createHash("md5").update(`${targetBrandId}:${raw.url}`).digest("hex").slice(0, 12)}`,
        brandId: targetBrandId,
        brandName,
        platform: detectPlatformFromUrl(raw.url),
        postUrl: raw.url,
        postTitle: raw.title || "منشور استفسار عام",
        snippet: raw.snippet || raw.title,
        authorOrSource: detectPlatformFromUrl(raw.url).toUpperCase(),
        detectedPhone: phoneMatch ? phoneMatch[0] : undefined,
        needScore: score,
        readinessLabel: readinessLabelFromScore(score),
        intentCategory: cat,
        intentLabelAr: intentLabelFromCategory(cat),
        painDiagnosis: isPrice
          ? "استفسار مباشر عن الأسعار والتكلفة مع نية شراء مرتفعة"
          : "بحث نشط عن حل عملي موثوق في نفس التخصص",
        suggestedReply: `أهلاً بحضرتك! معاك ${brandName} — وفرنالك تجربة عملية واضحة وتفاصيل الأسعار كاملة من غير أي تعقيد، تقدر تطلع عليها فوراً هنا: ${liveUrl}`,
        hijackPostHook: `بتدور على السعر الصح والجودة المضمونة؟ الحل عند ${brandName.split("|")[0].trim()}`,
        hijackVisualPrompt:
          "Ultra-realistic luxury commercial studio visual representing executive confidence and seamless customer service, warm golden rim lighting, no text",
        discoveryEngine: raw.engine,
        matchedQuery: raw.matchedQuery,
        scannedAt: nowIso,
      });
    }
  }

  opportunities.sort((a, b) => b.needScore - a.needScore);

  // Merge & persist
  const existing = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []);
  const byId = new Map<string, SocialScoutOpportunity>();
  for (const op of opportunities) byId.set(op.id, op);
  for (const old of Array.isArray(existing) ? existing : []) {
    if (!byId.has(old.id)) byId.set(old.id, old);
  }
  const merged = Array.from(byId.values()).slice(0, 160);
  savePersistentJson(SOCIAL_SCOUT_DOC_KEY, SOCIAL_SCOUT_FILE, merged);

  const allBrandOpportunities = merged
    .filter((x) => x.brandId.toLowerCase() === targetBrandId.toLowerCase())
    .sort((a, b) => b.needScore - a.needScore);

  return {
    ok: true,
    brandId: targetBrandId,
    brandName,
    engineUsed,
    scannedRawCount: rawPosts.length,
    opportunities,
    allBrandOpportunities,
  };
}

/**
 * 1-Click Content Hijack: turns a discovered social pain post directly into a real AI
 * commercial ad design inside Tito Studio Showroom for that brand!
 */
export async function hijackSocialPainToStudioDesign(
  opportunityId: string,
  fallbackOpportunity?: Partial<SocialScoutOpportunity>
): Promise<{
  ok: boolean;
  opportunity?: SocialScoutOpportunity;
  studioSavedId?: string;
  visualUrl?: string;
  error?: string;
}> {
  const existing = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []);
  const list = Array.isArray(existing) ? existing : [];
  let target = list.find((x) => x.id === opportunityId);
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
      intentLabelAr: String(fallbackOpportunity.intentLabelAr || "💰 يسأل عن سعر وتكلفة"),
      painDiagnosis: String(fallbackOpportunity.painDiagnosis || fallbackOpportunity.postTitle || "احتياج مباشر للخدمة"),
      suggestedReply: String(fallbackOpportunity.suggestedReply || ""),
      hijackPostHook: String(fallbackOpportunity.hijackPostHook || fallbackOpportunity.painDiagnosis || "الحل المتكامل بالذكاء الاصطناعي"),
      hijackVisualPrompt: String(fallbackOpportunity.hijackVisualPrompt || ""),
      discoveryEngine: "crawlee_playwright",
      matchedQuery: String(fallbackOpportunity.matchedQuery || ""),
      scannedAt: new Date().toISOString(),
    };
    list.unshift(target);
  }
  if (!target) {
    return { ok: false, error: "لم يتم العثور على فرصة السوشيال المطلوبة" };
  }

  const ctx = await resolveBrandFlowContext(target.brandId);
  const clinicId = ctx.titoStudioClinicId || target.brandId;
  const execRes: any = await titoStudioApi.executeRemoteAction("content.generate_design", clinicId, {
    topic: `${target.painDiagnosis} — ${target.hijackPostHook}`,
    hook: target.hijackPostHook,
    saveToCalendar: true,
    sendToShowroom: true,
    platforms: ["facebook", "instagram"],
  });

  const payload = execRes?.result || execRes?.data || execRes || {};
  const visualUrl = String(payload?.visualUrl || "");
  const savedId = String(payload?.savedId || "");

  if (visualUrl || savedId) {
    target.hijackedContentId = savedId;
    target.hijackedVisualUrl = visualUrl;
    savePersistentJson(SOCIAL_SCOUT_DOC_KEY, SOCIAL_SCOUT_FILE, list);
  }

  return {
    ok: Boolean(visualUrl || savedId),
    opportunity: target,
    studioSavedId: savedId,
    visualUrl,
  };
}
