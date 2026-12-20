export type CanonicalAppTemplate =
  | 'products_erp'
  | 'services_booking'
  | 'car_rental'
  | 'real_estate'
  | 'restaurant'
  | 'cafe'
  | 'personal_brand';

export interface BrandArchetypeInput {
  appTemplate?: string;
  templateId?: string;
  category?: string;
  businessType?: string;
  industry?: string;
  name?: string;
  slug?: string;
}

const PRODUCTS_TEMPLATE_IDS = new Set([
  'products_erp',
  'products_erp_pos',
  'ecommerce_store',
  'battah',
  'shipping_logistics',
]);

const SERVICES_TEMPLATE_IDS = new Set([
  'services_booking',
  'services_bookings_crm',
  'clean_master',
  'medical_clinic',
]);

const EXPLICIT_AUTO_PARTS_OR_RETAIL_RE =
  /قطع\s*غيار|auto\s*parts|spare\s*parts|مستحضرات\s*تجميل|مكياج|سيروم|كريم|skincare|cosmetics|عطور|عطر|بخور|عود|مسك|perfume|fragrance|ملابس|أزياء|شوز|أحذية|شنط|إلكترونيات|موبايلات|سوبر\s*ماركت|أثاث|ساعات|مجوهرات|هدايا|دروب\s*شيب|متجر\s*إلكتروني|ecommerce|shopify|retail|pos/i;

const CAR_RENTAL_RE =
  /تأجير\s*سيار|إيجار\s*سيار|ايجار\s*سيار|ليموزين|تأجير\s*أسطول|car\s*rental|rent\s*a\s*car|limousine/i;

const REAL_ESTATE_RE =
  /عقار(?:ات)?|استثمار\s*عقاري|تسويق\s*عقاري|شقق\s*للبيع|كمبوند|وسيط\s*عقاري|real\s*estate|realty|properties/i;

const CAFE_RE =
  /كافيه|كافية|مقهى|قهوة\s*مختصة|كوفي\s*شوب|إسبريسو|اسبريسو|محمصة|cafe|coffee\s*shop|roastery|espresso/i;

const RESTAURANT_RE =
  /مطعم|مطاعم|مشويات|مأكولات|وجبات|برجر|بيتزا|شاورما|مطبخ\s*سحابي|restaurant|bistro|grill|kitchen/i;

const PERSONAL_BRAND_RE =
  /براند\s*شخصي|هوية\s*شخصية|صانع\s*محتوى|مؤثر|يوتيوبر|بلوجر|انفلونسر|بودكاست|كوتش|مدرب\s*شخصي|متحدث|بورتفوليو|معرض\s*أعمال|personal\s*brand|creator|influencer|portfolio|coach|bio\s*link|linktree/i;

const EXPLICIT_SERVICE_BOOKING_RE =
  /عياد(?:ة|ات)|طبيب|دكتور|أسنان|اسنان|مستشف|مركز\s*تجميل|صالون|بيوتي\s*سنتر|ليزر|تنظيف|نظاف|تعقيم|صيان(?:ة|ات)|تكييف|سباك|كهرب|تشطيب|استشار|حجز|حجوزات|كشف|clinic|dental|medical|doctor|salon|spa|clean|repair|maintenance|booking|service/i;

const GENERAL_PRODUCT_RE =
  /متجر|بيع|منتج|منتجات|مبيعات|تجارة|شراء|طلب\s*أونلاين|store|shop/i;

export function isMedicalClinicBrand(input?: BrandArchetypeInput | null): boolean {
  if (!input) return false;
  const txt = `${input.appTemplate || ''} ${input.templateId || ''} ${input.category || ''} ${input.businessType || ''} ${input.industry || ''} ${input.name || ''}`;
  return /medical_clinic|عياد|أسنان|اسنان|طبيب|دكتور|مستشف|clinic|dental|medical/i.test(txt);
}

export function isShippingBrand(input?: BrandArchetypeInput | null): boolean {
  if (!input) return false;
  const txt = `${input.appTemplate || ''} ${input.templateId || ''} ${input.category || ''} ${input.businessType || ''} ${input.industry || ''} ${input.name || ''}`;
  return /shipping_logistics|شحن|توصيل|لوجست|بوليص|courier|shipping|logistics/i.test(txt);
}

