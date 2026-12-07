export function normalizeArabicBrandText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\b(براند|متجر|شركه|شركة|عياده|عيادة|موسسه|مؤسسة|مجموعه|مجموعة|تطبيق|official|store|shop|clinic|brand|app|eg)\b/gi, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export function normalizePhoneKey(phone: any): string {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (digits.length < 10) return '';
  return digits.slice(-10);
}

export function normalizeIdKey(raw: any): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export function isQaOrTestBrand(brand: any): boolean {
  const slug = String(brand?.slug || brand?.id || '').trim().toLowerCase();
  const name = String(brand?.name || '').trim().toLowerCase();
  if (!slug && !name) return false;
  if (brand?.isQaTest === true) return true;
  if (/^(qa[_-]|test[_-]|e2e[_-]|tmp[_-])/i.test(slug)) return true;
  if (/([_-]qa\b|[_-]e2e\b|[_-]tmp\b|\bwaves\s*qa\b|\bتيست\b|\bاختبار\b)/i.test(`${slug} ${name}`)) {
    return true;
  }
  return false;
}

function registerLookupKeys(map: Map<string, number>, brand: any, idx: number) {
  const candidates = [
    brand?.id ? `id:${normalizeIdKey(brand.id)}` : '',
    brand?.slug ? `slug:${normalizeIdKey(brand.slug)}` : '',
    brand?.titoStudioClinicId ? `studio:${normalizeIdKey(brand.titoStudioClinicId)}` : '',
    brand?.titoAgentBrandId ? `agent:${normalizeIdKey(brand.titoAgentBrandId)}` : '',
    brand?.canonicalBrandId ? `canon:${normalizeIdKey(brand.canonicalBrandId)}` : '',
    brand?.metaPageId ? `meta:${String(brand.metaPageId).trim()}` : '',
    normalizePhoneKey(brand?.phone || brand?.whatsapp) ? `phone:${normalizePhoneKey(brand?.phone || brand?.whatsapp)}` : '',
    normalizeArabicBrandText(brand?.name) ? `name:${normalizeArabicBrandText(brand?.name)}` : '',
  ];
  for (const key of candidates) {
    if (key && !map.has(key)) map.set(key, idx);
  }
}

function findMatchedIndex(map: Map<string, number>, item: any): number {
  const lookupOrder = [
    item?.canonicalBrandId ? `canon:${normalizeIdKey(item.canonicalBrandId)}` : '',
    item?.titoStudioClinicId ? `studio:${normalizeIdKey(item.titoStudioClinicId)}` : '',
    item?.id ? `studio:${normalizeIdKey(item.id)}` : '',
    item?.id ? `agent:${normalizeIdKey(item.id)}` : '',
    item?.brandId ? `id:${normalizeIdKey(item.brandId)}` : '',
    item?.id ? `id:${normalizeIdKey(item.id)}` : '',
    item?.id ? `slug:${normalizeIdKey(item.id)}` : '',
    item?.slug ? `slug:${normalizeIdKey(item.slug)}` : '',
    item?.slug ? `id:${normalizeIdKey(item.slug)}` : '',
    item?.metaPageId ? `meta:${String(item.metaPageId).trim()}` : '',
    normalizePhoneKey(item?.phone || item?.whatsapp) ? `phone:${normalizePhoneKey(item?.phone || item?.whatsapp)}` : '',
    normalizeArabicBrandText(item?.name || item?.businessName) ? `name:${normalizeArabicBrandText(item?.name || item?.businessName)}` : '',
  ];
  for (const key of lookupOrder) {
    if (key && map.has(key)) {
      return map.get(key)!;
    }
  }
  return -1;
}

