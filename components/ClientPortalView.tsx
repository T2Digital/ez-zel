import React, { useEffect, useState } from 'react';
import { Bot, Check, CheckCircle2, Copy, ExternalLink, Film, LayoutGrid, MessageSquare, Send, Sparkles, Share2 } from 'lucide-react';
import { BrandChannelsConnectPanel } from './jarvis/BrandChannelsConnectPanel';

interface ClientPortalViewProps {
  slug: string;
}

interface PortalLinks {
  studioShowroomUrl?: string;
  agentDashboardUrl?: string;
  agentFullDashboardUrl?: string;
  storefrontUrl?: string;
  ssoStoreAdminUrl?: string | null;
  studioLandingPageUrl?: string;
}

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({ slug }) => {
  const [brand, setBrand] = useState<any>(null);
  const [portals, setPortals] = useState<PortalLinks>({});
  const [planSpec, setPlanSpec] = useState<any>(null);
  const [appAccessMode, setAppAccessMode] = useState<'landing_page' | 'full_app'>('full_app');
  const [quota, setQuota] = useState<any>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<'active' | 'trial' | 'expired'>('active');
  const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(null);
  const [trialPolicy, setTrialPolicy] = useState<any>(null);
  const [upgradeUrl, setUpgradeUrl] = useState<string>(`/pricing?brandId=${encodeURIComponent(slug)}`);
  const [portalAuthValid, setPortalAuthValid] = useState<boolean>(true);
  const [authBanner, setAuthBanner] = useState<string>('');
  const [portalToken, setPortalToken] = useState<string>(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('token') || '';
      const storageKey = `t2_portal_token_${slug}`;
      if (fromUrl) {
        sessionStorage.setItem(storageKey, fromUrl);
        return fromUrl;
      }
      return sessionStorage.getItem(storageKey) || '';
    } catch {
      return '';
    }
  });
  const [activeTab, setActiveTab] = useState<'overview' | 'channels' | 'showroom' | 'agent' | 'account_manager' | 'posts'>('overview');
  const [revisionIdx, setRevisionIdx] = useState<number | null>(null);
  const [revisionText, setRevisionText] = useState<string>('');
  const [copiedWelcome, setCopiedWelcome] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyIdx, setBusyIdx] = useState<number | null>(null);

  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [waPairBusy, setWaPairBusy] = useState(false);
  const [waPairResult, setWaPairResult] = useState<{ pairingCode?: string; qrDataUrl?: string; message?: string; ok?: boolean } | null>(null);
  const [upgradeBusy, setUpgradeBusy] = useState(false);

  const loadPortal = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (portalToken) headers['x-portal-token'] = portalToken;
      const res = await fetch(`/api/client-portal/${encodeURIComponent(slug)}`, { headers });
      if (res.status === 429) {
        if (!silent) {
          throw new Error('تم تجاوز حد الطلبات مؤقتاً — انتظر ثوانٍ ثم أعد المحاولة');
        }
        return;
      }
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'تعذر تحميل بيانات البراند');
      setBrand(data.brand);
      setPortals(data.portals || {});
      setPlanSpec(data.planSpec || null);
      setAppAccessMode(data.appAccessMode || 'full_app');
      setQuota(data.quota || null);
      if (data.subscriptionStatus) setSubscriptionStatus(data.subscriptionStatus);
      setTrialDaysLeft(typeof data.trialDaysLeft === 'number' ? data.trialDaysLeft : null);
      setTrialPolicy(data.trialPolicy || null);
      if (data.upgradeUrl) setUpgradeUrl(data.upgradeUrl);
      setPortalAuthValid(data.portalAuthValid !== false);
      if (chatHistory.length === 0) {
        setChatHistory([
          {
            role: 'assistant',
            text: `أهلاً بك في بوابة ${data.brand?.name || slug}! أنا مدير الحساب الذكي الخاص ببراندك. تقدر تطلب مني تجهيز بوستات، متابعة صالة العرض في استوديو المحتوى، أو مراجعة حالة بوت الواتساب في وكيل الواتساب الذكي.`,
          },
        ]);
      }
    } catch (e: any) {
      if (!silent) {
        setError(e.message || 'خطأ في الاتصال');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, [slug]);

  const handleDecision = async (postIndex: number, decision: 'approved' | 'revision_requested', explicitFeedback?: string) => {
    const targetPost = Array.isArray(brand?.weekContentPlan) ? brand.weekContentPlan[postIndex] : null;
    const maxAllowedRevisions = trialPolicy?.maxRevisionsPerPost ?? (subscriptionStatus === 'trial' ? 1 : 2);
    const currentRevisions = Number(targetPost?.revisionCount || 0);
    if (decision === 'revision_requested' && currentRevisions >= maxAllowedRevisions) {
      setAuthBanner('تم استهلاك الحد المسموح للتعديلات على هذا المنشور في التجربة المجانية. يمكنك الترقية لباقة النمو لإضافة تعديلات ومحتوى أكثر.');
      return;
    }
    if (decision === 'revision_requested' && !explicitFeedback) {
      setRevisionIdx(postIndex);
      setRevisionText('');
      return;
    }
    setBusyIdx(postIndex);
    setAuthBanner('');
    try {
      const feedback = decision === 'revision_requested' ? (explicitFeedback || 'يرجى تعديل الصياغة') : '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (portalToken) headers['x-portal-token'] = portalToken;
      const res = await fetch(`/api/client-portal/${encodeURIComponent(slug)}/approve-post`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ postIndex, decision, feedback, portalToken }),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 402 || res.status === 429) {
        setAuthBanner(data?.error || 'تم الوصول للحد المسموح أو الرابط غير موثق.');
        if (data?.upgradeUrl) setUpgradeUrl(data.upgradeUrl);
      } else if (data.ok && data.brand) {
        setBrand(data.brand);
        setRevisionIdx(null);
        setRevisionText('');
      }
    } finally {
      setBusyIdx(null);
    }
  };

  const handleTriggerUpgrade5000 = async () => {
    setUpgradeBusy(true);
    setAuthBanner('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (portalToken) headers['x-portal-token'] = portalToken;
      const res = await fetch('/api/payments/paymob/create-checkout', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          brandId: brand?.id || slug,
          brandName: brand?.name || slug,
          planId: 'tier_5000',
          amountEgp: 5000,
          customerPhone: brand?.phone || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.mode === 'live_paymob' && String(data?.paymentUrl || '').startsWith('https://accept.paymob.com/')) {
        const target = new URL(data.paymentUrl, window.location.origin).toString();
        window.open(target, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = `/payment?plan=tier_5000&brandId=${encodeURIComponent(brand?.id || slug)}&brandName=${encodeURIComponent(brand?.name || slug)}`;
      }
    } catch {
      window.location.href = `/payment?plan=tier_5000&brandId=${encodeURIComponent(brand?.id || slug)}&brandName=${encodeURIComponent(brand?.name || slug)}`;
    } finally {
      setUpgradeBusy(false);
    }
  };

  const handlePairWhatsappPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = (waPhoneInput || brand?.phone || '').replace(/[^0-9]/g, '');
    if (cleaned.length < 10) {
      setWaPairResult({ ok: false, message: 'اكتب رقم واتساب صحيح (10 أرقام على الأقل).' });
      return;
    }
    setWaPairBusy(true);
    setWaPairResult(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (portalToken) headers['x-portal-token'] = portalToken;
      const res = await fetch(`/api/client-portal/${encodeURIComponent(slug)}/whatsapp-pair`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: cleaned, portalToken }),
      });
      const data = await res.json().catch(() => ({}));
      setWaPairResult(data);
    } catch (err: any) {
      setWaPairResult({ ok: false, message: err?.message || 'تعذر الاتصال بخادم واتساب' });
    } finally {
      setWaPairBusy(false);
    }
  };

  const handleSendToAccountManager = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg || chatSending) return;
    const nextHistory = [...chatHistory, { role: 'user' as const, text: msg }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatSending(true);
    setAuthBanner('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (portalToken) headers['x-portal-token'] = portalToken;
      const res = await fetch(`/api/client-portal/${encodeURIComponent(slug)}/account-manager`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: msg,
          portalToken,
          history: nextHistory.map((m) => ({ role: m.role, content: m.text })),
        }),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 402) {
        setAuthBanner(data?.error || 'مطلوب رابط دخول موثق أو تجديد الاشتراك للتحدث مع مدير الحساب.');
        if (data?.upgradeUrl) setUpgradeUrl(data.upgradeUrl);
      }
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data?.replyText || data?.error || 'تم استلام رسالتك وجاري العمل عليها.',
        },
      ]);
    } catch (err: any) {
      setChatHistory((prev) => [
        ...prev,
        { role: 'assistant', text: err?.message || 'تعذر الوصول لمدير الحساب الآن.' },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020611] text-white flex items-center justify-center font-['Cairo']">
        جاري تحميل بوابة العميل...
      </div>
    );
  }

  if (error || !brand) {
    return (
      <div className="min-h-screen bg-[#020611] text-rose-300 flex items-center justify-center font-['Cairo']">
        {error || 'البراند غير موجود'}
      </div>
    );
  }

  const posts: any[] = Array.isArray(brand.weekContentPlan) ? brand.weekContentPlan : [];
  const approvedCount = posts.filter(
    (p: any) => p?.clientApprovalStatus === 'approved' || p?.status === 'approved' || p?.status === 'published'
  ).length;
  const storefrontHref = portals.storefrontUrl || `/store/${brand.slug || brand.id}`;
  const ssoAdminHref = portals.ssoStoreAdminUrl || null;

  return (
    <div dir="rtl" className="min-h-screen bg-[#020611] text-white font-['Cairo'] p-4 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-5">
        <header className="rounded-3xl bg-[#071122]/85 border border-cyan-500/25 p-5 md:p-6 flex flex-wrap items-center justify-between gap-4 backdrop-blur-xl">
          <div>
            <div className="text-xs text-cyan-300 font-bold flex items-center gap-1.5 flex-wrap">
              <Sparkles className="w-4 h-4" />
              <span>بوابة العميل الموحدة • {planSpec?.nameAr || 'الظل T2OS'}</span>
              {subscriptionStatus === 'trial' && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-black">
                  أسبوع التجربة المجانية • متبقي {trialDaysLeft ?? 7} يوم (2 بوست + 1 ريل)
                </span>
              )}
            </div>
            <h1 className="text-2xl font-black mt-1">{brand.name}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {brand.businessType || 'نشاط تجاري'} • وضع الوصول:{' '}
              <span className="text-amber-300 font-bold">
                {appAccessMode === 'landing_page' ? 'لاندنج بيدج' : 'تطبيق ويب متكامل (ERP + متجر)'}
              </span>
              {quota && (
                <>
                  {' '}
                  • رصيد الشهر: <span className="text-emerald-300 font-bold">{quota.designsRemaining ?? quota.monthlyDesigns ?? 2} بوست</span> /{' '}
                  <span className="text-cyan-300 font-bold">{quota.videosRemaining ?? quota.monthlyVideos ?? 1} ريل</span>
                </>
              )}
              {trialPolicy?.maxRevisionsPerPost ? (
                <> • حد التعديل: <span className="text-white/80 font-bold">{trialPolicy.maxRevisionsPerPost} لكل منشور</span></>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ssoAdminHref && (
              <a
                href={ssoAdminHref}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 hover:opacity-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح لوحة تحكم المتجر (دخول مباشر)</span>
              </a>
            )}
            {portals.studioShowroomUrl && (
              <a
                href={portals.studioShowroomUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-purple-600/25 border border-purple-400/40 text-purple-200 text-xs font-black flex items-center gap-1.5 hover:bg-purple-600/40"
              >
                <Film className="w-3.5 h-3.5" />
                <span>الشو روم (استوديو المحتوى)</span>
              </a>
            )}
            {portalAuthValid && (portals.agentFullDashboardUrl || portals.agentDashboardUrl) && (
              <a
                href={portals.agentFullDashboardUrl || portals.agentDashboardUrl || undefined}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-emerald-600/25 border border-emerald-400/40 text-emerald-200 text-xs font-black flex items-center gap-1.5 hover:bg-emerald-600/40"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>داشبورد الواتساب الذكي</span>
              </a>
            )}
            <a
              href={storefrontHref}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-black flex items-center gap-1.5 hover:bg-white/20"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{appAccessMode === 'landing_page' ? 'فتح اللاندنج بيدج' : 'معاينة المتجر للعملاء'}</span>
            </a>
            {(subscriptionStatus === 'trial' || subscriptionStatus === 'expired') && (
              <button
                type="button"
                disabled={upgradeBusy}
                onClick={handleTriggerUpgrade5000}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black flex items-center gap-1.5 hover:brightness-110 shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{upgradeBusy ? 'جاري التجهيز...' : '⚡ تفعيل باقة 6,000 ج.م'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Subscription / Auth Banner */}
        {(subscriptionStatus === 'expired' || authBanner || !portalAuthValid) && (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold text-amber-200">
              {authBanner ||
                (subscriptionStatus === 'expired'
                  ? 'انتهت مدة التجربة المجانية (7 أيام) — للاستكمال بنفس التطبيق والوكيل الذكي يرجى التفعيل بدايةً من باقة النمو 6,000 ج.م (3 منصات • 50% إعلانات ممولة).'
                  : 'هذا الرابط للمعاينة فقط — لفتح لوحة المتجر بضغطة واحدة أو اعتماد المنشورات افتح الرابط الموثق (?token=...).')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/affiliate"
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-black hover:bg-emerald-500/35 transition"
              >
                💸 برنامج اعمل فلوس
              </a>
              <button
                type="button"
                onClick={handleTriggerUpgrade5000}
                className="px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black hover:bg-amber-300 transition cursor-pointer"
              >
                تفعيل باقة 6,000 ج.م أو أعلى الآن
              </button>
            </div>
          </div>
        )}

        {/* Persistent Golden Access Control Card (Zero Credentials Displayed — CLIENT_ACCESS_CONTROL_CARD) */}
        <section className="rounded-3xl bg-gradient-to-br from-[#041b1e]/95 via-[#071527]/95 to-[#161005]/95 border border-emerald-500/40 p-4 space-y-3 shadow-[0_0_28px_rgba(16,185,129,0.16)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>تم بناء وتفعيل تطبيق: {brand.name}</span>
              </div>
              <div className="text-[11px] font-mono text-emerald-300 truncate" dir="ltr">
                {storefrontHref}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={storefrontHref}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح تطبيقك الحي</span>
              </a>
              {portalAuthValid && ssoAdminHref && (
                <a
                  href={ssoAdminHref}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/50 text-xs font-black flex items-center gap-1.5"
                >
                  <span>🔐 دخول لوحة المتجر مباشرة</span>
                </a>
              )}
              <a
                href="/"
                className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 text-xs font-black flex items-center gap-1.5"
              >
                <span>🪐 العودة لجارفس وتطبيق الظل</span>
              </a>
              <a
                href="/affiliate"
                className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-xs font-black flex items-center gap-1.5"
              >
                <span>💸 برنامج اعمل فلوس</span>
              </a>
            </div>
          </div>
        </section>

        {/* Zero-Friction First-3-Minutes Launch Kit */}
        <section className="rounded-3xl bg-[#071122]/90 border border-cyan-500/25 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-black text-cyan-200 flex items-center gap-2">
              <span>⚡ خطة الانطلاق السريع في 3 دقائق (ابدأ من هنا)</span>
            </div>
            <span className="text-[11px] font-bold text-slate-400">
              مكتمل {(brand.whatsappConnected ? 1 : 0) + (approvedCount > 0 ? 1 : 0) + 1} / 3 خطوات
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <a
              href={storefrontHref}
              target="_blank"
              rel="noreferrer"
              className="rounded-2xl bg-emerald-950/35 border border-emerald-500/35 p-3 hover:bg-emerald-950/55 transition flex items-center justify-between gap-2"
            >
              <div>
                <div className="font-black text-emerald-300">1. جرّب تطبيقك الجاهز</div>
                <div className="text-[11px] text-slate-400 mt-0.5">افتح متجرك/تطبيقك وشاهد الكتالوج</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-black">جاهز ✓</span>
            </a>

            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className="rounded-2xl bg-purple-950/35 border border-purple-500/35 p-3 hover:bg-purple-950/55 transition flex items-center justify-between gap-2 text-right cursor-pointer"
            >
              <div>
                <div className="font-black text-purple-200">2. اعتمد أول 3 منشورات</div>
                <div className="text-[11px] text-slate-400 mt-0.5">راجع خطة الاستوديو واعتمدها بضغطة</div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${approvedCount > 0 ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'}`}>
                {approvedCount > 0 ? `تم (${approvedCount}) ✓` : 'اضغط للاعتماد'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('agent')}
              className="rounded-2xl bg-cyan-950/35 border border-cyan-500/35 p-3 hover:bg-cyan-950/55 transition flex items-center justify-between gap-2 text-right cursor-pointer"
            >
              <div>
                <div className="font-black text-cyan-200">3. اربط واتساب براندك</div>
                <div className="text-[11px] text-slate-400 mt-0.5">اقتران بالكود أو QR للرد 24/7</div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${brand.whatsappConnected ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'}`}>
                {brand.whatsappConnected ? 'متصل ✓' : 'ربط الآن'}
              </span>
            </button>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
              activeTab === 'overview' ? 'bg-white text-slate-950' : 'bg-[#071122] text-slate-300 border border-white/10 hover:border-cyan-400/40'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>📊 نظرة عامة وروابطي</span>
          </button>
          <button
            onClick={() => setActiveTab('channels')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
              activeTab === 'channels' ? 'bg-cyan-400 text-slate-950' : 'bg-[#071122] text-slate-300 border border-white/10 hover:border-cyan-400/40'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>🔗 ربط واتساب والسوشيال</span>
          </button>
          <button
            onClick={() => setActiveTab('showroom')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition ${
              activeTab === 'showroom' ? 'bg-purple-600 text-white' : 'bg-[#071122] text-slate-300 border border-white/10 hover:border-purple-400/40'
            }`}
          >
            🎨 صالة العرض (Showroom فقط)
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition ${
              activeTab === 'agent' ? 'bg-emerald-600 text-white' : 'bg-[#071122] text-slate-300 border border-white/10 hover:border-emerald-400/40'
            }`}
          >
            🤖 داشبورد الواتساب الذكي والردود
          </button>
          <button
            onClick={() => setActiveTab('account_manager')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition ${
              activeTab === 'account_manager' ? 'bg-cyan-500 text-slate-950' : 'bg-[#071122] text-slate-300 border border-white/10 hover:border-cyan-400/40'
            }`}
          >
            🧠 مدير الحساب الذكي (Account Manager)
          </button>
          <button
            onClick={() => setActiveTab('posts')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black transition ${
              activeTab === 'posts' ? 'bg-amber-500 text-slate-950' : 'bg-[#071122] text-slate-300 border border-white/10 hover:border-amber-400/40'
            }`}
          >
            📋 اعتماد المنشورات السريع ({posts.length})
          </button>
        </div>

        {/* Tab 0: Overview & Welcome Kit */}
        {activeTab === 'overview' && (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-3xl bg-[#071122]/85 border border-cyan-500/30 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold text-cyan-300">1. المتجر ولوحة الإدارة المباشرة</div>
                <h3 className="text-base font-black mt-1">{brand.name}</h3>
                <p className="text-xs text-slate-400 mt-1">كتالوج المنتجات والطلبات المباشرة والدخول الفوري للإدارة</p>
              </div>
              <div className="space-y-2">
                {portalAuthValid && ssoAdminHref && (
                  <a
                    href={ssoAdminHref}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>دخول لوحة الإدارة مباشرة</span>
                  </a>
                )}
                <a
                  href={storefrontHref}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-white/20"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>معاينة المتجر للعملاء</span>
                </a>
              </div>
            </div>

            <div className="rounded-3xl bg-[#071122]/85 border border-purple-500/30 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold text-purple-300">2. استوديو المحتوى (الشو روم)</div>
                <h3 className="text-base font-black mt-1">الرصيد: {quota?.designsRemaining ?? quota?.monthlyDesigns ?? 2} تصميم / {quota?.videosRemaining ?? quota?.monthlyVideos ?? 1} فيديو</h3>
                <p className="text-xs text-slate-400 mt-1">مراجعة واعتماد التصميمات والريلز الجاهزة للنشر</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('showroom')}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black cursor-pointer"
              >
                فتح صالة العرض
              </button>
            </div>

            <div className="rounded-3xl bg-[#071122]/85 border border-emerald-500/30 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold text-emerald-300">3. وكيل الواتساب الذكي</div>
                <h3 className="text-base font-black mt-1">{brand.whatsappConnected ? 'واتساب متصل ويعمل 24/7' : 'جاهز لربط QR'}</h3>
                <p className="text-xs text-slate-400 mt-1">الرد الآلي على العملاء وتحويل الطلبات والحجوزات للوحة</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('agent')}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                فتح لوحة الواتساب والـ QR
              </button>
            </div>

            <div className="rounded-3xl bg-[#071122]/85 border border-amber-500/30 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold text-amber-300">4. باقتك والميزانية (محفظة الإعلانات vs المنصة)</div>
                <h3 className="text-base font-black mt-1">{planSpec?.nameAr || 'باقة التشغيل الذكي'}</h3>
                {Number(planSpec?.priceEgp || 0) > 0 ? (
                  <div className="rounded-2xl bg-black/45 border border-white/10 p-3 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-300">💼 رسوم المنصة والفريق الذكي:</span>
                      <span className="font-black text-cyan-300">{Number(planSpec.systemFeeEgp ?? planSpec.priceEgp).toLocaleString()} ج.م</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-300">📣 محفظة الإعلانات الممولة:</span>
                      <span className="font-black text-emerald-300">{Number(planSpec.adsBudgetEgp || 0).toLocaleString()} ج.م</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden flex">
                      <div
                        className="bg-cyan-400 h-full"
                        style={{
                          width: `${Math.round(
                            ((Number(planSpec.systemFeeEgp ?? planSpec.priceEgp) || 1) / Number(planSpec.priceEgp || 1)) * 100
                          )}%`,
                        }}
                      />
                      <div
                        className="bg-emerald-400 h-full"
                        style={{
                          width: `${Math.round(((Number(planSpec.adsBudgetEgp || 0) || 0) / Number(planSpec.priceEgp || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">فترة التجربة المجانية 7 أيام (0 ج.م) — انسخ جميع روابطك أو رقّي باقتك في أي وقت</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const txt = [
                    `باقة الترحيب لبراند: ${brand.name}`,
                    `المتجر: ${storefrontHref}`,
                    portals.studioShowroomUrl ? `استوديو المحتوى (الشو روم): ${portals.studioShowroomUrl}` : '',
                    (portals.agentFullDashboardUrl || portals.agentDashboardUrl) ? `وكيل الواتساب الذكي (QR): ${portals.agentFullDashboardUrl || portals.agentDashboardUrl}` : '',
                    `بوابة العميل: ${typeof window !== 'undefined' ? window.location.href : ''}`,
                  ].filter(Boolean).join('\n');
                  navigator.clipboard?.writeText(txt).catch(() => {});
                  setCopiedWelcome(true);
                  setTimeout(() => setCopiedWelcome(false), 2500);
                }}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedWelcome ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedWelcome ? 'تم نسخ الروابط!' : 'نسخ باقة الترحيب'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Tab 1: T2 Studio Showroom Only */}
        {activeTab === 'showroom' && (
          <div className="rounded-3xl bg-[#071122]/80 border border-purple-500/30 overflow-hidden">
            <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between text-xs">
              <span className="font-bold text-purple-300">صالة العرض المخصصة لـ {brand.name} (معزولة عن خريطة الاستوديو الكاملة)</span>
              {portals.studioShowroomUrl && (
                <a href={portals.studioShowroomUrl} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline flex items-center gap-1">
                  <span>فتح في نافذة مستقلة</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            {portals.studioShowroomUrl ? (
              <iframe src={portals.studioShowroomUrl} title="T2 Studio Showroom" className="w-full h-[720px] border-0 bg-[#070b14]" />
            ) : (
              <div className="p-8 text-center text-xs text-slate-400">رابط صالة العرض غير متاح حالياً</div>
            )}
          </div>
        )}

        {/* Tab 2: Native T2 Agent WhatsApp & Channels Setup Hub */}
        {activeTab === 'agent' && (
          <div className="rounded-3xl bg-[#071122]/85 border border-emerald-500/30 p-5 md:p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-black text-emerald-300">🤖 ربط واتساب الذكي وقنوات التواصل لـ {brand.name}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  اربط رقم الواتساب بالكود المباشر ليعمل الوكيل الذكي 24/7 في الرد على العملاء، وإغلاق الطلبات على واتساب وماسنجر وتعليقات فيسبوك وإنستجرام.
                </p>
              </div>
              {(portals.agentFullDashboardUrl || portals.agentDashboardUrl) && (
                <a
                  href={portals.agentFullDashboardUrl || portals.agentDashboardUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-black flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح لوحة الوكيل الذكي المتقدمة</span>
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form onSubmit={handlePairWhatsappPortal} className="rounded-2xl bg-black/50 border border-white/10 p-4 space-y-3">
                <div className="text-xs font-black text-white">📱 استخراج كود الاقتران الفوري لواتساب (Pairing Code / QR)</div>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    dir="ltr"
                    value={waPhoneInput || brand.phone || ''}
                    onChange={(e) => setWaPhoneInput(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="flex-1 bg-[#0b172c] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    disabled={waPairBusy}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {waPairBusy ? 'جاري الاستخراج...' : 'توليد الكود الآن'}
                  </button>
                </div>
                {waPairResult && (
                  <div className={`p-3 rounded-xl border text-xs space-y-2 ${waPairResult.ok ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' : 'bg-amber-950/30 border-amber-500/40 text-amber-200'}`}>
                    {waPairResult.pairingCode && (
                      <div className="space-y-1">
                        <div className="font-mono text-base font-black text-amber-300 tracking-widest">
                          كود الربط: {waPairResult.pairingCode}
                        </div>
                        <div className="text-[11px] text-emerald-200/90">
                          الخطوات: افتح واتساب ← الأجهزة المرتبطة ← ربط جهاز ← الربط برقم الهاتف واكتب الكود أعلاه.
                        </div>
                      </div>
                    )}
                    {waPairResult.qrDataUrl && (
                      <img src={waPairResult.qrDataUrl} alt="WhatsApp QR" className="w-28 h-28 rounded-lg bg-white p-1" />
                    )}
                    <div>{waPairResult.message}</div>
                  </div>
                )}
                {!waPairResult && (
                  <p className="text-[11px] text-slate-400">
                    طريقة الربط في 10 ثوانٍ: اضغط توليد الكود ← افتح واتساب ← الأجهزة المرتبطة ← الربط برقم الهاتف وأدخل الكود.
                  </p>
                )}
              </form>

              <div className="rounded-2xl bg-black/50 border border-white/10 p-4 space-y-3">
                <div className="text-xs font-black text-white">🌐 حالة القنوات والحدود التشغيلية لبراندك</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400">واتساب الذكي</div>
                    <div className="font-black text-emerald-300 mt-0.5">{brand.whatsappConnected ? 'متصل 🟢' : 'جاهز للربط'}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400">فيسبوك وماسنجر</div>
                    <div className={`font-black mt-0.5 ${(brand.metaConnected || brand.metaPageId) ? 'text-blue-300' : brand.socialLinks?.facebook ? 'text-amber-300' : 'text-slate-400'}`}>
                      {(brand.metaConnected || brand.metaPageId)
                        ? 'مربوط 🟢'
                        : brand.socialLinks?.facebook
                          ? 'رابط مسجل (غير مربوط)'
                          : 'غير مربوط'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400">TikTok</div>
                    <div className="font-black text-purple-300 mt-0.5">{brand.socialLinks?.tiktok || 'غير مربوط'}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400">حد رسائل الباقة</div>
                    <div className="font-black text-amber-300 mt-0.5">{subscriptionStatus === 'trial' ? '500 رسالة / أسبوع التجربة' : '5,000 رسالة / شهر'}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 1b: Real WhatsApp & Social OAuth Connections */}
        {activeTab === 'channels' && (
          <section className="rounded-3xl bg-[#071122]/85 border border-cyan-500/30 p-4 sm:p-5">
            <BrandChannelsConnectPanel
              brandKey={brand?.slug || brand?.id || slug}
              brandName={brand?.name}
              portalToken={portalToken}
              defaultPhone={brand?.phone || ''}
              onStatusUpdated={() => loadPortal(true)}
            />
          </section>
        )}

        {/* Tab 3: Brand Account Manager Agent */}
        {activeTab === 'account_manager' && (
          <div className="rounded-3xl bg-[#071122]/85 border border-cyan-500/30 p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
              <Bot className="w-5 h-5 text-cyan-400" />
              <div>
                <h3 className="text-sm font-black text-white">مدير الحساب الذكي لـ {brand.name}</h3>
                <p className="text-[11px] text-slate-400">اطلب تعديل محتوى، تصميمات جديدة، تقارير الكوتة، أو مساعدة في ربط الواتساب</p>
              </div>
            </div>

            <div className="flex flex-col gap-3 max-h-[420px] overflow-y-auto p-2">
              {chatHistory.map((m, idx) => (
                <div
                  key={idx}
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'self-start bg-cyan-500/20 border border-cyan-400/30 text-white'
                      : 'self-end bg-white/5 border border-white/10 text-slate-200'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>

            <form onSubmit={handleSendToAccountManager} className="flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اكتب طلبك لمدير الحساب الذكي..."
                className="flex-1 bg-black/60 border border-white/15 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={chatSending || !chatInput.trim()}
                className="px-5 py-3 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{chatSending ? 'جاري الرد...' : 'إرسال'}</span>
              </button>
            </form>
          </div>
        )}

        {/* Tab 4: Quick Posts Approval */}
        {activeTab === 'posts' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {posts.map((post, idx) => {
              const maxAllowedRevisions = trialPolicy?.maxRevisionsPerPost ?? (subscriptionStatus === 'trial' ? 1 : 2);
              const revCount = Number(post.revisionCount || 0);
              const revExhausted = revCount >= maxAllowedRevisions;
              const isApproved =
                post.clientApproval === 'approved' ||
                Boolean(post.approved) ||
                (['scheduled', 'published', 'PUBLISHED'].includes(String(post.status || '')) && post.clientApproval !== 'revision_requested');
              return (
              <div
                key={post.id || idx}
                className="rounded-2xl bg-[#071122]/75 border border-white/10 p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-cyan-300">{post.day || `منشور #${idx + 1}`}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isApproved
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : post.clientApproval === 'revision_requested'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {isApproved
                      ? 'معتمد للنشر'
                      : post.clientApproval === 'revision_requested'
                      ? 'مطلوب تعديل'
                      : 'بانتظار مراجعتك'}
                  </span>
                </div>

                {post.visualUrl && (
                  <img
                    src={post.visualUrl}
                    alt={post.hook}
                    className="w-full max-h-72 object-contain bg-slate-950 rounded-xl border border-white/10"
                  />
                )}

                <div className="text-sm font-black">{post.hook}</div>
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere]">{post.caption}</p>

                {post.clientFeedback && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200">
                    📝 طلب التعديل المسجل: {post.clientFeedback}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    disabled={busyIdx === idx || isApproved}
                    onClick={() => handleDecision(idx, 'approved')}
                    className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition ${
                      isApproved
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 cursor-default'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isApproved ? 'تم الاعتماد ✓' : 'اعتماد للنشر'}</span>
                  </button>
                  {revExhausted ? (
                    <button
                      type="button"
                      disabled={upgradeBusy}
                      onClick={handleTriggerUpgrade5000}
                      className="flex-1 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/35 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>تم استهلاك التعديل ({revCount}/{maxAllowedRevisions}) — ترقية</span>
                    </button>
                  ) : (
                    <button
                      disabled={busyIdx === idx}
                      onClick={() => handleDecision(idx, 'revision_requested')}
                      className="flex-1 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>طلب تعديل ({revCount}/{maxAllowedRevisions})</span>
                    </button>
                  )}
                </div>

                {revisionIdx === idx && (
                  <div className="p-2.5 rounded-xl bg-black/50 border border-amber-500/35 flex flex-col gap-2">
                    <input
                      type="text"
                      value={revisionText}
                      onChange={(e) => setRevisionText(e.target.value)}
                      placeholder="اكتب التعديل المطلوب على هذا المنشور..."
                      className="w-full px-3 py-2 rounded-lg bg-[#040b18] border border-white/15 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setRevisionIdx(null)}
                        className="px-3 py-1 rounded-lg bg-white/10 text-white/75 text-[11px] font-bold cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        disabled={busyIdx === idx || !revisionText.trim()}
                        onClick={() => handleDecision(idx, 'revision_requested', revisionText.trim())}
                        className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer disabled:opacity-50"
                      >
                        إرسال التعديل
                      </button>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
};
