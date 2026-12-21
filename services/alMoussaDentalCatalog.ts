export const AL_MOUSSA_DENTAL_CLINIC_IDS = [
  'al_shomoukh_dentistry',
  'crystal_teeth',
  'socotra_dental',
  'alkhalig_dental',
  'dental_district',
  'mecca_dental',
] as const;

export type AlMoussaClinicId = (typeof AL_MOUSSA_DENTAL_CLINIC_IDS)[number];

export interface DentalServiceItem {
  id: string;
  name: string;
  category: string;
  price: string;
  numericPrice: number;
  sale_price: number;
  duration: string;
  description: string;
  imageUrl: string;
}

const ASSET_BASE = 'https://t2os.app/dental-assets';

const IMG = {
  checkup: `${ASSET_BASE}/services/checkup_xray.jpg`,
  wisdom: `${ASSET_BASE}/services/wisdom_tooth.jpg`,
  kids: `${ASSET_BASE}/services/kids_dental.jpg`,
  cleaning: `${ASSET_BASE}/services/cleaning_whitening.jpg`,
  whitening: `${ASSET_BASE}/services/teeth_whitening.jpg`,
  surgery: `${ASSET_BASE}/services/oral_surgery.jpg`,
  endo: `${ASSET_BASE}/services/root_canal.jpg`,
  filling: `${ASSET_BASE}/services/cosmetic_filling.jpg`,
  ortho: `${ASSET_BASE}/services/orthodontics.jpg`,
  retainer: `${ASSET_BASE}/services/clear_aligners.jpg`,
  crowns: `${ASSET_BASE}/services/crowns_veneers.jpg`,
  emax: `${ASSET_BASE}/services/emax_veneers.jpg`,
  dentures: `${ASSET_BASE}/services/dentures.jpg`,
  nightGuard: `${ASSET_BASE}/services/night_guard.jpg`,
  gum: `${ASSET_BASE}/services/gum_care.jpg`,
  implant: `${ASSET_BASE}/services/dental_implants.jpg`,
};

export interface ClinicBrandIdentity {
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  surfaceTint: string;
  heroImage: string;
}

export const AL_MOUSSA_CLINIC_IDENTITIES: Record<AlMoussaClinicId, ClinicBrandIdentity> = {
  al_shomoukh_dentistry: {
    logoUrl: `${ASSET_BASE}/logos/al_shomoukh_dentistry.jpg`,
    primaryColor: '#1B365D',
    accentColor: '#C59B27',
    surfaceTint: '#F4F7FB',
    heroImage: `${ASSET_BASE}/services/checkup_xray.jpg`,
  },
  crystal_teeth: {
    logoUrl: `${ASSET_BASE}/logos/crystal_teeth.png`,
    primaryColor: '#0086E5',
    accentColor: '#0B3A75',
    surfaceTint: '#F0F7FF',
    heroImage: `${ASSET_BASE}/services/cleaning_whitening.jpg`,
  },
  socotra_dental: {
    logoUrl: `${ASSET_BASE}/logos/socotra_dental.png`,
    primaryColor: '#0D85B8',
    accentColor: '#09263D',
    surfaceTint: '#F0F9FC',
    heroImage: `${ASSET_BASE}/services/dental_implants.jpg`,
  },
  alkhalig_dental: {
    logoUrl: `${ASSET_BASE}/logos/alkhalig_dental.png`,
    primaryColor: '#9A7B2C',
    accentColor: '#1A1A1A',
    surfaceTint: '#FAF8F3',
    heroImage: `${ASSET_BASE}/services/crowns_veneers.jpg`,
  },
  dental_district: {
    logoUrl: `${ASSET_BASE}/logos/dental_district.jpg`,
    primaryColor: '#B38A3E',
    accentColor: '#121212',
    surfaceTint: '#FAF7F0',
    heroImage: `${ASSET_BASE}/services/orthodontics.jpg`,
  },
  mecca_dental: {
    logoUrl: `${ASSET_BASE}/logos/mecca_dental.png`,
    primaryColor: '#A67C2E',
    accentColor: '#3A230D',
    surfaceTint: '#FBF8F1',
    heroImage: `${ASSET_BASE}/services/cosmetic_filling.jpg`,
  },
};

