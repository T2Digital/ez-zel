import React, { useState, useEffect } from 'react';
import { UserProfile, shadowDB } from '../services/dbService';
import { Copy, Wallet, Users, ArrowRight, Share2, DollarSign, TrendingUp, Save, CheckCircle, History, HandCoins, AlertTriangle, Sparkles, Send, Video, Image as ImageIcon, MessageCircle } from 'lucide-react';
import SpaceCanvas from './SpaceCanvas';

interface Props {
  user: UserProfile;
  onBack: () => void;
  onUpdateUser: (u: UserProfile) => void;
}

const PROMO_PLATFORMS: Array<{ id: string; label: string }> = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
  { id: 'snapchat', label: 'Snapchat' },
];

const buildDefaultPromoCaption = (format: 'design' | 'video', link: string): string =>
  format === 'video'
    ? `🎬 شاهد كيف تدير منظومة T2OS متجرك الذكي، موظف الواتساب الصوتي 24/7، والنشر التلقائي على 8 منصات بضغطة واحدة!\n\nجرّب 7 أيام مجاناً من هنا:\n${link}`
    : `🚀 امتلك متجرك الذكي + وكيل واتساب صوتي 24/7 + إدارة محتوى على 8 منصات مع منظومة T2OS — ابدأ تجربتك المجانية 7 أيام الآن:\n${link}`;

