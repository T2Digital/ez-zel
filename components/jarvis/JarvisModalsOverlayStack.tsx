import React from 'react';
import { playShadowVoice } from '../../services/speechService';

const JarvisExecutiveBrowserModal = React.lazy(() =>
  import('./JarvisExecutiveBrowserModal').then((m) => ({ default: m.JarvisExecutiveBrowserModal }))
);
const JarvisUnifiedCatalogModal = React.lazy(() =>
  import('./JarvisUnifiedCatalogModal').then((m) => ({ default: m.JarvisUnifiedCatalogModal }))
);
const ClientOnboardingModal = React.lazy(() =>
  import('../chat/ClientOnboardingModal').then((m) => ({ default: m.ClientOnboardingModal }))
);
const AdkVentureArchitectModal = React.lazy(() =>
  import('./AdkVentureArchitectModal').then((m) => ({ default: m.AdkVentureArchitectModal }))
);
const JarvisConnectionModals = React.lazy(() =>
  import('./JarvisConnectionModals').then((m) => ({ default: m.JarvisConnectionModals }))
);
const JarvisBrandSuperWindowModal = React.lazy(() =>
  import('./JarvisBrandSuperWindowModal').then((m) => ({ default: m.JarvisBrandSuperWindowModal }))
);
const CommandWallMatrix = React.lazy(() =>
  import('../CommandWallMatrix').then((m) => ({ default: m.CommandWallMatrix }))
);

export interface JarvisModalsOverlayStackProps {
  isExecutiveOpen: boolean;
  setIsExecutiveOpen: (v: boolean) => void;
  executiveRunning: boolean;
  executiveUrl: string;
  executiveScreenshot: string | null;
  executiveLogs: any[];
  isClickingCursor: boolean;
  cursorPos: { x: number; y: number };
  handleRunExecutiveBrowser: (scenario: string, customUrl?: string) => void;
  isCatalogModalOpen: boolean;
  setIsCatalogModalOpen: (v: boolean) => void;
  currentSelectedBrand: any;
  allBrandsList: any[];
  setAllBrandsList: React.Dispatch<React.SetStateAction<any[]>>;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (v: boolean) => void;
  adkPresetName: string;
  setAdkPresetName: (v: string) => void;
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  bindProvisionedBrandState: (tenant: any) => void;
  scrollToWorkspace: () => void;
  isAdkVentureOpen: boolean;
  setIsAdkVentureOpen: (v: boolean) => void;
  isCrmModalOpen: boolean;
  setIsCrmModalOpen: (v: boolean) => void;
  isMetaReadinessOpen: boolean;
  setIsMetaReadinessOpen: (v: boolean) => void;
  isWaConnectModalOpen: boolean;
  setIsWaConnectModalOpen: (v: boolean) => void;
  isMetaConnectModalOpen: boolean;
  setIsMetaConnectModalOpen: (v: boolean) => void;
  isBrandingModalOpen: boolean;
  setIsBrandingModalOpen: (v: boolean) => void;
  waPairingInfo: any;
  realStats: any;
  waPhoneInput: string;
  setWaPhoneInput: (v: string) => void;
  handleOpenWhatsAppConnectModal: (phoneOverride?: string) => Promise<void>;
  isConnectingChannel: boolean;
  metaPageInput: string;
  setMetaPageInput: (v: string) => void;
  metaPageIdInput: string;
  setMetaPageIdInput: (v: string) => void;
  metaPageTokenInput: string;
  setMetaPageTokenInput: (v: string) => void;
  handleConfirmMetaConnect: () => Promise<void>;
  brandingForm: any;
  setBrandingForm: React.Dispatch<React.SetStateAction<any>>;
  handleGenerateBrandingKit: () => Promise<void>;
  isGeneratingBranding: boolean;
  generatedBrandingKit: any;
  isBrandSuperWindowOpen: boolean;
  setIsBrandSuperWindowOpen: (v: boolean) => void;
  handleSelectBrand: (id: string) => void;
  handleInspectObsidianNode: (nodeOrId: any) => void;
  newServiceTitle: string;
  setNewServiceTitle: (v: string) => void;
  newServicePrice: string;
  setNewServicePrice: (v: string) => void;
  handleAddCatalogService: () => void;
  isSavingCatalog: boolean;
  handlePublishPost: (brandId: string, postIndex?: number) => void;
  isPublishingPost: boolean;
  handleOpenMetaConnectModal: (targetBrandId?: string) => void;
  botPromptInput: string;
  setBotPromptInput: (v: string) => void;
  handleUpdateBotPrompt: () => void;
  obsidianNodeMarkdown: string;
  setObsidianNodeMarkdown: (v: string) => void;
  isEditingObsidianMd: boolean;
  setIsEditingObsidianMd: (v: boolean) => void;
  handleSaveObsidianMarkdown: () => void;
  isSavingObsidianMd: boolean;
  isMatrixWallOpen: boolean;
  setIsMatrixWallOpen: (v: boolean) => void;
  isLiveApiConnected: boolean;
}