export function mergeCanonicalEcosystemBrands(
  coreBrands: any[],
  studioBrands: any[],
  salesBrands: any[],
  opts?: { includeQa?: boolean }
): { brands: any[]; qaHiddenCount: number; rawMergedCount: number } {
  const merged: any[] = [];
  const lookup = new Map<string, number>();

  for (const cb of coreBrands || []) {
    if (!cb || (!cb.id && !cb.slug && !cb.name)) continue;
    const matchedIdx = findMatchedIndex(lookup, cb);
    if (matchedIdx >= 0) {
      merged[matchedIdx] = {
        ...merged[matchedIdx],
        ...cb,
        connectedPlatforms: Array.from(new Set([...(merged[matchedIdx].connectedPlatforms || []), ...(cb.connectedPlatforms || []), 'tech'])),
      };
      registerLookupKeys(lookup, merged[matchedIdx], matchedIdx);
    } else {
      const idx = merged.length;
      const clean = {
        ...cb,
        connectedPlatforms: Array.from(new Set([...(cb.connectedPlatforms || []), 'tech'])),
      };
      merged.push(clean);
      registerLookupKeys(lookup, clean, idx);
    }
  }

  for (const sb of studioBrands || []) {
    if (!sb || (!sb.id && !sb.name)) continue;
    const studioCandidate = {
      ...sb,
      titoStudioClinicId: sb.id,
      titoStudioSynced: true,
    };
    const matchedIdx = findMatchedIndex(lookup, studioCandidate);
    if (matchedIdx >= 0) {
      const cur = merged[matchedIdx];
      merged[matchedIdx] = {
        ...cur,
        titoStudioClinicId: cur.titoStudioClinicId || sb.id,
        titoStudioSynced: true,
        metaConnected: Boolean(cur.metaConnected || sb.hasMetaToken),
        youtubeConnected: Boolean(cur.youtubeConnected || sb.hasYoutubeToken),
        tiktokConnected: Boolean(cur.tiktokConnected || sb.hasTiktokToken),
        connectedPlatforms: Array.from(new Set([...(cur.connectedPlatforms || []), 'studio'])),
      };
      registerLookupKeys(lookup, merged[matchedIdx], matchedIdx);
    } else {
      const idx = merged.length;
      const created = {
        id: sb.id,
        slug: sb.id,
        titoStudioClinicId: sb.id,
        titoStudioSynced: true,
        name: sb.name || sb.id,
        businessType: sb.businessType || 'نشاط تجاري',
        metaConnected: Boolean(sb.hasMetaToken),
        youtubeConnected: Boolean(sb.hasYoutubeToken),
        tiktokConnected: Boolean(sb.hasTiktokToken),
        connectedPlatforms: ['studio'],
        status: 'شغال',
      };
      merged.push(created);
      registerLookupKeys(lookup, created, idx);
    }
  }

  for (const ab of salesBrands || []) {
    const abId = ab?.id || ab?.brandId;
    if (!ab || (!abId && !ab.name)) continue;
    const salesCandidate = {
      ...ab,
      id: abId,
      slug: abId,
      titoAgentBrandId: abId,
    };
    const matchedIdx = findMatchedIndex(lookup, salesCandidate);
    if (matchedIdx >= 0) {
      const cur = merged[matchedIdx];
      merged[matchedIdx] = {
        ...cur,
        titoAgentBrandId: cur.titoAgentBrandId || abId,
        phone: cur.phone || ab.phone || '',
        whatsappConnected: Boolean(cur.whatsappConnected || ab.status === 'CONNECTED' || ab.whatsappConnected === true),
        connectedPlatforms: Array.from(new Set([...(cur.connectedPlatforms || []), 'sales'])),
      };
      registerLookupKeys(lookup, merged[matchedIdx], matchedIdx);
    } else {
      const idx = merged.length;
      const created = {
        id: abId,
        slug: abId,
        titoAgentBrandId: abId,
        name: ab.name || abId,
        businessType: ab.businessType || 'مبيعات وواتساب',
        phone: ab.phone || '',
        whatsappConnected: ab.status === 'CONNECTED' || ab.whatsappConnected === true,
        connectedPlatforms: ['sales'],
        status: 'شغال',
      };
      merged.push(created);
      registerLookupKeys(lookup, created, idx);
    }
  }

  const rawMergedCount = merged.length;
  const visible = opts?.includeQa ? merged : merged.filter((b) => !isQaOrTestBrand(b));
  return {
    brands: visible,
    qaHiddenCount: rawMergedCount - visible.length,
    rawMergedCount,
  };
}
