import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, Database, ExternalLink, PauseCircle, PlayCircle, RefreshCw, Rocket, Save, Search, Sliders, Sparkles, UserCheck, X } from 'lucide-react';
import { getAdminAuthHeaders } from '../services/adminIdentity';

const JarvisBrandCommandHub = React.lazy(() =>
  import('./jarvis/JarvisBrandCommandHub').then((m) => ({ default: m.JarvisBrandCommandHub }))
);

type LifecycleStage = 'active_client' | 'trial' | 'paused_archive' | 'self_growth';

interface BrandReadiness {
  score: number;
  identityReady: boolean;
  studioReady: boolean;
  metaReady: boolean;
  agentReady: boolean;
  agentStatus: 'CONNECTED' | 'DISCONNECTED' | 'NOT_CREATED';
  planReady: boolean;
  missingItems: string[];
}

interface RegistryBrand {
  id: string;
  canonicalId: string;
  slug: string;
  name: string;
  businessType: string;
  phone: string;
  lifecycleStage: LifecycleStage;
  appTemplate: 'products_erp' | 'services_booking' | 'restaurant' | 'cafe' | 'car_rental' | 'real_estate';
  titoStudioClinicId: string;
  agentBrandId: string;
  catalogCount: number;
  status: string;
  planId?: string;
  planAmount?: number;
  subscriptionPlan?: string;
  ownerGroup?: 'tito_managed' | 'client';
  operationalStatus?: 'active' | 'suspended';
  ownerEmail?: string;
  ownerName?: string;
  readiness?: BrandReadiness;
}

async function getAdminHeaders(): Promise<Record<string, string>> {
  return await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
}

