/**
 * Sovereign Brand Vault for The Shadow (D:\ez-zel-)
 * Single Source of Truth unifying:
 * 1. All 17 production brands from Tito Content Studio (Firebase).
 * 2. Operational conversational bots, pricing catalogs, and live WhatsApp numbers from Tito Agent.
 * 
 * Auto-generated & verified by The Shadow Core Engine.
 */

export interface ServiceItem {
  name: string;
  price?: string | number;
  details?: string;
  unit?: string;
  imageUrl?: string;
}

export interface BrandConfig {
  id: string;
  studioId?: string;
  name: string;
  englishName?: string;
  category: string;
  source: 'unified' | 'studio' | 'agent';
  status: 'شغال' | 'متوقف';
  conversationsCount: number;
  phone: string;
  whatsapp: string;
  primaryColor: string;
  accentColor: string;
  logoUrl?: string;
  address?: string;
  locationUrl?: string;
  metaPageId?: string;
  metaPageName?: string;
  metaPageToken?: string;
  metaToken?: string;
  subscriptionPlan: string;
  catalog: Record<string, ServiceItem | any>;
  pricingRules?: Record<string, any>;
  systemPrompt?: string;
  knowledgeText?: string;
}

export const BRAND_VAULT: Record<string, BrandConfig> = {
  "t2_digital_os": {
    "id": "t2_digital_os",
    "studioId": "1",
    "name": "T2OS | تي تو أو إس — منصة الحلول الرقمية لتطوير الأعمال",
    "englishName": "T2OS Digital Solutions for Business Development",
    "category": "منصة الحلول الرقمية لتطوير الأعمال بالذكاء الاصطناعي",
    "source": "unified",
    "status": "شغال",
    "conversationsCount": 0,
    "phone": "01013372674",
    "whatsapp": "01013372674",
    "primaryColor": "#f59e0b",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/fYp5VRYb/1000053833.jpg",
    "address": "القاهرة الجديدة • التجمع الخامس • مصر",
    "subscriptionPlan": "الماستر السيادي (غير محدود)",
    "catalog": {
      "trial_week": {
        "name": "تجربة مجانية متكاملة لمدة 7 أيام",
        "price": "0 ج.م",
        "details": "تطبيق وتأسيس هوية باسم البراند + خطة محتوى وتصميمات وريلز + تجربة سرب التسويق ووكيل الواتساب"
      },
      "growth_6000": {
        "name": "باقة النمو الاحترافية (3 منصات + متجر/تطبيق مستقل + 50% إعلانات)",
        "price": "6,000 ج.م / شهر",
        "details": "3,000 ج.م محفظة إعلانات ممولة + تطبيق بمستودع مستقل على Vercel + 3 منصات متصلة + وكيل مبيعات واتساب 24/7"
      },
      "scale_20000": {
        "name": "باقة التوسع والأعمال (5 منصات + دومين .com مباشر + 50% إعلانات)",
        "price": "20,000 ج.م / شهر",
        "details": "10,000 ج.م محفظة إعلانات ممولة + دومين رسمي مباشر طوال فترة الاشتراك + 5 منصات + سرب التسويق المتكامل"
      },
      "sovereign_50000": {
        "name": "باقة السيادة المؤسسية VIP (8 منصات + دومين .com مباشر + 50% إعلانات)",
        "price": "50,000 ج.م / شهر",
        "details": "25,000 ج.م محفظة إعلانات ممولة + دومين رسمي مباشر + 8 منصات كاملة + إنتاج فيديو وسرب كشافة العملاء بأقصى طاقة"
      }
    },
    "systemPrompt": "أنت جارفيس، المستشار التنفيذي لمنصة تي تو أو إس للحلول الرقمية لتطوير الأعمال (T2OS Digital Solutions for Business Development)، تتحدث باللهجة المصرية الراقية وتساعد رواد الأعمال والشركات على تنظيم وتطوير ومضاعفة مبيعاتهم بأتمتة الذكاء الاصطناعي."
  },
  "crystal_teeth": {
    "id": "crystal_teeth",
    "studioId": "2",
    "name": "عيادة كريستال لطب الأسنان",
    "englishName": "Crystal teeth of ITALI",
    "category": "رعاية صحية وطب أسنان",
    "source": "studio",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01152751755",
    "whatsapp": "01152751755",
    "primaryColor": "#2563eb",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/HfgMpWJ3/image.png",
    "address": "أول فيصل، أعلى معرض سيارات الأبيض، برج النصر، الدور الـ 2",
    "locationUrl": "https://share.google/djfW2bSBONbrFRTEY",
    "metaPageId": "507456179126127",
    "metaPageName": "Crystal teeth of ITALI",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "خطة المؤسسات الموحدة",
    "catalog": {
      "implants": {
        "name": "زراعة الأسنان الفورية وتجميل الفكين بأحدث التقنيات الألمانية",
        "price": "كشف واستشارة مجانية"
      },
      "hollywoodSmile": {
        "name": "ابتسامة هوليود وفينير وعدسات إيماكس عالية الدقة",
        "price": "عروض تقسيط متاحة"
      },
      "teethCleaning": {
        "name": "تنظيف الجير وتلميع الأسنان وإزالة التصبغات بجهاز الكافيترون",
        "price": "جلسة سريعة بدون ألم"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت المساعد الذكي الرسمي لـ عيادة كريستال لطب الأسنان. تتواصل مع العملاء باحترافية وتجيب عن الاستفسارات وتجمع متطلبات الخدمة لتأكيد الحجز."
  },
  "socotra_dental": {
    "id": "socotra_dental",
    "studioId": "3",
    "name": "عيادة سقطرى لطب الأسنان",
    "englishName": "Socotra dental clinic",
    "category": "رعاية صحية وطب أسنان",
    "source": "studio",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01114474774",
    "whatsapp": "01114474774",
    "primaryColor": "#2563eb",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/SDhsnLQM/image.png",
    "address": "447 شارع الملك فيصل، محطة مدكور، فوق صيدلية العزبي",
    "locationUrl": "https://share.google/hJzQd8FV5R7zuZm6h",
    "metaPageId": "115267591569812",
    "metaPageName": "Socotra dental clinic",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "خطة المؤسسات الموحدة",
    "catalog": {
      "implants": {
        "name": "زراعة الأسنان الفورية وتجميل الفكين بأحدث التقنيات الألمانية",
        "price": "كشف واستشارة مجانية"
      },
      "hollywoodSmile": {
        "name": "ابتسامة هوليود وفينير وعدسات إيماكس عالية الدقة",
        "price": "عروض تقسيط متاحة"
      },
      "teethCleaning": {
        "name": "تنظيف الجير وتلميع الأسنان وإزالة التصبغات بجهاز الكافيترون",
        "price": "جلسة سريعة بدون ألم"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت المساعد الذكي الرسمي لـ عيادة سقطرى لطب الأسنان. تتواصل مع العملاء باحترافية وتجيب عن الاستفسارات وتجمع متطلبات الخدمة لتأكيد الحجز."
  },
  "alkhalig_dental": {
    "id": "alkhalig_dental",
    "studioId": "4",
    "name": "عيادة الخليج لطب الأسنان",
    "englishName": "Alkhalig dental center",
    "category": "رعاية صحية وطب أسنان",
    "source": "studio",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01040441411",
    "whatsapp": "01040441411",
    "primaryColor": "#bba775",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/QFh9K9Yx/image.png",
    "address": "1 شارع العشرين فيصل، أعلى دريم ستور",
    "locationUrl": "https://share.google/FMI1vHif2Ka4cUjFf",
    "metaPageId": "517588714769965",
    "metaPageName": "Alkhalig dental centers",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "خطة المؤسسات الموحدة",
    "catalog": {
      "implants": {
        "name": "زراعة الأسنان الفورية وتجميل الفكين بأحدث التقنيات الألمانية",
        "price": "كشف واستشارة مجانية"
      },
      "hollywoodSmile": {
        "name": "ابتسامة هوليود وفينير وعدسات إيماكس عالية الدقة",
        "price": "عروض تقسيط متاحة"
      },
      "teethCleaning": {
        "name": "تنظيف الجير وتلميع الأسنان وإزالة التصبغات بجهاز الكافيترون",
        "price": "جلسة سريعة بدون ألم"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت المساعد الذكي الرسمي لـ عيادة الخليج لطب الأسنان. تتواصل مع العملاء باحترافية وتجيب عن الاستفسارات وتجمع متطلبات الخدمة لتأكيد الحجز."
  },
  "dental_district": {
    "id": "dental_district",
    "studioId": "5",
    "name": "عيادة حي الأسنان",
    "englishName": "Dental District",
    "category": "رعاية صحية وطب أسنان",
    "source": "studio",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01114664644",
    "whatsapp": "01114664644",
    "primaryColor": "#554835",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/gMC459QD/image.png",
    "address": "تقاطع شارع الثلاثيني _ مع شارع العشرين - فيصل",
    "locationUrl": "https://share.google/cdAfHTXeDY3zGOoB5",
    "metaPageId": "143504448855677",
    "metaPageName": "Dental District ",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "خطة المؤسسات الموحدة",
    "catalog": {
      "implants": {
        "name": "زراعة الأسنان الفورية وتجميل الفكين بأحدث التقنيات الألمانية",
        "price": "كشف واستشارة مجانية"
      },
      "hollywoodSmile": {
        "name": "ابتسامة هوليود وفينير وعدسات إيماكس عالية الدقة",
        "price": "عروض تقسيط متاحة"
      },
      "teethCleaning": {
        "name": "تنظيف الجير وتلميع الأسنان وإزالة التصبغات بجهاز الكافيترون",
        "price": "جلسة سريعة بدون ألم"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت المساعد الذكي الرسمي لـ عيادة حي الأسنان. تتواصل مع العملاء باحترافية وتجيب عن الاستفسارات وتجمع متطلبات الخدمة لتأكيد الحجز."
  },
  "mecca_dental": {
    "id": "mecca_dental",
    "studioId": "6",
    "name": "عيادة مكة لطب الأسنان",
    "englishName": "Mecca dental clinic",
    "category": "رعاية صحية وطب أسنان",
    "source": "studio",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01040111001",
    "whatsapp": "01040111001",
    "primaryColor": "#ecda8e",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/xtGZd05V/image.png",
    "address": "شارع عباس علي عيسي متفرع من شارع ترعه زنين أمام شارع عشره واعلي اسماك بيبو الثلاثين الدور الاول",
    "locationUrl": "",
    "metaPageId": "700014333205238",
    "metaPageName": "Mecca dental clinic",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "خطة المؤسسات الموحدة",
    "catalog": {
      "implants": {
        "name": "زراعة الأسنان الفورية وتجميل الفكين بأحدث التقنيات الألمانية",
        "price": "كشف واستشارة مجانية"
      },
      "hollywoodSmile": {
        "name": "ابتسامة هوليود وفينير وعدسات إيماكس عالية الدقة",
        "price": "عروض تقسيط متاحة"
      },
      "teethCleaning": {
        "name": "تنظيف الجير وتلميع الأسنان وإزالة التصبغات بجهاز الكافيترون",
        "price": "جلسة سريعة بدون ألم"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت المساعد الذكي الرسمي لـ عيادة مكة لطب الأسنان. تتواصل مع العملاء باحترافية وتجيب عن الاستفسارات وتجمع متطلبات الخدمة لتأكيد الحجز."
  },
  "tito_media": {
    "id": "tito_media",
    "studioId": "brand_1779847291377",
    "name": "تيتو ميديا",
    "englishName": "T2 Media",
    "category": "تسويق ونمو رقمي وأتمتة",
    "source": "unified",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01030956097",
    "whatsapp": "01030956097",
    "primaryColor": "#6366f1",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/FLBkWxb5/image.png",
    "address": "مصر و الوطن العربي",
    "locationUrl": "",
    "metaPageId": "111155044732876",
    "metaPageName": "تيتو ميديا  - T2 Media",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "تجربة مجانية 7 أيام",
    "catalog": {
      "saasBots": {
        "name": "بناء وكلاء الذكاء الاصطناعي والأتمتة السحابية للشركات",
        "price": "باقات شهرية وحلول مخصصة"
      },
      "growthMarketing": {
        "name": "إدارة الحملات الإعلانية الممولة وتأسيس العلامة التجارية",
        "price": "إشراف كامل واستراتيجيات نمو ROI"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت تيتو، مطور أعمال وخبير النمو والتسويق الرقمي لمنظومة T2 Media. تقدم المشورة والخطط التسويقية وحلول الذكاء الاصطناعي للشركات."
  },
  "al_shomoukh_dentistry": {
    "id": "al_shomoukh_dentistry",
    "studioId": "brand_1786261318926",
    "name": "الشموخ لطب الأسنان",
    "englishName": "Al-Shomoukh Dentistry",
    "category": "رعاية صحية وطب أسنان",
    "source": "studio",
    "status": "متوقف",
    "conversationsCount": 0,
    "phone": "01114844884",
    "whatsapp": "201114844884",
    "primaryColor": "#0f766e",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/Xr4C7S3X/image.png",
    "address": "أول فيصل، أعلى معرض سيارات الأبيض، برج النصر، الدور السادس",
    "locationUrl": "https://maps.app.goo.gl/B3FhpYjyQxVzqfRy7",
    "metaPageId": "1036068363157622",
    "metaPageName": "Dr. Abdelaziz Moussa - Al-shomoukh Dentistry",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "خطة المؤسسات الموحدة",
    "catalog": {
      "implants": {
        "name": "زراعة الأسنان الفورية وتجميل الفكين بأحدث التقنيات الألمانية",
        "price": "كشف واستشارة مجانية"
      },
      "hollywoodSmile": {
        "name": "ابتسامة هوليود وفينير وعدسات إيماكس عالية الدقة",
        "price": "عروض تقسيط متاحة"
      },
      "teethCleaning": {
        "name": "تنظيف الجير وتلميع الأسنان وإزالة التصبغات بجهاز الكافيترون",
        "price": "جلسة سريعة بدون ألم"
      }
    },
    "pricingRules": {
      "currency": "EGP / SAR"
    },
    "systemPrompt": "أنت المساعد الذكي الرسمي لـ الشموخ لطب الأسنان. تتواصل مع العملاء باحترافية وتجيب عن الاستفسارات وتجمع متطلبات الخدمة لتأكيد الحجز."
  },
  "clean_master": {
    "id": "clean_master",
    "studioId": "brand_1788540631941",
    "name": "كلين ماستر",
    "englishName": "Clean Master",
    "category": "خدمات عامة وحجوزات",
    "source": "unified",
    "status": "شغال",
    "conversationsCount": 0,
    "phone": "201013373634",
    "whatsapp": "201013373634",
    "primaryColor": "#0d9488",
    "accentColor": "#38bdf8",
    "logoUrl": "https://i.ibb.co/Kc8C6fkx/image.png",
    "address": "المهندسين الجيزة",
    "locationUrl": "https://cleanmaster-lac.vercel.app/",
    "metaPageId": "355285914324865",
    "metaPageName": "كلين ماستر clean master",
    "metaToken": "EAAaEIxaL5OsBRDqt5YIdeWEbZCuU3oNoc1AnXAkiFKa8iLbQ5rUKi8TzrNXgbW5TIQwUZB3svnKiwm77XFZCM78ccb9RFRb3Ig7wzNANZAB61heN7Q8hX2Iznyxh4KyZCOuUmxZCjbuQAmSZAkZC5csct7LxelHMEL9tA73ToUGWqEO5fcb7tzo0jPa0pc0Co2YYOnjBZBKpD2DFNIl0ZAguHGnewAgEN2sXNXI9YxmWahdVQ4boWA7KPZC8rrjGXxfj3MZB91BjOp4IAz2sQhliDgEXuLA4GG1HG2m7pOAZC",
    "subscriptionPlan": "VIP غير محدود",
    "catalog": {
      "mosqueCarpets": {
        "name": "غسيل سجاد وموكيت المساجد ودور العبادة بالبخار الحار",
        "price": "7 ج.م / م²",
        "details": "غسيل في المكان بماكينات ضغط وشفط إيطالية وتجفيف فوري"
      },
      "homeDeepCleaning": {
        "name": "تنظيف وتطهير المنازل والشقق ما بعد التشطيب والمفروشة",
        "price": "10 - 14 ج.م / م²",
        "details": "تطهير شامل للأرضيات والرخام والحمامات والمطابخ"
      },
      "sofaUpholstery": {
        "name": "غسيل وتطهير أطقم الكنب والإنتريهات بالرغوة الجافة",
        "price": "450 ج.م / طقم",
        "details": "إزالة أصعب البقع والتعقيم بالبخار الحار"
      }
    },
    "pricingRules": {
      "minimumOrder": 300,
      "inspectionFee": 0,
      "electronicDiscountPct": 10,
      "currency": "EGP"
    },
    "systemPrompt": "أنت مسؤول خدمة العملاء والحجوزات الرسمي لشركة كلين ماستر. تتحدث بلهجة مصرية محترفة وسريعة وتقوم بتأكيد مواعيد الزيارة والعناوين وتوضيح الأسعار والخصومات."
  }
};

export const getBrandConfig = (brandId: string): BrandConfig | undefined => {
  return BRAND_VAULT[brandId];
};

export const getAllBrands = (): BrandConfig[] => {
  return Object.values(BRAND_VAULT);
};

export const getBrandsByCategory = (category: string): BrandConfig[] => {
  return Object.values(BRAND_VAULT).filter(b => b.category === category);
};

export const getBrandByPhone = (phone: string): BrandConfig | undefined => {
  const clean = phone.replace(/[^0-9]/g, '');
  return Object.values(BRAND_VAULT).find(b => {
    const bPhone = (b.phone || '').replace(/[^0-9]/g, '');
    const bWa = (b.whatsapp || '').replace(/[^0-9]/g, '');
    return bPhone.endsWith(clean) || bWa.endsWith(clean) || clean.endsWith(bPhone) || clean.endsWith(bWa);
  });
};

export const getBrandByMetaPageId = (pageId: string): BrandConfig | undefined => {
  return Object.values(BRAND_VAULT).find(b => b.metaPageId === pageId);
};
