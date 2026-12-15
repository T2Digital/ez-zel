import { pgUpsertBrandLink } from "./postgresService";
import { syncBrandToAllEcosystems } from "./universalBrandSync";

export interface DynamicBrandPalette {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  surfaceColor: string;
  gradientCss: string;
}

export function buildDynamicBrandPalette(industry: string = "", brandName: string = ""): DynamicBrandPalette {
  const txt = `${industry} ${brandName}`.toLowerCase();
  if (/عطر|عود|perfume|بخور|فخام|تجميل|luxury|ذهب|ساعات/i.test(txt)) {
    return {
      primaryColor: "#d97706",
      secondaryColor: "#78350f",
      accentColor: "#fbbf24",
      surfaceColor: "#140c04",
      gradientCss: "linear-gradient(135deg, #d97706 0%, #92400e 50%, #451a03 100%)",
    };
  }
  if (/عياد|طب|أسنان|اسنان|دكتور|clinic|medical|صحة|مختبر/i.test(txt)) {
    return {
      primaryColor: "#0ea5e9",
      secondaryColor: "#0f766e",
      accentColor: "#2dd4bf",
      surfaceColor: "#041621",
      gradientCss: "linear-gradient(135deg, #0ea5e9 0%, #0d9488 55%, #0f172a 100%)",
    };
  }
  if (/سيار|ليموزين|تأجير|قطع\s*غيار|auto|car|fleet|شحن|لوجست/i.test(txt)) {
    return {
      primaryColor: "#f59e0b",
      secondaryColor: "#1e293b",
      accentColor: "#38bdf8",
      surfaceColor: "#090f1a",
      gradientCss: "linear-gradient(135deg, #f59e0b 0%, #b45309 45%, #1e293b 100%)",
    };
  }
  if (/نظاف|تنظيف|تعقيم|صيان|clean|home/i.test(txt)) {
    return {
      primaryColor: "#10b981",
      secondaryColor: "#0369a1",
      accentColor: "#34d399",
      surfaceColor: "#031618",
      gradientCss: "linear-gradient(135deg, #10b981 0%, #0284c7 60%, #082f49 100%)",
    };
  }
  if (/مطعم|كافيه|أغذ|حلويات|قهوة|كوفي|food|restaurant|cafe/i.test(txt)) {
    return {
      primaryColor: "#ea580c",
      secondaryColor: "#7c2d12",
      accentColor: "#fdba74",
      surfaceColor: "#1a0b05",
      gradientCss: "linear-gradient(135deg, #ea580c 0%, #9a3412 55%, #271005 100%)",
    };
  }
  if (/عقار|مقاول|ديكور|أثاث|real\s*estate/i.test(txt)) {
    return {
      primaryColor: "#14b8a6",
      secondaryColor: "#1e3a8a",
      accentColor: "#fbbf24",
      surfaceColor: "#061420",
      gradientCss: "linear-gradient(135deg, #0f766e 0%, #1e3a8a 60%, #090d16 100%)",
    };
  }
  if (/ملابس|أزياء|موض|شوز|fashion|clothes/i.test(txt)) {
    return {
      primaryColor: "#ec4899",
      secondaryColor: "#6d28d9",
      accentColor: "#f472b6",
      surfaceColor: "#16071d",
      gradientCss: "linear-gradient(135deg, #db2777 0%, #7c3aed 55%, #1e1b4b 100%)",
    };
  }
  return {
    primaryColor: "#6366f1",
    secondaryColor: "#0f766e",
    accentColor: "#22d3ee",
    surfaceColor: "#070b1d",
    gradientCss: "linear-gradient(135deg, #6366f1 0%, #0891b2 55%, #0f172a 100%)",
  };
}

