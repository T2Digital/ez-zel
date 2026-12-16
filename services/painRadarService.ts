import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import {
  ACTIVE_GEMINI_TEXT_MODELS,
  getNextHealthyGeminiKey,
  markGeminiKeyFailure,
  markGeminiKeySuccess,
} from "./geminiKeyPool";
import {
  pgGetPainRadarLead,
  pgListPainRadarLeads,
  pgUpsertPainRadarLead,
  type PgPainRadarLeadRecord,
} from "./postgresService";
import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import { inspectUrlWithVirtualComputer } from "./virtualComputerService";

export type PainRadarLead = PgPainRadarLeadRecord;

const PAIN_RADAR_FILE = "pain_radar_leads.json";

function stripHtmlSummary(html: string): string {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6000);
}

async function fetchLiveUrlSignals(url: string) {
  const cleanUrl = String(url || "").trim();
  if (!/^https?:\/\//i.test(cleanUrl)) return null;

  const vcInspect = await inspectUrlWithVirtualComputer(cleanUrl);
  if (vcInspect?.ok) {
    return {
      url: vcInspect.url || cleanUrl,
      title: vcInspect.title || cleanUrl,
      loadMs: Number(vcInspect.loadMs || 0),
      whatsappLinks: vcInspect.whatsappLinks || [],
      socialLinks: vcInspect.socialLinks || [],
      hasCartOrCheckout: Boolean(vcInspect.hasCartOrCheckout),
      horizontalOverflow: Boolean(vcInspect.horizontalOverflow),
      textSample: String(vcInspect.textSample || "").slice(0, 5000),
      via: "virtual_computer",
    };
  }

  try {
    const t0 = Date.now();
    const resp = await fetch(cleanUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; T2OS-PainRadar/1.0)" },
      signal: AbortSignal.timeout(12000),
    });
    const loadMs = Date.now() - t0;
    const html = await resp.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const whatsappMatches = [...new Set(html.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^\s"'<>]+/gi) || [])];
    const socialMatches = [
      ...new Set(
        html.match(/https?:\/\/(?:www\.)?(?:facebook\.com|instagram\.com|tiktok\.com|youtube\.com)\/[^\s"'<>]+/gi) || []
      ),
    ];
    const textSample = stripHtmlSummary(html);
    return {
      url: cleanUrl,
      status: resp.status,
      title: titleMatch ? titleMatch[1].trim() : cleanUrl,
      loadMs,
      whatsappLinks: whatsappMatches.slice(0, 4),
      socialLinks: socialMatches.slice(0, 6),
      hasCartOrCheckout: /cart|checkout|basket|سلة|إتمام الطلب|احجز/i.test(html),
      horizontalOverflow: false,
      textSample,
      via: "http_fetch",
    };
  } catch {
    return null;
  }
}

export async function listPainRadarLeads(limit = 200): Promise<PainRadarLead[]> {
  const pgList = await pgListPainRadarLeads(limit).catch(() => null);
  if (Array.isArray(pgList) && pgList.length > 0) {
    return pgList;
  }
  const local = readPersistentJson<PainRadarLead[]>(PAIN_RADAR_FILE, []);
  return Array.isArray(local) ? local.slice(0, limit) : [];
}

export async function getPainRadarLead(id: string): Promise<PainRadarLead | null> {
  const fromPg = await pgGetPainRadarLead(id).catch(() => null);
  if (fromPg) return fromPg;
  const local = readPersistentJson<PainRadarLead[]>(PAIN_RADAR_FILE, []);
  return (Array.isArray(local) ? local : []).find((x) => x.id === id) || null;
}

export async function savePainRadarLead(lead: PainRadarLead): Promise<void> {
  await pgUpsertPainRadarLead(lead).catch(() => false);
  const local = readPersistentJson<PainRadarLead[]>(PAIN_RADAR_FILE, []);
  const arr = Array.isArray(local) ? local : [];
  const next = [lead, ...arr.filter((x) => x.id !== lead.id)].slice(0, 500);
  savePersistentJson("t2_pain_radar_leads_v1", PAIN_RADAR_FILE, next);
}

export async function runPainRadarScan(input: {
  niche: string;
  location?: string;
  sources?: string[];
  targetUrls?: string[];
  maxLeads?: number;
}) {
  const niche = String(input.niche || "").trim();
  const location = String(input.location || "مصر والخليج").trim();
  const sources =
    Array.isArray(input.sources) && input.sources.length > 0
      ? input.sources
      : ["google_maps", "social_comments", "websites", "influencers"];
  const maxLeads = Math.max(2, Math.min(12, Number(input.maxLeads || 6)));
  const explicitUrls = (Array.isArray(input.targetUrls) ? input.targetUrls : [])
    .map((u) => String(u || "").trim())
    .filter((u) => /^https?:\/\//i.test(u));

  const inspectedTargets: any[] = [];
  for (const url of explicitUrls.slice(0, 5)) {
    const sig = await fetchLiveUrlSignals(url);
    if (sig) inspectedTargets.push(sig);
  }

  const model = ACTIVE_GEMINI_TEXT_MODELS[0] || "gemini-2.5-flash";
  const apiKey = getNextHealthyGeminiKey(model);
  if (!apiKey) {
    return {
      ok: false,
      error: "لا يوجد مفتاح Gemini API متاح حالياً لتشغيل رادار البحث.",
      leads: await listPainRadarLeads(50),
    };
  }

  const prompt = `أنت "رادار اصطياد العملاء المتعطشين" في منظومة T2OS للحلول الرقمية (متاجر ذكية + وكيل واتساب وميتا 24/7 + استوديو محتوى آلي).
ابحث في الويب الحي (Google Maps / حسابات السوشيال / المؤثرين / المواقع التجارية) عن ${maxLeads} شركات أو عيادات أو متاجر حقيقية تعاني من مشاكل رقمية واضحة في:
- المجال/القطاع: "${niche || (explicitUrls.length ? "أنشطة المواقع المرفقة" : "عيادات ومتاجر تجارة إلكترونية")}"
- النطاق الجغرافي: "${location}"
- المصادر المطلوبة: ${sources.join(", ")}
${inspectedTargets.length > 0 ? `- روابط تم فحصها حياً:\n${JSON.stringify(inspectedTargets, null, 2)}` : ""}

قواعد صارمة للشفافية:
1. لا تخترع أرقام هواتف أو إيميلات أو روابط وهمية — ضع فقط ما يظهر فعلياً في نتائج البحث أو الفحص الحي، واترك غير المؤكد فارغاً "".
2. ركّز على إشارات الألم الحقيقية مثل: بطء الرد في الكومنتات والواتساب، غياب نظام حجز/سلة شراء واضحة، عدم تناسق المحتوى، تعليقات عملاء تسأل عن السعر دون رد، أو موقع بطيء/غير متجاوب.
3. أرجع JSON صالح فقط على شكل Array بدون أي نص خارجه بهذا الشكل:
[
  {
    "brandName": "الاسم الحقيقي للنشاط",
    "source": "google_maps | social_comments | influencer | website",
    "websiteUrl": "",
    "socialUrl": "",
    "phone": "",
    "email": "",
    "painSummary": "ملخص دقيق لمشكلة العميل وكيف تحلها منظومة T2OS",
    "painSignals": ["إشارة ألم 1", "إشارة ألم 2"],
    "opportunityScore": 85
  }
]`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.3,
      },
    });
    markGeminiKeySuccess(apiKey, model);

    const rawText = String(response?.text || "").trim();
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    let parsedList: any[] = [];
    if (jsonMatch) {
      try {
        const arr = JSON.parse(jsonMatch[0]);
        if (Array.isArray(arr)) parsedList = arr;
      } catch {}
    }

    const savedLeads: PainRadarLead[] = [];
    for (const item of parsedList.slice(0, maxLeads)) {
      const brandName = String(item?.brandName || "").trim();
      if (!brandName) continue;
      const hashId = crypto
        .createHash("sha1")
        .update(`${brandName.toLowerCase()}|${niche.toLowerCase()}|${location.toLowerCase()}`)
        .digest("hex")
        .slice(0, 14);
      const lead: PainRadarLead = {
        id: `lead_${hashId}`,
        source: String(item?.source || "google_search"),
        brandName,
        niche: niche || "أعمال",
        location,
        websiteUrl: String(item?.websiteUrl || "").trim(),
        socialUrl: String(item?.socialUrl || "").trim(),
        phone: String(item?.phone || "").replace(/[^\d+]/g, ""),
        email: String(item?.email || "").trim().toLowerCase(),
        painSummary: String(item?.painSummary || "").trim(),
        painSignals: Array.isArray(item?.painSignals)
          ? item.painSignals.map((s: any) => String(s || "").trim()).filter(Boolean)
          : [],
        opportunityScore: Math.max(20, Math.min(100, Math.round(Number(item?.opportunityScore || 75)))),
        status: "discovered",
        outreachLog: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await savePainRadarLead(lead);
      savedLeads.push(lead);
    }

    // Ensure explicit inspected URLs are captured even if search JSON returned fewer items
    for (const sig of inspectedTargets) {
      if (savedLeads.some((l) => l.websiteUrl === sig.url)) continue;
      const signals: string[] = [];
      if (sig.loadMs > 2500) signals.push(`بطء تحميل الموقع (${sig.loadMs}ms)`);
      if (!sig.hasCartOrCheckout) signals.push("غياب سلة شراء أو حجز إلكتروني مباشر");
      if (sig.horizontalOverflow) signals.push("مشاكل تجاوب شاشة الموبايل");
      if (!sig.whatsappLinks?.length) signals.push("عدم وجود ربط مباشر لوكيل واتساب");
      const hashId = crypto.createHash("sha1").update(sig.url).digest("hex").slice(0, 14);
      const lead: PainRadarLead = {
        id: `lead_${hashId}`,
        source: sig.via === "virtual_computer" ? "virtual_computer_probe" : "website_probe",
        brandName: String(sig.title || sig.url).slice(0, 80),
        niche: niche || "موقع إلكتروني",
        location,
        websiteUrl: sig.url,
        socialUrl: sig.socialLinks?.[0] || "",
        phone: "",
        email: "",
        painSummary: signals.length ? signals.join(" • ") : "فرصة تحويل الموقع إلى متجر/نظام حجز ذكي مع وكيل مبيعات 24/7",
        painSignals: signals.length ? signals : ["تحسين معدل التحويل والرد التلقائي"],
        opportunityScore: Math.min(96, 60 + signals.length * 9),
        status: "discovered",
        outreachLog: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await savePainRadarLead(lead);
      savedLeads.push(lead);
    }

    return {
      ok: true,
      scannedCount: savedLeads.length,
      leads: savedLeads,
      allLeads: await listPainRadarLeads(100),
    };
  } catch (err: any) {
    markGeminiKeyFailure(apiKey, model, err?.message || "pain radar error");
    return {
      ok: false,
      error: err?.message || "تعذر إكمال مسح رادار العملاء",
      leads: await listPainRadarLeads(50),
    };
  }
}
