import { useState, useCallback, useMemo } from 'react';

export const SOVEREIGN_GLOBAL_SCOPE = '__ALL__';

export interface UseJarvisBrandScopeOptions {
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  ownerScopeKey: string;
  allBrandsList: any[];
  setStudioEmbed: React.Dispatch<React.SetStateAction<any>>;
  setAgentEmbed: React.Dispatch<React.SetStateAction<any>>;
  setSelectedPost: React.Dispatch<React.SetStateAction<any>>;
}

export function useJarvisBrandScope({
  isMasterAdmin,
  adminPreviewVisitor,
  ownerScopeKey,
  allBrandsList,
  setStudioEmbed,
  setAgentEmbed,
  setSelectedPost,
}: UseJarvisBrandScopeOptions) {
  const [selectedBrandId, setSelectedBrandId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('t2_jarvis_ui_state_v1');
      if (raw) {
        const p = JSON.parse(raw);
        if (
          p?.scopeVersion === 2 &&
          p?.selectedBrandId &&
          (p?.ownerEmail || 'visitor') === ownerScopeKey &&
          Date.now() - (p.updatedAt || 0) < 24 * 60 * 60 * 1000
        ) {
          return String(p.selectedBrandId);
        }
      }
    } catch {}
    return isMasterAdmin && !adminPreviewVisitor ? SOVEREIGN_GLOBAL_SCOPE : '';
  });

  const isGlobalMasterScope =
    isMasterAdmin && !adminPreviewVisitor && (!selectedBrandId || selectedBrandId === SOVEREIGN_GLOBAL_SCOPE);

  const selectedBrand = useMemo(() => {
    if (!selectedBrandId || selectedBrandId === SOVEREIGN_GLOBAL_SCOPE) return null;
    return allBrandsList.find((b) => b.id === selectedBrandId || b.slug === selectedBrandId) || null;
  }, [allBrandsList, selectedBrandId]);

  const currentSelectedBrand = useMemo(() => {
    if (isGlobalMasterScope) return null;
    return selectedBrand || allBrandsList[0] || null;
  }, [isGlobalMasterScope, selectedBrand, allBrandsList]);

  const handleSelectBrand = useCallback(
    (brandId: string) => {
      if (brandId === SOVEREIGN_GLOBAL_SCOPE) {
        setSelectedBrandId(SOVEREIGN_GLOBAL_SCOPE);
        setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
        setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
        return;
      }
      setSelectedBrandId(brandId);
      const b = allBrandsList.find((x) => x.id === brandId || x.slug === brandId);
      if (b?.weekContentPlan?.[0]) {
        setSelectedPost({
          ...b.weekContentPlan[0],
          brandId: b.id,
          brandName: b.name,
          platform: 'Instagram & Facebook (Meta Graph)',
          status: 'PUBLISHED',
        });
      }
    },
    [allBrandsList, setAgentEmbed, setSelectedPost, setStudioEmbed]
  );

  return {
    selectedBrandId,
    setSelectedBrandId,
    isGlobalMasterScope,
    selectedBrand,
    currentSelectedBrand,
    handleSelectBrand,
  };
}