export const JarvisModalsOverlayStack: React.FC<JarvisModalsOverlayStackProps> = ({
  isExecutiveOpen,
  setIsExecutiveOpen,
  executiveRunning,
  executiveUrl,
  executiveScreenshot,
  executiveLogs,
  isClickingCursor,
  cursorPos,
  handleRunExecutiveBrowser,
  isCatalogModalOpen,
  setIsCatalogModalOpen,
  currentSelectedBrand,
  allBrandsList,
  setAllBrandsList,
  isOnboardingOpen,
  setIsOnboardingOpen,
  adkPresetName,
  setAdkPresetName,
  isMasterAdmin,
  adminPreviewVisitor,
  bindProvisionedBrandState,
  scrollToWorkspace,
  isAdkVentureOpen,
  setIsAdkVentureOpen,
  isCrmModalOpen,
  setIsCrmModalOpen,
  isMetaReadinessOpen,
  setIsMetaReadinessOpen,
  isWaConnectModalOpen,
  setIsWaConnectModalOpen,
  isMetaConnectModalOpen,
  setIsMetaConnectModalOpen,
  isBrandingModalOpen,
  setIsBrandingModalOpen,
  waPairingInfo,
  realStats,
  waPhoneInput,
  setWaPhoneInput,
  handleOpenWhatsAppConnectModal,
  isConnectingChannel,
  metaPageInput,
  setMetaPageInput,
  metaPageIdInput,
  setMetaPageIdInput,
  metaPageTokenInput,
  setMetaPageTokenInput,
  handleConfirmMetaConnect,
  brandingForm,
  setBrandingForm,
  handleGenerateBrandingKit,
  isGeneratingBranding,
  generatedBrandingKit,
  isBrandSuperWindowOpen,
  setIsBrandSuperWindowOpen,
  handleSelectBrand,
  handleInspectObsidianNode,
  newServiceTitle,
  setNewServiceTitle,
  newServicePrice,
  setNewServicePrice,
  handleAddCatalogService,
  isSavingCatalog,
  handlePublishPost,
  isPublishingPost,
  handleOpenMetaConnectModal,
  botPromptInput,
  setBotPromptInput,
  handleUpdateBotPrompt,
  obsidianNodeMarkdown,
  setObsidianNodeMarkdown,
  isEditingObsidianMd,
  setIsEditingObsidianMd,
  handleSaveObsidianMarkdown,
  isSavingObsidianMd,
  isMatrixWallOpen,
  setIsMatrixWallOpen,
  isLiveApiConnected,
}) => {
  return (
    <>
      {/* AUTONOMOUS EXECUTIVE LIVE BROWSER ACTUATOR (Lazy Modal) */}
      {isExecutiveOpen && (
        <JarvisExecutiveBrowserModal
          isOpen={isExecutiveOpen}
          onClose={() => setIsExecutiveOpen(false)}
          executiveRunning={executiveRunning}
          executiveUrl={executiveUrl}
          executiveScreenshot={executiveScreenshot}
          executiveLogs={executiveLogs}
          isClickingCursor={isClickingCursor}
          cursorPos={cursorPos}
          handleRunExecutiveBrowser={handleRunExecutiveBrowser}
        />
      )}

      {/* Unified Sovereign Product & Services Ingestion Modal */}
      <JarvisUnifiedCatalogModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        brand={currentSelectedBrand}
        onProductSynced={(newCatalog) => {
          if (!currentSelectedBrand?.id) return;
          setAllBrandsList((prev) => prev.map((b) => (b.id === currentSelectedBrand.id ? { ...b, productsCatalog: newCatalog } : b)));
        }}
      />

      {/* Client Onboarding Modal for New Brand Registration (Unified Wizard) */}
      <ClientOnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        initialBusinessName={adkPresetName}
        isMasterAdmin={isMasterAdmin && !adminPreviewVisitor}
        onBrandProvisioned={bindProvisionedBrandState}
        onSuccess={(createdTenant) => {
          setIsOnboardingOpen(false);
          setAdkPresetName('');
          bindProvisionedBrandState(createdTenant);
          scrollToWorkspace();
        }}
      />

      {/* ADK Venture Architect (0 -> 1 Business Invention & Feasibility Study) */}
      <React.Suspense fallback={null}>
        <AdkVentureArchitectModal
          isOpen={isAdkVentureOpen}
          onClose={() => setIsAdkVentureOpen(false)}
          onLaunchBusiness={(venture) => {
            setAdkPresetName(venture?.recommendedBrandName || '');
            setIsAdkVentureOpen(false);
            setIsOnboardingOpen(true);
            playShadowVoice(`رائع! تم اعتماد دراسة مشروع ${venture?.recommendedBrandName || 'البراند الجديد'} — أكمل خطوات التأسيس لإطلاق التطبيق فوراً.`, 'male');
          }}
        />
      </React.Suspense>

      {/* AUXILIARY CONNECTION MODALS (Modular Component) */}
      <JarvisConnectionModals
        isCrmModalOpen={isCrmModalOpen}
        setIsCrmModalOpen={setIsCrmModalOpen}
        isMetaReadinessOpen={isMetaReadinessOpen}
        setIsMetaReadinessOpen={setIsMetaReadinessOpen}
        isWaConnectModalOpen={isWaConnectModalOpen}
        setIsWaConnectModalOpen={setIsWaConnectModalOpen}
        isMetaConnectModalOpen={isMetaConnectModalOpen}
        setIsMetaConnectModalOpen={setIsMetaConnectModalOpen}
        isBrandingModalOpen={isBrandingModalOpen}
        setIsBrandingModalOpen={setIsBrandingModalOpen}
        waPairingInfo={waPairingInfo}
        currentSelectedBrand={currentSelectedBrand}
        realStats={realStats}
        waPhoneInput={waPhoneInput}
        setWaPhoneInput={setWaPhoneInput}
        handleOpenWhatsAppConnectModal={handleOpenWhatsAppConnectModal}
        isConnectingChannel={isConnectingChannel}
        metaPageInput={metaPageInput}
        setMetaPageInput={setMetaPageInput}
        metaPageIdInput={metaPageIdInput}
        setMetaPageIdInput={setMetaPageIdInput}
        metaPageTokenInput={metaPageTokenInput}
        setMetaPageTokenInput={setMetaPageTokenInput}
        handleConfirmMetaConnect={handleConfirmMetaConnect}
        brandingForm={brandingForm}
        setBrandingForm={setBrandingForm}
        handleGenerateBrandingKit={handleGenerateBrandingKit}
        isGeneratingBranding={isGeneratingBranding}
        generatedBrandingKit={generatedBrandingKit}
      />

      {/* MULTI-WINDOW BRAND SUPER-WINDOW (Lazy Modal) */}
      {isBrandSuperWindowOpen && currentSelectedBrand && (
        <JarvisBrandSuperWindowModal
          isOpen={isBrandSuperWindowOpen}
          onClose={() => setIsBrandSuperWindowOpen(false)}
          currentSelectedBrand={currentSelectedBrand}
          allBrandsList={allBrandsList}
          handleSelectBrand={handleSelectBrand}
          handleInspectObsidianNode={handleInspectObsidianNode}
          newServiceTitle={newServiceTitle}
          setNewServiceTitle={setNewServiceTitle}
          newServicePrice={newServicePrice}
          setNewServicePrice={setNewServicePrice}
          handleAddCatalogService={handleAddCatalogService}
          isSavingCatalog={isSavingCatalog}
          handlePublishPost={handlePublishPost}
          isPublishingPost={isPublishingPost}
          handleOpenWhatsAppConnectModal={handleOpenWhatsAppConnectModal}
          handleOpenMetaConnectModal={handleOpenMetaConnectModal}
          botPromptInput={botPromptInput}
          setBotPromptInput={setBotPromptInput}
          handleUpdateBotPrompt={handleUpdateBotPrompt}
          obsidianNodeMarkdown={obsidianNodeMarkdown}
          setObsidianNodeMarkdown={setObsidianNodeMarkdown}
          isEditingObsidianMd={isEditingObsidianMd}
          setIsEditingObsidianMd={setIsEditingObsidianMd}
          handleSaveObsidianMarkdown={handleSaveObsidianMarkdown}
          isSavingObsidianMd={isSavingObsidianMd}
        />
      )}

      {/* VOICE-CONTROLLED FULLSCREEN MATRIX WALL (ZERO TABS) */}
      {isMatrixWallOpen && isMasterAdmin && !adminPreviewVisitor && (
        <div className="fixed inset-0 z-[9995] bg-[#010409] flex flex-col" dir="rtl">
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-950/90 border border-cyan-400/45 shadow-[0_0_25px_rgba(34,211,238,0.28)] backdrop-blur-md">
            <span className={`w-2 h-2 rounded-full ${isLiveApiConnected ? 'bg-emerald-400 animate-ping' : 'bg-cyan-400 animate-pulse'}`} />
            <span className="text-[11px] font-black text-cyan-100">
              {isLiveApiConnected ? 'الصوت الحي متصل — قل «اقفل ماتركس وول» للعودة' : 'Matrix Wall بملء الشاشة'}
            </span>
            <button
              type="button"
              onClick={() => setIsMatrixWallOpen(false)}
              className="px-2.5 py-0.5 rounded-full bg-rose-500/25 hover:bg-rose-500/45 border border-rose-400/50 text-rose-100 text-[10.5px] font-black cursor-pointer"
            >
              ✕ العودة إلى جارفس
            </button>
          </div>
          <div className="w-full h-full flex-1 overflow-hidden">
            <CommandWallMatrix />
          </div>
        </div>
      )}
    </>
  );
};
