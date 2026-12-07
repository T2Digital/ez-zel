import { useCallback } from 'react';
import { SOVEREIGN_GLOBAL_SCOPE } from './useJarvisBrandScope';

export interface JarvisActionDispatcherDeps {
  persona: string;
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  currentSelectedBrand: any;
  selectedBrandId: string;
  selectedPost: any;
  allBrandsList: any[];
  appendLiveLog: (line: string) => void;
  setIsMatrixWallOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setTradingDeskState: React.Dispatch<React.SetStateAction<{ symbol: string; interval: string; analysis?: any }>>;
  setStudioEmbed: React.Dispatch<React.SetStateAction<any>>;
  setAgentEmbed: React.Dispatch<React.SetStateAction<any>>;
  setActiveDeckTab: React.Dispatch<React.SetStateAction<any>>;
  setIsBrandSuperWindowOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedPost: React.Dispatch<React.SetStateAction<any>>;
  setBrandingForm: React.Dispatch<React.SetStateAction<any>>;
  setDetectedVisitorBrand: React.Dispatch<React.SetStateAction<any>>;
  setActiveDynamicWidget: React.Dispatch<React.SetStateAction<any>>;
  setAllBrandsList: React.Dispatch<React.SetStateAction<any[]>>;
  setBotStates: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  mergeBrandsDeduped: (prev: any[], incoming: any[], stripAdmin?: boolean) => any[];
  handleSelectBrand: (id: string) => void;
  handleInspectObsidianNode: (id: string) => void;
  handleOpenWhatsAppConnectModal: (bId?: string) => void;
  handleOpenMetaConnectModal: (bId?: string) => void;
  handlePublishPost: (bId?: string, idx?: number) => void;
  handleLaunchAdForPost: (post: any) => void;
  fetchObsidianVault: (targetId?: string) => void;
  scrollToWorkspace: () => void;
}