const STAGE_META: Record<LifecycleStage, { label: string; badgeClass: string }> = {
  active_client: { label: '🟢 شغّال', badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  trial: { label: '🟡 تجربة 7 أيام', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  self_growth: { label: '🔵 تسويق للظل', badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  paused_archive: { label: '⚫ متوقف / أرشيف', badgeClass: 'bg-white/10 text-white/60 border-white/15' },
};

export const AdminBrandRegistryPanel: React.FC = () => {
  const [brands, setBrands] = useState<RegistryBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterStage, setFilterStage] = useState<'all' | LifecycleStage>('all');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'tito_managed' | 'client' | 'suspended'>('all');
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [controllingBrand, setControllingBrand] = useState<RegistryBrand | null>(null);
  const [handoverBrand, setHandoverBrand] = useState<RegistryBrand | null>(null);
  const [handoverEmail, setHandoverEmail] = useState('');
  const [handoverName, setHandoverName] = useState('');
  const [handoverPhone, setHandoverPhone] = useState('');
  const [handoverBusy, setHandoverBusy] = useState(false);
  const [handoverResult, setHandoverResult] = useState<{ handoverUrl: string; whatsappMessage: string; message: string } | null>(null);

  const loadRegistry = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/admin/brands/registry', { headers });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.brands)) {
        setBrands(data.brands);
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تحميل سجل البراندات' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRegistry();
  }, [loadRegistry]);

  const updateLocalBrand = (id: string, patch: Partial<RegistryBrand>) => {
    setBrands((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const saveBrandEntry = async (brand: RegistryBrand, overrideStage?: LifecycleStage) => {
    setBusyId(brand.id);
    setStatusMsg(null);
    const stageToSave = overrideStage || brand.lifecycleStage;
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/admin/brands/registry', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          canonicalId: brand.canonicalId || brand.id,
          slug: brand.slug,
          name: brand.name,
          lifecycleStage: stageToSave,
          appTemplate: brand.appTemplate,
          titoStudioClinicId: brand.titoStudioClinicId,
          agentBrandId: brand.agentBrandId,
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        updateLocalBrand(brand.id, { lifecycleStage: stageToSave });
        setStatusMsg({ type: 'ok', text: data.message || `تم حفظ (${brand.name}) ✅` });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'فشل الحفظ' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء الحفظ' });
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkPauseAll = async () => {
    setBusyId('__bulk__');
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/admin/brands/registry/bulk-pause', { method: 'POST', headers });
      const data = await res.json();
      if (data?.ok) {
        setBrands((prev) => prev.map((b) => ({ ...b, lifecycleStage: 'paused_archive', status: 'متوقف' })));
        setStatusMsg({ type: 'ok', text: data.message || 'تم إيقاف الكل وتنظيف الشبكة العصبية ✅' });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'فشل الإيقاف الجماعي' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال' });
    } finally {
      setBusyId(null);
    }
  };

  const handleActivateCorePackage = async () => {
    setBusyId('__core9__');
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/admin/brands/registry/activate-core-package', { method: 'POST', headers });
      const data = await res.json();
      if (data?.ok) {
        await loadRegistry();
        setStatusMsg({ type: 'ok', text: data.message || 'تم تفعيل الفول باكدج (باقة 5,000 ج.م) للـ 9 براندات النشطة ✅' });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'فشل تفعيل الفول باكدج' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSafeConnectAgent = async (brand: RegistryBrand) => {
    setBusyId(brand.id);
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/admin/brands/connect-agent-safe', {
        method: 'POST',
        headers,
        body: JSON.stringify({ brandId: brand.canonicalId || brand.id }),
      });
      const data = await res.json();
      if (data?.ok) {
        setStatusMsg({ type: 'ok', text: data.message });
        if (data.dashboardUrl) {
          window.open(data.dashboardUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر الفحص الآمن للربط' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyPortalLink = async (brand: RegistryBrand) => {
    setBusyId(brand.id);
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const targetSlug = encodeURIComponent(brand.slug || brand.canonicalId || brand.id);
      const res = await fetch(`/api/admin/brands/${targetSlug}/portal-link`, { headers });
      const data = await res.json();
      if (data?.ok && data?.portalUrl) {
        try {
          await navigator.clipboard.writeText(data.portalUrl);
        } catch {}
        setStatusMsg({ type: 'ok', text: `تم نسخ رابط بوابة العميل الموثق لـ (${brand.name}): ${data.portalUrl}` });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر إنشاء رابط البوابة الموثق' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeployVercel = async (brand: RegistryBrand) => {
    setBusyId(brand.id);
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/deploy/dedicated-tenant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          brandId: brand.canonicalId || brand.id,
          englishSlug: brand.slug || brand.canonicalId || brand.id,
          brandName: brand.name,
          appTemplate: brand.appTemplate,
        }),
      });
      const data = await res.json();
      if (data?.ok && data?.dedicatedLiveUrl) {
        setStatusMsg({
          type: 'ok',
          text: `تم بناء ونشر (${brand.name}) على Vercel بنجاح: ${data.dedicatedLiveUrl} 🚀`,
        });
        await loadRegistry();
      } else {
        setStatusMsg({ type: 'err', text: data?.message || data?.error || 'تعذر النشر على Vercel' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء النشر على Vercel' });
    } finally {
      setBusyId(null);
    }
  };

  const handleActivateBrandGrowthCycle = async (brand: RegistryBrand) => {
    setBusyId(brand.id);
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const targetId = encodeURIComponent(brand.canonicalId || brand.id);
      const res = await fetch(`/api/admin/brands/${targetId}/activate-growth-cycle`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ planPriceEgp: brand.planAmount || 5000 }),
      });
      const data = await res.json();
      if (data?.ok) {
        setStatusMsg({
          type: 'ok',
          text: `تم تشغيل دورة النمو لـ (${brand.name}) بنجاح (${data.researchSource || 'AI'}) + خطة الإعلانات (${data.adBudgetEgp} ج.م) + الاستوديو ⚡`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تشغيل دورة النمو' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال بدورة النمو' });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleOperationalStatus = async (brand: RegistryBrand) => {
    setBusyId(brand.id);
    setStatusMsg(null);
    const nextOp: 'active' | 'suspended' = brand.operationalStatus === 'suspended' ? 'active' : 'suspended';
    try {
      const headers = await getAdminHeaders();
      const targetId = encodeURIComponent(brand.canonicalId || brand.slug || brand.id);
      const res = await fetch(`/api/admin/brands/${targetId}/lifecycle`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ownerGroup: brand.ownerGroup || 'tito_managed',
          operationalStatus: nextOp,
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        setBrands((prev) =>
          prev.map((x) =>
            x.id === brand.id
              ? {
                  ...x,
                  operationalStatus: nextOp,
                  lifecycleStage: nextOp === 'suspended' ? 'paused_archive' : (x.lifecycleStage === 'paused_archive' ? 'active_client' : x.lifecycleStage),
                }
              : x
          )
        );
        setStatusMsg({ type: 'ok', text: data.message || `تم تحديث حالة التشغيل لـ (${brand.name})` });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تغيير حالة التشغيل' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في تحديث حالة التشغيل' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSwitchOwnerGroup = async (brand: RegistryBrand, ownerGroup: 'tito_managed' | 'client') => {
    setBusyId(brand.id);
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const targetId = encodeURIComponent(brand.canonicalId || brand.slug || brand.id);
      const res = await fetch(`/api/admin/brands/${targetId}/lifecycle`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ownerGroup,
          operationalStatus: brand.operationalStatus || 'active',
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        setBrands((prev) => prev.map((x) => (x.id === brand.id ? { ...x, ownerGroup } : x)));
        setStatusMsg({
          type: 'ok',
          text: `تم تصنيف (${brand.name}) تحت: ${ownerGroup === 'client' ? '👤 حسابات العملاء' : '👑 إدارتي (تيتو)'}`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تغيير تصنيف الملكية' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في تحديث تصنيف الملكية' });
    } finally {
      setBusyId(null);
    }
  };

  const openHandoverModal = (brand: RegistryBrand) => {
    setHandoverBrand(brand);
    setHandoverEmail(brand.ownerEmail || '');
    setHandoverName(brand.ownerName || '');
    setHandoverPhone(brand.phone || '');
    setHandoverResult(null);
  };

  const submitHandover = async () => {
    if (!handoverBrand) return;
    setHandoverBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminHeaders();
      const targetId = encodeURIComponent(handoverBrand.canonicalId || handoverBrand.slug || handoverBrand.id);
      const res = await fetch(`/api/admin/brands/${targetId}/handover`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ownerEmail: handoverEmail.trim(),
          ownerName: handoverName.trim(),
          ownerPhone: handoverPhone.trim(),
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        setHandoverResult({
          handoverUrl: data.handoverUrl || '',
          whatsappMessage: data.whatsappMessage || '',
          message: data.message || 'تم تسليم البراند بنجاح ✅',
        });
        setBrands((prev) =>
          prev.map((x) =>
            x.id === handoverBrand.id
              ? {
                  ...x,
                  ownerGroup: 'client',
                  operationalStatus: 'active',
                  ownerEmail: data.ownerEmail || handoverEmail.trim(),
                  ownerName: data.ownerName || handoverName.trim(),
                }
              : x
          )
        );
        setStatusMsg({ type: 'ok', text: data.message || 'تم تسليم البراند للمالك بنجاح' });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تسليم البراند' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء تسليم البراند' });
    } finally {
      setHandoverBusy(false);
    }
  };

  const ownerCounts = {
    all: brands.length,
    tito_managed: brands.filter((b) => (b.ownerGroup || 'tito_managed') === 'tito_managed' && b.operationalStatus !== 'suspended').length,
    client: brands.filter((b) => b.ownerGroup === 'client' && b.operationalStatus !== 'suspended').length,
    suspended: brands.filter((b) => b.operationalStatus === 'suspended').length,
  };

  const counts = {
    all: brands.length,
    active_client: brands.filter((b) => b.lifecycleStage === 'active_client').length,
    trial: brands.filter((b) => b.lifecycleStage === 'trial').length,
    self_growth: brands.filter((b) => b.lifecycleStage === 'self_growth').length,
    paused_archive: brands.filter((b) => b.lifecycleStage === 'paused_archive').length,
  };

  const filtered = brands.filter((b) => {
    if (filterStage !== 'all' && b.lifecycleStage !== filterStage) return false;
    if (ownerFilter === 'tito_managed' && ((b.ownerGroup || 'tito_managed') !== 'tito_managed' || b.operationalStatus === 'suspended')) return false;
    if (ownerFilter === 'client' && (b.ownerGroup !== 'client' || b.operationalStatus === 'suspended')) return false;
    if (ownerFilter === 'suspended' && b.operationalStatus !== 'suspended') return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${b.name} ${b.id} ${b.slug} ${b.businessType} ${b.ownerEmail || ''}`.toLowerCase().includes(q);
  });

  return (
    <div className="w-full space-y-5 animate-fadeIn pb-24" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-emerald-500/10 via-cyan-500/10 to-slate-900 border border-cyan-500/30 p-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <Database className="w-6 h-6 text-cyan-400" />
          <div>
            <h3 className="text-base font-black text-white">توحيد وتصنيف البراندات (Single Source of Truth • Firestore)</h3>
            <p className="text-xs text-white/60">
              الوضع الافتراضي: الكل متوقف/أرشيف لتنظيف الشبكة العصبية — شغّل البراندات الحقيقية فقط ووحد ربطها بالاستوديو والأيجنت والمصنع
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleActivateCorePackage}
            disabled={busyId === '__core9__'}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black hover:bg-emerald-500/30 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{busyId === '__core9__' ? 'جاري التفعيل...' : '⚡ تفعيل باكدج النمو (6,000) للبراندات النشطة'}</span>
          </button>
          <button
            onClick={handleBulkPauseAll}
            disabled={busyId === '__bulk__'}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-black hover:bg-rose-500/30 disabled:opacity-50"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>{busyId === '__bulk__' ? 'جاري الإيقاف...' : 'إيقاف الكل (أرشيف)'}</span>
          </button>
          <button
            onClick={loadRegistry}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-white text-xs font-bold hover:bg-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-red-500/15 border-red-500/40 text-red-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Ownership & Operational Status Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-[#0c1220] border border-cyan-500/20 rounded-2xl p-2.5">
        <span className="text-[11px] font-black text-cyan-300 px-2">فصل الحسابات:</span>
        {(
          [
            ['all', `الكل (${ownerCounts.all})`],
            ['tito_managed', `👑 إدارتي (${ownerCounts.tito_managed})`],
            ['client', `👤 العملاء (${ownerCounts.client})`],
            ['suspended', `⏸️ الموقوفة رسمياً (${ownerCounts.suspended})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setOwnerFilter(key)}
            className={`px-3 py-1.5 rounded-xl text-xs font-black border transition ${
              ownerFilter === key
                ? 'bg-emerald-500 text-black border-emerald-400'
                : 'bg-[#111] text-white/75 border-white/10 hover:border-white/30'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', `الكل (${counts.all})`],
              ['active_client', `🟢 شغّال (${counts.active_client})`],
              ['trial', `🟡 تجربة (${counts.trial})`],
              ['self_growth', `🔵 تسويق للظل (${counts.self_growth})`],
              ['paused_archive', `⚫ متوقف (${counts.paused_archive})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilterStage(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border transition ${
                filterStage === key
                  ? 'bg-cyan-500 text-black border-cyan-400'
                  : 'bg-[#111] text-white/70 border-white/10 hover:border-white/30'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-white/40 absolute right-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الـ ID..."
            className="w-full bg-[#111] border border-white/15 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {/* Brands Table / Cards */}
      {loading && brands.length === 0 ? (
        <div className="text-center py-12 text-xs text-white/50">جاري تحميل السجل الموحد...</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const meta = STAGE_META[b.lifecycleStage] || STAGE_META.paused_archive;
            const isBusy = busyId === b.id;
            return (
              <div key={b.id} className="bg-[#111] border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-white">{b.name}</span>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                          b.ownerGroup === 'client'
                            ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
                            : 'bg-cyan-500/15 text-cyan-200 border-cyan-500/35'
                        }`}
                      >
                        {b.ownerGroup === 'client' ? '👤 عميل' : '👑 إدارتي'}
                      </span>
                      {b.operationalStatus === 'suspended' && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-500/25 text-rose-200 border border-rose-500/50">
                          ⏸️ موقوف رسمياً
                        </span>
                      )}
                      {b.ownerEmail && (
                        <span className="text-[10px] font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded-md">
                          {b.ownerEmail}
                        </span>
                      )}
                      {(b.planAmount || b.lifecycleStage === 'active_client') && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          👑 باقة {(b.planAmount || 5000).toLocaleString()} ج.م (50/50)
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-md">
                        {b.canonicalId}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/50 mt-0.5">
                      {b.businessType || 'نشاط تجاري'} • منتجات/خدمات: {b.catalogCount} • واتساب: {b.phone || '—'}
                    </p>
                  </div>

                  {/* Quick 1-click Lifecycle Toggles */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['active_client', 'trial', 'self_growth', 'paused_archive'] as LifecycleStage[]).map((st) => (
                      <button
                        key={st}
                        disabled={isBusy}
                        onClick={() => saveBrandEntry(b, st)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition ${
                          b.lifecycleStage === st
                            ? STAGE_META[st].badgeClass
                            : 'bg-black/40 text-white/50 border-white/10 hover:text-white'
                        }`}
                      >
                        {st === 'active_client'
                          ? '🟢 تشغيل'
                          : st === 'trial'
                          ? '🟡 تجربة'
                          : st === 'self_growth'
                          ? '🔵 للظل'
                          : '⚫ إيقاف'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5-Pillar Live Readiness Matrix */}
                {b.readiness && (
                  <div className="bg-black/40 border border-white/5 rounded-xl p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md font-bold ${b.readiness.identityReady ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                          {b.readiness.identityReady ? '✅' : '⚠️'} الهوية والكتالوج ({b.catalogCount})
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold ${b.readiness.studioReady ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                          {b.readiness.studioReady ? '✅' : '⚠️'} الاستوديو
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold ${b.readiness.metaReady ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                          {b.readiness.metaReady ? '✅' : '❌'} ميتا
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold ${
                          b.readiness.agentStatus === 'CONNECTED'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : b.readiness.agentStatus === 'DISCONNECTED'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-rose-500/15 text-rose-300'
                        }`}>
                          {b.readiness.agentStatus === 'CONNECTED' ? '✅ واتساب متصل' : b.readiness.agentStatus === 'DISCONNECTED' ? '⚠️ واتساب مفصول (QR)' : '❌ غير منشأ بالأيجنت'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold ${b.readiness.planReady ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                          {b.readiness.planReady ? '✅' : '⚠️'} الباقة
                        </span>
                      </div>
                      <span className={`font-black ${b.readiness.score >= 80 ? 'text-emerald-400' : b.readiness.score >= 40 ? 'text-amber-300' : 'text-rose-300'}`}>
                        جاهزية {b.readiness.score}%
                      </span>
                    </div>
                    {b.readiness.missingItems.length > 0 && (
                      <div className="text-[10px] text-amber-200/80">
                        الناقص: {b.readiness.missingItems.join(' • ')}
                      </div>
                    )}
                  </div>
                )}

                {/* Unified IDs & Template Mapping */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-2 border-t border-white/5 items-end">
                  <div>
                    <label className="block text-[10px] text-white/40 mb-1">نوع القالب (المصنع)</label>
                    <select
                      value={b.appTemplate}
                      onChange={(e) => updateLocalBrand(b.id, { appTemplate: e.target.value as any })}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="products_erp">products_erp (متجر + مخزون ERP/POS)</option>
                      <option value="services_booking">services_booking (خدمات وعيادات + حجوزات)</option>
                      <option value="restaurant">restaurant (مطعم + منيو وشاشة مطبخ KDS)</option>
                      <option value="cafe">cafe (كافيه + منيو QR وطاولات)</option>
                      <option value="car_rental">car_rental (تأجير سيارات + أسطول وعقود)</option>
                      <option value="real_estate">real_estate (عقارات + وحدات ومعاينات)</option>
                      <option value="personal_brand">personal_brand (براند شخصي + معرض أعمال وروابط سوشيال)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/40 mb-1">ID تيتو استوديو (clinicId)</label>
                    <input
                      type="text"
                      value={b.titoStudioClinicId}
                      onChange={(e) => updateLocalBrand(b.id, { titoStudioClinicId: e.target.value })}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs font-mono text-purple-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/40 mb-1">ID تيتو أجنت (agentBrandId)</label>
                    <input
                      type="text"
                      value={b.agentBrandId}
                      onChange={(e) => updateLocalBrand(b.id, { agentBrandId: e.target.value })}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs font-mono text-emerald-300"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => setControllingBrand(b)}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-black disabled:opacity-50"
                      title="فتح غرفة قيادة البراند الموحدة (4 أركان) للتحكم الكامل"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>🎛️ تحكم كامل (4 أركان)</span>
                    </button>
                    <button
                      onClick={() => handleDeployVercel(b)}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-violet-500/20 border border-violet-500/40 hover:bg-violet-500/30 text-violet-200 text-xs font-black disabled:opacity-50"
                      title="نشر مستودع GitHub وتطبيق مستقل على Vercel"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>🚀 نشر على Vercel</span>
                    </button>
                    <button
                      onClick={() => handleActivateBrandGrowthCycle(b)}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 text-amber-200 text-xs font-black disabled:opacity-50"
                      title="تشغيل بحث السوق + الاستراتيجية + 50% إعلانات + تنفيذ محتوى الاستوديو وVision QA"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>⚡ تشغيل دورة النمو (بحث + محتوى)</span>
                    </button>
                    <a
                      href={`https://studio.t2os.app/?clinicId=${encodeURIComponent(b.titoStudioClinicId || b.canonicalId || b.id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-pink-500/20 border border-pink-500/40 hover:bg-pink-500/30 text-pink-200 text-xs font-black"
                      title="فتح حساب البراند في تيتو ستوديو"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>🎨 الاستوديو</span>
                    </a>
                    <button
                      onClick={() => handleCopyPortalLink(b)}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 hover:bg-purple-500/30 text-purple-200 text-xs font-black disabled:opacity-50"
                      title="نسخ رابط بوابة العميل الموقّع بتوكن دخول (الشوروم + الأيجنت + مدير الحساب)"
                    >
                      <span>🔗 رابط العميل</span>
                    </button>
                    <button
                      onClick={() => handleSafeConnectAgent(b)}
                      disabled={isBusy}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 text-emerald-200 text-xs font-black disabled:opacity-50"
                      title="فحص آمن بدون مسح أي بيانات حية + فتح صفحة مسح QR وميتا"
                    >
                      <span>🤖 واتساب وميتا</span>
                    </button>
                    <button
                      onClick={() => handleSwitchOwnerGroup(b, b.ownerGroup === 'client' ? 'tito_managed' : 'client')}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-indigo-500/20 border border-indigo-500/40 hover:bg-indigo-500/30 text-indigo-200 text-xs font-black disabled:opacity-50"
                      title="نقل التصنيف بين إدارتي والعملاء"
                    >
                      <span>{b.ownerGroup === 'client' ? '👑 نقل لإدارتي' : '👤 نقل للعملاء'}</span>
                    </button>
                    <button
                      onClick={() => handleToggleOperationalStatus(b)}
                      disabled={isBusy}
                      className={`flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl border text-xs font-black disabled:opacity-50 ${
                        b.operationalStatus === 'suspended'
                          ? 'bg-emerald-500/25 border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/35'
                          : 'bg-rose-500/20 border-rose-500/40 text-rose-200 hover:bg-rose-500/30'
                      }`}
                      title="تبديل حالة التشغيل الرسمية وإيقاف/تفعيل البوت والجدولة"
                    >
                      {b.operationalStatus === 'suspended' ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                      <span>{b.operationalStatus === 'suspended' ? 'إعادة تشغيل' : 'إيقاف رسمي'}</span>
                    </button>
                    <button
                      onClick={() => openHandoverModal(b)}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-teal-500/20 border border-teal-400/50 hover:bg-teal-500/30 text-teal-200 text-xs font-black disabled:opacity-50"
                      title="تسليم ملكية البراند لإيميل المالك الحقيقي وإصدار رابط البوابة الفوري"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>🤝 تسليم للمالك</span>
                    </button>
                    <button
                      onClick={() => saveBrandEntry(b)}
                      disabled={isBusy}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isBusy ? 'حفظ...' : 'حفظ'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* One-Click Brand Ownership Handover Modal */}
      {handoverBrand && (
        <div className="fixed inset-0 z-[245] bg-black/85 backdrop-blur-md flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-lg bg-[#040b18] border border-teal-500/45 rounded-3xl p-5 space-y-4 shadow-[0_0_50px_rgba(20,184,166,0.22)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">🤝 تسليم ملكية البراند للمالك: {handoverBrand.name}</h3>
                <p className="text-[11px] text-white/55 mt-0.5">يحدّث المالك في الظل + الاستوديو + الأيجنت + PostgreSQL ويصدر رابط دخول مباشر</p>
              </div>
              <button
                onClick={() => setHandoverBrand(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-white/75 mb-1">البريد الإلكتروني للمالك (Google / Login Email) *</label>
                <input
                  type="email"
                  dir="ltr"
                  value={handoverEmail}
                  onChange={(e) => setHandoverEmail(e.target.value)}
                  placeholder="owner@company.com"
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-teal-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-white/75 mb-1">اسم المالك (اختياري)</label>
                  <input
                    type="text"
                    value={handoverName}
                    onChange={(e) => setHandoverName(e.target.value)}
                    placeholder="أحمد محمد"
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-white/75 mb-1">رقم واتساب المالك (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={handoverPhone}
                    onChange={(e) => setHandoverPhone(e.target.value)}
                    placeholder="2010..."
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-teal-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {handoverResult && (
              <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-2xl p-3 space-y-2.5 text-xs">
                <p className="font-black text-emerald-300">{handoverResult.message}</p>
                <div className="bg-black/50 border border-white/10 rounded-xl p-2 flex items-center justify-between gap-2">
                  <span dir="ltr" className="text-[11px] text-cyan-300 truncate">{handoverResult.handoverUrl}</span>
                  <button
                    onClick={() => navigator.clipboard?.writeText(handoverResult.handoverUrl)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 font-bold hover:bg-cyan-500/30 flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> نسخ الرابط
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => navigator.clipboard?.writeText(handoverResult.whatsappMessage)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[11px]"
                  >
                    📋 نسخ رسالة التسليم الكاملة
                  </button>
                  {handoverPhone && (
                    <a
                      href={`https://wa.me/${encodeURIComponent(handoverPhone.replace(/[^\d]/g, ''))}?text=${encodeURIComponent(handoverResult.whatsappMessage)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-bold text-[11px]"
                    >
                      💬 إرسال للمالك عبر واتساب
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setHandoverBrand(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-white/80 text-xs font-bold hover:bg-white/20"
              >
                إغلاق
              </button>
              <button
                onClick={submitHandover}
                disabled={handoverBusy || !handoverEmail.trim().includes('@')}
                className="px-4 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-black text-xs font-black disabled:opacity-50"
              >
                {handoverBusy ? 'جاري التسليم...' : '✅ تأكيد التسليم وتوليد الرابط'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen 4-Pillar Interactive Control Center Modal */}
      {controllingBrand && (
        <div className="fixed inset-0 z-[240] bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-5">
          <div className="w-full max-w-6xl h-[90vh] bg-[#020614] border border-cyan-500/40 rounded-3xl p-4 sm:p-6 flex flex-col overflow-hidden shadow-[0_0_60px_rgba(0,240,255,0.2)]">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10 shrink-0">
              <h3 className="text-sm sm:text-base font-black text-white">
                🎛️ التحكم التنفيذي الكامل (4 أركان): {controllingBrand.name}
              </h3>
              <button
                onClick={() => setControllingBrand(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <React.Suspense fallback={<div className="p-10 text-center text-cyan-300 text-xs">جاري تحميل غرفة قيادة البراند...</div>}>
              <JarvisBrandCommandHub
                brandId={controllingBrand.canonicalId || controllingBrand.id}
                initialBrand={controllingBrand}
                isMasterAdmin={true}
                onBackToGrid={() => setControllingBrand(null)}
              />
            </React.Suspense>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminBrandRegistryPanel;
