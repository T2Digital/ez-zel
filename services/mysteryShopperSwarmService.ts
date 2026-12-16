import { GoogleGenAI } from "@google/genai";
import { Resend } from "resend";
import {
  ACTIVE_GEMINI_TEXT_MODELS,
  getNextHealthyGeminiKey,
  markGeminiKeyFailure,
  markGeminiKeySuccess,
} from "./geminiKeyPool";
import {
  pgGetMysteryShopperAudit,
  pgInsertMysteryShopperAudit,
  pgListMysteryShopperAudits,
  type PgMysteryShopperAuditRecord,
} from "./postgresService";
import { readPersistentJson, savePersistentJson } from "./persistentStorage";
import { getPainRadarLead, savePainRadarLead } from "./painRadarService";
import { inspectUrlWithVirtualComputer } from "./virtualComputerService";
import { runBrandGenesisHydration } from "./brandGenesisService";
import { saveCustomBrandOverride } from "./obsidianVaultService";
import { transliterateArabicToSlug } from "./brandIdentityNormalizer";
import { t2AgentApi } from "./t2AgentApiClient";
import { signClientPortalToken } from "../routes/tenantErpRoutes";

export type MysteryShopperAudit = PgMysteryShopperAuditRecord;

const AUDITS_FILE = "mystery_shopper_audits.json";
const OUTREACH_QUOTA_FILE = "outreach_daily_quota.json";

export const MAX_DAILY_OUTREACH_WHATSAPP = 20;
export const MAX_DAILY_OUTREACH_EMAIL = 50;

function extractPricesFromText(text: string): Array<{ label: string; rawPrice: string }> {
  const matches = String(text || "").match(/.{0,35}\b\d{2,6}\s?(?:جنيه|ج\.م|EGP|ريال|ر\.س|SAR|AED|\$)/gi) || [];
  return [...new Set(matches)]
    .slice(0, 10)
    .map((m) => {
      const pMatch = m.match(/(\d{2,6}\s?(?:جنيه|ج\.م|EGP|ريال|ر\.س|SAR|AED|\$))/i);
      return {
        label: m.replace(/\s+/g, " ").trim(),
        rawPrice: pMatch ? pMatch[1].trim() : "",
      };
    });
}