export function classifyBrandArchetype(input?: BrandArchetypeInput | null): CanonicalAppTemplate {
  if (!input) return 'products_erp';

  const explicitTemplate = String(input.appTemplate || '').trim().toLowerCase();
  if (explicitTemplate === 'car_rental' || explicitTemplate === 'master_key_car_rental') return 'car_rental';
  if (explicitTemplate === 'real_estate' || explicitTemplate === 'nile_real_estate') return 'real_estate';
  if (explicitTemplate === 'restaurant' || explicitTemplate === 'harb_restaurant') return 'restaurant';
  if (explicitTemplate === 'cafe' || explicitTemplate === 'sehraya_cafe') return 'cafe';
  if (explicitTemplate === 'personal_brand' || explicitTemplate === 'creator_portfolio' || explicitTemplate === 'portfolio') return 'personal_brand';
  if (explicitTemplate === 'products_erp' || explicitTemplate === 'products_erp_pos') return 'products_erp';
  if (explicitTemplate === 'services_booking' || explicitTemplate === 'services_bookings_crm' || explicitTemplate === 'medical_clinic') {
    return 'services_booking';
  }

  const tplId = String(input.templateId || input.category || '').trim().toLowerCase();
  if (tplId === 'car_rental' || tplId === 'master_key_car_rental') return 'car_rental';
  if (tplId === 'real_estate' || tplId === 'nile_real_estate') return 'real_estate';
  if (tplId === 'restaurant' || tplId === 'harb_restaurant') return 'restaurant';
  if (tplId === 'cafe' || tplId === 'sehraya_cafe') return 'cafe';
  if (tplId === 'personal_brand' || tplId === 'creator_portfolio' || tplId === 'portfolio') return 'personal_brand';
  if (PRODUCTS_TEMPLATE_IDS.has(tplId)) return 'products_erp';
  if (SERVICES_TEMPLATE_IDS.has(tplId)) return 'services_booking';

  const slugLower = String(input.slug || '').trim().toLowerCase();
  if (slugLower === 'auto-house' || slugLower.includes('auto_house')) {
    return 'products_erp';
  }

  const combinedText = `${input.businessType || ''} ${input.industry || ''} ${input.category || ''} ${input.name || ''}`.trim();
  if (!combinedText) return 'products_erp';

  // Auto spare parts & retail overrides MUST beat "car_rental" so spare parts stay products_erp
  if (EXPLICIT_AUTO_PARTS_OR_RETAIL_RE.test(combinedText) && !CAR_RENTAL_RE.test(combinedText) && !CAFE_RE.test(combinedText) && !RESTAURANT_RE.test(combinedText)) {
    return 'products_erp';
  }
  if (CAR_RENTAL_RE.test(combinedText)) return 'car_rental';
  if (REAL_ESTATE_RE.test(combinedText)) return 'real_estate';
  if (CAFE_RE.test(combinedText)) return 'cafe';
  if (RESTAURANT_RE.test(combinedText)) return 'restaurant';
  if (PERSONAL_BRAND_RE.test(combinedText)) return 'personal_brand';
  if (EXPLICIT_AUTO_PARTS_OR_RETAIL_RE.test(combinedText)) return 'products_erp';
  if (EXPLICIT_SERVICE_BOOKING_RE.test(combinedText)) return 'services_booking';
  if (GENERAL_PRODUCT_RE.test(combinedText)) return 'products_erp';
  return 'products_erp';
}

