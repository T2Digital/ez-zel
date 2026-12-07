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
    const isBookingBiz =
      brand?.appTemplate === 'services_booking' ||
      /تنظيف|نظاف|عياد|دكتور|صيان|سيار|ليموزين|clinic|clean|car|service/i.test(`${brand?.businessType || ''} ${brand?.name || ''}`);
    return isBookingBiz
      ? `https://book.t2os.app/b/${encodeURIComponent(canonicalSlug)}`
      : `https://store.t2os.app/s/${encodeURIComponent(canonicalSlug)}`;
  }
  return '';
};