function svc(
  id: string,
  name: string,
  category: string,
  numericPrice: number,
  priceLabel: string,
  imageUrl: string,
  duration = '30–45 دقيقة',
  description = `${name} ضمن ${category} — مجموعة عيادات د. عبدالعزيز الموسى لطب وتجميل الأسنان.`
): DentalServiceItem {
  return {
    id,
    name,
    category,
    price: priceLabel,
    numericPrice,
    sale_price: numericPrice,
    duration,
    description,
    imageUrl,
  };
}

/**
 * Authoritative 58-service therapeutic price list from:
 * قائمة الأسعار العلاجية — مجموعة د/ عبدالعزيز الموسى (10 أقسام)
 */
export const AL_MOUSSA_DENTAL_SERVICES: DentalServiceItem[] = [
  // الكشف والأشعة
  svc('moussa_exam', 'الكشف', 'الكشف والأشعة', 100, '100 ج.م', IMG.checkup, '20 دقيقة'),
  svc('moussa_xray', 'الأشعة', 'الكشف والأشعة', 185, '185 ج.م', IMG.wisdom, '15 دقيقة'),

  // قسم الجراحة
  svc('moussa_surg_extract', 'خلع ضرس أو جذر عادي', 'قسم الجراحة', 420, '420 ج.م', IMG.surgery),
  svc('moussa_surg_milk', 'خلع سنة لبنية', 'قسم الجراحة', 310, '310 ج.م', IMG.kids, '20 دقيقة'),
  svc('moussa_surg_surgical', 'خلع جراحي', 'قسم الجراحة', 530, '530 ج.م', IMG.surgery),
  svc('moussa_surg_wisdom', 'خلع ضرس عقل', 'قسم الجراحة', 820, '820 ج.م', IMG.wisdom),
  svc('moussa_surg_wisdom_partial', 'خلع ضرس عقل مدفون جزئياً', 'قسم الجراحة', 1100, '1,100 ج.م', IMG.wisdom, '45–60 دقيقة'),
  svc('moussa_surg_wisdom_full', 'خلع ضرس عقل جراحياً', 'قسم الجراحة', 1550, 'يبدأ من 1,550 إلى 4,530 ج.م', IMG.surgery, '60 دقيقة'),
  svc('moussa_surg_wound', 'تنظيف الجرح', 'قسم الجراحة', 340, '340 ج.م', IMG.gum, '20 دقيقة'),

  // قسم حشوات العصب
  svc('moussa_endo_rotary', 'حشو عصب روتاري + كمبوزيت + (1 أشعة فقط)', 'قسم حشوات العصب', 2370, '2,370 ج.م', IMG.endo, '60 دقيقة'),
  svc('moussa_endo_kids_partial', 'حشو عصب أطفال جزئي', 'قسم حشوات العصب', 1110, '1,110 ج.م', IMG.kids),
  svc('moussa_endo_kids_full', 'حشو عصب أطفال كلي', 'قسم حشوات العصب', 1230, '1,230 ج.م', IMG.kids),
  svc('moussa_endo_retreat', 'إعادة حشو عصب روتاري + كمبوزيت', 'قسم حشوات العصب', 3110, '3,110 ج.م', IMG.endo, '75 دقيقة'),
  svc('moussa_endo_mta', 'إضافة MTA', 'قسم حشوات العصب', 640, '640 ج.م', IMG.filling, '20 دقيقة'),

  // قسم الحشو التجميلي
  svc('moussa_fill_amalgam', 'حشو بلاتيني', 'قسم الحشو التجميلي', 840, '840 ج.م', IMG.filling),
  svc('moussa_fill_glass', 'حشو جلاس', 'قسم الحشو التجميلي', 1105, '1,105 ج.م', IMG.crowns),
  svc('moussa_fill_composite', 'حشو كومبوزيت', 'قسم الحشو التجميلي', 1230, '1,230 ج.م', IMG.filling),
  svc('moussa_fill_kids', 'حشو كومبوزيت أطفال', 'قسم الحشو التجميلي', 650, '650 ج.م', IMG.kids),
  svc('moussa_fill_front', 'حشو كومبوزيت تجميلي أمامي', 'قسم الحشو التجميلي', 1620, '1,620 ج.م', IMG.emax, '45–60 دقيقة'),
  svc('moussa_fill_post', 'دعامة فايبر أو ميتال', 'قسم الحشو التجميلي', 1120, '1,120 ج.م', IMG.implant),
  svc('moussa_fill_crystal', 'فص كريستال', 'قسم الحشو التجميلي', 350, '350 ج.م', IMG.whitening, '20 دقيقة'),

  // قسم التقويم
  svc('moussa_ortho_hawley', 'مثبت التقويم (هولي)', 'قسم التقويم', 2210, '2,210 ج.م', IMG.retainer),
  svc('moussa_ortho_clear', 'مثبت التقويم (رابر)', 'قسم التقويم', 1840, '1,840 ج.م', IMG.retainer),
  svc('moussa_ortho_remove', 'فك التقويم', 'قسم التقويم', 1550, '1,550 ج.م', IMG.cleaning),
  svc('moussa_ortho_bracket', 'تركيب الفص في البراكت', 'قسم التقويم', 510, '510 ج.م', IMG.ortho, '20 دقيقة'),
  svc('moussa_ortho_install', 'تركيب التقويم', 'قسم التقويم', 5180, 'يبدأ من 5,180 ج.م', IMG.ortho, '60–90 دقيقة'),

  // قسم التنظيف والتجميل
  svc('moussa_clean_scaling', 'تنظيف جير', 'قسم التنظيف والتجميل', 640, '640 ج.م', IMG.cleaning),
  svc('moussa_clean_pocket', 'تنظيف بوكيت', 'قسم التنظيف والتجميل', 410, '410 ج.م', IMG.gum),
  svc('moussa_clean_polish', 'تلميع الأسنان', 'قسم التنظيف والتجميل', 350, '350 ج.م', IMG.cleaning, '20 دقيقة'),
  svc('moussa_clean_depig', 'توريد اللثة', 'قسم التنظيف والتجميل', 3130, '3,130 ج.م', IMG.gum, '45–60 دقيقة'),
  svc('moussa_clean_antispot', 'أنتي سبوت للسنة (تبييض داخلي للأسنان اللبنية)', 'قسم التنظيف والتجميل', 1510, '1,510 ج.م', IMG.kids),
  svc('moussa_clean_whitespot', 'إزالة التصبغات البيضاء (للفك)', 'قسم التنظيف والتجميل', 3210, '3,210 ج.م', IMG.emax),
  svc('moussa_clean_laser', 'تبييض ليزر', 'قسم التنظيف والتجميل', 4350, '4,350 ج.م', IMG.whitening, '45–60 دقيقة'),

  // قسم التركيبات الثابتة
  svc('moussa_crown_porcelain', 'طربوش بورسلين', 'قسم التركيبات الثابتة', 1690, '1,690 ج.م', IMG.crowns),
  svc('moussa_crown_zircon', 'طربوش زيركون', 'قسم التركيبات الثابتة', 3430, '3,430 ج.م', IMG.crowns),
  svc('moussa_crown_emax', 'طربوش / عدسة إيماكس', 'قسم التركيبات الثابتة', 3870, '3,870 ج.م', IMG.emax),
  svc('moussa_crown_zircomax', 'طربوش زركوماكس', 'قسم التركيبات الثابتة', 4110, '4,110 ج.م', IMG.emax),
  svc('moussa_crown_kids', 'طربوش أطفال استانلس', 'قسم التركيبات الثابتة', 1250, '1,250 ج.م', IMG.kids),
  svc('moussa_crown_cement', 'لزق الطربوش', 'قسم التركيبات الثابتة', 350, '350 ج.م', IMG.filling, '15 دقيقة'),

  // قسم التركيبات المتحركة
  svc('moussa_dent_acrylic_1', 'طقم إكليرك متحرك (فك واحد)', 'قسم التركيبات المتحركة', 3550, '3,550 ج.م', IMG.dentures),
  svc('moussa_dent_acrylic_2', 'طقم إكليرك متحرك (فكين)', 'قسم التركيبات المتحركة', 7440, '7,440 ج.م', IMG.dentures),
  svc('moussa_dent_acrylic_tooth', 'سنة إكليرك أو ضرس', 'قسم التركيبات المتحركة', 1230, '1,230 ج.م', IMG.crowns),
  svc('moussa_dent_flex_1', 'طقم فليكسبول ألماني متحرك (فك واحد)', 'قسم التركيبات المتحركة', 5600, '5,600 ج.م', IMG.dentures),
  svc('moussa_dent_flex_2', 'طقم فليكسبول ألماني متحرك (فكين)', 'قسم التركيبات المتحركة', 11200, '11,200 ج.م', IMG.dentures),
  svc('moussa_dent_flex_tooth', 'سنة فليكس أو ضرس', 'قسم التركيبات المتحركة', 1840, '1,840 ج.م', IMG.crowns),
  svc('moussa_dent_ng_1', 'نايت جارد (للفك)', 'قسم التركيبات المتحركة', 1210, '1,210 ج.م', IMG.nightGuard),
  svc('moussa_dent_ng_2', 'نايت جارد (للفكين)', 'قسم التركيبات المتحركة', 2420, '2,420 ج.م', IMG.nightGuard),
  svc('moussa_dent_spacer', 'حافظ مسافة', 'قسم التركيبات المتحركة', 1550, '1,550 ج.م', IMG.kids),

  // قسم علاج اللثة
  svc('moussa_gum_full', 'قص لثة فك كامل', 'قسم علاج اللثة', 4550, '4,550 ج.م', IMG.gum),
  svc('moussa_gum_one', 'قص لثة سنة واحدة', 'قسم علاج اللثة', 660, '660 ج.م', IMG.gum),
  svc('moussa_gum_bone', 'قص لثة + عظام سنة واحدة', 'قسم علاج اللثة', 750, '750 ج.م', IMG.gum),
  svc('moussa_gum_laser', 'قص لثة ليزر الفك الواحد', 'قسم علاج اللثة', 5430, '5,430 ج.م', IMG.gum),
  svc('moussa_gum_fluoride', 'جلسة فلورايد', 'قسم علاج اللثة', 1530, '1,530 ج.م', IMG.gum, '30 دقيقة'),

  // قسم زراعة الأسنان
  svc('moussa_imp_eg', 'زراعة المصري للسن الواحدة', 'قسم زراعة الأسنان', 7550, '7,550 ج.م', IMG.implant, '60 دقيقة'),
  svc('moussa_imp_ch', 'زراعة السويسري للسن الواحدة', 'قسم زراعة الأسنان', 14500, '14,500 ج.م', IMG.implant, '60 دقيقة'),
  svc('moussa_imp_kr', 'زراعة الكوري للسن الواحدة', 'قسم زراعة الأسنان', 15450, '15,450 ج.م', IMG.implant, '60 دقيقة'),
  svc('moussa_imp_it', 'زراعة الإيطالي للسن الواحدة', 'قسم زراعة الأسنان', 12400, '12,400 ج.م', IMG.implant, '60 دقيقة'),
  svc('moussa_imp_us', 'زراعة الأمريكي للسن الواحدة', 'قسم زراعة الأسنان', 25500, '25,500 ج.م', IMG.implant, '60 دقيقة'),
];