export function getCanonicalAppUrl(slug: string, template: CanonicalAppTemplate | string): string {
  const cleanSlug =
    String(slug || 'app')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'app';

  const tpl = String(template || 'products_erp').trim().toLowerCase();
  if (tpl === 'shipping_logistics') {
    const shippingBase = (process.env.SHIPPING_MULTI_TENANT_URL || '').trim().replace(/\/$/, '');
    if (shippingBase) return `${shippingBase}/?tenant=${encodeURIComponent(cleanSlug)}`;
  }

  if (tpl === 'car_rental' || tpl === 'master_key_car_rental') {
    const base = (process.env.CAR_RENTAL_MULTI_TENANT_URL || 'https://t2os-car-rental.vercel.app').replace(/\/$/, '');
    return `${base}/?tenant=${encodeURIComponent(cleanSlug)}`;
  }
  if (tpl === 'real_estate' || tpl === 'nile_real_estate') {
    const base = (process.env.REAL_ESTATE_MULTI_TENANT_URL || 'https://nile-real-estate-demo.vercel.app').replace(/\/$/, '');
    return `${base}/?tenant=${encodeURIComponent(cleanSlug)}`;
  }
  if (tpl === 'restaurant' || tpl === 'harb_restaurant') {
    const base = (process.env.RESTAURANT_MULTI_TENANT_URL || 'https://harb-rosy.vercel.app').replace(/\/$/, '');
    return `${base}/?tenant=${encodeURIComponent(cleanSlug)}`;
  }
  if (tpl === 'cafe' || tpl === 'sehraya_cafe') {
    const base = (process.env.CAFE_MULTI_TENANT_URL || 'https://sahraya-cafe.vercel.app').replace(/\/$/, '');
    return `${base}/?tenant=${encodeURIComponent(cleanSlug)}`;
  }
  if (tpl === 'personal_brand' || tpl === 'creator_portfolio' || tpl === 'portfolio') {
    const publicBase = (process.env.PUBLIC_BASE_URL || 'https://t2os.app').replace(/\/+$/, '');
    return `${publicBase}/app/${encodeURIComponent(cleanSlug)}`;
  }

  const isServices = tpl === 'services_booking' || tpl === 'services_bookings_crm' || tpl === 'medical_clinic' || tpl === 'clean_master';
  const wildcardDomain = isServices
    ? (process.env.CLEAN_MASTER_WILDCARD_DOMAIN || '').trim()
    : (process.env.BATTAH_WILDCARD_DOMAIN || '').trim();

  if (wildcardDomain) {
    const cleanDomain = wildcardDomain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    return `https://${cleanSlug}.${cleanDomain}`;
  }

  const baseUrl = (isServices
    ? process.env.CLEAN_MASTER_MULTI_TENANT_URL || 'https://book.t2os.app'
    : process.env.BATTAH_MULTI_TENANT_URL || 'https://store.t2os.app'
  ).replace(/\/$/, '');

  const routePrefix = isServices ? 'b' : 's';
  return `${baseUrl}/${routePrefix}/${encodeURIComponent(cleanSlug)}`;
}

export function buildSpecializedAdminSsoUrl(
  appUrl: string,
  template: CanonicalAppTemplate | string,
  ssoToken: string
): string {
  const cleanUrl = String(appUrl || '').split('#')[0];
  if (!cleanUrl) return '';
  const sep = cleanUrl.includes('?') ? '&' : '?';
  const tok = encodeURIComponent(ssoToken);
  const tpl = String(template || 'products_erp').trim().toLowerCase();

  if (tpl === 'real_estate' || tpl === 'nile_real_estate') {
    return `${cleanUrl}${sep}ssoToken=${tok}#/admin`;
  }
  if (tpl === 'restaurant' || tpl === 'harb_restaurant' || tpl === 'cafe' || tpl === 'sehraya_cafe') {
    return `${cleanUrl}${sep}ssoToken=${tok}&admin=1`;
  }
  if (tpl === 'car_rental' || tpl === 'master_key_car_rental') {
    return `${cleanUrl}${sep}ssoToken=${tok}&tab=dashboard`;
  }
  if (tpl === 'personal_brand' || tpl === 'creator_portfolio' || tpl === 'portfolio') {
    return `${cleanUrl}${sep}ssoToken=${tok}#admin`;
  }
  if (tpl === 'services_booking' || tpl === 'services_bookings_crm' || tpl === 'medical_clinic') {
    return `${cleanUrl}${sep}ssoToken=${tok}#admin`;
  }
  return `${cleanUrl}${sep}ssoToken=${tok}#dashboard`;
}

export interface ArchetypeLabels {
  archetype: CanonicalAppTemplate;
  badgeText: string;
  itemSingular: string;
  itemPlural: string;
  actionLabel: string;
  metricLabel: string;
  adminLabel: string;
  defaultAgentPolicy: string;
}

