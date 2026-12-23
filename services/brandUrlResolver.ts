export const resolveBrandWebUrl = (brand: any): string => {
  if (!brand) return '';
  const candidates = [
    brand.appUrl,
    brand.vercelUrl,
    brand.deployedUrl,
    brand.liveUrl,
    brand.websiteUrl,
  ]
    .map((u) => String(u || '').trim())
    .filter((u) => /^https?:\/\//i.test(u) && !u.includes('ez-zel.onrender.com/store') && !u.includes('t2os.app/store'));
  if (candidates.length > 0) return candidates[0];

  const slug = String(brand.slug || brand.id || '').toLowerCase().trim();
  const canonicalSlug = slug.replace(/_/g, '-');
  if (slug === 'auto-house' || slug.includes('auto_house')) {
    return 'https://t2-tenant-auto-house.vercel.app';
  }
  if (slug === 'clean_master' || slug === 'clean-master') {
    return 'https://book.t2os.app/b/clean_master';
  }
  if (slug === 'al_genedy' || slug === 'al-genedy' || slug.includes('genedy')) {
    return 'https://elgenedy.com';
  }
  if (canonicalSlug) {
    const metaText = `${brand?.appTemplate || ''} ${brand?.templateId || ''} ${brand?.businessType || ''} ${brand?.industry || ''} ${brand?.name || ''}`;
    if (/car_rental|master_key|تأجير\s*سيار|ايجار\s*سيار|إيجار\s*سيار|ليموزين|car\s*rental|rent\s*a?\s*car/i.test(metaText)) {
      return `https://t2os-car-rental.vercel.app/?tenant=${encodeURIComponent(canonicalSlug)}`;
    }
    if (/real_estate|nile_real_estate|عقار|تطوير\s*عقاري|سمسار|مقاولات|real\s*estate/i.test(metaText)) {
      return `https://nile-real-estate-demo.vercel.app/?tenant=${encodeURIComponent(canonicalSlug)}`;
    }
    if (/harb_restaurant|\brestaurant\b|مطعم|شاورما|مشويات|برجر|بيتزا/i.test(metaText)) {
      return `https://harb-rosy.vercel.app/?tenant=${encodeURIComponent(canonicalSlug)}`;
    }
    if (/sehraya_cafe|\bcafe\b|كافيه|مقهى|قهوة|كوفي/i.test(metaText)) {
      return `https://sahraya-cafe.vercel.app/?tenant=${encodeURIComponent(canonicalSlug)}`;
    }
    const isBookingBiz =
      brand?.appTemplate === 'services_booking' ||
      brand?.appTemplate === 'medical_clinic' ||
      brand?.appTemplate === 'clean_master' ||
      /تنظيف|نظاف|عياد|دكتور|صيان|طب\s*الأسنان|clinic|clean|service|medical|dental/i.test(metaText);
    return isBookingBiz
      ? `https://book.t2os.app/b/${encodeURIComponent(canonicalSlug)}`
      : `https://store.t2os.app/s/${encodeURIComponent(canonicalSlug)}`;
  }
  return '';
};
