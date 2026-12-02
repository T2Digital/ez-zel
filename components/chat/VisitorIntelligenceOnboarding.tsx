import React, { useState, useEffect } from 'react';
import { 
  Sparkles, Building2, Rocket, Globe, Smartphone, ArrowRight, 
  CheckCircle, RefreshCw, Share2, Bot, ExternalLink, Search
} from 'lucide-react';
import { playShadowVoice } from '../../services/speechService';
import { BrandChannelsConnectPanel } from '../jarvis/BrandChannelsConnectPanel';

interface VisitorIntelligenceOnboardingProps {
  onComplete?: (brandData: any) => void;
  onSwitchToAdmin?: () => void;
  isMasterAdmin?: boolean;
  initialBusinessName?: string;
  initialIndustry?: string;
  initialPhone?: string;
  initialHasExistingBusiness?: boolean | null;
}

export const VisitorIntelligenceOnboarding: React.FC<VisitorIntelligenceOnboardingProps> = ({
  onComplete,
  onSwitchToAdmin,
  isMasterAdmin = false,
  initialBusinessName = '',
  initialIndustry = '',
  initialPhone = '',
  initialHasExistingBusiness = null
}) => {
  const [step, setStep] = useState<number>(() => (
    initialHasExistingBusiness === true || Boolean(initialBusinessName?.trim() && initialPhone?.trim())
      ? 4
      : initialHasExistingBusiness === false
        ? 2
        : 1
  ));
  const [hasExistingBusiness, setHasExistingBusiness] = useState<boolean | null>(() => (
    initialHasExistingBusiness !== null
      ? initialHasExistingBusiness
      : (initialBusinessName?.trim() ? true : null)
  ));

  // Form & AI Generation State
  const [industry, setIndustry] = useState(initialIndustry);
  const [brandName, setBrandName] = useState(initialBusinessName);
  const [salesChannel, setSalesChannel] = useState('');
  const [phone, setPhone] = useState(initialPhone);

  useEffect(() => {
    if (initialBusinessName && initialBusinessName.trim()) {
      setBrandName(initialBusinessName.trim());
    }
    if (initialIndustry && initialIndustry.trim()) {
      setIndustry(initialIndustry.trim());
    }
    if (initialPhone && initialPhone.trim()) {
      setPhone(initialPhone.trim());
      setPhoneError('');
    }
    if (initialHasExistingBusiness === true) {
      setHasExistingBusiness(true);
      setStep(prev => (prev === 3 ? 3 : 4));
    } else if (initialHasExistingBusiness === false) {
      setHasExistingBusiness(false);
      setStep(prev => (prev === 1 ? 2 : prev));
    } else if (initialBusinessName?.trim() || initialPhone?.trim()) {
      setHasExistingBusiness(prev => (prev === null ? true : prev));
      setStep(prev => (prev === 1 ? 4 : prev));
    }
  }, [initialBusinessName, initialIndustry, initialHasExistingBusiness, initialPhone]);
  const [phoneError, setPhoneError] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [suggestedNames, setSuggestedNames] = useState<string[]>([]);
  const [suggestedSlogans, setSuggestedSlogans] = useState<string[]>([]);
  const [selectedSlogan, setSelectedSlogan] = useState<string>('');
  const [suggestedLogoUrl, setSuggestedLogoUrl] = useState<string>('');
  const [businessPillar, setBusinessPillar] = useState<'products_erp' | 'services_booking' | 'personal_brand'>('products_erp');
  const [seoKeywords, setSeoKeywords] = useState<string>('');
  const [appTemplate, setAppTemplate] = useState<'auto' | 'products_erp' | 'services_booking'>('products_erp');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const PILLAR_INDUSTRIES: Record<'products_erp' | 'services_booking' | 'personal_brand', string[]> = {
    products_erp: [
      'عطور ومستحضرات تجميل',
      'أزياء وملابس',
      'قطع غيار سيارات',
      'إلكترونيات وموبايلات',
      'أثاث وديكور',
      'أغذية ومطاعم'
    ],
    services_booking: [
      'عيادات وطب أسنان',
      'تنظيف وتعقيم',
      'عقارات ومقاولات',
      'تأجير سيارات',
      'تسويق وميديا وإنتاج',
      'صيانة ومراكز خدمة'
    ],
    personal_brand: [
      'صانع محتوى / يوتيوبر',
      'مدرب / كوتش / استشاري',
      'وكالة ميديا وإعلام',
      'طبيب / خبير متحدث',
      'مصمم / فريلانسر'
    ]
  };
  const [referralCode] = useState(() => 'VIP_' + Math.floor(1000 + Math.random() * 9000));

  // Real Provisioned Output & Live Connection Windows
  const [generatedBrand, setGeneratedBrand] = useState<any>(null);
  const [generatedAppUrl, setGeneratedAppUrl] = useState('');
  const [clientPortalUrl, setClientPortalUrl] = useState('');
  const [portalToken, setPortalToken] = useState('');
  const [ssoStoreAdminUrl, setSsoStoreAdminUrl] = useState('');
  const [ownerCredentials, setOwnerCredentials] = useState<{ email: string; password: string; pin?: string } | null>(null);
  const [weekPlan, setWeekPlan] = useState<any[]>([]);

  // Existing Business Assets & Omni-Channel Social State
  const [hasExistingLogo, setHasExistingLogo] = useState(false);
  const [hasExistingWebsite, setHasExistingWebsite] = useState(false);
  const [hasExistingSocial, setHasExistingSocial] = useState(false);
  const [existingAppChoice, setExistingAppChoice] = useState<'auto' | 'products_erp' | 'services_booking' | 'existing_site'>('products_erp');
  const [optionalFlagshipUrl, setOptionalFlagshipUrl] = useState('');
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSuggestedLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSuggestExistingIdentity = async () => {
    const target = brandName.trim() || industry || 'نشاط تجاري';
    setIsGenerating(true);
    try {
      const res = await fetch('/api/branding/forge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: target,
          category: industry || target,
          phone: phone.trim(),
          isNewBusiness: false
        })
      });
      const data = await res.json();
      const kit = data?.kit;
      if (kit?.slogan && !selectedSlogan) setSelectedSlogan(kit.slogan);
      if (kit?.logoUrl) setSuggestedLogoUrl(kit.logoUrl);
      playShadowVoice(`جهزتلك شعار مبدئي وسلوجان احترافي لـ ${target}!`, 'male');
    } catch {}
    setIsGenerating(false);
  };

  // Persist visitor journey across page reloads (Zero-Dead-End Resilience)
  useEffect(() => {
    if (generatedBrand && generatedAppUrl) {
      try {
        localStorage.setItem(
          'ezzel_visitor_journey_v1',
          JSON.stringify({
            brandName: generatedBrand.name || brandName,
            industry,
            businessPillar,
            seoKeywords,
            phone,
            generatedBrand,
            generatedAppUrl,
            optionalFlagshipUrl,
            clientPortalUrl,
            portalToken,
            ownerCredentials,
            ssoStoreAdminUrl,
            socialLinks,
            hasExistingBusiness,
            savedAt: Date.now()
          })
        );
      } catch {}
    }
  }, [generatedBrand, generatedAppUrl, optionalFlagshipUrl, clientPortalUrl, portalToken, ownerCredentials, ssoStoreAdminUrl, socialLinks, brandName, industry, businessPillar, seoKeywords, phone, hasExistingBusiness]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ezzel_visitor_journey_v1');
      if (!raw || generatedBrand) return;
      const saved = JSON.parse(raw);
      if (saved?.generatedBrand && saved?.generatedAppUrl && Date.now() - (saved.savedAt || 0) < 7 * 86400000) {
        setGeneratedBrand(saved.generatedBrand);
        setGeneratedAppUrl(saved.generatedAppUrl);
        if (saved.optionalFlagshipUrl) setOptionalFlagshipUrl(saved.optionalFlagshipUrl);
        if (saved.clientPortalUrl) setClientPortalUrl(saved.clientPortalUrl);
        if (saved.portalToken) setPortalToken(saved.portalToken);
        if (saved.ownerCredentials) setOwnerCredentials(saved.ownerCredentials);
        if (saved.ssoStoreAdminUrl) setSsoStoreAdminUrl(saved.ssoStoreAdminUrl);
        if (saved.socialLinks) setSocialLinks(saved.socialLinks);
        if (saved.brandName) setBrandName(saved.brandName);
        if (saved.industry) setIndustry(saved.industry);
        if (saved.businessPillar) setBusinessPillar(saved.businessPillar);
        if (saved.seoKeywords) setSeoKeywords(saved.seoKeywords);
        if (saved.phone) setPhone(saved.phone);
        setStep(3);
      }
    } catch {}
  }, []);

  // Step 1: Initial Question (Zero-to-One vs Existing)
  const handleSelectBusinessStatus = (hasBusiness: boolean) => {
    setHasExistingBusiness(hasBusiness);
    if (!hasBusiness) {
      setStep(2);
      playShadowVoice("على بركة الله! سيب القيادة ليا وركز إنت في البيزنس. قولي يا غالي، إيه المجال أو النشاط اللي بتفكر فيه؟", 'male');
    } else {
      setStep(4);
      playShadowVoice("نورتنا يا فندم! حددلي إيه اللي موجود عندك بالفعل (لوجو، موقع، صفحات سوشيال) وإيه اللي تحب نجهزهولك، وهنربط كل منصاتك في ثواني!", 'male');
    }
  };

  // Scratch Path: Live AI Name, Slogan & Logo Generation via /api/branding/forge
  const handleGenerateNames = async (chosenIndustry: string) => {
    setIndustry(chosenIndustry);
    setIsGenerating(true);
    setSuggestedSlogans([]);
    setSuggestedLogoUrl('');

    const namesMap: Record<string, string[]> = {
      'تأجير سيارات': ['إليت ليموزين VIP', 'أورينت كارز مصر', 'رويال درايف للسيارات'],
      'عيادات وطب أسنان': ['عيادات بريمير دينتال', 'كريستال كير التخصصية', 'دايموند سمايل'],
      'خدمات ونظافة': ['برو كلين للخدمات المتكاملة', 'ماستر كير مصر', 'سوبر شاين للتعقيم'],
      'عقارات ومقاولات': ['برايم جيتس للتطوير', 'سكاي هوم العقارية', 'رواد المعمار'],
      'متاجر وأزياء': ['ستايل هاب مصر', 'تريند زون فاشون', 'أوربان كوليكشن']
    };

    try {
      const res = await fetch('/api/branding/forge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: brandName.trim() || chosenIndustry,
          category: chosenIndustry,
          phone: phone.trim(),
          isNewBusiness: true
        })
      });
      const data = await res.json();
      const kit = data?.kit;
      const aiNames: string[] = Array.isArray(kit?.suggestedNames)
        ? kit.suggestedNames
            .map((item: any) => (typeof item === 'string' ? item : item?.arabic || item?.english || ''))
            .filter(Boolean)
            .slice(0, 3)
        : [];
      const pool = aiNames.length > 0 ? aiNames : (namesMap[chosenIndustry] || ['رويال جروب', 'أفق الرقمية', 'إليت سوليوشنز']);
      const slogans: string[] = Array.isArray(kit?.suggestedSlogans)
        ? kit.suggestedSlogans.filter(Boolean).slice(0, 3)
        : (kit?.slogan ? [kit.slogan] : []);

      setSuggestedNames(pool);
      setBrandName(pool[0]);
      setSuggestedSlogans(slogans);
      if (slogans[0]) setSelectedSlogan(slogans[0]);
      if (kit?.logoUrl) setSuggestedLogoUrl(kit.logoUrl);
      playShadowVoice(`اقترحت عليك 3 أسماء و3 سلوجان بالذكاء الاصطناعي لمجال ${chosenIndustry} مع شعار مبدئي. اختار الأنسب ليك عشان نولد التطبيق فوراً!`, 'male');
    } catch {
      const pool = namesMap[chosenIndustry] || ['رويال جروب', 'أفق الرقمية', 'إليت سوليوشنز'];
      setSuggestedNames(pool);
      setBrandName(pool[0]);
      playShadowVoice(`اقترحت عليك 3 أسماء ليهم هيبة في السوق لمجال ${chosenIndustry}. اختار الأنسب ليك عشان نولد الهوية والتطبيق فوراً!`, 'male');
    } finally {
      setIsGenerating(false);
    }
  };

  // Real Provisioning via /api/jarvis/execute-action (PROVISION_VISITOR_TRIAL)
  const handleProvisionVisitorBrand = async (customChannel?: string) => {
    if (customChannel) setSalesChannel(customChannel);
    const targetName = brandName.trim() || 'براند النخبة الرقمي';
    const targetIndustry = industry.trim() || customChannel || PILLAR_INDUSTRIES[businessPillar][0] || 'خدمات وتجارة';
    const normalizedPhone = phone.replace(/\D/g, '');
    if (normalizedPhone.length < 10) {
      setPhoneError('من فضلك أدخل رقم موبايل / واتساب صحيح (10 أرقام على الأقل)');
      return;
    }
    setPhoneError('');

    setIsGenerating(true);
    try {
      const defaultPillarTemplate: 'products_erp' | 'services_booking' =
        businessPillar === 'products_erp' ? 'products_erp' : 'services_booking';
      const effectiveTemplate = hasExistingBusiness
        ? (existingAppChoice === 'existing_site' || existingAppChoice === 'auto' ? defaultPillarTemplate : existingAppChoice)
        : (appTemplate === 'auto' ? defaultPillarTemplate : appTemplate);
      const effectiveAppMode = hasExistingBusiness
        ? (existingAppChoice === 'existing_site' && websiteUrl.trim() ? 'existing_site' : effectiveTemplate)
        : effectiveTemplate;

      const res = await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'PROVISION_VISITOR_TRIAL',
          data: {
            businessName: targetName,
            industry: targetIndustry,
            businessModel: businessPillar,
            seoKeywords: seoKeywords.trim() || undefined,
            phone: phone.trim(),
            websiteUrl,
            slogan: selectedSlogan || undefined,
            logoUrl: suggestedLogoUrl || undefined,
            appTemplate: effectiveTemplate,
            appMode: effectiveAppMode,
            hasExistingBusiness: Boolean(hasExistingBusiness),
            existingAssets: hasExistingBusiness
              ? { hasLogo: hasExistingLogo, hasWebsite: hasExistingWebsite, hasSocialPages: hasExistingSocial }
              : undefined,
            socialLinks
          }
        })
      });
      const data = await res.json();
      if (data.success && data.brand) {
        setGeneratedBrand(data.brand);
        const fallbackAppUrl = `${window.location.origin}/app/${data.brand.slug || data.brand.id}`;
        setGeneratedAppUrl(data.flagshipUrl || fallbackAppUrl);
        if (data.optionalFlagshipUrl) setOptionalFlagshipUrl(data.optionalFlagshipUrl);
        if (data.clientPortalUrl) {
          setClientPortalUrl(data.clientPortalUrl);
          try {
            const parsedTok = data.portalToken || new URL(data.clientPortalUrl, window.location.origin).searchParams.get('token') || '';
            if (parsedTok) setPortalToken(parsedTok);
          } catch {}
        } else if (data.portalToken) {
          setPortalToken(data.portalToken);
        }
        if (data.ssoStoreAdminUrl) setSsoStoreAdminUrl(data.ssoStoreAdminUrl);
        if (data.ownerCredentials) setOwnerCredentials(data.ownerCredentials);
        if (Array.isArray(data.brand.weekContentPlan)) {
          setWeekPlan(data.brand.weekContentPlan);
        }
      }
    } catch (e) {
      console.error('Provision error:', e);
    } finally {
      setIsGenerating(false);
      setStep(3);
      playShadowVoice(`ألف مبروك يا فندم! تم بناء وتجهيز تطبيق ${targetName} بدقة لمجال ${targetIndustry} وتفعيل خطة التجربة المجانية. تقدر الآن تربط منصاتك رسمياً وتدخل لوحة التحكم!`, 'male');
    }
  };

  return (
    <div className="w-full max-w-xl bg-[#04081c]/95 border-2 border-emerald-500/40 rounded-3xl p-4 md:p-5 shadow-[0_0_50px_rgba(16,185,129,0.25)] flex flex-col gap-3.5 text-right animate-in fade-in backdrop-blur-md font-['Cairo']">
      
      {/* Top Header Badge */}
      <div className="flex items-center justify-between pb-2.5 border-b border-emerald-500/20">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-black font-black">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs md:text-sm font-black text-white flex items-center gap-1.5">
              محرك تأسيس وتطوير الأعمال الذكي (جديد أو قائم)
              <span className="text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono">
                OMNI-CHANNEL
              </span>
            </h3>
            <p className="text-[10px] text-white/50">بناء أو ربط تطبيقك وهويتك + ربط واتساب وكل منصات السوشيال + 7 أيام مجاناً</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {step === 3 && generatedBrand && (
            <button
              type="button"
              onClick={() => {
                try { localStorage.removeItem('ezzel_visitor_journey_v1'); } catch {}
                setGeneratedBrand(null);
                setGeneratedAppUrl('');
                setClientPortalUrl('');
                setSsoStoreAdminUrl('');
                setStep(1);
              }}
              className="text-[10px] text-white/60 hover:text-white bg-white/5 px-2 py-1 rounded-lg border border-white/10"
            >
              + براند آخر
            </button>
          )}
        </div>
      </div>

      {/* 4-Stage Visual Journey Stepper */}
      <div className="grid grid-cols-4 gap-1 text-[8px] sm:text-[9px] font-bold">
        {[
          { n: 1, label: '1. البداية', active: step === 1, done: step > 1 },
          { n: 2, label: '2. الهوية', active: step === 2 || step === 4, done: step === 3 },
          { n: 3, label: '3. التطبيق', active: step === 3, done: false },
          { n: 4, label: '4. التجربة', active: false, done: false }
        ].map((st) => (
          <div
            key={st.n}
            className={`px-1 sm:px-2 py-1 rounded-lg text-center border transition whitespace-nowrap truncate ${
              st.active
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : st.done
                  ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                  : 'bg-white/5 border-white/10 text-white/40'
            }`}
          >
            {st.done ? '✓ ' : ''}{st.label}
          </div>
        ))}
      </div>

      {/* STAGE 1: HAS BUSINESS OR ZERO-TO-ONE? */}
      {step === 1 && (
        <div className="space-y-3.5 py-1 animate-in zoom-in-95">
          <div className="p-3 rounded-2xl bg-black/50 border border-cyan-500/30 text-center space-y-1">
            <span className="text-xs text-cyan-300 font-bold">🗣️ جارفيس يرحب بك بالصوت البشري:</span>
            <p className="text-xs md:text-sm font-bold text-white leading-relaxed">
              "أهلاً بيك في منظومة النمو الشامل للأعمال! قولي يا غالي، عندك نشاط تجاري شغال حالياً وعاوز تضاعف مبيعاته، ولا بتأسس فكرة جديدة من الصفر؟"
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              onClick={() => handleSelectBusinessStatus(false)}
              className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-950/40 to-[#020d1a] border-2 border-emerald-500/40 hover:border-emerald-400 transition-all flex flex-col items-center text-center gap-1.5 group shadow-lg"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition">
                <Rocket className="w-5 h-5" />
              </div>
              <div className="text-xs font-black text-white">🚀 فكرة جديدة من الصفر (0→1)</div>
              <p className="text-[10px] text-white/60">ابتكار الاسم والهوية + بناء وتوليد متجر + ربط واتساب وميتا + أسبوع مجاناً</p>
            </button>

            <button
              onClick={() => handleSelectBusinessStatus(true)}
              className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-[#020d1a] border-2 border-cyan-500/40 hover:border-cyan-400 transition-all flex flex-col items-center text-center gap-1.5 group shadow-lg"
            >
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="text-xs font-black text-white">🏢 عندي نشاط وبيزنس قائم</div>
              <p className="text-[10px] text-white/60">بناء وتوليد تطبيق لنشاطك + ربط رقم واتساب وصفحة فيسبوك + تجربة 7 أيام مجاناً</p>
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2: FROM SCRATCH -> PILLAR + INDUSTRY + NAME + SEO */}
      {step === 2 && (
        <div className="space-y-3 py-1 animate-in zoom-in-95">
          <div className="space-y-1.5">
            <div className="text-[11px] font-black text-emerald-300">1️⃣ حدد نوع النشاط الأساسي أولاً:</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {[
                { id: 'products_erp', label: '🛒 منتجات ومتجر إلكتروني', tpl: 'products_erp' as const },
                { id: 'services_booking', label: '📅 خدمات وحجوزات ومواعيد', tpl: 'services_booking' as const },
                { id: 'personal_brand', label: '🌟 براند شخصي / منشئ محتوى', tpl: 'services_booking' as const },
              ].map((pil) => (
                <button
                  key={pil.id}
                  type="button"
                  onClick={() => {
                    setBusinessPillar(pil.id as any);
                    setAppTemplate(pil.tpl);
                    setIndustry('');
                    setSeoKeywords('');
                    setSuggestedNames([]);
                  }}
                  className={`p-2 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
                    businessPillar === pil.id
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {pil.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-black/40 border border-emerald-500/30 text-xs text-emerald-300 font-bold">
            2️⃣ اختر المجال بدقة عشان جارفيس يبني المنتجات/الخدمات وكلمات الـ SEO الصحيحة:
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PILLAR_INDUSTRIES[businessPillar].map(cat => (
              <button
                key={cat}
                onClick={() => handleGenerateNames(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  industry === cat 
                    ? 'bg-emerald-500 text-black shadow-md' 
                    : 'bg-white/5 border border-white/10 text-white/70 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-white/70 mb-1">المجال الدقيق (أو اكتبه يدوياً):</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="مثال: إنتاج ريلز وإعلانات / عطور عود / عيادة تجميل..."
                className="w-full bg-[#141b2d] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-cyan-300 mb-1 flex items-center gap-1">
                <Search className="w-3 h-3" /> كلمات مفتاحية للـ SEO والمنتجات:
              </label>
              <input
                type="text"
                value={seoKeywords}
                onChange={(e) => setSeoKeywords(e.target.value)}
                placeholder="مثال: إدارة حسابات، تصوير إعلانات، مونتاج..."
                className="w-full bg-[#141b2d] border border-cyan-500/30 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          {isGenerating ? (
            <div className="p-5 text-center text-cyan-400 text-xs font-bold animate-pulse space-y-2">
              <RefreshCw className="w-5 h-5 mx-auto animate-spin" />
              <p>جاري بناء الهوية وبناء وتوليد التطبيق وتقويم المحتوى...</p>
            </div>
          ) : (suggestedNames.length > 0 || Boolean(brandName.trim())) && (
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {suggestedNames.map(name => (
                  <button
                    key={name}
                    onClick={() => setBrandName(name)}
                    className={`p-2 rounded-xl text-xs font-black border transition ${
                      brandName === name 
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300' 
                        : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>

              {suggestedSlogans.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-cyan-300">✨ اختر السلوجان (الشعار اللفظي):</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    {suggestedSlogans.map(slogan => (
                      <button
                        key={slogan}
                        onClick={() => setSelectedSlogan(slogan)}
                        className={`p-1.5 rounded-lg text-[10px] font-bold border transition text-right ${
                          selectedSlogan === slogan
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                        }`}
                      >
                        {slogan}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {suggestedLogoUrl && (
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-black/40 border border-white/10">
                  <img src={suggestedLogoUrl} alt="AI Logo" className="w-10 h-10 rounded-lg object-cover border border-white/20" />
                  <span className="text-[10px] text-emerald-300 font-bold">🎨 تم توليد شعار مبدئي بالذكاء الاصطناعي لهوية البراند</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-white/70 mb-1">اسم البراند المعتمد:</label>
                  <input 
                    type="text" 
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="w-full bg-[#141b2d] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-white/70 mb-1">رقم واتساب لاستقبال الحجوزات:</label>
                  <input 
                    type="tel" 
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value); if (phoneError) setPhoneError(''); }}
                    placeholder="010xxxxxxxx"
                    className={`w-full bg-[#141b2d] border ${phoneError ? 'border-rose-500' : 'border-white/10'} rounded-xl px-3 py-1.5 text-xs text-white font-mono`}
                    dir="ltr"
                  />
                  {phoneError && <p className="text-[10px] text-rose-400 mt-1 font-bold">{phoneError}</p>}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'auto', label: '⚡ اختيار تلقائي حسب النشاط' },
                  { id: 'products_erp', label: '🛒 قالب متجر + ERP/POS' },
                  { id: 'services_booking', label: '📅 قالب خدمات + تقويم حجوزات' }
                ].map((tpl: any) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setAppTemplate(tpl.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                      appTemplate === tpl.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => handleProvisionVisitorBrand()}
                className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 text-black font-black text-xs shadow-lg transition flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 fill-current" />
                توليد التطبيق المطور وفتح نوافذ ربط واتساب وميتا فوراً ⚡
              </button>
            </div>
          )}
        </div>
      )}

      {/* STAGE 4: EXISTING BUSINESS INPUT (ALL POSSIBILITIES: LOGO / SITE / SOCIAL / APP) */}
      {step === 4 && (
        <div className="space-y-2.5 py-1 animate-in zoom-in-95">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-white/80 mb-1">اسم البراند أو الشركة الحالية:</label>
              <input 
                type="text" 
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="مثال: عيادة دكتور حسام، معرض البركة"
                className="w-full bg-[#141b2d] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-white/80 mb-1">رقم الواتساب للربط الفوري:</label>
              <input 
                type="tel" 
                value={phone}
                onChange={(e) => { setPhone(e.target.value); if (phoneError) setPhoneError(''); }}
                placeholder="010xxxxxxxx"
                className={`w-full bg-[#141b2d] border ${phoneError ? 'border-rose-500' : 'border-white/10'} rounded-xl px-3 py-1.5 text-xs text-white font-mono`}
                dir="ltr"
              />
              {phoneError && <p className="text-[10px] text-rose-400 mt-1 font-bold">{phoneError}</p>}
            </div>
          </div>

          {/* What assets does the existing business already have? */}
          <div className="p-2.5 rounded-2xl bg-black/40 border border-cyan-500/25 space-y-2">
            <div className="text-[10px] font-black text-cyan-300">✅ حدد إيه اللي موجود عندك حالياً (والباقي الظل هيجهزهولك تلقائياً):</div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setHasExistingLogo(v => !v)}
                className={`p-2 rounded-xl text-[10px] font-bold border transition ${
                  hasExistingLogo ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-white/60'
                }`}
              >
                {hasExistingLogo ? '✓ ' : ''}🎨 عندي لوجو جاهز
              </button>
              <button
                type="button"
                onClick={() => setHasExistingWebsite(v => !v)}
                className={`p-2 rounded-xl text-[10px] font-bold border transition ${
                  hasExistingWebsite ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-white/60'
                }`}
              >
                {hasExistingWebsite ? '✓ ' : ''}🌐 عندي موقع/متجر
              </button>
              <button
                type="button"
                onClick={() => setHasExistingSocial(v => !v)}
                className={`p-2 rounded-xl text-[10px] font-bold border transition ${
                  hasExistingSocial ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-white/60'
                }`}
              >
                {hasExistingSocial ? '✓ ' : ''}📱 عندي صفحات سوشيال
              </button>
            </div>
          </div>

          {/* Existing Logo / Slogan OR AI Suggestion */}
          <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-2">
            {hasExistingLogo ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] font-bold text-white/80">ارفع صورة اللوجو أو الصق رابطه + السلوجان:</label>
                  <label className="cursor-pointer px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-bold text-cyan-200">
                    📁 رفع لوجو
                    <input type="file" accept="image/*" onChange={handleLogoFileUpload} className="hidden" />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={suggestedLogoUrl.startsWith('data:') ? 'تم رفع صورة اللوجو بنجاح ✓' : suggestedLogoUrl}
                    onChange={(e) => setSuggestedLogoUrl(e.target.value)}
                    placeholder="رابط اللوجو (https://...)"
                    className="w-full bg-[#141b2d] border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-white font-mono"
                    dir="ltr"
                  />
                  <input
                    type="text"
                    value={selectedSlogan}
                    onChange={(e) => setSelectedSlogan(e.target.value)}
                    placeholder="السلوجان الحالي (اختياري)"
                    className="w-full bg-[#141b2d] border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-white"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-white/70">معندكش لوجو أو حابب شعار مطوّر؟</span>
                <button
                  type="button"
                  onClick={handleSuggestExistingIdentity}
                  disabled={isGenerating}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-black"
                >
                  {isGenerating ? 'جاري التوليد...' : '✨ اقترح لي لوجو وسلوجان بالذكاء الاصطناعي'}
                </button>
              </div>
            )}
            {suggestedLogoUrl && (
              <div className="flex items-center gap-2 pt-1">
                <img src={suggestedLogoUrl} alt="Logo" className="w-8 h-8 rounded-lg object-cover border border-white/20" />
                <span className="text-[10px] text-emerald-300 font-bold">تم اعتماد اللوجو {selectedSlogan ? `— "${selectedSlogan}"` : ''}</span>
              </div>
            )}
          </div>

          {/* Guided Business Model + Exact Industry + SEO Setup */}
          <div className="p-3 rounded-2xl bg-black/45 border border-cyan-500/30 space-y-2.5">
            <div className="text-[11px] font-black text-cyan-300">
              1️⃣ حدد نوع نشاطك والمجال بدقة (عشان نجهزلك المنتجات والخدمات والـ SEO الصح من أول لحظة):
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {[
                { id: 'products_erp', label: '🛒 منتج / متجر إلكتروني', tpl: 'products_erp' as const },
                { id: 'services_booking', label: '📅 خدمة / حجز ومواعيد', tpl: 'services_booking' as const },
                { id: 'personal_brand', label: '🌟 براند شخصي / منشئ محتوى', tpl: 'services_booking' as const },
              ].map((pil) => (
                <button
                  key={pil.id}
                  type="button"
                  onClick={() => {
                    setBusinessPillar(pil.id as any);
                    if (existingAppChoice !== 'existing_site') {
                      setExistingAppChoice(pil.tpl);
                    }
                    if (!PILLAR_INDUSTRIES[pil.id as keyof typeof PILLAR_INDUSTRIES].includes(industry)) {
                      setIndustry(PILLAR_INDUSTRIES[pil.id as keyof typeof PILLAR_INDUSTRIES][0]);
                    }
                  }}
                  className={`p-2 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
                    businessPillar === pil.id
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {pil.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PILLAR_INDUSTRIES[businessPillar].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setIndustry(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border transition cursor-pointer ${
                    industry === cat
                      ? 'bg-emerald-500 text-black border-emerald-300 font-black'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="أو اكتب تخصصك الدقيق (مثال: إنتاج فيديو وإعلانات، عطور، عيادة...)"
                className="w-full bg-[#141b2d] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={seoKeywords}
                onChange={(e) => setSeoKeywords(e.target.value)}
                placeholder="كلمات مفتاحية SEO لمتجرك وخدماتك (اختياري)..."
                className="w-full bg-[#141b2d] border border-cyan-500/30 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>

            {hasExistingWebsite && (
              <div className="space-y-1.5">
                <input 
                  type="url" 
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="رابط موقعك أو متجرك الحالي (https://...)"
                  className="w-full bg-[#141b2d] border border-cyan-500/30 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                  dir="ltr"
                />
                <label className="flex items-center gap-2 text-[10.5px] text-white/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={existingAppChoice === 'existing_site'}
                    onChange={(e) =>
                      setExistingAppChoice(
                        e.target.checked ? 'existing_site' : (businessPillar === 'products_erp' ? 'products_erp' : 'services_booking')
                      )
                    }
                  />
                  <span>ربط موقعي الحالي فقط بدون إنشاء متجر جديد على المنظومة</span>
                </label>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleProvisionVisitorBrand()}
            disabled={isGenerating}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-cyan-500 to-blue-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            <span>
              {isGenerating
                ? 'جاري تأسيس البراند والمنتجات والـ SEO...'
                : `🚀 بناء وتفعيل تطبيق وهوية ${brandName.trim() || 'براندك'} بدقة الآن`}
            </span>
          </button>
        </div>
      )}

      {/* STAGE 3: REAL LIVE EXECUTION HUB (STOREFRONT + WHATSAPP QR/CODE + META CONNECT + 7-DAY TRIAL) */}
      {step === 3 && (
        <div className="space-y-3 py-1 animate-in zoom-in-95">
          {/* 1. Provisioned Storefront Live Banner */}
          <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CheckCircle className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <h4 className="text-xs font-black text-white">تم بناء وتوليد وتفعيل تطبيق: {generatedBrand?.name || brandName}</h4>
                <p className="text-[10px] text-emerald-300 font-mono">{generatedAppUrl}</p>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 shrink-0">
              <a 
                href={generatedAppUrl || `/app/${generatedBrand?.slug || 'clean_master'}`}
                target="_blank" 
                rel="noreferrer" 
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center gap-1 shadow-md"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {existingAppChoice === 'existing_site' && hasExistingBusiness ? 'فتح موقعك المربوط' : 'فتح تطبيقك الحي'}
              </a>
              {(clientPortalUrl || generatedBrand?.slug) && (
                <a
                  href={clientPortalUrl || `/client/${generatedBrand?.slug || generatedBrand?.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 text-purple-100 border border-purple-400/50 text-[10px] font-black text-center flex items-center justify-center gap-1"
                >
                  <span>🎯 بوابة العميل الموحدة (المحتوى والوكيل)</span>
                </a>
              )}
              {ssoStoreAdminUrl && (
                <a
                  href={ssoStoreAdminUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/50 text-[10px] font-black text-center flex items-center justify-center gap-1"
                >
                  <span>🔐 دخول لوحة المتجر بضغطة واحدة (SSO)</span>
                </a>
              )}
              {optionalFlagshipUrl && optionalFlagshipUrl !== generatedAppUrl && (
                <a
                  href={optionalFlagshipUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 text-[10px] font-bold text-center"
                >
                  + تجربة نسخة التطبيق الذكي
                </a>
              )}
            </div>
          </div>

          {ownerCredentials && (
            <div className="p-2.5 rounded-2xl bg-amber-950/30 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="space-y-0.5">
                <div className="font-black text-amber-300">🔐 بيانات دخول لوحة الإدارة الخاصة بتطبيقك (PWA):</div>
                <div className="font-mono text-white/90" dir="ltr">
                  Email: <span className="text-cyan-300">{ownerCredentials.email}</span> • Pass: <span className="text-emerald-300">{ownerCredentials.password}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    navigator.clipboard?.writeText(`Email: ${ownerCredentials.email}\nPassword: ${ownerCredentials.password}`);
                  } catch {}
                  setCopiedCreds(true);
                  setTimeout(() => setCopiedCreds(false), 2500);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 font-bold cursor-pointer"
              >
                {copiedCreds ? '✓ تم النسخ' : 'نسخ البيانات'}
              </button>
            </div>
          )}

          {/* 2. Real Official Developer App OAuth & WhatsApp QR/Code (Zero Fake Simulation) */}
          <BrandChannelsConnectPanel
            brandKey={generatedBrand?.slug || generatedBrand?.id || brandName || 'clean_master'}
            brandName={generatedBrand?.name || brandName}
            portalToken={portalToken}
            defaultPhone={phone}
          />

          {/* 3. Activate 7-Day Free Trial as Executive Brand CEO */}
          <button
            onClick={() => onComplete?.(generatedBrand)}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-emerald-500 to-cyan-500 text-black font-black text-xs shadow-[0_0_25px_rgba(16,185,129,0.4)] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            تفعيل أسبوع التجربة المجانية والدخول لغرفة المدير التنفيذي لبراندك ➔
          </button>
        </div>
      )}

    </div>
  );
};