async function inspectPublicChannelHtml(url: string) {
  if (!/^https?:\/\//i.test(url)) return null;
  const vcRes = await inspectUrlWithVirtualComputer(url);
  if (vcRes?.ok) {
    return {
      source: "virtual_computer_playwright",
      url: vcRes.url || url,
      loadMs: Number(vcRes.loadMs || 0),
      title: vcRes.title || "",
      headings: vcRes.headings || [],
      whatsappLinks: vcRes.whatsappLinks || [],
      socialLinks: vcRes.socialLinks || [],
      hasCartOrCheckout: Boolean(vcRes.hasCartOrCheckout),
      horizontalOverflow: Boolean(vcRes.horizontalOverflow),
      textSample: String(vcRes.textSample || "").slice(0, 7000),
      screenshotDataUrl: vcRes.screenshotDataUrl || "",
    };
  }
  try {
    const t0 = Date.now();
    const resp = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; T2OS-MysteryShopper/1.0)" },
      signal: AbortSignal.timeout(12000),
    });
    const loadMs = Date.now() - t0;
    const html = await resp.text();
    const textSample = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 7000);
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return {
      source: "http_probe",
      url,
      status: resp.status,
      loadMs,
      title: titleMatch ? titleMatch[1].trim() : "",
      headings: [],
      whatsappLinks: [...new Set(html.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^\s"'<>]+/gi) || [])].slice(0, 5),
      socialLinks: [...new Set(html.match(/https?:\/\/(?:www\.)?(?:facebook|instagram|tiktok|youtube)\.com\/[^\s"'<>]+/gi) || [])].slice(0, 6),
      hasCartOrCheckout: /cart|checkout|basket|سلة|إتمام الطلب|احجز/i.test(html),
      horizontalOverflow: false,
      textSample,
      screenshotDataUrl: "",
    };
  } catch (err: any) {
    return { source: "probe_error", url, error: err?.message || "Failed fetching URL" };
  }
}

export async function listMysteryShopperAudits(limit = 60): Promise<MysteryShopperAudit[]> {
  const pgList = await pgListMysteryShopperAudits(limit).catch(() => null);
  if (Array.isArray(pgList) && pgList.length > 0) return pgList;
  const local = readPersistentJson<MysteryShopperAudit[]>(AUDITS_FILE, []);
  return Array.isArray(local) ? local.slice(0, limit) : [];
}

export async function getMysteryShopperAudit(id: string): Promise<MysteryShopperAudit | null> {
  const fromPg = await pgGetMysteryShopperAudit(id).catch(() => null);
  if (fromPg) return fromPg;
  const local = readPersistentJson<MysteryShopperAudit[]>(AUDITS_FILE, []);
  return (Array.isArray(local) ? local : []).find((a) => a.id === id) || null;
}

async function saveAuditRecord(audit: MysteryShopperAudit): Promise<void> {
  await pgInsertMysteryShopperAudit(audit).catch(() => false);
  const local = readPersistentJson<MysteryShopperAudit[]>(AUDITS_FILE, []);
  const arr = Array.isArray(local) ? local : [];
  const next = [audit, ...arr.filter((a) => a.id !== audit.id)].slice(0, 200);
  savePersistentJson("t2_mystery_shopper_audits_v1", AUDITS_FILE, next);
}

export async function runMysteryShopperSwarm(input: {
  leadId?: string;
  targetName?: string;
  targetUrl?: string;
  socialUrl?: string;
  whatsappPhone?: string;
  niche?: string;
}) {
  const linkedLead = input.leadId ? await getPainRadarLead(input.leadId) : null;
  const targetName = String(input.targetName || linkedLead?.brandName || input.targetUrl || "النشاط المستهدف").trim();
  const targetUrl = String(input.targetUrl || linkedLead?.websiteUrl || "").trim();
  const socialUrl = String(input.socialUrl || linkedLead?.socialUrl || "").trim();
  const whatsappPhone = String(input.whatsappPhone || linkedLead?.phone || "").trim();
  const niche = String(input.niche || linkedLead?.niche || "تجارة وخدمات").trim();

  // Agent 1 & 2: Live Web + Social Probe
  const [webProbe, socialProbe] = await Promise.all([
    targetUrl ? inspectPublicChannelHtml(targetUrl) : Promise.resolve(null),
    socialUrl ? inspectPublicChannelHtml(socialUrl) : Promise.resolve(null),
  ]);

  const channelsTested: string[] = [];
  if (webProbe && webProbe.source !== "probe_error") channelsTested.push(`website (${webProbe.source})`);
  if (socialProbe && socialProbe.source !== "probe_error") channelsTested.push("social_public_page");
  if (whatsappPhone) channelsTested.push("whatsapp_readiness_audit");

  const combinedText = `${webProbe?.textSample || ""}\n${socialProbe?.textSample || ""}`;
  const detectedPrices = extractPricesFromText(combinedText);

  const model = ACTIVE_GEMINI_TEXT_MODELS[0] || "gemini-2.5-flash";
  const apiKey = getNextHealthyGeminiKey(model);

  let structured: any = null;
  if (apiKey) {
    const prompt = `أنت قائد سرب "تجربة المستخدم الذكي" (4 وكلاء تحليل رقمي في منظومة T2OS للحلول الرقمية).
بناءً على الفحص الفعلي التالي لنشاط "${targetName}" (${niche}):
- رابط الموقع: ${targetUrl || "غير متوفر"}
- رابط السوشيال: ${socialUrl || "غير متوفر"}
- هاتف/واتساب: ${whatsappPhone || "غير متوفر"}
- بيانات فحص الموقع: ${JSON.stringify(webProbe ? { ...webProbe, screenshotDataUrl: undefined, textSample: (webProbe.textSample || "").slice(0, 3500) } : null)}
- بيانات السوشيال: ${JSON.stringify(socialProbe ? { ...socialProbe, screenshotDataUrl: undefined, textSample: (socialProbe.textSample || "").slice(0, 2000) } : null)}
- أسعار مكتشفة أولياً: ${JSON.stringify(detectedPrices)}

المطلوب تحليل عملي لإعداد:
1) تقييم تجربة المستخدم والشراء uxScore (من 0 إلى 100).
2) استخراج كتالوج حقيقي من المنتجات/الخدمات الموجودة فعلياً لدى العميل (name, price, numericPrice, category, description).
3) نقاط القصور الفعلية frictionPoints (مثل غياب الدفع أونلاين/بطء الرد على الواتساب/عدم وضوح السلة أو الحجز/ضعف الموبايل).
4) الحلول الفورية quickWins في منظومة T2OS (متجر ذكي، وكيل واتساب وميتا 24/7، استوديو محتوى).
5) رسالة العرض الإغرائي "تجربة مجانية 7 أيام + براندهم جاهز مسبقاً" (recommendedPitch، رسالة واتساب مقنعة، إيميل احترافي، وسكربت مكالمة مسؤول).

أرجع JSON فقط:
{
  "uxScore": 58,
  "catalogExtracted": [{"name":"", "price":"", "numericPrice": 0, "category":"", "description":""}],
  "pricingExtracted": [{"item":"", "price":""}],
  "frictionPoints": ["..."],
  "quickWins": ["..."],
  "recommendedPitch": "...",
  "whatsappOutreach": "...",
  "emailSubject": "...",
  "emailBody": "...",
  "callScript": "..."
}`;
    try {
      const ai = new GoogleGenAI({ apiKey });
      const resp = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          tools: targetUrl || socialUrl ? [] : [{ googleSearch: {} }],
          temperature: 0.25,
        },
      });
      markGeminiKeySuccess(apiKey, model);
      const raw = String(resp?.text || "");
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) structured = JSON.parse(m[0]);
    } catch (err: any) {
      markGeminiKeyFailure(apiKey, model, err?.message || "swarm failed");
    }
  }

  const auditId = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const catalogExtracted = Array.isArray(structured?.catalogExtracted) && structured.catalogExtracted.length > 0
    ? structured.catalogExtracted.slice(0, 12)
    : detectedPrices.map((p, i) => ({
        name: p.label.slice(0, 48) || `خدمة/منتج ${i + 1}`,
        price: p.rawPrice || "متاح",
        numericPrice: Number(p.rawPrice.replace(/[^\d.]/g, "")) || 0,
        category: niche,
        description: `تم استخراجه من فحص ${targetName}`,
      }));

  const frictionPoints = Array.isArray(structured?.frictionPoints) && structured.frictionPoints.length > 0
    ? structured.frictionPoints
    : [
        webProbe && !webProbe.hasCartOrCheckout ? "لا يوجد مسار شراء أو حجز سريع مباشر من الزائر (Cart/Booking Gap)" : "فرصة تحسين سرعة إغلاق البيع عبر الشات",
        whatsappPhone ? "الاعتماد على الرد البشري في واتساب مما يضيع عملاء خارج أوقات العمل" : "غياب وكيل واتساب وميتا فوري 24/7 لالتقاط رسائل العملاء",
      ];

  const audit: MysteryShopperAudit = {
    id: auditId,
    leadId: linkedLead?.id || "",
    targetName,
    targetUrl,
    socialUrl,
    whatsappPhone,
    channelsTested,
    uxScore: Math.max(15, Math.min(98, Number(structured?.uxScore || (webProbe?.hasCartOrCheckout ? 68 : 48)))),
    catalogExtracted,
    pricingExtracted: Array.isArray(structured?.pricingExtracted) ? structured.pricingExtracted : detectedPrices,
    frictionPoints,
    quickWins: Array.isArray(structured?.quickWins)
      ? structured.quickWins
      : [
          "تشغيل متجر/نظام حجز ذكي فوري بكتالوج العميل الحقيقي",
          "تفعيل وكيل واتساب وماسنجر يرد باللهجة المصرية على الأسعار ويؤكد الطلب 24/7",
          "ربط استوديو المحتوى لإنتاج ريلز وتصاميم تلقائية",
        ],
    recommendedPitch:
      String(structured?.recommendedPitch || "").trim() ||
      `مرحباً فريق ${targetName} 👋 قمنا بفحص تجربة الشراء والتواصل لدى براندكم وجهّزنا لكم نسخة تجريبية مجانية لمدة 7 أيام على منظومة T2OS تحتوي بالفعل على خدماتكم وأسعاركم ووكيل رد ذكي جاهز للتشغيل فوراً.`,
    dealOffer: {
      trialDays: 7,
      whatsappOutreach: String(structured?.whatsappOutreach || "").trim(),
      emailSubject: String(structured?.emailSubject || `تحليل تجربة الشراء لـ ${targetName} + هدية تجربة مجانية 7 أيام`),
      emailBody: String(structured?.emailBody || "").trim(),
      callScript: String(structured?.callScript || "").trim(),
    },
    rawEvidence: {
      webLoadMs: webProbe?.loadMs || null,
      hasCartOrCheckout: Boolean(webProbe?.hasCartOrCheckout),
      whatsappLinksFound: webProbe?.whatsappLinks || [],
      socialLinksFound: webProbe?.socialLinks || [],
      screenshotDataUrl: webProbe?.screenshotDataUrl || "",
    },
    createdAt: new Date().toISOString(),
  };

  await saveAuditRecord(audit);

  if (linkedLead) {
    await savePainRadarLead({
      ...linkedLead,
      status: "audited",
      auditId: audit.id,
      updatedAt: new Date().toISOString(),
    });
  }

  return { ok: true, audit };
}

