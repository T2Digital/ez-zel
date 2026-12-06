import React, { useState, useEffect } from 'react';
import {
  Eye,
  Pin,
  PinOff,
  Plus,
  X,
  Mic,
  MicOff,
  Cpu,
  Sparkles,
  Bot,
  Globe,
  ExternalLink,
  CheckCircle2,
  Loader2,
  Layers,
  ShoppingBag,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

export interface ShadowEyeInstance {
  id: string;
  title: string;
  mode: 'brand_overview' | 'tech_form' | 'studio_form' | 'sales_form' | 'tech_live' | 'studio_live' | 'sales_live' | 'external_url';
  url?: string;
  pinned?: boolean;
}

export interface ShadowEyeDockProps {
  activeBrand?: any;
  isMasterAdmin?: boolean;
  persona?: string;
  activeBrandLiveBookings?: number;
  activeBrandChannelsStatus?: any;
  brandWebUrl?: string;
  isListening?: boolean;
  onToggleMic?: () => void;
  onDispatchCommand?: (msg: string) => void;
  studioEmbedUrl?: string;
  agentEmbedUrl?: string;
  techEmbedUrl?: string;
  onOpenStudio?: (view?: string) => void;
  onOpenSales?: (windowName?: string) => void;
  onOpenBrandHub?: () => void;
  onOpenCatalog?: () => void;
  onOpenQaMonitor?: () => void;
  onOpenAdLauncher?: () => void;
  onOpenPricing?: () => void;
  onClearSelectedBrand?: () => void;
  onCloseAll?: () => void;
}

export const ShadowEyeDock: React.FC<ShadowEyeDockProps> = ({
  activeBrand,
  isMasterAdmin = false,
  persona = 'visitor',
  activeBrandLiveBookings = 0,
  activeBrandChannelsStatus = null,
  brandWebUrl = '',
  isListening = false,
  onToggleMic,
  onDispatchCommand,
  studioEmbedUrl,
  agentEmbedUrl,
  techEmbedUrl,
  onOpenStudio,
  onOpenSales,
  onOpenBrandHub,
  onOpenCatalog,
  onOpenQaMonitor,
  onOpenAdLauncher,
  onOpenPricing,
  onClearSelectedBrand,
  onCloseAll,
}) => {
  const [eyes, setEyes] = useState<ShadowEyeInstance[]>([
    { id: 'eye-main', title: 'عين الظل — لوحة البراند والإدارات', mode: activeBrand ? 'brand_overview' : 'tech_form', pinned: true },
  ]);
  const [mobileActiveIdx, setMobileActiveIdx] = useState(0);
  const [externalInput, setExternalInput] = useState('https://studio.t2os.app/?view=spaceMonitor');
  const [formState, setFormState] = useState({
    brandName: activeBrand?.name || '',
    industry: activeBrand?.businessType || '',
    phone: activeBrand?.phone || '',
    templateId: activeBrand?.appTemplate || 'ecommerce_store',
    marketingGoal: 'نشر يومي + ريلز + حملة مبيعات',
    salesTone: 'مصري ودود سريع الحجز والإقناع',
  });
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setFormState((s) => ({
      ...s,
      brandName: activeBrand?.name || '',
      industry: activeBrand?.businessType || '',
      phone: activeBrand?.phone || '',
      templateId: activeBrand?.appTemplate || 'ecommerce_store',
    }));
  }, [activeBrand?.id, activeBrand?.name, activeBrand?.businessType, activeBrand?.phone, activeBrand?.appTemplate]);

  const addShadowEye = (preset: ShadowEyeInstance['mode']) => {
    setEyes((prev) => {
      if (prev.length >= 4) return prev;
      const labelMap: Record<ShadowEyeInstance['mode'], string> = {
        brand_overview: 'ملخص البراند المباشر',
        tech_form: 'فورم إدارة التقنية (T2 Tech)',
        studio_form: 'فورم إدارة التسويق (T2 Studio)',
        sales_form: 'فورم إدارة المبيعات (T2 Sales)',
        tech_live: 'T2 Tech المباشر',
        studio_live: 'T2 Studio المباشر',
        sales_live: 'T2 Sales المباشر',
        external_url: 'عرض خارجي في عين الظل',
      };
      return [
        ...prev,
        {
          id: `eye-${Date.now().toString(36)}`,
          title: labelMap[preset],
          mode: preset,
          url: preset === 'external_url' ? externalInput : undefined,
          pinned: false,
        },
      ];
    });
  };

  const togglePin = (id: string) => {
    setEyes((prev) => prev.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e)));
  };

  const closeEye = (id: string) => {
    setEyes((prev) => {
      const target = prev.find((e) => e.id === id);
      if (target?.pinned) return prev;
      const next = prev.filter((e) => e.id !== id);
      if (next.length === 0 && onCloseAll) onCloseAll();
      return next;
    });
  };

  const updateEyeMode = (id: string, mode: ShadowEyeInstance['mode']) => {
    setEyes((prev) => prev.map((e) => (e.id === id ? { ...e, mode } : e)));
  };

  const handleSubmitForm = async (kind: 'tech_form' | 'studio_form' | 'sales_form') => {
    setSubmitting(true);
    setStatusMsg(null);
    try {
      if (kind === 'tech_form') {
        const res = await fetch('/api/tech/provision-proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brandName: formState.brandName || activeBrand?.name || 'براند جديد',
            industry: formState.industry || activeBrand?.businessType || 'تجارة إلكترونية',
            templateId: formState.templateId,
            phone: formState.phone || activeBrand?.phone || '',
          }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          setStatusMsg(data?.message || 'تم إرسال أمر التأسيس لإدارة التقنية T2 Tech بنجاح!');
        } else {
          onDispatchCommand?.(
            `أسس تطبيق "${formState.brandName || activeBrand?.name}" (${formState.templateId}) برقم ${formState.phone || activeBrand?.phone} عبر T2 Tech`
          );
          setStatusMsg('تم توجيه جارفس لإرسال أمر البناء إلى إدارة التقنية T2 Tech!');
        }
      } else if (kind === 'studio_form') {
        onDispatchCommand?.(
          `وجّه إدارة التسويق T2 Studio لتجهيز خطة محتوى أسبوعية للبراند "${formState.brandName || activeBrand?.name}" بهدف: ${formState.marketingGoal}`
        );
        setStatusMsg('تم إرسال الفورم التسويقي لإدارة T2 Studio!');
      } else {
        onDispatchCommand?.(
          `وجّه إدارة المبيعات T2 Sales لتدريب البوت للبراند "${formState.brandName || activeBrand?.name}" بأسلوب: ${formState.salesTone} على رقم ${formState.phone || activeBrand?.phone}`
        );
        setStatusMsg('تم إرسال فورم المبيعات لإدارة T2 Sales!');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="relative w-full space-y-3 t2-obsidian-panel rounded-3xl p-4 sm:p-5">
      {/* Shadow Eye Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-black text-white">عين الظل — مسرح العرض والتحكم المباشر</h4>
              <span className="hidden sm:inline-block text-[9px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                Powered by T2OS
              </span>
            </div>
            <p className="text-[10px] text-slate-400">عرض حي لإدارات T2 Tech • T2 Studio • T2 Sales + الـ 3 فورمات حتى 4 نوافذ متزامنة</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => addShadowEye('tech_form')} className="t2-obsidian-pill px-2.5 py-1 rounded-xl text-[10px] font-bold text-indigo-200 flex items-center gap-1 cursor-pointer">
            <Plus className="w-3 h-3" /> فورم التقنية
          </button>
          <button type="button" onClick={() => addShadowEye('studio_form')} className="t2-obsidian-pill px-2.5 py-1 rounded-xl text-[10px] font-bold text-cyan-200 flex items-center gap-1 cursor-pointer">
            <Plus className="w-3 h-3" /> فورم التسويق
          </button>
          <button type="button" onClick={() => addShadowEye('sales_form')} className="t2-obsidian-pill px-2.5 py-1 rounded-xl text-[10px] font-bold text-emerald-200 flex items-center gap-1 cursor-pointer">
            <Plus className="w-3 h-3" /> فورم المبيعات
          </button>
          <button type="button" onClick={() => addShadowEye('external_url')} className="t2-obsidian-pill px-2.5 py-1 rounded-xl text-[10px] font-bold text-sky-200 flex items-center gap-1 cursor-pointer">
            <Globe className="w-3 h-3" /> عرض رابط خارجي
          </button>
        </div>
      </div>

      {/* Mobile Tab Strip when >1 eye opened */}
      {eyes.length > 1 && (
        <div className="flex sm:hidden items-center gap-1.5 pb-1 overflow-x-auto scrollbar-none">
          {eyes.map((eye, idx) => (
            <button
              key={eye.id}
              type="button"
              onClick={() => setMobileActiveIdx(idx)}
              className={`px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                mobileActiveIdx === idx ? 'bg-sky-400 text-slate-950' : 't2-obsidian-pill text-slate-300'
              }`}
            >
              عين #{idx + 1}: {eye.title.slice(0, 18)}
            </button>
          ))}
        </div>
      )}

      {/* Shadow Eyes Grid (1 eye full width, or 2x2 Quad Matrix on desktop; single active tab on mobile) */}
      <div className={`grid gap-3 ${eyes.length > 1 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {eyes.map((eye, idx) => (
          <div key={eye.id} className={`${eyes.length > 1 && idx !== mobileActiveIdx ? 'hidden sm:flex' : 'flex'} rounded-2xl bg-[#040919]/90 border border-white/10 hover:border-sky-400/30 transition-all p-3.5 flex-col gap-3 min-h-[280px]`}>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['brand_overview', 'tech_form', 'studio_form', 'sales_form', 'tech_live', 'studio_live', 'sales_live', 'external_url'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateEyeMode(eye.id, m)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                      eye.mode === m ? 'bg-sky-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:text-white'
                    }`}
                  >
                    {m === 'brand_overview'
                      ? 'البراند'
                      : m === 'tech_form'
                      ? 'فورم التقنية'
                      : m === 'studio_form'
                      ? 'فورم التسويق'
                      : m === 'sales_form'
                      ? 'فورم المبيعات'
                      : m === 'tech_live'
                      ? 'T2 Tech'
                      : m === 'studio_live'
                      ? 'T2 Studio'
                      : m === 'sales_live'
                      ? 'T2 Sales'
                      : 'موقع خارجي'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => togglePin(eye.id)}
                  title={eye.pinned ? 'إلغاء التثبيت' : 'تثبيت الشاشة'}
                  className={`p-1 rounded-lg cursor-pointer ${eye.pinned ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'}`}
                >
                  {eye.pinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
                </button>
                {!eye.pinned && (
                  <button type="button" onClick={() => closeEye(eye.id)} className="p-1 rounded-lg text-slate-400 hover:text-rose-300 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {eye.mode === 'brand_overview' && activeBrand && (() => {
              const catalogLen = Array.isArray(activeBrand?.productsCatalog) ? activeBrand.productsCatalog.length : 0;
              const bookingsLen = Number(activeBrandLiveBookings || 0);
              const channelKeys = ['whatsapp', 'facebook', 'instagram', 'youtube', 'tiktok', 'x', 'snapchat', 'google_business'];
              const connectedCount = channelKeys.filter((k) => {
                if (k === 'whatsapp') {
                  if (typeof activeBrandChannelsStatus?.whatsapp?.connected === 'boolean') return activeBrandChannelsStatus.whatsapp.connected;
                  return Boolean(activeBrand?.whatsappConnected);
                }
                if (activeBrandChannelsStatus?.social && typeof activeBrandChannelsStatus.social[k] === 'boolean') {
                  return activeBrandChannelsStatus.social[k];
                }
                if (k === 'facebook' || k === 'instagram') return Boolean(activeBrand?.metaConnected);
                return false;
              }).length;
              const scheduledCount = Array.isArray(activeBrand?.weekContentPlan) ? activeBrand.weekContentPlan.length : 0;
              const waOk = Boolean(activeBrandChannelsStatus?.whatsapp?.connected ?? activeBrand?.whatsappConnected);
              const subLabel = isMasterAdmin
                ? '👑 باقة الماستر غير محدودة'
                : persona === 'client'
                ? '💎 باقة مفعّلة'
                : '🚀 تجربة مجانية 7 أيام';

              return (
                <div className="flex flex-col gap-3 text-right">
                  {/* Brand Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center font-black text-slate-950 text-sm shrink-0">
                        {(activeBrand.name || 'T2').slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-sm font-black text-white truncate">{activeBrand.name}</h5>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/25 text-sky-300 font-bold">
                            {activeBrand.businessType || 'نشاط تجاري'}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-400 truncate">
                          {waOk ? `واتساب متصل` : 'واتساب: جاهز للربط'} • منشورات الاستوديو:{' '}
                          {Number(activeBrand.studioPostsCount ?? scheduledCount)} • القنوات: {connectedCount}/8
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {onOpenBrandHub && (
                        <button type="button" onClick={onOpenBrandHub} className="px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-[10.5px] font-black flex items-center gap-1 cursor-pointer">
                          <Layers className="w-3.5 h-3.5" /> إدارة البراند والـ 8 منصات
                        </button>
                      )}
                      {onOpenCatalog && (
                        <button type="button" onClick={onOpenCatalog} className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                          <ShoppingBag className="w-3.5 h-3.5 text-cyan-300" /> الكتالوج
                        </button>
                      )}
                      {onOpenQaMonitor && (
                        <button type="button" onClick={onOpenQaMonitor} className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-emerald-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> مراقب QA
                        </button>
                      )}
                      {onOpenAdLauncher && (
                        <button type="button" onClick={onOpenAdLauncher} className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-amber-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                          <TrendingUp className="w-3.5 h-3.5 text-amber-400" /> الإعلانات
                        </button>
                      )}
                      {brandWebUrl && (
                        <a href={brandWebUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-indigo-200 text-[10px] font-bold flex items-center gap-1">
                          <ExternalLink className="w-3.5 h-3.5" /> فتح التطبيق
                        </a>
                      )}
                      {onClearSelectedBrand && (
                        <button type="button" onClick={onClearSelectedBrand} className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-white/10 cursor-pointer" title="إلغاء التحديد">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4 Live Department KPIs inside Shadow Eye */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => updateEyeMode(eye.id, 'tech_live')}
                      className="p-2.5 rounded-2xl bg-white/[0.03] hover:bg-sky-500/10 border border-white/10 text-right transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-bold">🛒 التطبيق / الحجوزات</div>
                        <div className="text-xs font-black text-sky-300 truncate">
                          {activeBrand?.appTemplate === 'services_booking' ? `${bookingsLen} حجز حي` : `${catalogLen} عنصر • ${bookingsLen} طلب`}
                        </div>
                      </div>
                      <span className="text-[9.5px] font-black text-sky-200 bg-sky-500/15 px-2 py-0.5 rounded-lg shrink-0">T2 Tech</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => (onOpenStudio ? onOpenStudio('calendar') : updateEyeMode(eye.id, 'studio_live'))}
                      className="p-2.5 rounded-2xl bg-white/[0.03] hover:bg-purple-500/10 border border-white/10 text-right transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-bold">🎬 الاستوديو والمحتوى</div>
                        <div className="text-xs font-black text-purple-300 truncate">{connectedCount}/8 متصل • {scheduledCount} مجدول</div>
                      </div>
                      <span className="text-[9.5px] font-black text-purple-200 bg-purple-500/20 px-2 py-0.5 rounded-lg shrink-0">Studio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => (onOpenSales ? onOpenSales('crm') : updateEyeMode(eye.id, 'sales_live'))}
                      className="p-2.5 rounded-2xl bg-white/[0.03] hover:bg-emerald-500/10 border border-white/10 text-right transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-bold">🤖 المبيعات والواتساب</div>
                        <div className={`text-xs font-black truncate ${waOk ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {waOk ? 'متصل وفعّال ✅' : 'جاهز للربط (QR)'}
                        </div>
                      </div>
                      <span className="text-[9.5px] font-black text-emerald-200 bg-emerald-500/20 px-2 py-0.5 rounded-lg shrink-0">Sales</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenPricing?.()}
                      className="p-2.5 rounded-2xl bg-white/[0.03] hover:bg-amber-500/10 border border-white/10 text-right transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-bold">💎 الحساب والاشتراك</div>
                        <div className="text-xs font-black text-amber-300 truncate">{subLabel}</div>
                      </div>
                      <span className="text-[9.5px] font-black text-amber-200 bg-amber-500/20 px-2 py-0.5 rounded-lg shrink-0">الباقات</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {(eye.mode === 'tech_form' || eye.mode === 'studio_form' || eye.mode === 'sales_form') && (
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={formState.brandName}
                    onChange={(e) => setFormState((s) => ({ ...s, brandName: e.target.value }))}
                    placeholder="اسم البراند"
                    className="px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white focus:outline-none focus:border-sky-400"
                  />
                  <input
                    type="text"
                    value={formState.phone}
                    onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
                    placeholder="واتساب / هاتف البراند"
                    className="px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white focus:outline-none focus:border-sky-400"
                  />
                </div>

                {eye.mode === 'tech_form' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={formState.industry}
                      onChange={(e) => setFormState((s) => ({ ...s, industry: e.target.value }))}
                      placeholder="نشاط البيزنس"
                      className="px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white"
                    />
                    <select
                      value={formState.templateId}
                      onChange={(e) => setFormState((s) => ({ ...s, templateId: e.target.value }))}
                      className="px-3 py-2 rounded-xl bg-[#060d20] border border-white/10 text-white"
                    >
                      <option value="ecommerce_store">متجر إلكتروني ذكي</option>
                      <option value="services_booking">منصة حجوزات وخدمات</option>
                      <option value="car_rental">تأجير السيارات</option>
                      <option value="real_estate">العقارات والوحدات</option>
                      <option value="restaurant_cafe">المطاعم والكافيهات</option>
                      <option value="clinic_medical">العيادات الطبية</option>
                      <option value="enterprise_erp">نظام ERP للشركات</option>
                    </select>
                  </div>
                )}

                {eye.mode === 'studio_form' && (
                  <input
                    type="text"
                    value={formState.marketingGoal}
                    onChange={(e) => setFormState((s) => ({ ...s, marketingGoal: e.target.value }))}
                    placeholder="هدف المحتوى والجدولة لإدارة T2 Studio"
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white"
                  />
                )}

                {eye.mode === 'sales_form' && (
                  <input
                    type="text"
                    value={formState.salesTone}
                    onChange={(e) => setFormState((s) => ({ ...s, salesTone: e.target.value }))}
                    placeholder="أسلوب التفاوض والرد لإدارة T2 Sales"
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white"
                  />
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmitForm(eye.mode as any)}
                    className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black cursor-pointer transition flex items-center gap-1.5"
                  >
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>إرسال الأمر من جارفس للإدارة المختصة</span>
                  </button>
                  {eye.mode === 'studio_form' && onOpenStudio && (
                    <button type="button" onClick={() => onOpenStudio('calendar')} className="text-[11px] text-cyan-300 underline cursor-pointer">
                      فتح الاستوديو الكامل
                    </button>
                  )}
                  {eye.mode === 'sales_form' && onOpenSales && (
                    <button type="button" onClick={() => onOpenSales('crm')} className="text-[11px] text-emerald-300 underline cursor-pointer">
                      فتح T2 Sales
                    </button>
                  )}
                </div>
              </div>
            )}

            {(eye.mode === 'tech_live' || eye.mode === 'studio_live' || eye.mode === 'sales_live' || eye.mode === 'external_url') && (
              <div className="flex-1 flex flex-col gap-2">
                {eye.mode === 'external_url' && (
                  <div className="flex gap-1.5">
                    <input
                      type="url"
                      dir="ltr"
                      value={eye.url || externalInput}
                      onChange={(e) => {
                        const v = e.target.value;
                        setExternalInput(v);
                        setEyes((prev) => prev.map((x) => (x.id === eye.id ? { ...x, url: v } : x)));
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/60 border border-white/10 text-[11px] text-sky-200 font-mono"
                    />
                    <a
                      href={eye.url || externalInput}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-white text-[10px] flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                <iframe
                  src={
                    eye.mode === 'tech_live'
                      ? techEmbedUrl || 'https://tech.t2os.app/?embed=1'
                      : eye.mode === 'studio_live'
                      ? studioEmbedUrl || 'https://studio.t2os.app/?embed=1&view=calendar'
                      : eye.mode === 'sales_live'
                      ? agentEmbedUrl || 'https://sales.t2os.app/embed/crm'
                      : eye.url || externalInput
                  }
                  title={eye.title}
                  className="w-full h-[300px] sm:h-[360px] rounded-xl border border-white/10 bg-[#020510]"
                  allow="clipboard-write; microphone; camera"
                />
              </div>
            )}

            {statusMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold">
                {statusMsg}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Floating Voice Orb — Hands-Free Control Over Shadow Eye */}
      {onToggleMic && (
        <button
          type="button"
          onClick={onToggleMic}
          title="مايك جارفس العائم — وجّه عين الظل بصوتك"
          className={`fixed bottom-5 left-5 z-[9998] w-14 h-14 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(56,189,248,0.45)] border transition-all cursor-pointer ${
            isListening
              ? 'bg-rose-500 border-rose-300 text-white animate-pulse scale-105'
              : 'bg-[#07142b]/95 border-sky-400/60 text-sky-300 hover:bg-sky-500 hover:text-slate-950'
          }`}
        >
          {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>
      )}
    </div>
  );
};