export function buildDentalKnowledgeText(clinicName: string, phone?: string): string {
  const byCat = new Map<string, string[]>();
  for (const s of AL_MOUSSA_DENTAL_SERVICES) {
    const arr = byCat.get(s.category) || [];
    arr.push(`${s.name}: ${s.price}`);
    byCat.set(s.category, arr);
  }
  const sections = Array.from(byCat.entries())
    .map(([cat, lines]) => `• ${cat}: ${lines.join(' | ')}`)
    .join('\n');
  return `قائمة الأسعار العلاجية الرسمية المعتمدة لـ ${clinicName} (مجموعة د/ عبدالعزيز الموسى)${phone ? ` — هاتف/واتساب: ${phone}` : ''}:\n${sections}`;
}

/**
 * Ensures all 6 Al-Moussa dental clinics in persistent storage (/var/data/brands.json + PostgreSQL)
 * carry the complete 58-service therapeutic catalog, exact prices, images & knowledgeText.
 * Idempotent: skips any clinic that already has the 58-service catalog (`moussa_exam`).
 */
export async function ensureAlMoussaDentalClinicsSeeded(): Promise<{ updatedCount: number; clinicIds: string[] }> {
  const { readPersistentJson, savePersistentJson } = await import('./persistentStorage');
  const raw = readPersistentJson<Record<string, any>>('brands.json', {}) || {};
  const fallbackNames: Record<AlMoussaClinicId, string> = {
    al_shomoukh_dentistry: 'الشموخ لطب الأسنان',
    crystal_teeth: 'عيادة كريستال لطب الأسنان',
    socotra_dental: 'عيادة سقطرى لطب الأسنان',
    alkhalig_dental: 'عيادة الخليج لطب الأسنان',
    dental_district: 'عيادة حي الأسنان',
    mecca_dental: 'عيادة مكة لطب الأسنان',
  };

  // Pull authoritative real clinic logos straight from Tito Studio API when available on Coolify
  const studioLogosByClinic: Partial<Record<AlMoussaClinicId, { logoUrl: string; primaryColor?: string }>> = {};
  try {
    const { titoStudioApi } = await import('./titoStudioApiClient');
    const studioRes: any = await titoStudioApi.listBrands();
    const studioList: any[] = Array.isArray(studioRes?.brands) ? studioRes.brands : Array.isArray(studioRes) ? studioRes : [];
    const clinicMatchers: Record<AlMoussaClinicId, RegExp> = {
      al_shomoukh_dentistry: /الشموخ|shomoukh/i,
      crystal_teeth: /كريستال|crystal/i,
      socotra_dental: /سقطرى|سقطري|socotra/i,
      alkhalig_dental: /الخليج|khalig|khaleej/i,
      dental_district: /حي\s*ال[أا]سنان|dental\s*district/i,
      mecca_dental: /مكة|مكه|mecca|makkah/i,
    };
    for (const id of AL_MOUSSA_DENTAL_CLINIC_IDS) {
      const rx = clinicMatchers[id];
      const match = studioList.find((sb: any) =>
        rx.test(`${sb?.name || ''} ${sb?.englishName || ''} ${sb?.slug || ''} ${sb?.id || ''}`)
      );
      const studioLogo = String(match?.logo || match?.logoUrl || '').trim();
      if (studioLogo && (studioLogo.startsWith('http') || studioLogo.startsWith('data:image/'))) {
        studioLogosByClinic[id] = {
          logoUrl: studioLogo,
          primaryColor: typeof match?.primaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(match.primaryColor.trim())
            ? match.primaryColor.trim()
            : undefined,
        };
      }
    }
  } catch (studioErr: any) {
    console.warn('[AlMoussaSeed] Tito Studio logo lookup skipped:', studioErr?.message || studioErr);
  }

  const updated: string[] = [];
  for (const id of AL_MOUSSA_DENTAL_CLINIC_IDS) {
    const cur = raw[id] || { id };
    const fallbackIdentity = AL_MOUSSA_CLINIC_IDENTITIES[id];
    const studioHit = studioLogosByClinic[id];
    const effectiveLogoUrl = studioHit?.logoUrl || fallbackIdentity.logoUrl;
    const effectivePrimary = studioHit?.primaryColor && studioHit.primaryColor.toLowerCase() !== '#06b6d4'
      ? studioHit.primaryColor
      : fallbackIdentity.primaryColor;
    const existingCat = Array.isArray(cur.productsCatalog) ? cur.productsCatalog : [];
    const usesLocalAssets = existingCat.some((it: any) =>
      typeof it?.imageUrl === 'string' && it.imageUrl.includes('/dental-assets/services/teeth_whitening.jpg')
    );
    const alreadySynced =
      existingCat.length >= 58 &&
      existingCat.some((it: any) => it?.id === 'moussa_exam') &&
      usesLocalAssets &&
      cur.logoUrl === effectiveLogoUrl &&
      cur.primaryColor === effectivePrimary &&
      cur.accentColor === fallbackIdentity.accentColor &&
      typeof cur.directKnowledge === 'string' &&
      !cur.directKnowledge.startsWith('قائمة الأسعار العلاجية') &&
      cur.directKnowledge.length > 20;
    if (alreadySynced && cur.appTemplate === 'services_booking' && cur.status === 'active') {
      continue;
    }
    const name = cur.name || fallbackNames[id];
    const phone = cur.phone || '';
    const knowledge = buildDentalKnowledgeText(name, phone);
    const shortIntro = `${name} (مجموعة د. عبدالعزيز الموسى) — كشف، تجميل، تقويم، تركيبات وزراعة أسنان بأحدث الأجهزة وأعلى معايير التعقيم. اختر خدمتك واحجز موعدك بالعيادة مباشرة.`;
    raw[id] = {
      ...cur,
      id,
      slug: cur.slug || id,
      name,
      logoUrl: effectiveLogoUrl,
      primaryColor: effectivePrimary,
      accentColor: fallbackIdentity.accentColor,
      surfaceTint: fallbackIdentity.surfaceTint,
      heroSectors: [
        {
          id: 'clinic_main',
          title: 'طب وتجميل وزراعة الأسنان',
          badge: name,
          subtitle: 'أحدث أجهزة الكشف والأشعة الرقمية، تقويم، تركيبات إيماكس وزركون، وزراعة أسنان معتمدة.',
          icon: 'fas fa-tooth',
          stats: 'حجز فوري بالعيادة',
          bgImage: fallbackIdentity.heroImage,
          features: ['أطباء واستشاريون متخصصون', 'تعقيم بأعلى المعايير العالمية', 'حجز وتأكيد فوري عبر واتساب'],
        },
      ],
      appTemplate: 'services_booking',
      appUrl: `https://book.t2os.app/b/${encodeURIComponent(cur.slug || id)}`,
      businessType: 'طب وتجميل أسنان',
      status: 'active',
      accountOrigin: cur.accountOrigin || 'admin_managed',
      productsCatalog: AL_MOUSSA_DENTAL_SERVICES,
      directKnowledge: shortIntro,
      knowledgeText: knowledge,
      systemPrompt: `أنت المساعد الطبي الذكي الرسمي لـ ${name} (مجموعة د/ عبدالعزيز الموسى). التزم بقائمة الأسعار العلاجية الرسمية حرفياً ولا تخترع أي سعر غير موجود بالكتالوج. ساعد المريض في اختيار القسم/الخدمة المناسبة وتأكيد موعد الكشف أو الحجز.`,
      updatedAt: new Date().toISOString(),
    };
    updated.push(id);
  }

  if (updated.length > 0) {
    savePersistentJson('t2_brands_vault', 'brands.json', raw);
    console.log(`[AlMoussaSeed] Seeded 58 dental services for ${updated.length} clinics: ${updated.join(', ')}`);
  }
  return { updatedCount: updated.length, clinicIds: updated };
}
