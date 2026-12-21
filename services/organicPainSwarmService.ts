/**
 * Per-Brand Organic Pain Swarm (7-Day Trial Sales Engine — 0 EGP Ad Spend)
 * Generates vertical-specific audience pain points, organic hook/solution content ideas,
 * and a ready-to-send WhatsApp/DM closing message tailored to any of the 7 T2OS verticals.
 */

export type VerticalKey =
  | "clinic"
  | "store"
  | "restaurant"
  | "cafe"
  | "car_rental"
  | "real_estate"
  | "personal_brand";

export interface OrganicPainSwarmResult {
  ok: true;
  brandId: string;
  brandName: string;
  vertical: VerticalKey;
  city: string;
  liveUrl: string;
  adSpendEgp: 0;
  painPoints: string[];
  contentPack: Array<{
    type: "post" | "design" | "reel";
    hook: string;
    solution: string;
    cta: string;
  }>;
  whatsappClosingScript: string;
  generatedAt: string;
}

function detectVertical(input: string): VerticalKey {
  const s = String(input || "").toLowerCase();
  if (/عياد|أسنان|اسنان|طب|تجميل|جلدي|clinic|dental|medical|doctor/.test(s)) return "clinic";
  if (/مطعم|مطابخ|وجب|برجر|شاورما|بيتزا|restaurant|harb|food/.test(s)) return "restaurant";
  if (/كافيه|مقهى|قهوة|باريستا|cafe|coffee|sahraya|sehraya/.test(s)) return "cafe";
  if (/سيار|تأجير|ايجار|أسطول|car_rental|rental|fleet/.test(s)) return "car_rental";
  if (/عقار|شقة|فيلا|كمبوند|استثمار|real_estate|property/.test(s)) return "real_estate";
  if (/براند شخصي|صانع محتوى|بودكاست|مستشار|كوتش|personal_brand|portfolio|creator/.test(s)) return "personal_brand";
  return "store";
}

const VERTICAL_PLAYBOOKS: Record<
  VerticalKey,
  {
    painPoints: string[];
    contentPack: OrganicPainSwarmResult["contentPack"];
    closing: (brandName: string, liveUrl: string) => string;
  }