export async function provisionProspectIntoReadyBrand(input: { leadId?: string; auditId?: string }) {
  const lead = input.leadId ? await getPainRadarLead(input.leadId) : null;
  const audit = input.auditId
    ? await getMysteryShopperAudit(input.auditId)
    : lead?.auditId
    ? await getMysteryShopperAudit(lead.auditId)
    : null;

  if (!lead && !audit) {
    return { ok: false, error: "يجب تحديد leadId أو auditId لتجهيز البراند التجريبي." };
  }

  const brandName = String(audit?.targetName || lead?.brandName || "براند تجريبي").trim();
  const baseSlug = transliterateArabicToSlug(brandName) || `prospect_${Date.now().toString().slice(-6)}`;
  const slug = `${baseSlug}`.replace(/[^a-z0-9_-]/g, "_").replace(/^_+|_+$/g, "");
  const niche = String(lead?.niche || "تجارة وخدمات").trim();
  const phone = String(audit?.whatsappPhone || lead?.phone || "").trim();
  const websiteUrl = String(audit?.targetUrl || lead?.websiteUrl || "").trim();
  const ownerEmail = String(lead?.email || "").trim().toLowerCase();
  const catalog = Array.isArray(audit?.catalogExtracted) ? audit.catalogExtracted : [];
  const isServices = /عياد|دكتور|كورس|استشار|صيانة|حجز|صالون|سياح|عقار/i.test(niche);
  const appTemplate: "products_erp" | "services_booking" = isServices ? "services_booking" : "products_erp";

  const genesis = await runBrandGenesisHydration({
    brandId: slug,
    slug,
    brandName,
    businessType: niche,
    appTemplate,
    phone,
    websiteUrl,
    catalog,
    ownerEmail,
    ownerName: brandName,
    ownerGroup: "client",
    planAmount: 5000,
    adBudgetRatio: 0.5,
  });

  saveCustomBrandOverride({
    id: slug,
    slug,
    name: brandName,
    businessType: niche,
    appTemplate,
    phone,
    whatsapp: phone,
    websiteUrl,
    ownerEmail,
    ownerGroup: "client",
    operationalStatus: "active",
    lifecycleStage: "trial",
    accountOrigin: "pain_radar_swarm",
    primaryColor: genesis.palette.primaryColor,
    secondaryColor: genesis.palette.secondaryColor,
    accentColor: genesis.palette.accentColor,
    logoUrl: genesis.logoUrl,
    productsCatalog: catalog,
    systemPrompt: genesis.agentPersona.systemPrompt,
    welcomeMessage: genesis.agentPersona.welcomeMessage,
  });

  const portalToken = signClientPortalToken(slug, 14);
  const publicBase = String(process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
  const clientPortalUrl = `${publicBase}/client/${encodeURIComponent(slug)}?token=${encodeURIComponent(portalToken)}`;
  const storefrontUrl = `${publicBase}/b/${encodeURIComponent(slug)}`;

  if (lead) {
    await savePainRadarLead({
      ...lead,
      status: "provisioned",
      provisionedSlug: slug,
      auditId: audit?.id || lead.auditId || "",
      updatedAt: new Date().toISOString(),
    });
  }

  const personalizedMessage = [
    `أهلاً بك فريق "${brandName}" 👋`,
    audit?.recommendedPitch ||
      `لاحظنا خلال تجربة شراء حية لبراندكم فرصة كبيرة لرفع المبيعات وسرعة الرد عبر منظومة T2OS.`,
    ``,
    `🎁 جهّزنا لكم فعلياً نسخة كاملة مجانية لمدة 7 أيام تشمل منتجاتكم وأسعاركم ووكيل الواتساب واستوديو المحتوى:`,
    `🔗 بوابتكم المباشرة (دخول فوري للتجربة والتعديل): ${clientPortalUrl}`,
    `🛍️ معاينة تطبيق/متجر البراند: ${storefrontUrl}`,
  ].join("\n");

  return {
    ok: true,
    slug,
    brandName,
    clientPortalUrl,
    storefrontUrl,
    palette: genesis.palette,
    logoUrl: genesis.logoUrl,
    personalizedMessage,
  };
}

function getTodayQuotaKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function dispatchProspectOutreach(input: {
  leadId?: string;
  channel: "whatsapp" | "email" | "messenger" | "call_script";
  recipient?: string;
  subject?: string;
  message: string;
}) {
  const today = getTodayQuotaKey();
  const quotaMap = readPersistentJson<Record<string, { whatsapp: number; email: number }>>(OUTREACH_QUOTA_FILE, {});
  const todayCounts = quotaMap?.[today] || { whatsapp: 0, email: 0 };

  const channel = input.channel;
  const recipient = String(input.recipient || "").trim();
  const message = String(input.message || "").trim();
  if (!message) return { ok: false, error: "نص الرسالة مطلوب." };

  let delivered = false;
  let deliveryMethod = "script_prepared";
  let externalUrl = "";

  if (channel === "whatsapp") {
    if (todayCounts.whatsapp >= MAX_DAILY_OUTREACH_WHATSAPP) {
      return {
        ok: false,
        error: `تم الوصول للحد اليومي الآمن لإرسال واتساب (${MAX_DAILY_OUTREACH_WHATSAPP}/يوم) لحماية رقم المنظومة من الحظر.`,
      };
    }
    const cleanDigits = recipient.replace(/[^\d]/g, "");
    if (!cleanDigits) return { ok: false, error: "يرجى إدخال رقم واتساب صحيح للمسؤول." };
    const intlPhone = cleanDigits.startsWith("0") && cleanDigits.length === 11 ? `2${cleanDigits}` : cleanDigits;
    externalUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
    try {
      const sent = await t2AgentApi.sendManualReply("t2_digital_os", intlPhone, message);
      if (sent && !sent?.error) {
        delivered = true;
        deliveryMethod = "platform_whatsapp_agent";
        todayCounts.whatsapp += 1;
      }
    } catch {}
    if (!delivered) {
      deliveryMethod = "wa_me_manual_link";
    }
  } else if (channel === "email") {
    if (todayCounts.email >= MAX_DAILY_OUTREACH_EMAIL) {
      return {
        ok: false,
        error: `تم الوصول للحد اليومي الآمن للبريد الإلكتروني (${MAX_DAILY_OUTREACH_EMAIL}/يوم).`,
      };
    }
    if (!recipient || !recipient.includes("@")) return { ok: false, error: "يرجى إدخال بريد إلكتروني صحيح." };
    const resendKey = String(process.env.RESEND_API_KEY || "").trim();
    const fromEmail = String(process.env.RESEND_FROM_EMAIL || "T2OS Growth <noreply@t2os.app>").trim();
    if (resendKey) {
      try {
        const resend = new Resend(resendKey);
        const sendRes: any = await resend.emails.send({
          from: fromEmail,
          to: [recipient],
          subject: String(input.subject || "هدية تجربة مجانية 7 أيام — منظومة T2OS لبراندكم"),
          text: message,
        });
        if (!sendRes?.error) {
          delivered = true;
          deliveryMethod = "resend_smtp";
          todayCounts.email += 1;
        }
      } catch {}
    }
    if (!delivered) {
      externalUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(
        input.subject || "تجربة مجانية 7 أيام — T2OS"
      )}&body=${encodeURIComponent(message)}`;
      deliveryMethod = "mailto_link";
    }
  }

  quotaMap[today] = todayCounts;
  savePersistentJson("t2_outreach_quota_v1", OUTREACH_QUOTA_FILE, quotaMap);

  if (input.leadId) {
    const lead = await getPainRadarLead(input.leadId);
    if (lead) {
      const nextLog = [
        ...(Array.isArray(lead.outreachLog) ? lead.outreachLog : []),
        {
          channel,
          recipient,
          delivered,
          deliveryMethod,
          at: new Date().toISOString(),
        },
      ].slice(-20);
      await savePainRadarLead({
        ...lead,
        status: delivered ? "contacted" : lead.status || "discovered",
        outreachLog: nextLog,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  return {
    ok: true,
    channel,
    delivered,
    deliveryMethod,
    externalUrl,
    dailyQuota: todayCounts,
    limits: { whatsapp: MAX_DAILY_OUTREACH_WHATSAPP, email: MAX_DAILY_OUTREACH_EMAIL },
  };
}