export function buildFallbackBrandedLogoSvgDataUri(brandName: string, palette: DynamicBrandPalette): string {
  const cleanName = String(brandName || "T2OS").trim();
  const words = cleanName.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${palette.primaryColor}"/><stop offset="60%" stop-color="${palette.secondaryColor}"/><stop offset="100%" stop-color="${palette.surfaceColor}"/></linearGradient></defs><rect width="256" height="256" rx="56" fill="url(#g)"/><rect x="14" y="14" width="228" height="228" rx="46" fill="none" stroke="${palette.accentColor}" stroke-opacity="0.45" stroke-width="3"/><text x="128" y="146" text-anchor="middle" fill="#ffffff" font-family="Cairo,Segoe UI,sans-serif" font-size="88" font-weight="900">${initials.replace(/[<>&"']/g, "")}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildAgentPersonaPackage(params: {
  brandName: string;
  businessType: string;
  appTemplate: string;
  catalog: any[];
  phone?: string;
  palette: DynamicBrandPalette;
}): {
  systemPrompt: string;
  welcomeMessage: string;
  voiceGender: "male" | "female";
  voiceMode: "match";
  bookingPolicy: string;
  paymentMethods: string;
  prohibitedRules: string;
} {
  const isBooking = params.appTemplate === "services_booking";
  const topNames = (Array.isArray(params.catalog) ? params.catalog : [])
    .slice(0, 5)
    .map((c: any) => `${c?.name || "خدمة"}${c?.price ? ` (${c.price})` : ""}`)
    .join("، ");
  const policyText = isBooking
    ? "نستقبل الحجوزات المسبقة يومياً بالاسم ورقم الهاتف والموعد المناسب مع تأكيد فوري من الفريق."
    : "التوصيل متاح لجميع المحافظات والدفع كاش عند الاستلام أو عبر المحافظ الإلكترونية وانستا باي.";
  const welcomeMessage = isBooking
    ? `أهلاً بيك في ${params.brandName}! يسعدنا نساعدك في حجز مواعيد ${params.businessType} أو نرشحلك الباقة الأنسب.`
    : `أهلاً بيك في ${params.brandName}! تحب تتفرج على أحدث ${params.businessType} المتاحة عندنا وأسعارها دلوقتي؟`;
  const systemPrompt = [
    `أنت وكيل المبيعات وخدمة العملاء الرسمي لـ "${params.brandName}" (${params.businessType}).`,
    `تحدث بلهجة مصرية احترافية ودودة واضحة ومختصرة، وتابع مع العميل خطوة بخطوة حتى إغلاق ${isBooking ? "الحجز" : "الطلب"}.`,
    topNames ? `أبرز المنتجات/الخدمات في الكتالوج الرسمي: ${topNames}. التزم بالأسعار الرسمية في الكتالوج فقط.` : "",
    `سياسة العمل: ${policyText}`,
    params.phone ? `رقم التواصل الرسمي: ${params.phone}.` : "",
    `ممنوع اختراع أسعار أو عروض غير موجودة في الكتالوج أو تأكيد خصومات غير معتمدة.`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    systemPrompt,
    welcomeMessage,
    voiceGender: /عياد|تجميل|عناية|صالون|ميكب|أزياء/i.test(params.businessType) ? "female" : "male",
    voiceMode: "match",
    bookingPolicy: policyText,
    paymentMethods: "كاش عند الاستلام، فودافون كاش، إنستا باي، وبطاقات بنكية",
    prohibitedRules: "عدم اختراع أسعار غير موجودة في الكتالوج أو تقديم وعود تسليم خارج ساعات العمل",
  };
}

export async function runBrandGenesisHydration(input: {
  brandId: string;
  slug: string;
  brandName: string;
  businessType: string;
  appTemplate: string;
  phone?: string;
  websiteUrl?: string;
  logoUrl?: string;
  primaryColor?: string;
  slogan?: string;
  catalog: any[];
  ownerEmail?: string;
  ownerName?: string;
  ownerGroup?: "tito_managed" | "client";
  metaPageId?: string;
  planAmount?: number;
  adBudgetRatio?: number;
}) {
  const palette = buildDynamicBrandPalette(input.businessType, input.brandName);
  if (input.primaryColor && input.primaryColor.trim() && input.primaryColor !== "#06b6d4" && input.primaryColor !== "#10b981") {
    palette.primaryColor = input.primaryColor.trim();
  }
  const resolvedLogoUrl =
    input.logoUrl && input.logoUrl.trim()
      ? input.logoUrl.trim()
      : buildFallbackBrandedLogoSvgDataUri(input.brandName, palette);
  const agentPersona = buildAgentPersonaPackage({
    brandName: input.brandName,
    businessType: input.businessType,
    appTemplate: input.appTemplate,
    catalog: input.catalog,
    phone: input.phone,
    palette,
  });

  await pgUpsertBrandLink({
    canonicalSlug: input.slug,
    studioClinicId: input.brandId,
    agentBrandId: input.slug,
    ownerGroup: input.ownerGroup || "client",
    operationalStatus: "active",
    ownerEmail: input.ownerEmail || "",
    ownerName: input.ownerName || input.brandName,
    ownerPhone: input.phone || "",
    palette,
  });

  const syncRes = await syncBrandToAllEcosystems({
    id: input.brandId,
    slug: input.slug,
    name: input.brandName,
    businessType: input.businessType,
    category: input.businessType,
    appTemplate: input.appTemplate,
    phone: input.phone,
    whatsapp: input.phone,
    websiteUrl: input.websiteUrl,
    appUrl: input.websiteUrl,
    vercelUrl: input.websiteUrl,
    ownerEmail: input.ownerEmail,
    systemPrompt: agentPersona.systemPrompt,
    slogan: input.slogan || `${input.brandName} — ${input.businessType} باحترافية وجودة عالية`,
    primaryColor: palette.primaryColor,
    accentColor: palette.accentColor,
    metaPageId: input.metaPageId || "",
    planType: input.planAmount || 5000,
    adBudgetRatio: input.adBudgetRatio ?? 0.5,
    productsCatalog: input.catalog,
  });

  return {
    palette,
    logoUrl: resolvedLogoUrl,
    agentPersona,
    syncRes,
  };
}