> = {
  clinic: {
    painPoints: [
      "تخوف المرضى من غموض التكلفة الفعلية قبل الكشف",
      "ألم مفاجئ مساءً مع تأخر رد الاستقبال حتى اليوم التالي",
      "الحيرة في اختيار الإجراء المناسب (تبييض / فينير / تقويم / زراعة)",
    ],
    contentPack: [
      {
        type: "design",
        hook: "قبل ما تحجز كشف الأسنان… اعرف التكلفة الفعلية بوضوح تام",
        solution: "قائمة خدمات وأسعار شفافة + حجز فوري في الموعد المناسب لك بدون انتظار",
        cta: "احجز موعدك الآن مباشرةً من رابط العيادة",
      },
      {
        type: "post",
        hook: "وجع أسنان بالليل ومحدش بيرد؟",
        solution: "وكيل العيادة الذكي يجاوب على استفسارك ويثبّت لك أقرب كشف حضوري 24/7",
        cta: "ابعت كلمة (حجز) على واتساب الآن",
      },
      {
        type: "reel",
        hook: "3 أخطاء تخلي نتيجة تبييض الأسنان ما تطولش",
        solution: "نصيحة سريعة من دكتور العيادة تبني ثقة فورية وتحوّل المشاهد إلى حجز",
        cta: "شاهد تفاصيل الجلسة واحجز من الرابط",
      },
    ],
    closing: (name, url) =>
      `أهلاً بحضرتك في ${name} 👋 الكشف والجلسات بالحضور داخل العيادة فقط بأسعار واضحة. تقدر تختار الخدمة والموعد المناسب مباشرةً من الرابط ده:\n${url}`,
  },
  store: {
    painPoints: [
      "تردد العميل بسبب غموض المقاس أو الجودة الحقيقية",
      "عدم وضوح مصاريف وموعد الشحن قبل تأكيد الطلب",
      "بطء الرد على التعليقات ورسائل «بكام؟»",
    ],
    contentPack: [
      {
        type: "design",
        hook: "ليه تدفع أكتر في منتج مش واضح تفاصيله؟",
        solution: "مقارنة سريعة + السعر الحرفي + سياسة الاستبدال والشحن الواضحة",
        cta: "اطلب الآن من المتجر مباشرةً",
      },
      {
        type: "post",
        hook: "الأكثر طلباً الأسبوع ده — متاح بكمية محدودة",
        solution: "عرض مواصفات واضحة ومقاسات متوفرة + إتمام الطلب في خطوتين",
        cta: "اختر مقاسك واطلب من الرابط",
      },
      {
        type: "reel",
        hook: "فتح الكرتونة وتجربة الجودة على الطبيعة في 15 ثانية",
        solution: "فيديو يزيل شك العميل ويدفعه للشراء فوراً بدون إعلانات مدفوعة",
        cta: "رابط الطلب المباشر في البايو",
      },
    ],
    closing: (name, url) =>
      `أهلاً بك في ${name} 🛍️ كل المنتجات والأسعار والمقاسات المتوفرة محدثة مباشرةً هنا:\n${url}\nابعت لنا المنتج والمقاس وهنأكد طلبك فوراً!`,
  },
  restaurant: {
    painPoints: [
      "ارتفاع الأسعار بسبب عمولة تطبيقات التوصيل (20–25%)",
      "تأخر الرد على الواتساب وقت الذروة",
      "عدم وضوح المنيو والوجبات العائلية والعروض",
    ],
    contentPack: [
      {
        type: "design",
        hook: "اطلب نفس وجبتك بسعر المنيو الأصلي بدون عمولة تطبيقات",
        solution: "منيو تفاعلي سريع يرسل طلبك للمطبخ مباشرةً",
        cta: "اطلب من منيو المطعم الآن",
      },
      {
        type: "post",
        hook: "جعان دلوقتي ومحتار تطلب إيه؟",
        solution: "اقتراح بوكس التوفير الأسرع والأكثر طلباً اليوم",
        cta: "شاهد المنيو واطلب خلال 30 ثانية",
      },
      {
        type: "reel",
        hook: "لحظة التحضير الساخن من قلب المطبخ",
        solution: "محتوى شهي يرفع الطلب المباشر عضوياً في محيط المطعم",
        cta: "لينك الطلب السريع في أول تعليق",
      },
    ],
    closing: (name, url) =>
      `أهلاً بيك في ${name} 🍽️ اطلب مباشرةً بدون عمولة تطبيقات التوصيل من المنيو التفاعلي:\n${url}`,
  },
  cafe: {
    painPoints: [
      "انتظار النادل وقت الزحمة لطلب مشروب إضافي",
      "عدم معرفة المشروبات الجديدة وعروض المساء",
      "ضياع استفسارات اللوكيشن ومواعيد العمل",
    ],
    contentPack: [
      {
        type: "design",
        hook: "مشروبك المفضل على طاولتك بمسحة QR بدون انتظار",
        solution: "منيو QR سريع يرفع متوسط الفاتورة ويختصر وقت الانتظار",
        cta: "جرّب المنيو الإلكتروني الآن",
      },
      {
        type: "post",
        hook: "سهرة اليوم لها طعم تاني — عرض الثنائي الخاص",
        solution: "دعوة واضحة لرواد المنطقة مع اللوكيشن والمواعيد",
        cta: "احجز طاولتك من الرابط",
      },
      {
        type: "reel",
        hook: "تحضير القهوة المختصة في 10 ثواني بصوت وألوان تشد الانتباه",
        solution: "انتشار عضوي محلي وجذب زوار جدد للكافيه",
        cta: "العنوان والمنيو في البايو",
      },
    ],
    closing: (name, url) =>
      `منور ${name} ☕ ده رابط المنيو واللوكيشن وحجز الطاولات مباشرةً:\n${url}`,
  },
  car_rental: {
    painPoints: [
      "غموض شروط التأمين والمبلغ الإجمالي قبل الحجز",
      "احتياج عاجل لسيارة للمطار أو رحلة عمل اليوم",
      "التأكد من موديل السيارة ونظافتها قبل الاستلام",
    ],
    contentPack: [
      {
        type: "design",
        hook: "سعر يومي شفاف بدون مصاريف مفاجئة عند الاستلام",
        solution: "كتالوج سيارات بالأسعار اليومية والشروط بوضوح تام",
        cta: "اختر سيارتك واحجز الآن",
      },
      {
        type: "post",
        hook: "جاهزين للاستلام اليوم — أوتوماتيك واقتصادي وفاخر",
        solution: "حجز فوري بالمدة مع تجهيز العقد رسمياً على واتساب",
        cta: "ابعت تاريخ الاستلام وعدد الأيام",
      },
      {
        type: "reel",
        hook: "جولة سريعة داخل أنظف سيارة متاحة الأسبوع ده",
        solution: "يعزز الثقة ويقلل تردد العميل الجديد فوراً",
        cta: "احجز من رابط الأسطول",
      },
    ],
    closing: (name, url) =>
      `أهلاً بك في ${name} 🚗 استعرض الأسطول المتاح والأسعار اليومية واحجز مباشرةً:\n${url}`,
  },
  real_estate: {
    painPoints: [
      "إعلانات بدون سعر أو مقدم واضح تضيّع وقت المشتري",
      "بطء إرسال اللوكيشن وجداول الأقساط الحقيقية",
      "صعوبة المقارنة بين الوحدات المتاحة لنفس الميزانية",
    ],
    contentPack: [
      {
        type: "design",
        hook: "مقدم واضح + خطة سداد مفهومة قبل أي مكالمة",
        solution: "ملف وحدات مرتب وحاسبة أقساط فورية تساعد العميل الجاد",
        cta: "احجز معاينة مباشرةً من الرابط",
      },
      {
        type: "post",
        hook: "أفضل 3 خيارات جاهزة للمعاينة الأسبوع ده في نفس الميزانية",
        solution: "فلترة ذكية توفر وقت العميل وفريق المبيعات معاً",
        cta: "اختر ميزانيتك وشاهد الوحدات",
      },
      {
        type: "reel",
        hook: "معاينة سريعة للوحدة والموقع في 20 ثانية",
        solution: "محتوى عضوي يجلب عملاء جادين مستعدين للمعاينة",
        cta: "تفاصيل الأقساط والمعاينة في الرابط",
      },
    ],
    closing: (name, url) =>
      `أهلاً بك في ${name} 🏢 كل الوحدات المتاحة بخطط السداد وتحديد موعد المعاينة هنا:\n${url}`,
  },
  personal_brand: {
    painPoints: [
      "تشتت روابط المنصات وضياع طلبات التعاون والاستشارات",
      "عدم وجود معرض أعمال موحد يعكس الخبرة والنتائج",
      "تأخر الرد على الكومنتات والرسائل الجادة",
    ],
    contentPack: [
      {
        type: "design",
        hook: "كل أعمالي وخدماتي وحساباتي الرسمية في رابط واحد أنيق",
        solution: "تطبيق براند شخصي فاخر يستقبل طلبات التعاون والاستشارات تلقائياً",
        cta: "ادخل على معرض الأعمال الآن",
      },
      {
        type: "post",
        hook: "أهم 3 دروس من تجربتي الفعلية هذا الشهر",
        solution: "محتوى يبني السلطة الشخصية ويجلب عملاء عضويين بدون إعلانات",
        cta: "احجز استشارة من الرابط في البايو",
      },
      {
        type: "reel",
        hook: "كيف تحل أكبر مشكلة يواجهها جمهورك في خطوة واحدة",
        solution: "وصول عضوي عالٍ يربط كل متابع بالواتساب فوراً",
        cta: "تواصل مباشرةً من الرابط",
      },
    ],
    closing: (name, url) =>
      `أهلاً بك مع ${name} ✨ كل أعمالي وخدماتي وحساباتي الرسمية وطلبات التعاون هنا:\n${url}`,
  },
};

export function runBrandOrganicPainSwarm(params: {
  brandId: string;
  brandName: string;
  businessType?: string;
  appTemplate?: string;
  city?: string;
  liveUrl?: string;
}): OrganicPainSwarmResult {
  const vertical = detectVertical(`${params.appTemplate || ""} ${params.businessType || ""} ${params.brandName || ""}`);
  const playbook = VERTICAL_PLAYBOOKS[vertical];
  const liveUrl = String(params.liveUrl || "https://t2os.app").trim();
  const city = String(params.city || "مصر").trim();

  return {
    ok: true,
    brandId: params.brandId,
    brandName: params.brandName,
    vertical,
    city,
    liveUrl,
    adSpendEgp: 0,
    painPoints: playbook.painPoints,
    contentPack: playbook.contentPack,
    whatsappClosingScript: playbook.closing(params.brandName, liveUrl),
    generatedAt: new Date().toISOString(),
  };
}
