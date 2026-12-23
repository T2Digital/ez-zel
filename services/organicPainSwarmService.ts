/**
 * Per-Brand Organic Growth Swarm (7-Day Trial Sales Engine — 0 EGP Ad Spend)
 * Complete 5-pillar engine for ALL 7 T2OS verticals:
 *  1) Real audience pain points
 *  2) Trending content angles in the brand's niche
 *  3) Comment-intent keywords & non-spammy DM/reply capture scripts
 *  4) Sector-matched free lead magnet (free checkup / consultation / audit / tasting)
 *  5) Real-media fusion guide mapped to Tito Studio's Media Library categories
 *     (products/services, location/environment, team/experts, + direct URL scraper /api/scrape)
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
  source?: "gemini_live_search" | "gemini_ai_tailored" | "vertical_fallback";
  painPoints: string[];
  trendingAngles: string[];
  commentIntentRules: {
    keywords: string[];
    publicReplyTemplate: string;
    dmOfferTemplate: string;
  };
  freeLeadMagnet: {
    title: string;
    description: string;
    ctaButton: string;
  };
  mediaAssetGuidance: {
    studioCategories: Array<"المنتجات والخدمات" | "المقر والبيئة" | "فريق العمل والخبرات">;
    autoScrapeEndpoint: string;
    fusionRecommendation: string;
    rawVideoEditingReady: boolean;
  };
  contentPack: Array<{
    type: "post" | "design" | "reel";
    hook: string;
    solution: string;
    cta: string;
    visualPrompt?: string;
    painPoint?: string;
  }>;
  whatsappClosingScript: string;
  wiring?: {
    persisted: boolean;
    studioSynced: boolean;
    studioClinicId?: string;
    savedIdeasCount?: number;
    agentSynced: boolean;
    agentBrandId?: string;
    errorNotes?: string[];
  };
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

interface VerticalPlaybook {
  painPoints: string[];
  trendingAngles: string[];
  keywords: string[];
  publicReply: string;
  dmOffer: (brandName: string, liveUrl: string) => string;
  leadMagnet: OrganicPainSwarmResult["freeLeadMagnet"];
  fusionRecommendation: string;
  contentPack: OrganicPainSwarmResult["contentPack"];
  closing: (brandName: string, liveUrl: string) => string;
}

const VERTICAL_PLAYBOOKS: Record<VerticalKey, VerticalPlaybook> = {
  clinic: {
    painPoints: [
      "تخوف المرضى من غموض التكلفة الفعلية قبل الكشف",
      "ألم مفاجئ مساءً مع تأخر رد الاستقبال حتى اليوم التالي",
      "الحيرة في اختيار الإجراء المناسب (تبييض / فينير / تقويم / زراعة)",
    ],
    trendingAngles: [
      "مقارنة سريعة: الفرق الحقيقي بين التبييض بالليزر والتنظيف العادي",
      "جولة 15 ثانية داخل العيادة الحقيقية لتبديد الخوف وبناء الثقة",
      "تصحيح أشهر 3 إشاعات طبية في الكومنتات هذا الأسبوع",
    ],
    keywords: ["بكام", "سعر", "حجز", "وجع", "عنوان", "دكتور", "فين", "تبييض", "تقويم", "زراعة"],
    publicReply: "أهلاً بحضرتك! بعتنالك تفاصيل السعر وعرض الكشف المبدئي المجاني في الرسائل/الواتساب حالاً 🤍",
    dmOffer: (name, url) =>
      `أهلاً بحضرتك مع ${name} 🤍 متاح لحضرتك *استشارة أونلاين مجانية* لتحديد الإجراء الأنسب والتكلفة بوضوح، أو حجز كشف حضوري مباشر من هنا:\n${url}`,
    leadMagnet: {
      title: "كشف مبدئي / استشارة أونلاين مجانية",
      description: "تقييم أولي للحالة على واتساب أو زيارة سريعة قبل أي تكلفة علاجية.",
      ctaButton: "احجز استشارتك المجانية الآن",
    },
    fusionRecommendation:
      "ادمج صور المقر الحقيقية (غرفة الكشف/الاستقبال) وصورة الدكتور من قسم (فريق العمل والخبرات) داخل تصميمات العرض والريلز لثقة طبية 100%.",
    contentPack: [
      {
        type: "design",
        hook: "قبل ما تحجز كشف الأسنان… اعرف التكلفة الفعلية بوضوح تام",
        solution: "استشارة أولية مجانية + قائمة خدمات وأسعار شفافة وحجز فوري",
        cta: "احجز كشفك أو استشارتك المجانية من الرابط",
      },
      {
        type: "post",
        hook: "وجع أسنان بالليل ومحدش بيرد؟",
        solution: "وكيل العيادة يرد 24/7 ويحجز لك أقرب موعد حضوري داخل العيادة",
        cta: "ابعت كلمة (كشف مجاني) على واتساب الآن",
      },
      {
        type: "reel",
        hook: "3 أخطاء تخلي نتيجة تبييض الأسنان ما تطولش",
        solution: "فيديو سريع يركب ترند النصائح الطبية ويحوّل المشاهد لحجز مباشر",
        cta: "تفاصيل الجلسة والاستشارة في الرابط",
      },
    ],
    closing: (name, url) =>
      `أهلاً بحضرتك في ${name} 👋 الكشف والجلسات داخل العيادة فقط بأسعار واضحة. تقدر تحجز استشارة مبدئية مجانية أو موعد كشف مباشر من هنا:\n${url}`,
  },
  store: {
    painPoints: [
      "تردد العميل بسبب غموض المقاس أو الجودة الحقيقية",
      "عدم وضوح مصاريف وموعد الشحن قبل تأكيد الطلب",
      "بطء الرد على التعليقات ورسائل «بكام؟»",
    ],
    trendingAngles: [
      "فيديو Unboxing حقيقي من قلب المخزن/المتجر (بدون فلاتر مبالغ فيها)",
      "مقارنة: منتج أصلي vs تقليد في 10 ثواني",
      "الأكثر مبيعاً هذا الأسبوع بناءً على طلبات العملاء الفعلية",
    ],
    keywords: ["بكام", "السعر", "تفاصيل", "مقاس", "متاح", "شحن", "اطلب", "عنوان"],
    publicReply: "أهلاً بيك! السعر والتفاصيل وعرض الشحن/المعاينة اتبعتولك في الرسائل فوراً 🛍️",
    dmOffer: (name, url) =>
      `أهلاً بك في ${name} 🛍️ ده رابط الكتالوج بالأسعار والمقاسات المتوفرة + هدية أول طلب / معاينة قبل الاستلام:\n${url}`,
    leadMagnet: {
      title: "شحن مخفّض أو معاينة مجانية لأول طلب",
      description: "يزيل تردد العميل الجديد ويحوّل سؤال «بكام؟» إلى طلب مؤكد فوراً.",
      ctaButton: "اطلب الآن بعرض أول عميل",
    },
    fusionRecommendation:
      "اسحب صور المنتجات الحقيقية من موقع العميل عبر (/api/scrape) وضعها في قسم (المنتجات والخدمات) ثم ادمجها كـ «بطل التصميم» فوق خلفية واقعية.",
    contentPack: [
      {
        type: "design",
        hook: "ليه تدفع أكتر في منتج مش واضح تفاصيله؟",
        solution: "صورة المنتج الحقيقية + السعر النهائي + معاينة قبل الدفع",
        cta: "اطلب الآن من المتجر مباشرةً",
      },
      {
        type: "post",
        hook: "الأكثر طلباً الأسبوع ده — متاح بكمية محدودة",
        solution: "مواصفات ومقاسات محدثة + إتمام الطلب في خطوتين",
        cta: "اختر مقاسك من الرابط",
      },
      {
        type: "reel",
        hook: "تجربة الجودة الحقيقية على الطبيعة في 15 ثانية",
        solution: "مونتاج سريع للقطات العميل الواقعية بدون تكلفة إعلانات",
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
    trendingAngles: [
      "لقطات ASMR للتحضير الساخن والجبنة/الشواء داخل المطبخ الحقيقي",
      "تحدي أسرع وجبة وأعلى قيمة بنفس الميزانية",
      "رد على تقييم عميل حقيقي بطبق هدية",
    ],
    keywords: ["منيو", "بكام", "دليفري", "عنوان", "لوكيشن", "وجبة", "بوكس", "توصيل"],
    publicReply: "منورنا! بعتنالك المنيو الكامل وعرض التوصيل/الوجبة لأول طلب في الخاص 🍽️",
    dmOffer: (name, url) =>
      `أهلاً بيك في ${name} 🍽️ اطلب مباشرةً بسعر المنيو الأصلي بدون عمولة تطبيقات + عرض أول طلب من هنا:\n${url}`,
    leadMagnet: {
      title: "توصيل مجاني أو طبق جانبي هدية لأول طلب مباشر",
      description: "يحوّل عملاء تطبيقات التوصيل إلى عملاء دائمين مباشرةً عبر المنيو الخاص.",
      ctaButton: "اطلب من المنيو الآن",
    },
    fusionRecommendation:
      "ارفع صور الأطباق الفعلية في (المنتجات والخدمات) وصورة الصالة/المطبخ في (المقر والبيئة) لدمجها داخل إعلانات شهية حقيقية 100%.",
    contentPack: [
      {
        type: "design",
        hook: "نفس وجبتك المفضلة بسعر المنيو الأصلي بدون عمولة تطبيقات",
        solution: "منيو تفاعلي سريع يرسل طلبك للمطبخ مباشرةً",
        cta: "اطلب من منيو المطعم الآن",
      },
      {
        type: "post",
        hook: "جعان دلوقتي ومحتار تطلب إيه؟",
        solution: "بوكس التوفير الأسرع + عرض أول طلب مباشر",
        cta: "شاهد المنيو واطلب خلال 30 ثانية",
      },
      {
        type: "reel",
        hook: "لحظة التحضير الساخن من قلب المطبخ",
        solution: "فيديو واقعي يحقق انتشاراً عضوياً في محيط المطعم",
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
    trendingAngles: [
      "ريل تحضير القهوة المختصة والماتشا بتصوير حقيقي من البار",
      "أفضل ركن شغل ومذاكرة في منطقتك",
      "مشروب الأسبوع الجديد بناءً على تصويت الجمهور",
    ],
    keywords: ["منيو", "لوكيشن", "مكان", "مواعيد", "حجز", "سهرة", "واي فاي", "اسعار"],
    publicReply: "تنورنا! بعتنالك المنيو واللوكيشن وعرض أول زيارة على الخاص ☕",
    dmOffer: (name, url) =>
      `منور ${name} ☕ ده رابط المنيو واللوكيشن وحجز الطاولة مع عرض خاص لأول زيارة:\n${url}`,
    leadMagnet: {
      title: "مشروب مجاني للثاني أو خصم أول زيارة عبر QR",
      description: "يجذب رواد المنطقة الجدد ويزيد الطلبات العضوية في أوقات الهدوء.",
      ctaButton: "احصل على عرض أول زيارة",
    },
    fusionRecommendation:
      "استخدم صور الديكور والإضاءة الفعلية من (المقر والبيئة) وصور المشروبات من (المنتجات والخدمات) داخل كل تصميم.",
    contentPack: [
      {
        type: "design",
        hook: "مشروبك المفضل على طاولتك بمسحة QR بدون انتظار",
        solution: "منيو QR سريع وعرض خاص لأول زيارة",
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
        hook: "تحضير القهوة المختصة في 10 ثواني من البار الحقيقي",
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
    trendingAngles: [
      "جولة سريعة 15 ثانية داخل أنظف سيارة متاحة اليوم",
      "كيف تختار السيارة الاقتصادية الأنسب لرحلتك بدون مفاجآت",
      "عروض الويك إند والتأجير الأسبوعي الحصرية",
    ],
    keywords: ["ايجار", "سيارة", "بكام", "متاح", "مطار", "يومي", "شروط", "تأمين"],
    publicReply: "أهلاً بحضرتك! بعتنالك السيارات المتاحة اليوم والأسعار اليومية الشفافة في الخاص 🚗",
    dmOffer: (name, url) =>
      `أهلاً بك في ${name} 🚗 متاح تقييم فوري + تسليم داخل المدينة/المطار بدون مصاريف مخفية:\n${url}`,
    leadMagnet: {
      title: "حجز بدون عمولة + توصيل مجاني للمطار في الحجز الأسبوعي",
      description: "يزيل مخاوف الشروط المخفية ويحسم قرار العميل العاجل فوراً.",
      ctaButton: "اختر سيارتك الآن",
    },
    fusionRecommendation:
      "ارفع صور السيارات الفعلية في (المنتجات والخدمات) وادمجها مع خلفيات واقعية وشعار الشركة في تصميمات العروض.",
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
    trendingAngles: [
      "مقارنة حية: أفضل وحدة للاستثمار vs للسكن بنفس المقدم",
      "تحليل سريع لمناطق النمو الجديدة قبل زيادة الأسعار",
      "جولة واقعية في المشروع/الوحدة خلال 20 ثانية",
    ],
    keywords: ["مقدم", "قسط", "شقة", "فيلا", "سعر", "معاينة", "لوكيشن", "متاح"],
    publicReply: "أهلاً بحضرتك! بعتنالك ملف الوحدات بالمقدم والأقساط وموعد المعاينة المجانية في الخاص 🏢",
    dmOffer: (name, url) =>
      `أهلاً بك في ${name} 🏢 متاح لحضرتك *استشارة عقارية مجانية* ومقارنة وحدات مطابقة لميزانيتك + حجز معاينة من هنا:\n${url}`,
    leadMagnet: {
      title: "استشارة عقارية وجولة معاينة مجانية",
      description: "تفلتر العملاء الجادين وتبني ثقة فورية قبل أي التزام مالي.",
      ctaButton: "احجز معاينتك المجانية",
    },
    fusionRecommendation:
      "ارفع صور المشاريع الفعلية في (المنتجات والخدمات) وصورة المستشارين في (فريق العمل والخبرات) لدمجها داخل الإعلانات والريلز.",
    contentPack: [
      {
        type: "design",
        hook: "مقدم واضح + خطة سداد مفهومة قبل أي مكالمة",
        solution: "ملف وحدات مرتب وحاسبة أقساط فورية تساعد العميل الجاد",
        cta: "احجز معاينة مجانية من الرابط",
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
    trendingAngles: [
      "كواليس مشروع حقيقي + الأرقام التي تحققت في 30 ثانية",
      "رد فيديو سريع على أكثر سؤال يتكرر في الكومنتات",
      "رأي جريء في ترند الأسبوع داخل مجالك",
    ],
    keywords: ["تعاون", "استشارة", "شغل", "تفاصيل", "كورس", "ازاي", "رابط", "ممكن"],
    publicReply: "شكراً لتفاعلك! بعتلك رابط معرض الأعمال وتفاصيل الاستشارة المجانية في الرسائل ✨",
    dmOffer: (name, url) =>
      `أهلاً بك مع ${name} ✨ كل أعمالي وحساباتي الرسمية وطلب جلسة تعارف/استشارة مجانية هنا:\n${url}`,
    leadMagnet: {
      title: "مكالمة استشارة سريعة (15 دقيقة) مجاناً",
      description: "تحوّل المتابعين المتفاعلين إلى عملاء استشارات وتعاونات حقيقية.",
      ctaButton: "احجز مكالمتك المجانية",
    },
    fusionRecommendation:
      "ارفع صورك الشخصية الرسمية في (فريق العمل والخبرات) ولقطات بيئة العمل في (المقر والبيئة) لدمجها في كل محتوى.",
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
    trendingAngles: playbook.trendingAngles,
    commentIntentRules: {
      keywords: playbook.keywords,
      publicReplyTemplate: playbook.publicReply,
      dmOfferTemplate: playbook.dmOffer(params.brandName, liveUrl),
    },
    freeLeadMagnet: playbook.leadMagnet,
    mediaAssetGuidance: {
      studioCategories: ["المنتجات والخدمات", "المقر والبيئة", "فريق العمل والخبرات"],
      autoScrapeEndpoint: "https://studio.t2os.app/api/scrape",
      fusionRecommendation: playbook.fusionRecommendation,
      rawVideoEditingReady: true,
    },
    contentPack: playbook.contentPack,
    whatsappClosingScript: playbook.closing(params.brandName, liveUrl),
    source: "vertical_fallback",
    generatedAt: new Date().toISOString(),
  };
}

function normBrandKey(s: any): string {
  return String(s || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function buildAgentSwarmKnowledgeBlock(swarm: OrganicPainSwarmResult): string {
  const startTag = "[T2OS_ORGANIC_SWARM_RULES]";
  const endTag = "[/T2OS_ORGANIC_SWARM_RULES]";
  const lines = [
    startTag,
    `آخر تحديث لسرب التسويق الأورجانيك: ${swarm.generatedAt}`,
    `المصدر: ${swarm.source === "gemini_live_search" ? "بحث حي بالذكاء الاصطناعي (Google Search)" : "خطة القطاع المعتمدة"}`,
    `العرض المجاني لجذب العملاء (Lead Magnet): ${swarm.freeLeadMagnet.title} — ${swarm.freeLeadMagnet.description}`,
    `كلمات نية الشراء في التعليقات: ${swarm.commentIntentRules.keywords.join("، ")}`,
    `قالب الرد العام على التعليق: ${swarm.commentIntentRules.publicReplyTemplate}`,
    `قالب رسالة الخاص (DM) بالعرض المجاني: ${swarm.commentIntentRules.dmOfferTemplate}`,
    `نقاط ألم الجمهور المرصودة:\n${swarm.painPoints.map((p) => `- ${p}`).join("\n")}`,
    `المواضيع والزوايا الرائجة حالياً:\n${swarm.trendingAngles.map((a) => `- ${a}`).join("\n")}`,
    `سكريبت إغلاق الواتساب:\n${swarm.whatsappClosingScript}`,
    endTag,
  ];
  return lines.join("\n");
}

/**
 * Dynamic End-to-End Organic Marketing Swarm Runner & Auto-Wirer:
 * 1) Resolves canonical 3-system brand IDs (Ez-Zel / Tito Studio / T2 Sales Agent)
 * 2) Runs live Gemini + Google Search Grounding (merging cleanly over 7-vertical fallback)
 * 3) Persists intelligence into Ez-Zel brand state
 * 4) Syncs blueprint & deduplicated approved ideas into Tito Studio (/api/brands/:id/organic-swarm)
 * 5) Injects comment-intent keywords, public/DM offer rules & pain points into T2 Sales Agent (brands.update)
 */
