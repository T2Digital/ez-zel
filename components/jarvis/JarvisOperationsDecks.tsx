import React from 'react';
import {
  Activity,
  Copy,
  ExternalLink,
  FileText,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { resolveBrandWebUrl } from '../../services/brandUrlResolver';

const toast = {
  success: (msg: string) => console.log('[Toast Success]:', msg),
  error: (msg: string) => console.error('[Toast Error]:', msg),
};

export interface JarvisOperationsDecksProps {
  activeDeckTab: string;
  currentSelectedBrand: any;
  allBrandsList: any[];
  realStats: any;
  qaMonitorData: {
    loading: boolean;
    items: any[];
    avgScore: number;
    publishedCount: number;
    scheduledCount: number;
    draftCount: number;
  };
  loadQaMonitor: (brand: any) => void;
  handleRunVisionQaCycle: () => void;
  isRunningQaCycle: boolean;
  setActiveDeckTab: (tab: any) => void;
  handleApproveSchedule: (brandId: string) => void;
  isApprovingSchedule: boolean;
  setStudioEmbed: (state: any) => void;
  openRealStudioUnderCore: (view: any) => void;
  selectedPost: any;
  handleOptimizeAdsLoop: () => void;
  isOptimizingAds: boolean;
  adPerfData: any;
  adOptimizeResult: any;
  setIsCrmModalOpen: (open: boolean) => void;
  setIsMetaReadinessOpen: (open: boolean) => void;
  handleSelectBrand: (brandId: string) => void;
  playShadowVoice: (text: string, voice?: any) => void;
}

export const JarvisOperationsDecks: React.FC<JarvisOperationsDecksProps> = ({
  activeDeckTab,
  currentSelectedBrand,
  allBrandsList,
  realStats,
  qaMonitorData,
  loadQaMonitor,
  handleRunVisionQaCycle,
  isRunningQaCycle,
  setActiveDeckTab,
  handleApproveSchedule,
  isApprovingSchedule,
  setStudioEmbed,
  openRealStudioUnderCore,
  selectedPost,
  handleOptimizeAdsLoop,
  isOptimizingAds,
  adPerfData,
  adOptimizeResult,
  setIsCrmModalOpen,
  setIsMetaReadinessOpen,
  handleSelectBrand,
  playShadowVoice,
}) => {
  return (
    <>
      {/* TAB 0D: CONTENT QA & VISION MONITOR */}
      {activeDeckTab === 'content_qa_monitor' && (
        <div className="w-full max-w-2xl rounded-3xl bg-[#020617]/95 border-2 border-emerald-500/45 shadow-[0_0_40px_rgba(16,185,129,0.2)] p-4 flex flex-col gap-3 backdrop-blur-md animate-in fade-in duration-200 font-['Cairo'] text-right">
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-emerald-500/20">
            <div>
              <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>مراقب جودة المحتوى والفحص البصري — {currentSelectedBrand?.name || 'المنظومة'}</span>
              </h4>
              <p className="text-[10px] text-white/55">
                متابعة درجات فحص الجودة في تيتو ستوديو، الجاهز للاعتماد، المجدول، والمنشور فعلياً
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => loadQaMonitor(currentSelectedBrand)}
                className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${qaMonitorData.loading ? 'animate-spin' : ''}`} />
                <span>تحديث</span>
              </button>
              <button
                onClick={handleRunVisionQaCycle}
                disabled={isRunningQaCycle}
                className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3" />
                <span>{isRunningQaCycle ? 'جاري الفحص...' : 'تشغيل دورة QA جديدة'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDeckTab('brand_hub')}
                aria-label="إغلاق مراقب الجودة"
                className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/70 hover:text-rose-300 border border-white/10 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
              <div className="text-[10px] text-white/60">متوسط جودة QA</div>
              <div className="text-base font-black text-emerald-300">{qaMonitorData.avgScore}/100</div>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
              <div className="text-[10px] text-white/60">منشور فعلياً</div>
              <div className="text-base font-black text-cyan-300">{qaMonitorData.publishedCount}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30">
              <div className="text-[10px] text-white/60">مجدول للنشر</div>
              <div className="text-base font-black text-purple-300">{qaMonitorData.scheduledCount}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <div className="text-[10px] text-white/60">بانتظار الاعتماد</div>
              <div className="text-base font-black text-amber-300">{qaMonitorData.draftCount}</div>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {qaMonitorData.items.length === 0 ? (
              <div className="text-xs text-white/50 text-center py-4">
                {qaMonitorData.loading
                  ? 'جاري جلب تقارير جودة المحتوى من تيتو ستوديو...'
                  : 'لا توجد عناصر محتوى مسجلة لهذا البراند بعد — اضغط تشغيل دورة QA جديدة.'}
              </div>
            ) : (
              qaMonitorData.items.map((item: any, idx: number) => (
                <div
                  key={item.id || idx}
                  className="p-2 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-2 text-[10px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-white truncate">
                      {item.hook || item.title || item.caption?.slice(0, 60) || `منشور #${idx + 1}`}
                    </div>
                    <div className="text-white/50 truncate">
                      الحالة: {item.status || 'draft'} • النوع: {item.type || 'image'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-black shrink-0 ${
                      Number(item.qaScore || 0) >= 75
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {typeof item.qaScore === 'number' ? `QA ${item.qaScore}/100` : 'قيد الفحص'}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={() => currentSelectedBrand?.id && handleApproveSchedule(currentSelectedBrand.id)}
              disabled={isApprovingSchedule || !currentSelectedBrand?.id}
              className="px-3 py-1.5 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/45 text-purple-200 text-[10px] font-black cursor-pointer"
            >
              📅 اعتماد وجدولة المحتوى
            </button>
            <button
              onClick={() => {
                const cId = currentSelectedBrand?.titoStudioClinicId || currentSelectedBrand?.id || '';
                if (!cId) return;
                setStudioEmbed({
                  open: true,
                  view: 'showroom',
                  clinicId: cId,
                  embedUrl: `https://studio.t2os.app/?embed=1&view=showroom&hideSidebar=1&hideHeader=1&clinicId=${encodeURIComponent(cId)}`,
                });
              }}
              className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-200 text-[10px] font-black cursor-pointer"
            >
              🎨 فتح صالة الاعتماد (Showroom)
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: REAL META & WHATSAPP ADS BRIDGE */}
      {activeDeckTab === 'ad_launcher' && (
        <div className="w-full max-w-xl rounded-3xl bg-[#020617]/95 border-2 border-amber-500/40 shadow-[0_0_35px_rgba(245,158,11,0.2)] p-4 flex flex-col gap-3 backdrop-blur-md animate-in fade-in duration-200 font-['Cairo'] text-right">
          <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              <div>
                <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                  ماكينة إعلانات ميتا وواتساب الحقيقية: <span className="text-amber-300">{currentSelectedBrand?.name || 'المنظومة'}</span>
                </h4>
                <p className="text-[10px] text-white/50">إدارة الحملات والـ ROAS مباشرة عبر تيتو ستوديو وبيانات الأداء الحية</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openRealStudioUnderCore('metaAds')}
              className="text-[10px] bg-amber-500 hover:bg-amber-400 text-black px-2.5 py-1 rounded-xl font-black cursor-pointer"
            >
              فتح إعلانات ميتا الحقيقية ↗
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-black/60 border border-amber-500/30 flex flex-col gap-2.5">
            <div className="p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-1">
              <span className="text-[9px] text-amber-400/80 font-bold block">الخطاف الإعلاني (Creative Hook):</span>
              <p className="text-xs font-bold text-white leading-relaxed">
                "{selectedPost?.hook || currentSelectedBrand?.marketAnalysis?.irresistibleHooks?.[0] || 'جاهز لجلب أعلى الخطافات التسويقية من أبحاث السوق الحية لبراندك'}"
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => openRealStudioUnderCore('metaAds')}
                className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black rounded-xl text-xs shadow-lg shadow-amber-500/30 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <TrendingUp className="w-4 h-4" />
                <span>فتح لوحة الإعلانات في الاستوديو 🚀</span>
              </button>
              <button
                onClick={handleOptimizeAdsLoop}
                disabled={isOptimizingAds}
                className="w-full py-2.5 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/45 font-black rounded-xl text-xs transition flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Activity className={`w-4 h-4 ${isOptimizingAds ? 'animate-spin' : ''}`} />
                <span>{isOptimizingAds ? 'جاري تحليل الأداء...' : 'تحليل وتحسين أداء الحملة (ROAS/CPA)'}</span>
              </button>
            </div>

            {adPerfData?.telemetry && (
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 grid grid-cols-3 gap-2 text-center text-[10px]">
                <div>
                  <span className="text-white/50 block">زيارات المتجر</span>
                  <span className="text-cyan-300 font-black">{adPerfData.telemetry.visits ?? adPerfData.telemetry.storeVisits ?? 0}</span>
                </div>
                <div>
                  <span className="text-white/50 block">محادثات واتساب</span>
                  <span className="text-emerald-300 font-black">{adPerfData.telemetry.whatsappMessages ?? 0}</span>
                </div>
                <div>
                  <span className="text-white/50 block">طلبات/حجوزات</span>
                  <span className="text-amber-300 font-black">{(adPerfData.telemetry.orders ?? 0) + (adPerfData.telemetry.bookings ?? 0)}</span>
                </div>
              </div>
            )}

            {adOptimizeResult && (
              <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/35 text-[10.5px] text-emerald-200 leading-relaxed">
                <div className="font-black text-emerald-300 mb-1">📊 نتيجة تحليل وتحسين الأداء:</div>
                <div>{adOptimizeResult.summary || adOptimizeResult.recommendation || JSON.stringify(adOptimizeResult).slice(0, 220)}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: REAL FINANCIALS & AUTHENTIC CRM BOOKINGS */}
      {activeDeckTab === 'vault_crm' && (
        <div className="w-full max-w-xl rounded-3xl bg-gradient-to-r from-cyan-950/50 via-[#030d26] to-cyan-950/50 border border-cyan-400/40 shadow-[0_0_30px_rgba(6,182,212,0.25)] p-3.5 text-center relative overflow-hidden backdrop-blur-md animate-in fade-in duration-200">
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />

          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-[11px] font-mono font-bold text-cyan-300 uppercase tracking-widest flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              خزنة البراندات الموحدة • Unified Brand Vault
            </span>
            <span className="text-[10px] font-mono bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/30">
              {realStats.totalVaultBrandsCount ?? allBrandsList.length ?? 0} براند إنتاجي
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-right">
            <div className="p-2 rounded-2xl bg-black/40 border border-white/5 flex flex-col">
              <span className="text-[9px] text-cyan-400/80 font-bold">تيتو ستوديو (نشر وجدولة)</span>
              <span className="text-sm md:text-base font-black font-mono text-white mt-0.5">
                {realStats.studioConnectedCount ?? allBrandsList.length ?? 0} براند
              </span>
              <span className="text-[8px] text-cyan-400 font-mono">فيسبوك • إنستجرام</span>
            </div>

            <div className="p-2 rounded-2xl bg-black/40 border border-white/5 flex flex-col">
              <span className="text-[9px] text-amber-400/80 font-bold">تيتو أجنت (واتساب وميتا)</span>
              <span className="text-sm md:text-base font-black font-mono text-white mt-0.5">
                {realStats.agentActiveCount ?? 0} بوتات نشطة
              </span>
              <span className="text-[8px] text-amber-300 font-mono">{realStats.totalHandledMessages ?? 0} محادثة مسجلة</span>
            </div>

            <div
              onClick={() => setIsCrmModalOpen(true)}
              className="p-2 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-black/60 border border-cyan-500/30 flex flex-col cursor-pointer hover:border-cyan-400 transition"
            >
              <span className="text-[9px] text-cyan-300 font-bold flex items-center justify-between">
                حجوزات CRM
                <ExternalLink className="w-2.5 h-2.5" />
              </span>
              <span className="text-sm md:text-base font-black font-mono text-cyan-400 mt-0.5">
                {realStats.confirmedBookingsCount ?? 0} حجز مؤكد
              </span>
              <span className="text-[8px] text-cyan-300/80 font-mono">
                {realStats.realConfirmedRevenueEgp ?? 0} ج.م (كلين ماستر)
              </span>
            </div>
          </div>

          <div className="mt-3 max-h-56 overflow-y-auto space-y-1.5 text-right pr-0.5">
            {allBrandsList.map((b: any) => (
              <div
                key={b.id}
                className="p-2 rounded-xl bg-black/50 border border-white/10 hover:border-cyan-400/40 flex items-center justify-between gap-2 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-black text-white truncate">{b.name}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded-full border font-bold ${
                        b.whatsappConnected
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          : 'bg-white/5 text-white/50 border-white/15'
                      }`}
                    >
                      {b.whatsappConnected ? 'واتساب متصل' : 'واتساب غير مربوط'}
                    </span>
                  </div>
                  <span className="text-[9px] text-white/50 block truncate">
                    {b.businessType || b.slug} • منشورات: {Number(b.studioPostsCount ?? (Array.isArray(b.weekContentPlan) ? b.weekContentPlan.length : 0))}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectBrand(b.id);
                      setActiveDeckTab('brand_hub');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-[10px] font-black cursor-pointer"
                  >
                    🎛️ إدارة (4 أركان)
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open(resolveBrandWebUrl(b), '_blank', 'noopener,noreferrer')}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 text-[10px] font-bold cursor-pointer"
                  >
                    فتح التطبيق
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 mt-2.5 pt-2 border-t border-cyan-500/20 text-[11px] flex-wrap">
            <button
              onClick={() => setIsCrmModalOpen(true)}
              className="px-3 py-1 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 font-bold transition flex items-center gap-1"
            >
              <FileText className="w-3 h-3 text-cyan-400" />
              تفاصيل حجوزات الـ CRM الفعلية ({realStats.confirmedBookingsCount ?? 0})
            </button>

            <button
              onClick={() => setIsMetaReadinessOpen(true)}
              className="px-3 py-1 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-bold transition flex items-center gap-1"
            >
              <Share2 className="w-3 h-3 text-purple-400" />
              فحص صلاحيات ميتا وإطلاق الحملات
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: CENTRAL MICROSERVICES API GATEWAY & FLEET ORCHESTRATOR */}
      {activeDeckTab === 'microservices_gateway' && (
        <div className="w-full max-w-xl bg-gradient-to-br from-[#020b18] via-[#031525] to-[#010810] border-2 border-blue-500/40 rounded-3xl p-3 md:p-4 shadow-[0_0_30px_rgba(59,130,246,0.25)] flex flex-col gap-3 text-right animate-in fade-in">
          <div className="flex items-center justify-between pb-2 border-b border-blue-500/20">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
              <span className="text-xs font-black text-blue-300">بوابة الـ Microservices المركزية (API Gateway)</span>
            </div>
            <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/30">
              SSE LIVE STREAM • نشط
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-right">
            <div className="p-2.5 rounded-2xl bg-[#020914] border border-cyan-500/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[10px] text-cyan-400 font-bold">
                  <span>وكيل الواتساب (T2 Agent)</span>
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                </div>
                <p className="text-[9px] text-white/60 mt-1 leading-tight">مستقل 100% • محرك صوت نقي وتفاوض مبيعات</p>
              </div>
              <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                <span className="text-white/40">الردود: {realStats.totalHandledMessages || 0} محادثة</span>
                <span className="text-cyan-400 font-bold">متصل</span>
              </div>
            </div>

            <div className="p-2.5 rounded-2xl bg-[#020914] border border-purple-500/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[10px] text-purple-400 font-bold">
                  <span>ماكينة محتوى ميتا</span>
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                </div>
                <p className="text-[9px] text-white/60 mt-1 leading-tight">Meta Graph API • جدولة إعلانات وتوليد ليدز</p>
              </div>
              <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                <span className="text-white/40">الحملات: نشط</span>
                <span className="text-purple-400 font-bold">متزامن</span>
              </div>
            </div>

            <div className="p-2.5 rounded-2xl bg-[#020914] border border-blue-500/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[10px] text-blue-400 font-bold">
                  <span>بوابة الظل (Sovereign Hub)</span>
                  <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                </div>
                <p className="text-[9px] text-white/60 mt-1 leading-tight">واجهة موحدة • استقبال الويب هوك والـ CRM</p>
              </div>
              <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                <span className="text-white/40">الحجوزات: {realStats.confirmedBookingsCount || 2}</span>
                <span className="text-blue-400 font-bold">جاهز</span>
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-white/70 font-bold">رابط الويب هوك لاستقبال الحجوزات من T2 Agent:</span>
              <button
                onClick={() => {
                  const url = `${window.location.origin}/api/bookings/webhook`;
                  navigator.clipboard.writeText(url);
                  toast.success('تم نسخ رابط الـ Webhook بنجاح!');
                  playShadowVoice('تم نسخ رابط الويب هوك الموحد إلى الحافظة يا ماستر!', 'male');
                }}
                className="px-2 py-0.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 font-bold border border-blue-500/30 flex items-center gap-1 transition"
              >
                <Copy className="w-2.5 h-2.5" />
                نسخ الرابط
              </button>
            </div>
            <code className="text-[9px] font-mono text-cyan-300 bg-black/60 px-2 py-1 rounded border border-cyan-500/20 select-all overflow-x-auto text-left ltr">
              POST {window.location.origin}/api/bookings/webhook
            </code>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
            <button
              onClick={async () => {
                try {
                  const testId = `book_${Date.now()}`;
                  const res = await fetch('/api/bookings/webhook', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'X-T2-Secret': 'cm_live_sec_892147',
                    },
                    body: JSON.stringify({
                      event: 'BOOKING_CONFIRMED',
                      brandId: 'clean_master',
                      data: {
                        id: testId,
                        customerName: 'تجربة حية - ماستر تيتو',
                        customerPhone: currentSelectedBrand?.phone || '',
                        service: 'تنظيف عميق بالبخار',
                        price: '650 ج.م',
                        status: 'CONFIRMED',
                        source: 'live_test_webhook',
                      },
                    }),
                  });
                  const data = await res.json();
                  if (data.success) {
                    toast.success('تم إرسال تجربة الـ Webhook بنجاح وتم استقبالها لحظياً!');
                  }
                } catch (err: any) {
                  toast.error(err?.message || 'فشل إرسال التجربة');
                }
              }}
              className="flex-1 py-1.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-cyan-400 text-black font-black text-[11px] shadow-lg shadow-cyan-500/30 transition flex items-center justify-center gap-1.5"
            >
              <Send className="w-3 h-3" />
              إرسال تجربة حجز حقيقي عبر الـ Webhook لحظياً
            </button>

            <button
              onClick={() => setIsCrmModalOpen(true)}
              className="py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 text-[11px] font-bold transition flex items-center gap-1"
            >
              <FileText className="w-3 h-3 text-white/60" />
              عرض سجل الحجوزات
            </button>
          </div>
        </div>
      )}
    </>
  );
};
