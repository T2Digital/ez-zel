import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Zap, UserCheck, Sparkles, Check, FileText, Volume2, ChevronDown, Gift, ArrowLeft } from 'lucide-react';
import { playShadowVoice, stopVoice } from '../services/speechService';
import SpaceCanvas from './SpaceCanvas';

const CapabilitiesGuide = lazy(() => import('./CapabilitiesGuide'));
const WhitePaper = lazy(() => import('./WhitePaper'));
const JarvisBattleStationModal = lazy(() => import('./JarvisBattleStationModal').then(m => ({ default: m.JarvisBattleStationModal })));

const JARVIS_WELCOME_SCRIPT =
  'أهلاً بيك في منظومة T2OS من تيتو ديجيتال للحلول الرقمية وتطوير الأعمال! عندك 7 أيام تجربة مجانية كاملة بكل المميزات بدون بطاقة بنكية، وبعدها باقة البداية 1,750 ج.م للسيستم فقط، أو باقات النمو من 5,000 ج.م نصفها إعلانات ممولة لنشاطك.';

const PRICING_FAQS = [
  {
    q: 'ماذا تشمل فترة التجربة المجانية (7 أيام)؟',
    a: 'تشمل متجر أو تطبيق حجز خاص ببراندك جاهز للنشر، وكيل مبيعات ذكي على واتساب وماسنجر والتعليقات، بالإضافة إلى 2 بوست احترافي و1 فيديو ريل لتبدأ التسويق فوراً بدون بطاقة بنكية.',
  },
  {
    q: 'ما الفرق بين باقة البداية (1,750 ج.م) وباقة النمو الذهبي (5,000 ج.م)؟',
    a: 'باقة البداية (1,750 ج.م شهرياً) تشغل لك السيستم كاملاً (المتجر أو تطبيق الحجوزات + الأجنت + 8 تصميمات و2 ريلز) بدون ميزانية إعلانات إجبارية. أما باقة النمو الذهبي (5,000 ج.م) فتشمل 2,500 ج.م للسيستم والإنتاج + 2,500 ج.م محفظة إعلانات ممولة مُدارة على ميتا وتيك توك.',
  },
  {
    q: 'هل يوجد التزام طويل أو رسوم خفية؟',
    a: 'لا توجد قيود تعاقد طويلة — تبدأ بـ 0 ج.م اليوم لمدة 7 أيام، ويمكنك الترقية أو الإيقاف في أي وقت.',
  },
  {
    q: 'كيف يعمل نظام الإحالة والربح (10% عمولة مدى الحياة)؟',
    a: 'تحصل على عمولة 10% كاش فوري ومدى الحياة على كل عميل يشترك عن طريق رابط الإحالة الخاص بك من باقة البداية حتى باقات المؤسسات.',
  },
];

