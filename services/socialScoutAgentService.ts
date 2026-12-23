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
  discoveryEngine: "crawlee_playwright" | "public_serp_http";
  matchedQuery: string;
  hijackedContentId?: string;
  hijackedVisualUrl?: string;
  scannedAt: string;
}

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
      /site:/i.test(kw)
        ? kw
        : `(site:facebook.com OR site:instagram.com OR site:linkedin.com OR site:tiktok.com OR site:reddit.com) ${kw}`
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
      `site:facebook.com ("بكام متجر الكتروني" OR "عايز اعمل متجر" OR "سعر تصميم موقع")`,
      `site:facebook.com ("محتاج شات بوت" OR "بوت واتساب" OR "الرد التلقائي على الرسائل")`,
      `site:facebook.com ("سيستم عيادة" OR "برنامج ادارة عيادة" OR "تطبيق حجز")`,
      `site:linkedin.com ("متجر إلكتروني" OR "أتمتة المبيعات" OR "شات بوت واتساب") مصر OR السعودية`,
      `site:reddit.com ("شركة تسويق" OR "متجر الكتروني" OR "شات بوت") مصر`,
    ];
  }

  if (/أسنان|اسنان|dental|teeth|عياد|طب/.test(ind)) {
    return [
      `site:facebook.com ("دكتور اسنان كويس" OR "ترشيح عيادة اسنان") ${city}`,
      `site:facebook.com ("بكام زراعة الاسنان" OR "سعر تقويم الاسنان" OR "بكام ابتسامة هوليوود")`,
      `site:facebook.com ("وجع ضرس" OR "افضل عيادة اسنان") ${city}`,
      `site:instagram.com ("عيادة اسنان" "بكام") ${city}`,
    ];
  }

  if (/سيار|تأجير|ايجار|ليموزين|car/.test(ind)) {
    return [
      `site:facebook.com ("تاجير سيارة بدون سائق" OR "مكتب ايجار سيارات") ${city}`,
      `site:facebook.com ("بكام ايجار عربية" OR "عايز أأجر عربية") ${city}`,
      `site:tiktok.com ("ايجار سيارات" "بكام") ${city}`,
    ];
  }

  if (/عقار|شقة|فيلا|كمبوند|real estate/.test(ind)) {
    return [
      `site:facebook.com ("مطلوب شقة" OR "ترشيح كمبوند" OR "تقسيط شقة") ${city}`,
      `site:facebook.com ("بكام المتر" OR "استثمار عقاري مضمون") ${city}`,
      `site:linkedin.com ("استثمار عقاري" OR "عقارات التجمع")`,
    ];
  }

  if (/مطعم|كافيه|قهوة|مشويات|cafe|restaurant|food/.test(ind)) {
    return [
      `site:facebook.com ("ترشيح مطعم" OR "كافيه كويس" OR "احسن مكان اكل") ${city}`,
      `site:tiktok.com ("احسن مطعم" OR "تجربة كافيه") ${city}`,
    ];
  }

  if (/نظاف|تنظيف|صيان|clean/.test(ind)) {
    return [
      `site:facebook.com ("شركة تنظيف منازل" OR "تنظيف سجاد بالبخار" OR "بكام تنظيف الشقة") ${city}`,
      `site:facebook.com ("ترشيح شركة نظافة" OR "تعقيم شقق") ${city}`,
    ];
  }

  const shortIndustry = String(params.industry || params.brandName || "متجر").slice(0, 40);
  return [
    `site:facebook.com ("بكام" OR "ترشيح" OR "محتاج") ${shortIndustry} ${city}`,
    `site:instagram.com ${shortIndustry} ("بكام" OR "السعر")`,
    `site:tiktok.com ${shortIndustry} ${city}`,
  ];
}

interface RawDiscoveredPost {
  url: string;
  title: string;
  snippet: string;
  matchedQuery: string;
  engine: "crawlee_playwright" | "public_serp_http";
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

  for (const q of queries.slice(0, 4)) {
    try {
      const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
      const resp = await fetch(ddgUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          "Accept-Language": "ar-EG,ar;q=0.9,en-US;q=0.8",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) continue;
      const html = await resp.text();
      const blockRegex = /<div class="result__body">([\s\S]*?)<\/div>\s*<\/div>/gi;
      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(html)) !== null && results.length < 24) {
        const block = match[1] || "";
        const linkMatch = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
        const snipMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/i);
        if (!linkMatch) continue;
        const cleanUrl = decodeDuckRedirect(linkMatch[1]);
        if (!/^https?:\/\//i.test(cleanUrl) || cleanUrl.includes("duckduckgo.com")) continue;
        const key = cleanUrl.split("?")[0].toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const strip = (s: string) =>
          s
            .replace(/<[^>]+>/g, " ")
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, "&")
            .replace(/&#x27;/g, "'")
            .replace(/\s+/g, " ")
            .trim();
        results.push({
          url: cleanUrl,
          title: strip(linkMatch[2] || "").slice(0, 180),
          snippet: strip(snipMatch?.[1] || "").slice(0, 380),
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

  // 1. Primary Discovery: Crawlee + Playwright inside Virtual Computer -> HTTP Public SERP fallback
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
  savePersistentJson(SOCIAL_SCOUT_FILE, merged);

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
export async function hijackSocialPainToStudioDesign(opportunityId: string): Promise<{
  ok: boolean;
  opportunity?: SocialScoutOpportunity;
  studioSavedId?: string;
  visualUrl?: string;
  error?: string;
}> {
  const existing = readPersistentJson<SocialScoutOpportunity[]>(SOCIAL_SCOUT_FILE, []);
  const list = Array.isArray(existing) ? existing : [];
  const target = list.find((x) => x.id === opportunityId);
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
    savePersistentJson(SOCIAL_SCOUT_FILE, list);
  }

  return {
    ok: Boolean(visualUrl || savedId),
    opportunity: target,
    studioSavedId: savedId,
    visualUrl,
  };
}