export function useJarvisActions(deps: JarvisActionDispatcherDeps) {
  return useCallback(
    (act: any) => {
      if (!act) return;
      const {
        persona,
        isMasterAdmin,
        adminPreviewVisitor,
        currentSelectedBrand,
        selectedBrandId,
        selectedPost,
        allBrandsList,
        appendLiveLog,
        setIsMatrixWallOpen,
        setTradingDeskState,
        setStudioEmbed,
        setAgentEmbed,
        setActiveDeckTab,
        setIsBrandSuperWindowOpen,
        setSelectedPost,
        setBrandingForm,
        setDetectedVisitorBrand,
        setActiveDynamicWidget,
        setAllBrandsList,
        setBotStates,
        mergeBrandsDeduped,
        handleSelectBrand,
        handleInspectObsidianNode,
        handleOpenWhatsAppConnectModal,
        handleOpenMetaConnectModal,
        handlePublishPost,
        handleLaunchAdForPost,
        fetchObsidianVault,
        scrollToWorkspace,
      } = deps;

      appendLiveLog(`[EXEC_ACTION]: ${act.type} -> ${act.tab || act.symbol || act.scope || act.modal || act.action || act.brandId || 'OK'}`);
      if (act.type === 'OPEN_INVOICE_PRINT' && act.url) {
        window.open(act.url, '_blank', 'noopener,noreferrer');
      }
      if (act.type === 'OPEN_MATRIX_WALL' && isMasterAdmin && !adminPreviewVisitor) {
        setIsMatrixWallOpen(true);
      }
      if (act.type === 'CLOSE_MATRIX_WALL') {
        setIsMatrixWallOpen(false);
      }
      if (act.type === 'SWITCH_WORKSPACE_SCOPE' && isMasterAdmin && !adminPreviewVisitor) {
        if (act.scope === 'global' || act.brandId === SOVEREIGN_GLOBAL_SCOPE) {
          handleSelectBrand(SOVEREIGN_GLOBAL_SCOPE);
          setActiveDeckTab('mind_map');
          scrollToWorkspace();
        } else if (act.brandId) {
          handleSelectBrand(act.brandId);
          handleInspectObsidianNode(act.brandId);
          setActiveDeckTab('brand_hub');
          scrollToWorkspace();
        }
      }
      if (act.type === 'OPEN_TRADING_CHART' && isMasterAdmin && !adminPreviewVisitor) {
        setTradingDeskState({
          symbol: String(act.symbol || 'BTCUSDT').toUpperCase(),
          interval: String(act.interval || '1h'),
          analysis: act.analysis || null,
        });
        setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
        setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
        setActiveDeckTab('trading_desk');
        scrollToWorkspace();
      }
      if ((act.type === 'SWITCH_BRAND' || act.type === 'OPEN_BRAND_HUB') && persona !== 'visitor') {
        if (act.brandId) {
          handleSelectBrand(act.brandId);
          handleInspectObsidianNode(act.brandId);
        }
        setIsBrandSuperWindowOpen(false);
        setActiveDeckTab('brand_hub');
        scrollToWorkspace();
      }
      if (act.type === 'STUDIO_EMBED_VIEW' && act.embedUrl && persona !== 'visitor') {
        setAgentEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
        setStudioEmbed({
          open: true,
          view: act.view || 'calendar',
          clinicId: act.clinicId || '1',
          embedUrl: act.embedUrl,
        });
        scrollToWorkspace();
      }
      if (act.type === 'AGENT_EMBED_VIEW' && act.embedUrl && persona !== 'visitor') {
        setStudioEmbed((prev: any) => (prev ? { ...prev, open: false } : null));
        setAgentEmbed({
          open: true,
          windowName: act.windowName || 'crm',
          brandId: act.brandId || currentSelectedBrand?.id || '',
          embedUrl: act.embedUrl,
        });
        scrollToWorkspace();
      }
      if (act.type === 'SWITCH_TAB' && act.tab) {
        if (persona !== 'visitor' || act.tab === 'mind_map') {
          const targetId = act.brandId || act.result?.brandId || act.result?.brand?.id;
          const targetBrandName = act.brandName || act.result?.brandName || act.result?.brand?.name;
          if (targetId) {
            handleSelectBrand(targetId);
            handleInspectObsidianNode(targetId);
          }
          if (act.result?.post) {
            setSelectedPost({
              ...act.result.post,
              brandId: targetId || act.result.post.brandId,
              brandName: targetBrandName || act.result.post.brandName,
              visualUrl: act.result.post.visualUrl || act.result?.visualUrl,
            });
          }
          const mappedTab = act.tab === 'obsidian_graph' ? 'brand_hub' : act.tab;
          if (mappedTab === 'trading_desk' && (!isMasterAdmin || adminPreviewVisitor)) {
            setActiveDeckTab('brand_hub');
          } else {
            setActiveDeckTab(mappedTab);
          }
          scrollToWorkspace();
        }
      } else if (act.type === 'VISITOR_DIAGNOSTIC_UPDATE' && act.visitorUpdate) {
        const upd = act.visitorUpdate;
        setBrandingForm((prev: any) => ({
          ...prev,
          ...(upd.hasExistingBusiness !== undefined ? { isNewBusiness: !upd.hasExistingBusiness } : {}),
          ...(upd.industry ? { category: upd.industry } : {}),
          ...(upd.hasWebsite !== undefined ? { hasWebsite: upd.hasWebsite } : {}),
          ...(upd.hasSocialPages !== undefined ? { hasSocialPages: upd.hasSocialPages } : {}),
          ...(upd.phone ? { phone: upd.phone } : {}),
        }));
        setDetectedVisitorBrand((prev: any) => ({
          ...prev,
          ...(upd.hasExistingBusiness !== undefined ? { hasExistingBusiness: upd.hasExistingBusiness } : {}),
          ...(upd.industry ? { industry: upd.industry } : {}),
          ...(upd.businessName ? { businessName: upd.businessName } : {}),
          ...(upd.phone ? { phone: upd.phone } : {}),
        }));
      } else if (act.type === 'OPEN_BRAND_SUPER_WINDOW' && persona !== 'visitor') {
        if (act.brandId) {
          handleSelectBrand(act.brandId);
          handleInspectObsidianNode(act.brandId);
        }
        setIsBrandSuperWindowOpen(true);
      } else if (act.type === 'OPEN_MODAL') {
        if (act.brandId) handleSelectBrand(act.brandId);
        if (act.modal === 'whatsapp_connect') {
          handleOpenWhatsAppConnectModal(act.brandId);
        } else if (act.modal === 'meta_connect') {
          handleOpenMetaConnectModal(act.brandId);
        } else if (act.modal === 'brand_super_window' && persona !== 'visitor') {
          setIsBrandSuperWindowOpen(true);
        }
      } else if (act.type === 'DYNAMIC_WIDGET') {
        if (act.data?.brand?.id) {
          setAllBrandsList((prev) => mergeBrandsDeduped(prev, [act.data.brand], !isMasterAdmin));
        }
        if (act.brandId) handleSelectBrand(act.brandId);
        setActiveDynamicWidget({ widgetType: act.widgetType || 'analytics_kpis', data: act.data || {} });
      } else if (act.type === 'TRIGGER_ACTION') {
        if (act.brandId) {
          handleSelectBrand(act.brandId);
        }
        if (act.result?.post) {
          setSelectedPost(act.result.post);
        }
        if (act.action === 'PUBLISH_POST') {
          handlePublishPost(act.brandId || selectedBrandId, 0);
        } else if (act.action === 'LAUNCH_CAMPAIGN') {
          handleLaunchAdForPost(act.result?.post || selectedPost);
        }
      } else if (act.type === 'RUN_SANDBOX') {
        setActiveDeckTab('studio_calendar');
        if (act.companyName) {
          const matched = allBrandsList.find((b) => (b.name || '').includes(act.companyName));
          if (matched) handleSelectBrand(matched.id || matched.slug);
        }
      } else if (act.type === 'TOGGLE_BOT') {
        setBotStates((prev) => ({ ...prev, [act.brandId]: act.status !== 'paused' }));
      } else if (act.type === 'CATALOG_MUTATED') {
        const mutatedBrandId = act.brandId || currentSelectedBrand?.slug || currentSelectedBrand?.id;
        fetchObsidianVault();
        if (mutatedBrandId) {
          handleInspectObsidianNode(mutatedBrandId);
          fetch(`/api/brand-hub/${encodeURIComponent(String(mutatedBrandId))}`, { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .then((hubRes) => {
              if (hubRes?.ok && Array.isArray(hubRes?.brand?.productsCatalog)) {
                setAllBrandsList((prev) =>
                  mergeBrandsDeduped(
                    prev,
                    [{ ...(hubRes.brand || {}), id: hubRes.brand?.id || mutatedBrandId, productsCatalog: hubRes.brand.productsCatalog }],
                    !isMasterAdmin
                  )
                );
              }
            })
            .catch(() => {});
          window.dispatchEvent(new CustomEvent('t2_brand_catalog_updated', { detail: { brandId: mutatedBrandId } }));
        }
      } else if (act.type === 'BOT_PROMPT_MUTATED') {
        setActiveDeckTab('brand_hub');
        fetchObsidianVault();
        if (act.brandId) handleInspectObsidianNode(act.brandId);
      }
    },
    [deps]
  );
}