export async function runAndWireOrganicSwarmForBrand(input: {
  brandId: string;
  brandName?: string;
  businessType?: string;
  appTemplate?: string;
  city?: string;
  dialect?: string;
  liveUrl?: string;
  productsSample?: string[];
  syncToStudio?: boolean;
  syncToAgent?: boolean;
  forceAi?: boolean;
}): Promise<OrganicPainSwarmResult> {
  const { getBrandRegistryState } = await import("./brandRegistryService");
  const { getUnifiedGrowthBrands, persistBrandUpdateAcrossEcosystem } = await import("./obsidianVaultService");
  const { titoStudioApi } = await import("./titoStudioApiClient");
  const { t2AgentApi } = await import("./t2AgentApiClient");

  const queryKey = normBrandKey(input.brandId);
  const regState = getBrandRegistryState();
  const regList = Object.values(regState?.brands || {});
  const regEntry = regList.find(
    (e) =>
      normBrandKey(e.canonicalId) === queryKey ||
      normBrandKey(e.slug) === queryKey ||
      normBrandKey(e.titoStudioClinicId) === queryKey ||
      normBrandKey(e.agentBrandId) === queryKey ||
      (Array.isArray(e.mergedFromIds) && e.mergedFromIds.some((m) => normBrandKey(m) === queryKey))
  );

  const unifiedBrands = getUnifiedGrowthBrands();
  const brand = unifiedBrands.find(
    (b: any) =>
      normBrandKey(b?.id) === queryKey ||
      normBrandKey(b?.slug) === queryKey ||
      (regEntry &&
        (normBrandKey(b?.id) === normBrandKey(regEntry.canonicalId) ||
          normBrandKey(b?.slug) === normBrandKey(regEntry.slug)))
  );

  const canonicalId = String(regEntry?.canonicalId || brand?.id || brand?.slug || input.brandId).trim();
  const studioClinicId = String(regEntry?.titoStudioClinicId || (brand as any)?.titoStudioClinicId || canonicalId).trim();
  const agentBrandId = String(regEntry?.agentBrandId || (brand as any)?.agentBrandId || regEntry?.slug || brand?.slug || canonicalId).trim();
  const brandName = String(input.brandName || regEntry?.name || brand?.name || canonicalId).trim();
  const businessType = String(input.businessType || regEntry?.businessType || brand?.businessType || "تجارة وخدمات").trim();
  const appTemplate = String(input.appTemplate || regEntry?.appTemplate || (brand as any)?.appTemplate || "").trim();
  const city = String(input.city || (brand as any)?.city || (brand as any)?.location || "مصر").trim();
  const dialect = String(input.dialect || (brand as any)?.dialect || "اللهجة المصرية الاحترافية").trim();
  const liveUrl = String(
    input.liveUrl || regEntry?.dedicatedLiveUrl || regEntry?.appUrl || (brand as any)?.liveUrl || (brand as any)?.vercelUrl || "https://t2os.app"
  ).trim();
  const productsSample = (
    Array.isArray(input.productsSample) && input.productsSample.length > 0
      ? input.productsSample
      : Array.isArray((brand as any)?.productsCatalog)
        ? (brand as any).productsCatalog.map((p: any) => String(p?.name || p || "").trim())
        : []
  )
    .filter(Boolean)
    .slice(0, 8);

  const baseResult = runBrandOrganicPainSwarm({
    brandId: canonicalId,
    brandName,
    businessType,
    appTemplate,
    city,
    liveUrl,
  });

  let finalResult: OrganicPainSwarmResult = { ...baseResult };

  // Dynamic AI discovery: Tier 1 (Google Search Grounding) -> Tier 2 (Pure Gemini JSON tailored to brand/catalog) -> Tier 3 (Vertical Playbook)
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const {
      ACTIVE_GEMINI_TEXT_MODELS,
      getNextHealthyGeminiKey,
      loadGeminiKeysFromEnv,
      markGeminiKeyFailure,
      markGeminiKeySuccess,
    } = await import("./geminiKeyPool");

    const prompt = `أنت قائد "سرب التسويق الأورجانيك" في منظومة T2OS. حلل السوق الفعلي وأحدث آلام العملاء والمواضيع الرائجة لهذا البراند واصنع خطة استحواذ عضوية جاهزة للربط الفوري مع الاستوديو ووكيل المبيعات.
البراند: ${brandName}
المجال: ${businessType}
المدينة/السوق: ${city}
اللهجة: ${dialect}
الرابط الحي: ${liveUrl}
أمثلة المنتجات/الخدمات: ${productsSample.join("، ") || "الخدمات الرئيسية"}

أرجع JSON صالح فقط (بدون أي نص أو markdown خارجه) بهذا الهيكل الدقيق:
{
  "painPoints": ["ألم حقيقي ملموس 1", "ألم 2", "ألم 3", "ألم 4"],
  "trendingAngles": ["زاوية ترند حالية 1", "زاوية ترند 2", "زاوية ترند 3"],
  "commentIntentRules": {
    "keywords": ["كلمة1", "كلمة2", "كلمة3", "كلمة4", "كلمة5", "كلمة6"],
    "publicReplyTemplate": "رد عام مختصر وودي على التعليق يدعو لتفقد الخاص/الواتساب",
    "dmOfferTemplate": "رسالة خاص احترافية تتضمن ${brandName} وعرضاً مجانياً واضحاً والرابط ${liveUrl}"
  },
  "freeLeadMagnet": {
    "title": "عنوان عرض مجاني/استشارة/كشف/معاينة مناسبة للمجال",
    "description": "وصف قصير لطريقة الاستفادة بدون مخاطرة",
    "ctaButton": "نص زر الحجز/الطلب"
  },
  "contentPack": [
    { "type": "design", "hook": "عنوان خاطف 1", "solution": "كيف يحل ${brandName} المشكلة", "cta": "دعوة واضحة للفعل", "visualPrompt": "وصف بصري للتصميم", "painPoint": "الألم المستهدف" },
    { "type": "post", "hook": "عنوان خاطف 2", "solution": "قيمة عملية وتصحيح مفهوم", "cta": "دعوة للتعليق أو واتساب", "visualPrompt": "وصف بصري للبوست", "painPoint": "الألم المستهدف" },
    { "type": "reel", "hook": "عنوان ريل خاطف 3", "solution": "فكرة مشهد 15 ثانية سريع الانتشار", "cta": "دعوة للرابط ${liveUrl}", "visualPrompt": "وصف مشاهد ريل 9:16", "painPoint": "الألم المستهدف" }
  ],
  "whatsappClosingScript": "رسالة إغلاق مبيعات جاهزة للواتساب تتضمن ${brandName} والرابط ${liveUrl}"
}`;

    const applyParsedSwarm = (parsed: any, src: "gemini_live_search" | "gemini_ai_tailored") => {
      const safeStrArr = (v: any, min = 2, max = 10) =>
        Array.isArray(v) && v.map((x) => String(x || "").trim()).filter(Boolean).length >= min
          ? v.map((x) => String(x || "").trim()).filter(Boolean).slice(0, max)
          : null;
      finalResult = {
        ...baseResult,
        source: src,
        painPoints: safeStrArr(parsed?.painPoints, 2, 6) || baseResult.painPoints,
        trendingAngles: safeStrArr(parsed?.trendingAngles, 2, 6) || baseResult.trendingAngles,
        commentIntentRules: {
          keywords: safeStrArr(parsed?.commentIntentRules?.keywords, 3, 14) || baseResult.commentIntentRules.keywords,
          publicReplyTemplate:
            String(parsed?.commentIntentRules?.publicReplyTemplate || "").trim() ||
            baseResult.commentIntentRules.publicReplyTemplate,
          dmOfferTemplate:
            String(parsed?.commentIntentRules?.dmOfferTemplate || "").trim() ||
            baseResult.commentIntentRules.dmOfferTemplate,
        },
        freeLeadMagnet: {
          title: String(parsed?.freeLeadMagnet?.title || "").trim() || baseResult.freeLeadMagnet.title,
          description: String(parsed?.freeLeadMagnet?.description || "").trim() || baseResult.freeLeadMagnet.description,
          ctaButton: String(parsed?.freeLeadMagnet?.ctaButton || "").trim() || baseResult.freeLeadMagnet.ctaButton,
        },
        contentPack:
          Array.isArray(parsed?.contentPack) && parsed.contentPack.length >= 2
            ? parsed.contentPack.slice(0, 5).map((item: any, idx: number) => ({
                type: item?.type === "reel" ? "reel" : item?.type === "post" ? "post" : idx === 2 ? "reel" : "design",
                hook: String(item?.hook || "").trim() || baseResult.contentPack[idx % baseResult.contentPack.length].hook,
                solution: String(item?.solution || "").trim() || baseResult.contentPack[idx % baseResult.contentPack.length].solution,
                cta: String(item?.cta || "").trim() || baseResult.contentPack[idx % baseResult.contentPack.length].cta,
                visualPrompt: String(item?.visualPrompt || "").trim() || undefined,
                painPoint: String(item?.painPoint || "").trim() || undefined,
              }))
            : baseResult.contentPack,
        whatsappClosingScript:
          String(parsed?.whatsappClosingScript || "").trim() || baseResult.whatsappClosingScript,
        generatedAt: new Date().toISOString(),
      };
    };

    const allKeys = loadGeminiKeysFromEnv();
    const model = ACTIVE_GEMINI_TEXT_MODELS[0] || "gemini-3.1-flash-lite";
    let aiSucceeded = false;

    // Tier 1: Try Google Search Grounding first
    const searchKey = getNextHealthyGeminiKey(model);
    if (searchKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: searchKey });
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { tools: [{ googleSearch: {} }], temperature: 0.4 },
        });
        const rawText = String(response?.text || "").trim();
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          applyParsedSwarm(JSON.parse(jsonMatch[0]), "gemini_live_search");
          markGeminiKeySuccess(searchKey, model);
          aiSucceeded = true;
        }
      } catch {
        // Do not poison plain text generation cooldown when only googleSearch grounding quota is exhausted
      }
    }

    // Tier 2: Pure Gemini JSON reasoning across rotated keys & models (fast, high quota, tailored to brand)
    if (!aiSucceeded && allKeys.length > 0) {
      const candidateModels = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
      outerLoop: for (const m of candidateModels) {
        for (const k of allKeys.slice(0, 3)) {
          try {
            const ai = new GoogleGenAI({ apiKey: k });
            const response = await ai.models.generateContent({
              model: m,
              contents: prompt,
              config: { responseMimeType: "application/json", temperature: 0.45 },
            });
            const rawText = String(response?.text || "").trim();
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              applyParsedSwarm(JSON.parse(jsonMatch[0]), "gemini_ai_tailored");
              markGeminiKeySuccess(k, m);
              aiSucceeded = true;
              break outerLoop;
            }
          } catch (err2: any) {
            markGeminiKeyFailure(k, m, err2?.message || "organic swarm tier2 error");
          }
        }
      }
    }
  } catch {}

  const errorNotes: string[] = [];
  let persisted = false;
  let studioSynced = false;
  let savedIdeasCount = 0;
  let agentSynced = false;

  // 1) Persist into Ez-Zel brand state
  try {
    persistBrandUpdateAcrossEcosystem(canonicalId, {
      organicSwarm: finalResult,
      lastOrganicSwarmAt: finalResult.generatedAt,
      strategicPainPoints: finalResult.painPoints,
    } as any);
    persisted = true;
  } catch (e: any) {
    errorNotes.push(`ez-zel persist: ${e?.message || e}`);
  }

  // 2) Wire into Tito Studio (clinic doc + deduplicated approved ideas bank)
  if (input.syncToStudio !== false) {
    try {
      const studioRes: any = await titoStudioApi.syncOrganicSwarmToStudio(studioClinicId, {
        ...finalResult,
        canonicalBrandId: canonicalId,
      });
      studioSynced = Boolean(studioRes?.success);
      savedIdeasCount = Number(studioRes?.savedIdeasCount || 0);
    } catch (e: any) {
      errorNotes.push(`studio sync: ${e?.message || e}`);
    }
  }

  // 3) Wire into T2 Sales Agent (comment-intent rules, DM offer & pain points knowledge)
  if (input.syncToAgent !== false) {
    try {
      const swarmBlock = buildAgentSwarmKnowledgeBlock(finalResult);
      const closingRules = [
        `عرض الجذب المجاني: ${finalResult.freeLeadMagnet.title}`,
        `كلمات نية الشراء: ${finalResult.commentIntentRules.keywords.join("، ")}`,
        `الرد العام: ${finalResult.commentIntentRules.publicReplyTemplate}`,
        `رسالة الخاص/الواتساب: ${finalResult.commentIntentRules.dmOfferTemplate}`,
      ].join("\n");

      await t2AgentApi.executeExternalAction(agentBrandId, "brands", "update", {
        closingRules,
        knowledgeText: swarmBlock,
      });
      agentSynced = true;
    } catch (e: any) {
      errorNotes.push(`agent sync: ${e?.message || e}`);
    }
  }

  finalResult.wiring = {
    persisted,
    studioSynced,
    studioClinicId,
    savedIdeasCount,
    agentSynced,
    agentBrandId,
    ...(errorNotes.length ? { errorNotes } : {}),
  };

  return finalResult;
}