const VERTICAL_SECTORS = [
  {
    id: 'all',
    slug: '',
    label: '🌐 كل القطاعات',
    headline: 'خطط واضحة لنمو مبيعاتك بدون تعقيد',
    subheadline: 'ابدأ بـ 7 أيام تجربة مجانية (متجر أو تطبيق حجز + أجنت واتساب وماسنجر + 2 بوست و1 ريل) بدون بطاقة بنكية.',
    cta: 'ابدأ الأسبوع المجاني مع جارفيس',
    wins: ['متجر أو حجز جاهز فوراً', 'وكيل واتساب وميتا 24/7', 'استوديو محتوى وإعلانات 50/50'],
  },
  {
    id: 'clinics',
    slug: 'clinics',
    label: '🩺 عيادات وتجميل',
    headline: 'امنع ضياع الحجوزات واملأ جدول العيادة بالرد خلال 3 ثوانٍ',
    subheadline: 'تطبيق حجز مواعيد وتقويم أطباء + وكيل واتساب وميتا يشرح الخدمات والأسعار ويؤكد الكشف 24/7 + ريلز طبية من الاستوديو.',
    cta: 'جهّز تطبيق عيادتك الآن (7 أيام مجاناً)',
    wins: ['تقويم مواعيد وتأكيد فوري', 'رد آلي على الكومنتات والواتساب', 'منشورات وريلز توعية وعروض طبية'],
  },
  {
    id: 'restaurants',
    slug: 'restaurants',
    label: '🍽️ مطاعم ومطابخ',
    headline: 'منيو تفاعلي + شاشة مطبخ KDS + أوردرات واتساب بدون عمولة التطبيقات',
    subheadline: 'حوّل زوار السوشيال ميديا لطلبات مباشرة من موقع مطعمك أو الواتساب بدلاً من خسارة 25% عمولة منصات التوصيل.',
    cta: 'شغّل منيو مطعمك وكاشيرك مجاناً 7 أيام',
    wins: ['منيو طلبات أونلاين + POS + KDS', 'نادل ذكي يقترح الوجبات ويقفل الطلب', 'فيديوهات ريلز تفتح الشهية أسبوعياً'],
  },
  {
    id: 'cafes',
    slug: 'cafes',
    label: '☕ كافيهات ومقاهي',
    headline: 'منيو QR للطاولات + شاشة باريستا وكابتن + ترويج أسبوعي',
    subheadline: 'زِد متوسط فاتورة الطاولة مع طلبات QR السريعة ووكيل رد يجاوب على مواعيد الحفلات والعروض واللوكيشن.',
    cta: 'اطلق تطبيق الكافيه في دقيقتين (مجاناً)',
    wins: ['منيو QR مباشر من الطاولة', 'شاشة باريستا وكاشير ورديات', 'عروض مسائية وجذب عملاء المنطقة'],
  },
  {
    id: 'cars',
    slug: 'car-rental',
    label: '🚗 تأجير سيارات',
    headline: 'إدارة أسطول وعقود رسمية مطبوعة وحجوزات واتساب لحظية',
    subheadline: 'تخلص من ضياع استفسارات الموديلات والأسعار ليلاً؛ وكيل ذكي يحسب الإيجار بالمدة ويجمع صورة الرخصة والهوية ويجهّز العقد.',
    cta: 'فعّل نظام الأسطول والحجوزات مجاناً 7 أيام',
    wins: ['كتالوج سيارات بالأسعار اليومية', 'تنظيم العقود والصيانة والتأمين', 'حملات استهداف للمسافرين والشركات'],
  },
  {
    id: 'realestate',
    slug: 'real-estate',
    label: '🏢 عقارات واستثمار',
    headline: 'معاينات جادة + حاسبة أقساط + فلترة المشترين بالذكاء الاصطناعي',
    subheadline: 'بدل إهدار وقت السيلز على اتصالات غير جادة، الوكيل يرشح الوحدات حسب الميزانية والمقدم ويحجز المعاينة في التقويم.',
    cta: 'جهّز بوابة عقاراتك الآن (7 أيام مجاناً)',
    wins: ['عرض الوحدات + مقارنة وحاسبة أقساط', 'فلترة جدية المشتري على واتساب', 'تصميمات وفيديوهات مشاريع جاهزة'],
  },
  {
    id: 'stores',
    slug: 'stores',
    label: '🛍️ متاجر وتجارة',
    headline: 'متجر إلكتروني كامل + ERP ومخزون وكاشير + موظف مبيعات 24/7',
    subheadline: 'اربط مخزونك وفواتيرك وأوردراتك مع بوت يبيع لعملاء فيسبوك وإنستجرام وواتساب باللهجة المصرية تلقائياً.',
    cta: 'أنشئ متجرك بالـ ERP مجاناً 7 أيام',
    wins: ['متجر + مخزون + فواتير + POS', 'تحويل تعليقات المنشورات إلى طلبات', 'إعادة استهداف العملاء المترددين'],
  },
  {
    id: 'personal',
    slug: 'personal-brand',
    label: '✨ براند شخصي',
    headline: 'تطبيق هويتك الرقمية + معرض أعمالك وحسابات السوشيال في رابط واحد',
    subheadline: 'اجمع يوتيوب وإنستجرام وتيك توك وX وواتساب في تطبيق ويب فاخر يعرض أعمالك ويستقبل طلبات التعاون والاستشارات تلقائياً.',
    cta: 'ابنِ تطبيق براندك الشخصي (7 أيام مجاناً)',
    wins: ['معرض أعمال وروابط جميع المنصات', 'نموذج حجز تعاونات واستشارات مباشر', 'دعم استوديو المحتوى وبوت الواتساب'],
  },
];

