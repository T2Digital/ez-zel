import { findMatchingBrandRecord } from '../brandIdentityNormalizer';

/**
 * Shared modular brand resolution & URL helpers extracted from obsidianVaultService.ts
 * to reduce monolith size and keep cross-service lookups unit-testable.
 */
export function findExactBrandInList(brands: any[], brandId: string): any | null {
  const q = String(brandId || '').trim();
  if (!q || !Array.isArray(brands) || brands.length === 0) return null;
  const matched = findMatchingBrandRecord(brands, q);
  if (matched) return matched;
  const qLower = q.toLowerCase();
  return brands.find((b: any) => String(b?.name || '').trim().toLowerCase() === qLower) || null;
}

export function resolveBrandExternalOrStoreUrl(slugOrKey: string, ...candidates: any[]): string {
  for (const c of candidates) {
    if (typeof c === 'string') {
      const trimmed = c.trim();
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
    }
  }
  if (slugOrKey === 'al_genedy') {
    return process.env.AL_GENEDY_STANDALONE_URL || 'https://al-genedy.vercel.app';
  }
  return `/store/${slugOrKey}`;
}

export function isRealBrandConnectedWhatsApp(liveAgentStatus: any): boolean {
  return Boolean(
    liveAgentStatus?.whatsappConnected === true || liveAgentStatus?.connected === true
  );
}