const AffiliateDashboard: React.FC<Props> = ({ user, onBack, onUpdateUser }) => {
  const [copied, setCopied] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<'wallet' | 'instapay'>(user.affiliate?.payoutDetails?.method || 'wallet');
  const [payoutNumber, setPayoutNumber] = useState(user.affiliate?.payoutDetails?.number || '');
  const [payoutName, setPayoutName] = useState(user.affiliate?.payoutDetails?.name || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const initialRefCode =
    user.affiliate?.referralCode ||
    `${(user.name || 'T2OS').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'T2OS'}2026`;
  const [localMarketerActive, setLocalMarketerActive] = useState<boolean>(Boolean(user.affiliate?.isMarketer));
  const [promoFormat, setPromoFormat] = useState<'design' | 'video'>('design');
  const [promoPlatforms, setPromoPlatforms] = useState<string[]>(['facebook', 'instagram']);
  const [promoCaption, setPromoCaption] = useState<string>(() =>
    buildDefaultPromoCaption('design', `https://t2os.app/?ref=${initialRefCode}`)
  );
  const [promoPublishing, setPromoPublishing] = useState(false);
  const [promoCopied, setPromoCopied] = useState(false);
  const [promoResult, setPromoResult] = useState<{
    postId: string;
    scheduledInStudio: boolean;
    whatsappShareUrl: string;
    shareText: string;
  } | null>(null);

  const [activeBrandKey, setActiveBrandKey] = useState<string>('');
  useEffect(() => {
    try {
      const raw = localStorage.getItem('t2_active_trial_brand');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.slug || parsed?.id) {
          setActiveBrandKey(String(parsed.slug || parsed.id));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const activateAffiliate = async () => {
    const updatedUser = {
      ...user,
      affiliate: {
        ...(user.affiliate || {
          referralCode: initialRefCode,
          totalEarnings: 0,
          referralsCount: 0,
          payoutHistory: [],
        }),
        isMarketer: true,
      },
    };
    setLocalMarketerActive(true);
    await shadowDB.saveProfile(updatedUser).catch(() => {});
    onUpdateUser(updatedUser);
  };

  const savePayoutDetails = async () => {
    if (!user.affiliate) return;
    setIsSaving(true);
    const updatedUser = {
      ...user,
      affiliate: {
        ...user.affiliate,
        payoutDetails: {
          method: payoutMethod,
          number: payoutNumber,
          name: payoutName,
        },
      },
    };
    await shadowDB.saveProfile(updatedUser).catch(() => {});
    onUpdateUser(updatedUser);
    setStatusNotice({ type: 'success', text: 'تم حفظ بيانات السحب بنجاح.' });
    setTimeout(() => setIsSaving(false), 1000);
  };

  const handleRequestPayout = async () => {
    if (!user.affiliate || user.affiliate.totalEarnings < 100) return;
    if (!payoutNumber || !payoutName) {
      setStatusNotice({ type: 'error', text: 'يرجى حفظ بيانات السحب (الاسم ورقم المحفظة أو إنستاباي) أولاً.' });
      return;
    }

    setIsRequesting(true);

    const newPayout = {
      date: Date.now(),
      amount: user.affiliate.totalEarnings,
      status: 'pending' as const,
    };

    const updatedUser = {
      ...user,
      affiliate: {
        ...user.affiliate,
        totalEarnings: 0,
        payoutHistory: [newPayout, ...user.affiliate.payoutHistory],
      },
    };

    await shadowDB.saveProfile(updatedUser).catch(() => {});
    onUpdateUser(updatedUser);
    setIsRequesting(false);
    setStatusNotice({ type: 'success', text: 'تم إرسال طلب السحب بنجاح! سيتم المراجعة والتحويل قريباً.' });
  };

  const cosmicBackdrop = (
    <>
      <div className="fixed inset-0 pointer-events-none z-0 opacity-85">
        <SpaceCanvas interactive={false} showEarth={true} cleanAmbient={true} />
      </div>
      <div className="fixed inset-0 pointer-events-none z-0 bg-gradient-to-b from-[#020510]/35 via-transparent to-[#020510]/85" />
    </>
  );

  if (!user.affiliate?.isMarketer && !localMarketerActive) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#020510] text-white p-6 flex items-center justify-center font-['Cairo']" dir="rtl">
        {cosmicBackdrop}
        <div className="relative z-10 max-w-md w-full bg-slate-950/85 backdrop-blur-xl p-8 rounded-[36px] border border-emerald-500/35 text-center shadow-[0_0_50px_rgba(16,185,129,0.18)]">
          <div className="w-20 h-20 mx-auto bg-emerald-500/15 rounded-full flex items-center justify-center mb-6 border border-emerald-500/35">
            <DollarSign className="w-10 h-10 text-emerald-400" />
          </div>
          <h2 className="text-3xl font-black mb-2">💸 برنامج اعمل فلوس</h2>
          <p className="text-white/70 text-sm mb-6 leading-relaxed font-medium">
            انشر بوست (تصميم أو فيديو) عن منظومة T2OS على قنواتك أو قنوات عملائك — حتى بعد انتهاء فترة التجربة المجانية — واكسب <span className="text-emerald-400 font-bold">10% عمولة كاش</span> عن كل اشتراك عبر رابط الإحالة الخاص بك.
          </p>
          <button
            onClick={activateAffiliate}
            className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-[20px] font-black shadow-lg shadow-emerald-900/40 transition-all cursor-pointer"
          >
            🚀 تفعيل رابط الإحالة والنشر الآن
          </button>
          <button onClick={onBack} className="mt-4 text-xs text-white/50 hover:text-white cursor-pointer">
            إلغاء والعودة
          </button>
        </div>
      </div>
    );
  }

  const effectiveReferralCode = user.affiliate?.referralCode || initialRefCode;
  const referralLink = `https://t2os.app/?ref=${effectiveReferralCode}`;

  const copyToClipboard = () => {
    navigator.clipboard?.writeText(referralLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'دعوة للانضمام لمنظومة T2OS',
          text: `جرّب منظومة T2OS (متجر + وكيل واتساب + نشر على 8 منصات) واستخدم رابط الإحالة بتاعي: ${referralLink}`,
          url: referralLink,
        });
      } catch {
        // user cancelled share
      }
    } else {
      copyToClipboard();
    }
  };

  const handleTogglePlatform = (pid: string) => {
    setPromoPlatforms((prev) =>
      prev.includes(pid) ? (prev.length > 1 ? prev.filter((x) => x !== pid) : prev) : [...prev, pid]
    );
  };

  const handleSwitchFormat = (fmt: 'design' | 'video') => {
    setPromoFormat(fmt);
    setPromoCaption(buildDefaultPromoCaption(fmt, referralLink));
  };

  const handlePublishPromoPost = async () => {
    setPromoPublishing(true);
    setStatusNotice(null);
    try {
      const resp = await fetch('/api/affiliate/publish-promo-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandKey: activeBrandKey || user.email || '',
          referralCode: effectiveReferralCode,
          format: promoFormat,
          caption: promoCaption,
          platforms: promoPlatforms,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.ok) {
        setStatusNotice({ type: 'error', text: data?.error || 'تعذر نشر البوست الترويجي، حاول مرة أخرى.' });
      } else {
        setPromoResult({
          postId: data.postId,
          scheduledInStudio: Boolean(data.scheduledInStudio),
          whatsappShareUrl: data.whatsappShareUrl,
          shareText: data.shareText,
        });
        setStatusNotice({
          type: 'success',
          text: data.scheduledInStudio
            ? 'تم نشر وجدولة الإعلان على قنواتك المربوطة بنجاح شاملاً رابط الإحالة!'
            : 'تم تجهيز وحفظ البوست الإعلاني مع رابط الإحالة بنجاح (متاح دائماً حتى بعد انتهاء التجربة).',
        });
      }
    } catch {
      setStatusNotice({ type: 'error', text: 'حدث خطأ في الاتصال بالخادم أثناء تجهيز المنشور.' });
    } finally {
      setPromoPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#020510] text-white overflow-y-auto font-['Cairo'] pb-28" dir="rtl">
      {cosmicBackdrop}
      <div className="relative z-10 p-6 md:p-10 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button onClick={onBack} className="p-3 bg-white/10 border border-white/15 rounded-full hover:bg-white/20 cursor-pointer">
            <ArrowRight className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <span>💸 برنامج اعمل فلوس • خزنة الأرباح</span>
          </h2>
        </div>

        {statusNotice && (
          <div
            className={`mb-5 px-4 py-3 rounded-2xl border text-xs font-bold ${
              statusNotice.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
            }`}
          >
            {statusNotice.text}
          </div>
        )}

        {/* Wallet Card */}
        <div className="bg-gradient-to-br from-emerald-950/75 via-slate-950/85 to-black/90 backdrop-blur-xl p-8 rounded-[36px] border border-emerald-500/35 relative overflow-hidden mb-6 shadow-2xl">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <Wallet className="w-32 h-32" />
          </div>
          <div className="relative z-10">
            <p className="text-emerald-400 font-bold uppercase tracking-widest text-xs mb-2">رصيدك المتاح (Total Earnings)</p>
            <h3 className="text-5xl font-black text-white tracking-tighter mb-6">
              {(user.affiliate?.totalEarnings ?? 0).toLocaleString()} <span className="text-lg text-emerald-400">ج.م</span>
            </h3>

            {(user.affiliate?.totalEarnings ?? 0) >= 100 ? (
              <button
                onClick={handleRequestPayout}
                disabled={isRequesting}
                className="bg-white text-black px-6 py-3 rounded-xl font-black text-sm hover:scale-105 transition-transform flex items-center gap-2 cursor-pointer"
              >
                {isRequesting ? (
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <HandCoins className="w-5 h-5" />
                )}
                طلب سحب الرصيد الآن
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 bg-black/40 px-4 py-2 rounded-xl border border-white/10">
                <AlertTriangle className="w-4 h-4 text-white/60" />
                <span className="text-xs text-white/70 font-bold">الحد الأدنى للسحب: 100 ج.م</span>
              </div>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-6 bg-slate-950/80 backdrop-blur-xl rounded-[28px] border border-white/10">
            <Users className="w-8 h-8 text-purple-400 mb-3" />
            <h4 className="text-2xl font-black">{user.affiliate?.referralsCount ?? 0}</h4>
            <p className="text-xs text-white/60 font-bold">عملاء من طرفك</p>
          </div>
          <div className="p-6 bg-slate-950/80 backdrop-blur-xl rounded-[28px] border border-white/10">
            <TrendingUp className="w-8 h-8 text-amber-400 mb-3" />
            <h4 className="text-2xl font-black">10%</h4>
            <p className="text-xs text-white/60 font-bold">عمولة كاش مستمرة</p>
          </div>
        </div>

        {/* Referral Tools */}
        <div className="p-6 bg-slate-950/80 backdrop-blur-xl rounded-[32px] border border-white/15 mb-6">
          <h4 className="font-bold text-white mb-4 flex items-center gap-2">
            <Share2 className="w-5 h-5 text-cyan-400" /> كود ورابط الإحالة الخاص بك
          </h4>

          <div className="bg-black/50 p-4 rounded-2xl border border-white/10 mb-4 text-center">
            <p className="text-[10px] text-white/50 mb-1 uppercase tracking-widest font-bold">كود الإحالة الخاص بك</p>
            <p className="text-3xl font-black text-emerald-400 tracking-widest font-mono">{effectiveReferralCode}</p>
          </div>

          <div className="flex items-center gap-2 bg-black/50 p-2 rounded-2xl border border-white/10">
            <div className="flex-1 px-3 text-xs text-white/80 truncate font-mono" dir="ltr">
              {referralLink}
            </div>

            <button
              onClick={handleNativeShare}
              className="p-3 bg-purple-600 rounded-xl text-white hover:bg-purple-500 transition-all shadow-lg cursor-pointer"
              title="مشاركة"
            >
              <Share2 className="w-5 h-5" />
            </button>

            <button
              onClick={copyToClipboard}
              className={`p-3 rounded-xl transition-all cursor-pointer ${
                copied ? 'bg-emerald-500 text-white' : 'bg-white/10 text-white/70 hover:text-white'
              }`}
              title="نسخ الرابط"
            >
              <Copy className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auto-Post Promo Publisher (Active even after Trial Expiration) */}
        <div className="p-6 bg-gradient-to-br from-[#071a2f]/90 via-slate-950/90 to-[#140a24]/90 backdrop-blur-xl rounded-[32px] border border-cyan-400/35 mb-6 shadow-[0_0_30px_rgba(34,211,238,0.12)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="font-black text-white flex items-center gap-2 text-sm sm:text-base">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <span>نشر إعلان المنظومة على قنواتك (يعمل حتى بعد انتهاء التجربة)</span>
            </h4>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black">
              متاح للجميع مجاناً
            </span>
          </div>
          <p className="text-xs text-white/70 mb-4 leading-relaxed">
            انشر إعلاناً جاهزاً (تصميم أو فيديو) عن منظومة T2OS يتضمن رابط الإحالة الخاص بك على قنوات براندك المربوطة، واربح 10% عن كل مشترك جديد حتى بعد انتهاء تجربة الـ 7 أيام.
          </p>

          <div className="grid grid-cols-2 gap-2 mb-4">
            <button
              type="button"
              onClick={() => handleSwitchFormat('design')}
              className={`py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition ${
                promoFormat === 'design'
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                  : 'bg-black/40 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>بوست تصميم جاهز</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchFormat('video')}
              className={`py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition ${
                promoFormat === 'video'
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                  : 'bg-black/40 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>بوست فيديو ترويجي</span>
            </button>
          </div>

          <div className="mb-4">
            <div className="text-[11px] font-bold text-white/70 mb-2">اختر المنصات للنشر:</div>
            <div className="flex flex-wrap gap-1.5">
              {PROMO_PLATFORMS.map((p) => {
                const selected = promoPlatforms.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleTogglePlatform(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                      selected
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-black/40 border-white/10 text-white/50 hover:text-white'
                    }`}
                  >
                    {selected ? '✓ ' : ''}
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={4}
            value={promoCaption}
            onChange={(e) => setPromoCaption(e.target.value)}
            className="w-full rounded-2xl bg-black/55 border border-white/15 p-3 text-xs text-white/95 outline-none focus:border-cyan-400/60 mb-3 leading-relaxed"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePublishPromoPost}
              disabled={promoPublishing}
              className="flex-1 min-w-[200px] py-3 px-4 rounded-2xl bg-gradient-to-l from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Send className="w-4 h-4" />
              <span>{promoPublishing ? 'جاري النشر والجدولة...' : 'نشر الإعلان برابط الإحالة على القنوات'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const fullText = promoCaption.includes(referralLink)
                  ? promoCaption
                  : `${promoCaption}\n${referralLink}`;
                navigator.clipboard?.writeText(fullText).catch(() => {});
                setPromoCopied(true);
                setTimeout(() => setPromoCopied(false), 2000);
              }}
              className="py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
            >
              {promoCopied ? '✓ تم نسخ البوست' : 'نسخ النص'}
            </button>
          </div>

          {promoResult && (
            <div className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-200 font-bold">
                رقم البوست: <span className="font-mono">{promoResult.postId}</span>
              </span>
              <a
                href={promoResult.whatsappShareUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>مشاركة فورية على واتساب</span>
              </a>
            </div>
          )}
        </div>

        {/* Withdrawal Settings */}
        <div className="p-6 bg-slate-950/80 backdrop-blur-xl rounded-[32px] border border-white/10 mb-8">
                  <h4 className="font-bold text-white mb-4 flex items-center gap-2"><Wallet className="w-5 h-5" /> إعدادات السحب</h4>
                  <div className="space-y-4">
                      <div className="flex gap-2 bg-black/50 p-1 rounded-xl">
                          <button onClick={() => setPayoutMethod('wallet')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${payoutMethod === 'wallet' ? 'bg-emerald-600 text-white' : 'text-white/40'}`}>محفظة كاش</button>
                          <button onClick={() => setPayoutMethod('instapay')} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${payoutMethod === 'instapay' ? 'bg-purple-600 text-white' : 'text-white/40'}`}>إنستاباي</button>
                      </div>
                      
                      <input 
                        type="text" 
                        placeholder="الاسم المسجل (ثلاثي)" 
                        value={payoutName} 
                        onChange={(e) => setPayoutName(e.target.value)} 
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500/50 outline-none" 
                      />
                      
                      <input 
                        type="text" 
                        placeholder={payoutMethod === 'wallet' ? "رقم المحفظة (01xxxxxxxxx)" : "عنوان الإنستاباي (name@instapay)"} 
                        value={payoutNumber} 
                        onChange={(e) => setPayoutNumber(e.target.value)} 
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-emerald-500/50 outline-none font-mono" 
                      />
                      
                      <button onClick={savePayoutDetails} disabled={isSaving} className="w-full py-3 bg-white text-black rounded-xl font-black text-sm hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2">
                          {isSaving ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                          {isSaving ? 'تم الحفظ' : 'حفظ بيانات السحب'}
                      </button>
                      <p className="text-[10px] text-white/30 text-center">التحويلات بتتم مراجعتها يدوياً كل أسبوع لضمان الأمان.</p>
                  </div>
              </div>

              {/* Payout History */}
              <div className="p-6 bg-[#111] rounded-[32px] border border-white/5 mb-8">
                   <h4 className="font-bold text-white mb-4 flex items-center gap-2"><History className="w-5 h-5" /> سجل المعاملات</h4>
                   {user.affiliate?.payoutHistory && user.affiliate.payoutHistory.length > 0 ? (
                       <div className="space-y-2">
                           {user.affiliate.payoutHistory.map((h, i) => (
                               <div key={i} className="flex justify-between items-center py-3 border-b border-white/5 last:border-0 bg-white/5 rounded-xl px-4">
                                   <div>
                                       <p className="text-sm font-black text-white">{h.amount} ج.م</p>
                                       <p className="text-[10px] text-white/40">{new Date(h.date).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                                   </div>
                                   <span className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${h.status === 'pending' ? 'bg-amber-900/20 text-amber-400 border-amber-500/20' : 'bg-emerald-900/20 text-emerald-400 border-emerald-500/20'}`}>
                                       {h.status === 'pending' ? 'قيد المراجعة' : 'تم التحويل'}
                                   </span>
                               </div>
                           ))}
                       </div>
                   ) : (
                       <p className="text-xs text-white/30 text-center py-4">لا توجد عمليات سحب سابقة.</p>
                   )}
              </div>

          </div>
      </div>
  );
};

export default AffiliateDashboard;