interface Props {
  onSelectPlan: (plan: string, cycle: 'monthly' | 'yearly') => void;
  onTrialStart: () => void;
  onAffiliateStart: () => void;
  onLoginClick?: () => void;
  onBackToJarvis?: () => void;
}

const Pricing: React.FC<Props> = ({ onSelectPlan, onTrialStart, onAffiliateStart, onLoginClick, onBackToJarvis }) => {
  const [showCapabilities, setShowCapabilities] = useState(false);
  const [showWhitePaper, setShowWhitePaper] = useState(false);
  const [showBattleStation, setShowBattleStation] = useState(() => {
    try { return typeof window !== 'undefined' && window.location.pathname === '/jarvis'; } catch { return false; }
  });
  const [isGreetingPlaying, setIsGreetingPlaying] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [selectedTier, setSelectedTier] = useState<'starter_1750' | 'tier_5000' | 'tier_10000' | 'tier_25000'>('tier_5000');
  const [selectedSectorId, setSelectedSectorId] = useState<string>(() => {
    try {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search).get('sector')?.toLowerCase() || '';
      const raw = p.startsWith('/pricing/') ? p.replace('/pricing/', '').split('/')[0] : q;
      const hit = VERTICAL_SECTORS.find((s) => s.id === raw || (s.slug && s.slug === raw));
      return hit ? hit.id : 'all';
    } catch {
      return 'all';
    }
  });
  const activeSector = VERTICAL_SECTORS.find((s) => s.id === selectedSectorId) || VERTICAL_SECTORS[0];

  const handleSelectSector = (sectorObj: (typeof VERTICAL_SECTORS)[number]) => {
    setSelectedSectorId(sectorObj.id);
    try {
      const nextUrl = sectorObj.slug ? `/pricing/${sectorObj.slug}` : '/pricing';
      if (window.location.pathname !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
    } catch {}
  };

  useEffect(() => {
    try {
      if (window.location.pathname === '/') return;
      if (showBattleStation && window.location.pathname !== '/jarvis') {
        window.history.pushState({}, '', '/jarvis');
      } else if (!showBattleStation && window.location.pathname === '/jarvis') {
        window.history.pushState({}, '', '/pricing');
      }
    } catch {}
  }, [showBattleStation]);

  const handlePlayJarvisWelcome = () => {
    if (isGreetingPlaying) {
      stopVoice();
      setIsGreetingPlaying(false);
      return;
    }
    setIsGreetingPlaying(true);
    playShadowVoice(JARVIS_WELCOME_SCRIPT, 'male', undefined, () => setIsGreetingPlaying(false));
  };

  useEffect(() => {
    return () => {
      stopVoice();
    };
  }, []);

  const tierList = [
    {
      key: 'starter_1750' as const,
      title: 'البداية (سيستم فقط)',
      badge: 'بدون إعلانات إجبارية',
      monthlyEgp: 1750,
      monthlyUsd: 35,
      adsMonthly: '0 ج.م (سيستم فقط)',
      features: [
        '100% للمنصة — بدون إلزام بإعلانات',
        'تطبيق متجر ERP أو تطبيق حجوزات CRM',
        'أجنت واتساب وماسنجر وتعليقات 24/7',
        '8 تصميمات + 2 فيديو ريلز شهرياً',
      ],
    },
    {
      key: 'tier_5000' as const,
      title: 'النمو الذهبي',
      badge: 'الأكثر مبيعاً',
      monthlyEgp: 5000,
      monthlyUsd: 100,
      adsMonthly: '2,500 ج.م',
      features: [
        '2,500 ج.م منصة + 2,500 ج.م محفظة إعلانات (50%)',
        'تطبيق ويب ومتجر PWA متكامل',
        'أجنت واتساب وماسنجر وتعليقات 24/7',
        '16 تصميم + 4 فيديوهات ريلز شهرياً',
      ],
    },
    {
      key: 'tier_10000' as const,
      title: 'الريادة Pro',
      badge: 'نمو متسارع',
      monthlyEgp: 10000,
      monthlyUsd: 200,
      adsMonthly: '5,000 ج.م',
      features: [
        '5,000 ج.م منصة + 5,000 ج.م محفظة إعلانات (50%)',
        'حملات متقدمة Meta & TikTok',
        '30 تصميم + 8 ريلز + فحص Vision QA',
        'تقارير أداء وتحويلات أسبوعية',
      ],
    },
    {
      key: 'tier_25000' as const,
      title: 'المؤسسات',
      badge: 'توسع متعدد الفروع',
      monthlyEgp: 25000,
      monthlyUsd: 500,
      adsMonthly: '12,500 ج.م',
      features: [
        '12,500 ج.م منصة + 12,500 ج.م إعلانات (50%)',
        'استراتيجية تسويق كاملة + إنتاج مرئي',
        'ربط فروع متعدد + صلاحيات فريق',
        'أولوية تنفيذ ودعم استراتيجي مخصص',
      ],
    },
  ];

  const handleJoinFromGuide = () => {
    setShowCapabilities(false);
    onSelectPlan('tier_5000', billingCycle);
  };

  const handleAffiliateFromGuide = () => {
    setShowCapabilities(false);
    onAffiliateStart();
  };

  return (
    <div className="min-h-screen w-full bg-[#020510] text-white overflow-y-auto overflow-x-hidden flex flex-col font-['Cairo'] relative selection:bg-cyan-500/30 pb-14" dir="rtl">
      <div className="fixed inset-0 pointer-events-none z-0 opacity-90">
        <SpaceCanvas interactive={false} showEarth={true} cleanAmbient={true} />
      </div>
      <div className="fixed inset-0 pointer-events-none z-0 bg-gradient-to-b from-[#020510]/35 via-transparent to-[#020510]/85" />
      <Suspense fallback={null}>
        {showCapabilities && (
          <CapabilitiesGuide onClose={() => setShowCapabilities(false)} onJoin={handleJoinFromGuide} onAffiliate={handleAffiliateFromGuide} />
        )}
        {showWhitePaper && <WhitePaper onClose={() => setShowWhitePaper(false)} />}
        {showBattleStation && (
          <JarvisBattleStationModal isOpen={showBattleStation} onClose={() => setShowBattleStation(false)} initialPersona="visitor" />
        )}
      </Suspense>

      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 pt-6 sm:pt-10 space-y-6">
        {/* Top Back to Jarvis Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (onBackToJarvis) onBackToJarvis();
              else window.location.href = '/';
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white/80 hover:text-white cursor-pointer transition"
          >
            <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
            <span>العودة إلى جارفس</span>
          </button>
          <span className="text-[11px] font-bold text-cyan-300/80">تيتو ديجيتال — T2OS</span>
        </div>

        {/* Clean Header & Top Navigation Actions (High-Contrast Dark Scrim over Earth Backdrop) */}
        <div className="flex flex-col items-center text-center gap-3 p-4 sm:p-6 rounded-3xl bg-[#020817]/80 backdrop-blur-xl border border-cyan-500/25 shadow-2xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>منظومة T2OS من تيتو ديجيتال — 50% من أي باقة إعلانات ممولة</span>
          </div>

          {/* Vertical Sector Switcher (Vertical Pricing Pages) */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-3xl">
            {VERTICAL_SECTORS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleSelectSector(sec)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-black border transition cursor-pointer ${
                  selectedSectorId === sec.id
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                    : 'bg-black/45 text-white/75 border-white/15 hover:border-cyan-400/50 hover:text-white'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight max-w-3xl">
            {activeSector.headline}
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
            {activeSector.subheadline}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {activeSector.wins.map((w, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-[11px] font-bold text-cyan-200"
              >
                ✓ {w}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => { if (onTrialStart) onTrialStart(); else setShowBattleStation(true); }}
              className="min-h-[42px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black text-xs sm:text-sm shadow-[0_0_24px_rgba(16,185,129,0.3)] hover:brightness-105 cursor-pointer flex items-center gap-1.5"
            >
              <span>{activeSector.cta}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handlePlayJarvisWelcome}
              className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#040c22]/90 hover:bg-white/15 border border-cyan-400/35 text-cyan-200 text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isGreetingPlaying ? 'إيقاف الترحيب' : 'اسمع شرح سريع من جارفيس'}</span>
            </button>
            <button
              type="button"
              onClick={() => { if (onLoginClick) onLoginClick(); else onSelectPlan(selectedTier, billingCycle); }}
              className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#040c22]/90 hover:bg-white/15 border border-white/20 text-white/90 text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>دخول المشتركين</span>
            </button>
          </div>

          {/* Billing Cycle Toggle */}
          <div className="bg-[#020817]/90 backdrop-blur-xl p-1 rounded-full border border-cyan-400/35 flex w-72 h-11 items-center mt-2 shadow-lg">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`flex-1 h-full rounded-full text-xs font-black whitespace-nowrap px-3 transition cursor-pointer ${billingCycle === 'monthly' ? 'bg-white text-slate-950' : 'text-white/85 hover:text-white'}`}
            >
              شهري
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`flex-1 h-full rounded-full text-xs font-black whitespace-nowrap px-3 transition cursor-pointer ${billingCycle === 'yearly' ? 'bg-white text-slate-950' : 'text-white/85 hover:text-white'}`}
            >
              سنوي (شهرين مجاناً)
            </button>
          </div>
        </div>

        {/* Crisp 4-Tier Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {tierList.map((tier) => {
            const isSelected = selectedTier === tier.key;
            const displayEgp = billingCycle === 'yearly' ? tier.monthlyEgp * 10 : tier.monthlyEgp;
            const displayUsd = billingCycle === 'yearly' ? tier.monthlyUsd * 10 : tier.monthlyUsd;
            const adsEgpNum = tier.key === 'starter_1750' ? 0 : Math.round(displayEgp / 2);
            const platformEgpNum = displayEgp - adsEgpNum;
            const adsTotal = adsEgpNum > 0 ? `${adsEgpNum.toLocaleString()} ج.م` : '0 ج.م';
            const computedFeatures = [
              tier.key === 'starter_1750'
                ? '100% للمنصة — بدون إلزام بميزانية إعلانات'
                : `${platformEgpNum.toLocaleString()} ج.م منصة + ${adsEgpNum.toLocaleString()} ج.م محفظة إعلانات (50%)${billingCycle === 'yearly' ? ' سنوياً' : ''}`,
              ...tier.features.slice(1),
            ];
            return (
              <div
                key={tier.key}
                onClick={() => setSelectedTier(tier.key)}
                className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#081228] border-cyan-400 shadow-[0_0_28px_rgba(34,211,238,0.2)]'
                    : 'bg-[#060b18] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-black text-white">{tier.title}</h2>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40' : 'bg-white/5 text-white/60'}`}>
                      {tier.badge}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-black text-white">{displayEgp.toLocaleString()}</span>
                      <span className="text-xs font-bold text-cyan-300">ج.م</span>
                      <span className="text-[11px] text-white/45">/ {billingCycle === 'yearly' ? 'سنوياً' : 'شهرياً'}</span>
                    </div>
                    <div className="text-[11px] text-white/50">
                      (${displayUsd.toLocaleString()} USD) • {tier.key === 'starter_1750' ? 'سيستم فقط بدون إعلانات' : `يشمل ${adsTotal} إعلانات`}
                    </div>
                  </div>

                  {/* Transparent Visual Split Meter: Platform Fee vs Ads Wallet */}
                  <div className="rounded-xl bg-black/50 border border-white/10 p-2.5 space-y-1.5 text-[10px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-cyan-200 font-bold">💼 المنصة: {platformEgpNum.toLocaleString()} ج.م</span>
                      <span className="text-emerald-300 font-bold">📣 محفظة الإعلانات: {adsEgpNum.toLocaleString()} ج.م</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden flex">
                      <div className="bg-cyan-400 h-full" style={{ width: tier.key === 'starter_1750' ? '100%' : '50%' }} />
                      {tier.key !== 'starter_1750' && <div className="bg-emerald-400 h-full" style={{ width: '50%' }} />}
                    </div>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-white/10 text-xs text-white/85">
                    {computedFeatures.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPlan(tier.key, billingCycle);
                  }}
                  className={`w-full py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>اشترك في {tier.title}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Corporate / Agency Custom Tier */}
        <div className="rounded-2xl p-4 bg-violet-950/30 border border-violet-400/35 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-black text-white">🏢 باقة الشركات والوكالات (Corporate — حسب الطلب / بدءاً من 50,000 ج.م)</div>
            <div className="text-xs text-violet-200/80">تجهيز أسطول براندات متعدد + دومينات مستقلة + وكلاء مبيعات مخصصين + إدارة إعلانات شاملة 50/50.</div>
          </div>
          <button
            type="button"
            onClick={() => onSelectPlan('tier_50000', billingCycle)}
            className="px-4 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-black cursor-pointer shrink-0"
          >
            اطلب باقة Corporate
          </button>
        </div>

        {/* Referral Program Card */}
        <div className="rounded-2xl p-4 bg-emerald-950/35 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-white">برنامج شركاء النجاح: اربح 500 ج.م كاش فوري وأكثر</div>
              <div className="text-xs text-emerald-200/80">10% عمولة مستمرة مدى الحياة عن كل براند يشترك عبر رابطك.</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAffiliateStart}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
            >
              احصل على رابط الإحالة
            </button>
            <button
              type="button"
              onClick={() => setShowCapabilities(true)}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/75 text-xs font-bold cursor-pointer flex items-center gap-1"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>القدرات الكاملة</span>
            </button>
          </div>
        </div>

        {/* Concise FAQ Accordion */}
        <div className="rounded-2xl bg-[#060b18] border border-white/10 p-5 space-y-2">
          <h3 className="text-sm font-black text-cyan-300 mb-3">الأسئلة الشائعة</h3>
          {PRICING_FAQS.map((item, idx) => {
            const isOpenFaq = openFaqIdx === idx;
            return (
              <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpenFaq ? null : idx)}
                  className="w-full px-4 py-3 flex items-center justify-between text-right text-xs sm:text-sm font-bold text-white cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-cyan-400 transition-transform ${isOpenFaq ? 'rotate-180' : ''}`} />
                </button>
                {isOpenFaq && (
                  <div className="px-4 pb-3 text-xs text-white/75 leading-relaxed border-t border-white/5 pt-2">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Refund, Cancellation & Compliance Policy */}
        <div className="rounded-2xl bg-[#060b18] border border-white/10 p-5 space-y-2 text-xs text-white/75 leading-relaxed">
          <h3 className="text-sm font-black text-emerald-300">سياسة الإلغاء والاسترداد ووسائل الدفع (T2OS Compliance)</h3>
          <p>
            • <b className="text-white">التجربة المجانية:</b> تبدأ بـ 7 أيام مجانية بالكامل قبل أي خصم مالي أو مطالبة ببطاقة بنكية.
          </p>
          <p>
            • <b className="text-white">الاسترداد والإلغاء:</b> يمكنك إلغاء الاشتراك في أي وقت. يحق للعميل استرداد قيمة الاشتراك بالكامل خلال 7 أيام من الدفع في حال عدم استخدام الخدمة أو عدم تفعيل الحصة التشغيلية (تُستثنى مبالغ الإعلانات المنصرفة فعلياً لدى Meta/TikTok).
          </p>
          <p>
            • <b className="text-white">وسائل الدفع المعتمدة:</b> البطاقات البنكية (Visa / MasterCard / Meeza عبر Paymob) + التحويل اللحظي عبر إنستاباي (InstaPay) والمحافظ الإلكترونية المصرية (فودافون / أورانج / إي آند / وي كاش).
          </p>
          <p className="text-white/60 pt-1">
            الدعم والفوترة الرسمية: <span dir="ltr">support@t2os.app</span> — منظومة تيتو ديجيتال (T2 Digital OS).
          </p>
        </div>
      </div>
    </div>
  );
};

export default Pricing;