export function getArchetypeLabels(template: CanonicalAppTemplate): ArchetypeLabels {
  if (template === 'car_rental') {
    return {
      archetype: 'car_rental',
      badgeText: 'تطبيق تأجير سيارات VIP • أسطول وعقود وحجوزات',
      itemSingular: 'السيارة',
      itemPlural: 'أسطول السيارات',
      actionLabel: 'حجز سيارة',
      metricLabel: 'العقود والحجوزات',
      adminLabel: 'إدارة الأسطول والعقود وحاسبة الإيجار',
      defaultAgentPolicy:
        'تحديد نوع السيارة ومدة الإيجار ومكان الاستلام مع توضيح شروط التأمين ورخصة القيادة.',
    };
  }
  if (template === 'real_estate') {
    return {
      archetype: 'real_estate',
      badgeText: 'تطبيق عقارات ذكي • وحدات ومعاينات وحاسبة أقساط',
      itemSingular: 'الوحدة العقارية',
      itemPlural: 'الوحدات والمشروعات',
      actionLabel: 'حجز معاينة',
      metricLabel: 'المعاينات',
      adminLabel: 'إدارة الوحدات والمعاينات والاستثمار العقاري',
      defaultAgentPolicy:
        'تنسيق معاينات ميدانية مع عرض خطط السداد والمقدم والأقساط حسب ميزانية العميل.',
    };
  }
  if (template === 'restaurant') {
    return {
      archetype: 'restaurant',
      badgeText: 'تطبيق مطعم متكامل • منيو طلبات وشاشة مطبخ KDS',
      itemSingular: 'الوجبة',
      itemPlural: 'المنيو والأطباق',
      actionLabel: 'طلب من المنيو',
      metricLabel: 'الطلبات',
      adminLabel: 'إدارة المطعم وشاشة المطبخ KDS والتوصيل',
      defaultAgentPolicy:
        'استقبال طلبات الديليفري والتيك أواي مع تأكيد العنوان وزمن التجهيز التقديري.',
    };
  }
  if (template === 'cafe') {
    return {
      archetype: 'cafe',
      badgeText: 'تطبيق كافيه ذكي • منيو QR وطاولات وكابتن وكاشير',
      itemSingular: 'المشروب',
      itemPlural: 'منيو المشروبات',
      actionLabel: 'طلب من الطاولة / الديليفري',
      metricLabel: 'طلبات الطاولات',
      adminLabel: 'إدارة الكافيه والكاشير والطاولات QR',
      defaultAgentPolicy:
        'تقديم منيو المشروبات المختصة واستقبال طلبات الطاولات أو الحجز السريع عبر QR أو واتساب.',
    };
  }
  if (template === 'personal_brand') {
    return {
      archetype: 'personal_brand',
      badgeText: 'تطبيق براند شخصي • معرض أعمال وحسابات تواصل اجتماعي',
      itemSingular: 'العمل / التعاون',
      itemPlural: 'معرض الأعمال والخدمات',
      actionLabel: 'حجز تعاون / استشارة',
      metricLabel: 'طلبات التعاون والاستشارات',
      adminLabel: 'إدارة البراند الشخصي والروابط وطلبات التعاون',
      defaultAgentPolicy:
        'استقبال استفسارات التعاون الإعلاني والاستشارات وحجز المواعيد وتوجيه الجمهور إلى حسابات التواصل الرسمية.',
    };
  }
  if (template === 'services_booking') {
    return {
      archetype: 'services_booking',
      badgeText: 'تطبيق خدمات وحجوزات • مواعيد وتقويم CRM',
      itemSingular: 'الخدمة',
      itemPlural: 'الخدمات والباقات',
      actionLabel: 'حجز موعد',
      metricLabel: 'الحجوزات',
      adminLabel: 'تقويم الحجوزات والمواعيد CRM',
      defaultAgentPolicy:
        'تنفيذ الحجوزات في الموعد المحدد مع إمكانية تأكيد العربون أو الدفع عند إتمام الخدمة.',
    };
  }
  return {
    archetype: 'products_erp',
    badgeText: 'تطبيق متجر إلكتروني • سلة ومخزون ERP/POS',
    itemSingular: 'المنتج',
    itemPlural: 'المنتجات والمخزون',
    actionLabel: 'طلب من المتجر',
    metricLabel: 'الطلبات',
    adminLabel: 'لوحة تحكم المتجر والمخزون ERP/POS',
    defaultAgentPolicy:
      'التوصيل داخل القاهرة والجيزة خلال 24 ساعة، وباقي المحافظات خلال 48-72 ساعة مع الدفع عند الاستلام أو أونلاين.',
  };
}
