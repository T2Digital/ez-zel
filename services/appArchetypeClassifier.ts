export type CanonicalAppTemplate = 'products_erp' | 'services_booking';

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
  'restaurant',
  'harb_restaurant',
  'cafe',
  'sehraya_cafe',
]);

const SERVICES_TEMPLATE_IDS = new Set([
  'services_booking',
  'services_bookings_crm',
  'clean_master',
  'medical_clinic',
  'car_rental',
  'master_key_car_rental',
  'real_estate',
  'nile_real_estate',
  'shipping_logistics',
]);

const EXPLICIT_PRODUCT_OVERRIDE_RE =
  /قطع\s*غيار|auto\s*parts|spare\s*parts|مستحضرات\s*تجميل|مكياج|سيروم|كريم|skincare|cosmetics|عطور|عطر|بخور|عود|مسك|perfume|fragrance|ملابس|أزياء|شوز|أحذية|شنط|إلكترونيات|موبايلات|سوبر\s*ماركت|مطعم|كافيه|أثاث|ساعات|مجوهرات|هدايا|دروب\s*شيب|متجر\s*إلكتروني|ecommerce|shopify|retail|pos/i;

const EXPLICIT_SERVICE_BOOKING_RE =
  /عياد(?:ة|ات)|طبيب|دكتور|أسنان|اسنان|مستشف|مركز\s*تجميل|صالون|بيوتي\s*سنتر|ليزر|تنظيف|نظاف|تعقيم|صيان(?:ة|ات)|تكييف|سباك|كهرب|تأجير\s*سيار|ليموزين|عقار(?:ات)?|تشطيب|استشار|حجز|حجوزات|كشف|clinic|dental|medical|doctor|salon|spa|clean|repair|maintenance|car\s*rental|real\s*estate|booking|service/i;

const GENERAL_PRODUCT_RE =
  /متجر|بيع|منتج|منتجات|مبيعات|تجارة|شراء|طلب\s*أونلاين|store|shop/i;

export function classifyBrandArchetype(input?: BrandArchetypeInput | null): CanonicalAppTemplate {
  if (!input) return 'products_erp';

  const explicitTemplate = String(input.appTemplate || '').trim().toLowerCase();
  if (explicitTemplate === 'products_erp' || explicitTemplate === 'products_erp_pos') {
    return 'products_erp';
  }
  if (explicitTemplate === 'services_booking' || explicitTemplate === 'services_bookings_crm') {
    return 'services_booking';
  }

  const tplId = String(input.templateId || input.category || '').trim().toLowerCase();
  if (PRODUCTS_TEMPLATE_IDS.has(tplId)) return 'products_erp';
  if (SERVICES_TEMPLATE_IDS.has(tplId)) return 'services_booking';

  const slugLower = String(input.slug || '').trim().toLowerCase();
  if (slugLower === 'auto-house' || slugLower.includes('auto_house')) {
    return 'products_erp';
  }

  const combinedText = `${input.businessType || ''} ${input.industry || ''} ${input.category || ''} ${input.name || ''}`.trim();
  if (!combinedText) return 'products_erp';

  // Product-specific overrides (e.g. "قطع غيار سيارات", "مستحضرات تجميل") beat service tokens ("سيار", "تجميل")
  if (EXPLICIT_PRODUCT_OVERRIDE_RE.test(combinedText)) {
    return 'products_erp';
  }
  if (EXPLICIT_SERVICE_BOOKING_RE.test(combinedText)) {
    return 'services_booking';
  }
  if (GENERAL_PRODUCT_RE.test(combinedText)) {
    return 'products_erp';
  }
  return 'products_erp';
}

export function getCanonicalAppUrl(slug: string, template: CanonicalAppTemplate | string): string {
  const cleanSlug =
    String(slug || 'app')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'app';

  const resolved: CanonicalAppTemplate =
    template === 'services_booking' ? 'services_booking' : 'products_erp';
  const isProducts = resolved === 'products_erp';

  const wildcardDomain = isProducts
    ? (process.env.BATTAH_WILDCARD_DOMAIN || '').trim()
    : (process.env.CLEAN_MASTER_WILDCARD_DOMAIN || '').trim();

  if (wildcardDomain) {
    const cleanDomain = wildcardDomain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    return `https://${cleanSlug}.${cleanDomain}`;
  }

  const baseUrl = (isProducts
    ? process.env.BATTAH_MULTI_TENANT_URL || 'https://store.t2os.app'
    : process.env.CLEAN_MASTER_MULTI_TENANT_URL || 'https://book.t2os.app'
  ).replace(/\/$/, '');

  const routePrefix = isProducts ? 's' : 'b';
  return `${baseUrl}/${routePrefix}/${encodeURIComponent(cleanSlug)}`;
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
