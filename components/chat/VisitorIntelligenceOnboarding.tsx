import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Building2,
  Rocket,
  CheckCircle,
  RefreshCw,
  Bot,
  ExternalLink,
  Search,
  Car,
  UtensilsCrossed,
  Coffee,
  Stethoscope,
  Truck,
  ShoppingBag,
  Wrench,
  UserCheck,
  ChevronDown,
  ChevronUp,
  X,
  ShieldCheck,
  Copy,
  Check,
} from 'lucide-react';
import { playShadowVoice } from '../../services/speechService';
import { BrandChannelsConnectPanel } from '../jarvis/BrandChannelsConnectPanel';
import { getAdminAuthHeaders } from '../../services/adminIdentity';
import { shadowDB } from '../../services/dbService';
import { useAppStore } from '../../services/store';

export type BusinessPillarId = 'products_erp' | 'services_booking' | 'personal_brand';

export interface SpecializedEngineOption {
  id: string;
  pillar: BusinessPillarId;
  appTemplate: string;
  templateId: string;
  title: string;
  subtitle: string;
  defaultIndustry: string;
  engineBadge: string;
  accentClass: string;
  icon: React.FC<{ className?: string }>;
}

export const SPECIALIZED_ENGINES: SpecializedEngineOption[] = [
  {
    id: 'products_erp',
    pillar: 'products_erp',
    appTemplate: 'products_erp',
    templateId: 'products_erp',
    title: 'متجر تجارة إلكترونية ERP/POS',
    subtitle: 'سلة تسوق، مخزون، فواتير، كاشير، تتبع طلبات',
    defaultIndustry: 'تجارة إلكترونية ومتاجر',
    engineBadge: 'محرك متاجر متكامل',
    accentClass: 'from-cyan-500/20 to-blue-600/10 border-cyan-500/40 text-cyan-200',
    icon: ShoppingBag,
  },
  {
    id: 'restaurant',
    pillar: 'products_erp',
    appTemplate: 'restaurant',
    templateId: 'harb_restaurant',
    title: 'مطعم ومنيو طلبات + مطبخ KDS',
    subtitle: 'منيو رقمي، نادل ذكي AI، شاشة مطبخ وتوصيل',
    defaultIndustry: 'أغذية ومطاعم ومشويات',
    engineBadge: 'محرك مطاعم حقيقي',
    accentClass: 'from-amber-500/20 to-orange-600/10 border-amber-500/40 text-amber-200',
    icon: UtensilsCrossed,
  },
  {
    id: 'cafe',
    pillar: 'products_erp',
    appTemplate: 'cafe',
    templateId: 'sehraya_cafe',
    title: 'كافيه ومنيو QR + طاولات',
    subtitle: 'باركود طاولات، طلب فوري، كابتن وكاشير',
    defaultIndustry: 'كافيهات وقهوة مختصة',
    engineBadge: 'محرك كافيهات حقيقي',
    accentClass: 'from-yellow-500/20 to-amber-700/10 border-yellow-500/40 text-yellow-200',
    icon: Coffee,
  },
  {
    id: 'car_rental',
    pillar: 'services_booking',
    appTemplate: 'car_rental',
    templateId: 'master_key_car_rental',
    title: 'تأجير سيارات VIP وأسطول وعقود',
    subtitle: 'أسطول سيارات، عقود PDF، حاسبة إيجار، CRM',
    defaultIndustry: 'تأجير سيارات فارهة',
    engineBadge: 'محرك سيارات حقيقي',
    accentClass: 'from-sky-500/20 to-indigo-600/10 border-sky-500/40 text-sky-200',
    icon: Car,
  },
  {
    id: 'real_estate',
    pillar: 'services_booking',
    appTemplate: 'real_estate',
    templateId: 'nile_real_estate',
    title: 'عقارات ومعاينات ومستشار AI',
    subtitle: 'عرض وحدات، حاسبة أقساط، حجز معاينات',
    defaultIndustry: 'عقارات واستثمار عقاري',
    engineBadge: 'محرك عقارات حقيقي',
    accentClass: 'from-emerald-500/20 to-teal-600/10 border-emerald-500/40 text-emerald-200',
    icon: Building2,
  },
  {
    id: 'medical_clinic',
    pillar: 'services_booking',
    appTemplate: 'services_booking',
    templateId: 'medical_clinic',
    title: 'عيادات ومراكز طبية وحجوزات',
    subtitle: 'حجز كشوفات أونلاين، جدول أطباء، متابعة',
    defaultIndustry: 'عيادات وطب أسنان',
    engineBadge: 'محرك عيادات وحجز',
    accentClass: 'from-rose-500/20 to-pink-600/10 border-rose-500/40 text-rose-200',
    icon: Stethoscope,
  },
  {
    id: 'services_booking',
    pillar: 'services_booking',
    appTemplate: 'services_booking',
    templateId: 'clean_master',
    title: 'خدمات وصيانة وتعقيم ومراكز خدمة',
    subtitle: 'باقات خدمات، زيارات منزلية، مواعيد CRM',
    defaultIndustry: 'تنظيف وتعقيم وصيانة',
    engineBadge: 'محرك خدمات وحجوزات',
    accentClass: 'from-teal-500/20 to-cyan-600/10 border-teal-500/40 text-teal-200',
    icon: Wrench,
  },
  {
    id: 'shipping_logistics',
    pillar: 'services_booking',
    appTemplate: 'products_erp',
    templateId: 'shipping_logistics',
    title: 'شحن وتوصيل ولوجستيات (متجر وباقات)',
    subtitle: 'باقات شحن، تحصيل COD، طلبات وتجهيز',
    defaultIndustry: 'شركة شحن سريع ولوجستيات',
    engineBadge: 'محرك شحن وطلبات',
    accentClass: 'from-purple-500/20 to-indigo-600/10 border-purple-500/40 text-purple-200',
    icon: Truck,
  },
  {
    id: 'personal_brand',
    pillar: 'personal_brand',
    appTemplate: 'services_booking',
    templateId: 'personal_brand',
    title: 'براند شخصي / صانع محتوى / استشاري',
    subtitle: 'حجز جلسات + استوديو محتوى 8 منصات وريلز',
    defaultIndustry: 'صانع محتوى / براند شخصي',
    engineBadge: 'محرك براند شخصي وميديا',
    accentClass: 'from-fuchsia-500/20 to-purple-600/10 border-fuchsia-500/40 text-fuchsia-200',
    icon: UserCheck,
  },
];

const PAID_PLAN_OPTIONS = [
  { amount: 5000, label: 'النمو 5,000 ج' },
  { amount: 10000, label: 'البرو 10,000 ج' },
  { amount: 25000, label: 'VIP 25,000 ج' },
  { amount: 50000, label: 'السيادية 50,000 ج' },
];

const ENGINE_BY_CATEGORY_ALIAS: Record<string, string> = {
  ecommerce_store: 'products_erp',
  products_erp: 'products_erp',
  battah: 'products_erp',
  restaurant: 'restaurant',
  harb_restaurant: 'restaurant',
  cafe: 'cafe',
  sehraya_cafe: 'cafe',
  car_rental: 'car_rental',
  master_key_car_rental: 'car_rental',
  real_estate: 'real_estate',
  nile_real_estate: 'real_estate',
  medical_clinic: 'medical_clinic',
  clean_master: 'services_booking',
  services_booking: 'services_booking',
  shipping_logistics: 'shipping_logistics',
  personal_brand: 'personal_brand',
};

interface VisitorIntelligenceOnboardingProps {
  onComplete?: (brandData: any) => void;
  onBrandProvisioned?: (brandData: any) => void;
  onSwitchToAdmin?: () => void;
  isMasterAdmin?: boolean;
  initialBusinessName?: string;
  initialIndustry?: string;
  initialPhone?: string;
  initialHasExistingBusiness?: boolean | null;
  variant?: 'inline' | 'modal';
  onClose?: () => void;
  initialTemplateId?: string;
}

export const VisitorIntelligenceOnboarding: React.FC<VisitorIntelligenceOnboardingProps> = ({
  onComplete,
  onBrandProvisioned,
  isMasterAdmin = false,
  initialBusinessName = '',
  initialIndustry = '',
  initialPhone = '',
  initialHasExistingBusiness = null,
  variant = 'inline',
  onClose,
  initialTemplateId = '',
}) => {
  const storeUser = useAppStore((s) => s.user);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);
  const initialEngineKey = ENGINE_BY_CATEGORY_ALIAS[String(initialTemplateId || '').trim().toLowerCase()] || 'products_erp';
  const initialEngine = SPECIALIZED_ENGINES.find((e) => e.id === initialEngineKey) || SPECIALIZED_ENGINES[0];

  const [step, setStep] = useState<number>(() => {
    if (variant === 'modal') return 4;
    if (initialHasExistingBusiness === true || Boolean(initialBusinessName?.trim() && initialPhone?.trim())) return 4;
    if (initialHasExistingBusiness === false) return 2;
    return 1;
  });
  const [hasExistingBusiness, setHasExistingBusiness] = useState<boolean | null>(() => {
    if (variant === 'modal') return true;
    return initialHasExistingBusiness !== null
      ? initialHasExistingBusiness
      : initialBusinessName?.trim()
        ? true
        : null;
  });

  // Unified Engine + Form State
  const [businessPillar, setBusinessPillar] = useState<BusinessPillarId>(initialEngine.pillar);
  const [selectedEngineId, setSelectedEngineId] = useState<string>(initialEngine.id);
  const [appTemplate, setAppTemplate] = useState<string>(initialEngine.appTemplate);
  const [industry, setIndustry] = useState(initialIndustry || initialEngine.defaultIndustry);
  const [brandName, setBrandName] = useState(initialBusinessName);
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState(initialPhone);
  const [phoneError, setPhoneError] = useState('');
  const [provisionError, setProvisionError] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [suggestedNames, setSuggestedNames] = useState<string[]>([]);
  const [suggestedSlogans, setSuggestedSlogans] = useState<string[]>([]);
  const [selectedSlogan, setSelectedSlogan] = useState<string>('');
  const [suggestedLogoUrl, setSuggestedLogoUrl] = useState<string>('');
  const [seoKeywords, setSeoKeywords] = useState<string>('');
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showEmailAuth, setShowEmailAuth] = useState(false);
  const [emailAuthMode, setEmailAuthMode] = useState<'register' | 'login'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Admin-only Quick Activation controls (hidden cleanly from visitors/clients)
  const [activationMode, setActivationMode] = useState<'trial_7d' | 'paid_client'>('trial_7d');
  const [selectedPlanAmount, setSelectedPlanAmount] = useState<number>(5000);

  // Real Provisioned Output & Live Connection Windows
  const [generatedBrand, setGeneratedBrand] = useState<any>(null);
  const [generatedAppUrl, setGeneratedAppUrl] = useState('');
  const [clientPortalUrl, setClientPortalUrl] = useState('');
  const [portalToken, setPortalToken] = useState('');
  const [ssoStoreAdminUrl, setSsoStoreAdminUrl] = useState('');
  const [optionalFlagshipUrl, setOptionalFlagshipUrl] = useState('');
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});

  // Optional Existing Assets
  const [hasExistingLogo, setHasExistingLogo] = useState(false);
  const [hasExistingWebsite, setHasExistingWebsite] = useState(false);
  const [existingAppChoice, setExistingAppChoice] = useState<string>(initialEngine.appTemplate);

  const selectedEngine = SPECIALIZED_ENGINES.find((e) => e.id === selectedEngineId) || SPECIALIZED_ENGINES[0];

  const handleSelectPillar = (pillar: BusinessPillarId) => {
    setBusinessPillar(pillar);
    const firstInPillar = SPECIALIZED_ENGINES.find((e) => e.pillar === pillar);
    if (firstInPillar) {
      setSelectedEngineId(firstInPillar.id);
      setAppTemplate(firstInPillar.appTemplate);
      if (existingAppChoice !== 'existing_site') {
        setExistingAppChoice(firstInPillar.appTemplate);
      }
      setIndustry(firstInPillar.defaultIndustry);
    }
  };

  const handleSelectEngine = (eng: SpecializedEngineOption) => {
    setBusinessPillar(eng.pillar);
    setSelectedEngineId(eng.id);
    setAppTemplate(eng.appTemplate);
    if (existingAppChoice !== 'existing_site') {
      setExistingAppChoice(eng.appTemplate);
    }
    setIndustry(eng.defaultIndustry);
  };

  useEffect(() => {
    if (step === 3 || generatedBrand) return;
    if (initialBusinessName && initialBusinessName.trim() && !brandName.trim()) {
      setBrandName(initialBusinessName.trim());
    }
    if (initialIndustry && initialIndustry.trim()) {
      setIndustry(initialIndustry.trim());
    }
    if (initialPhone && initialPhone.trim() && !phone.trim()) {
      setPhone(initialPhone.trim());
      setPhoneError('');
    }
    if (initialTemplateId) {
      const mappedId = ENGINE_BY_CATEGORY_ALIAS[initialTemplateId.trim().toLowerCase()];
      const eng = SPECIALIZED_ENGINES.find((e) => e.id === mappedId);
      if (eng) {
        setBusinessPillar(eng.pillar);
        setSelectedEngineId(eng.id);
        setAppTemplate(eng.appTemplate);
        setExistingAppChoice(eng.appTemplate);
        if (!initialIndustry?.trim()) setIndustry(eng.defaultIndustry);
      }
    }
    if (variant !== 'modal') {
      if (initialHasExistingBusiness === true) {
        setHasExistingBusiness(true);
        setStep((prev) => (prev === 1 ? 4 : prev));
      } else if (initialHasExistingBusiness === false) {
        setHasExistingBusiness(false);
        setStep((prev) => (prev === 1 ? 2 : prev));
      } else if (initialBusinessName?.trim() || initialPhone?.trim()) {
        setHasExistingBusiness((prev) => (prev === null ? true : prev));
        setStep((prev) => (prev === 1 ? 4 : prev));
      }
    }
  }, [initialBusinessName, initialIndustry, initialHasExistingBusiness, initialPhone, initialTemplateId, variant, step, generatedBrand]);

  // Persist visitor journey across page reloads (inline mode only)
  useEffect(() => {
    if (variant === 'modal') return;
    if (generatedBrand && generatedAppUrl) {
      try {
        localStorage.setItem(
          'ezzel_visitor_journey_v1',
          JSON.stringify({
            brandName: generatedBrand.name || brandName,
            industry,
            businessPillar,
            selectedEngineId,
            seoKeywords,
            phone,
            generatedBrand,
            generatedAppUrl,
            optionalFlagshipUrl,
            clientPortalUrl,
            portalToken,
            ssoStoreAdminUrl,
            socialLinks,
            hasExistingBusiness,
            savedAt: Date.now(),
          })
        );
      } catch {}
    }
  }, [
    variant,
    generatedBrand,
    generatedAppUrl,
    optionalFlagshipUrl,
    clientPortalUrl,
    portalToken,
    ssoStoreAdminUrl,
    socialLinks,
    brandName,
    industry,
    businessPillar,
    selectedEngineId,
    seoKeywords,
    phone,
    hasExistingBusiness,
  ]);

  useEffect(() => {
    if (variant === 'modal') return;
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
        if (saved.ssoStoreAdminUrl) setSsoStoreAdminUrl(saved.ssoStoreAdminUrl);
        if (saved.socialLinks) setSocialLinks(saved.socialLinks);
        if (saved.brandName) setBrandName(saved.brandName);
        if (saved.industry) setIndustry(saved.industry);
        if (saved.businessPillar) setBusinessPillar(saved.businessPillar);
        if (saved.selectedEngineId) setSelectedEngineId(saved.selectedEngineId);
        if (saved.seoKeywords) setSeoKeywords(saved.seoKeywords);
        if (saved.phone) setPhone(saved.phone);
        setStep(3);
      }
    } catch {}
  }, [variant]);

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

  const handleSuggestIdentity = async (isNewIdea: boolean) => {
    const target = brandName.trim() || industry || selectedEngine.defaultIndustry || 'نشاط تجاري';
    setIsGenerating(true);
    try {
      const res = await fetch('/api/branding/forge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: target,
          category: industry || selectedEngine.defaultIndustry,
          phone: phone.trim(),
          isNewBusiness: isNewIdea,
        }),
      });
      const data = await res.json();
      const kit = data?.kit;
      if (isNewIdea) {
        const aiNames: string[] = Array.isArray(kit?.suggestedNames)
          ? kit.suggestedNames
              .map((item: any) => (typeof item === 'string' ? item : item?.arabic || item?.english || ''))
              .filter(Boolean)
              .slice(0, 3)
          : [];
        const pool = aiNames.length > 0 ? aiNames : ['رويال براند', 'أفق النخبة', 'بريمير جروب'];
        setSuggestedNames(pool);
        if (!brandName.trim()) setBrandName(pool[0]);
      }
      const slogans: string[] = Array.isArray(kit?.suggestedSlogans)
        ? kit.suggestedSlogans.filter(Boolean).slice(0, 3)
        : kit?.slogan
          ? [kit.slogan]
          : [];
      setSuggestedSlogans(slogans);
      if (slogans[0] && !selectedSlogan) setSelectedSlogan(slogans[0]);
      if (kit?.logoUrl) setSuggestedLogoUrl(kit.logoUrl);
      playShadowVoice(`جهزتلك اقتراحات الهوية والشعار لـ ${target}!`, 'male');
    } catch {
      if (isNewIdea) {
        const pool = ['رويال براند', 'أفق النخبة', 'بريمير جروب'];
        setSuggestedNames(pool);
        if (!brandName.trim()) setBrandName(pool[0]);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectBusinessStatus = (hasBusiness: boolean) => {
    setHasExistingBusiness(hasBusiness);
    setProvisionError('');
    if (!hasBusiness) {
      setStep(2);
      playShadowVoice('على بركة الله! اختر المجال والتطبيق المتخصص وسأبني لك الاسم والهوية والتطبيق الحي فوراً.', 'male');
    } else {
      setStep(4);
      playShadowVoice('أهلاً بك! حدد قطاع نشاطك واسم البراند والواتساب لنجهزلك تطبيقك المتخصص في لحظات.', 'male');
    }
  };

  // Unified Provisioning for Visitor, Client & Admin
  const handleProvisionBrand = async () => {
    const targetName = brandName.trim();
    const targetIndustry = (industry || selectedEngine.defaultIndustry || 'تجارة وخدمات').trim();
    const normalizedPhone = phone.replace(/\D/g, '');
    setProvisionError('');

    if (!targetName) {
      setProvisionError('يرجى إدخال اسم البراند أو النشاط قبل التشغيل.');
      return;
    }
    if (normalizedPhone.length < 10) {
      const msg = 'من فضلك أدخل رقم موبايل / واتساب صحيح (10 أرقام على الأقل)';
      setPhoneError(msg);
      setProvisionError(msg);
      return;
    }
    setPhoneError('');

    const effectiveTemplate =
      hasExistingBusiness && existingAppChoice === 'existing_site' && websiteUrl.trim()
        ? selectedEngine.appTemplate
        : selectedEngine.appTemplate || appTemplate;
    const effectiveAppMode =
      hasExistingBusiness && existingAppChoice === 'existing_site' && websiteUrl.trim()
        ? 'existing_site'
        : effectiveTemplate;

    const useAdminPaidRegistration = Boolean(isMasterAdmin && activationMode === 'paid_client');

    setIsGenerating(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 32000);

    try {
      let data: any = null;
      if (useAdminPaidRegistration) {
        const res = await fetch('/api/vault/register-brand', {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
          headers: await getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            name: targetName,
            businessName: targetName,
            clientName: clientName.trim() || targetName,
            category: targetIndustry,
            templateId: selectedEngine.templateId,
            appTemplate: effectiveTemplate,
            businessModel: businessPillar,
            seoKeywords: seoKeywords.trim() || undefined,
            phone: phone.trim(),
            whatsapp: phone.trim(),
            websiteUrl: websiteUrl.trim() || undefined,
            logoUrl: suggestedLogoUrl || undefined,
            slogan: selectedSlogan || undefined,
            planType: selectedPlanAmount,
            adBudgetRatio: 0.5,
          }),
        });
        data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || 'تعذر تفعيل اشتراك العميل الآن');
        }
      } else {
        const currentUser = useAppStore.getState().user;
        const authHdrs = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch('/api/jarvis/execute-action', {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
          headers: authHdrs,
          body: JSON.stringify({
            actionType: 'PROVISION_VISITOR_TRIAL',
            data: {
              businessName: targetName,
              clientName: clientName.trim() || currentUser?.name || undefined,
              industry: targetIndustry,
              businessModel: businessPillar,
              templateId: selectedEngine.templateId,
              appTemplate: effectiveTemplate,
              seoKeywords: seoKeywords.trim() || undefined,
              phone: phone.trim(),
              websiteUrl: websiteUrl.trim(),
              slogan: selectedSlogan || undefined,
              logoUrl: suggestedLogoUrl || undefined,
              appMode: effectiveAppMode,
              ownerEmail: currentUser?.email || undefined,
              ownerUid: currentUser?.uid || undefined,
              hasExistingBusiness: Boolean(hasExistingBusiness),
              existingAssets: hasExistingBusiness
                ? { hasLogo: hasExistingLogo, hasWebsite: hasExistingWebsite }
                : undefined,
              socialLinks,
            },
          }),
        });
        data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success || !data?.brand) {
          throw new Error(data?.error || data?.message || 'تعذر بناء التطبيق الآن، حاول مرة أخرى');
        }
      }

      const rawBrand = data.brand || data.tenant;
      const fallbackUrl = `${window.location.origin}/app/${encodeURIComponent(rawBrand?.slug || rawBrand?.id || 'app')}`;
      const candidateLiveUrl = String(data.flagshipUrl || data.storeUrl || data.appUrl || data.liveUrl || '').trim();
      let liveAppUrl = candidateLiveUrl || fallbackUrl;
      try {
        const parsedU = new URL(liveAppUrl, window.location.origin);
        if ((parsedU.pathname === '/' || parsedU.pathname === '') && !parsedU.search && (rawBrand?.slug || rawBrand?.id)) {
          liveAppUrl = fallbackUrl;
        }
      } catch {
        if (!/^https?:\/\//i.test(liveAppUrl) && !liveAppUrl.startsWith('/app/')) {
          liveAppUrl = fallbackUrl;
        }
      }

      const activeEmail = useAppStore.getState().user?.email;
      let extractedPortalToken = String(data.portalToken || '').trim();
      if (!extractedPortalToken && data.clientPortalUrl) {
        try {
          extractedPortalToken = new URL(data.clientPortalUrl, window.location.origin).searchParams.get('token') || '';
        } catch {}
      }
      const slugKey = String(rawBrand?.slug || rawBrand?.id || '').trim();
      if (extractedPortalToken && slugKey) {
        setPortalToken(extractedPortalToken);
        try { sessionStorage.setItem(`t2_portal_token_${slugKey}`, extractedPortalToken); } catch {}
      }

      const resolvedBrand = {
        ...rawBrand,
        ...(activeEmail && !rawBrand?.ownerEmail ? { ownerEmail: String(activeEmail).toLowerCase() } : {}),
        ...(extractedPortalToken ? { portalToken: extractedPortalToken } : {}),
        appUrl: liveAppUrl,
        storeUrl: liveAppUrl,
      };
      try {
        if (!isMasterAdmin) {
          localStorage.setItem('t2_active_trial_brand', JSON.stringify(resolvedBrand));
        }
      } catch {}

      setGeneratedBrand(resolvedBrand);
      setGeneratedAppUrl(liveAppUrl);
      if (data.optionalFlagshipUrl) setOptionalFlagshipUrl(data.optionalFlagshipUrl);
      if (data.clientPortalUrl) setClientPortalUrl(data.clientPortalUrl);
      if (data.ssoStoreAdminUrl) setSsoStoreAdminUrl(data.ssoStoreAdminUrl);

      // Immediately bind newly created brand to active account state without waiting for final close click
      onBrandProvisioned?.(resolvedBrand);

      setStep(3);
      playShadowVoice(
        `ألف مبروك! تم بناء وتجهيز تطبيق ${targetName} بنجاح بخصائص ${selectedEngine.title}. كل روابط التشغيل والربط جاهزة الآن.`,
        'male'
      );
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setProvisionError('استغرق التجهيز وقتاً أطول من المعتاد — اضغط مرة أخرى للمحاولة بأمان.');
      } else {
        setProvisionError(err?.message || 'تعذر إتمام البناء الآن، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  };

  const visibleEngines = SPECIALIZED_ENGINES.filter((eng) => eng.pillar === businessPillar);
  const isSetupView = step === 2 || step === 4;

  return (
    <div
      className={`w-full ${
        variant === 'modal' ? 'max-w-2xl' : 'max-w-xl'
      } bg-[#04081c]/95 border-2 border-emerald-500/40 rounded-3xl p-4 md:p-5 shadow-[0_0_50px_rgba(16,185,129,0.25)] flex flex-col gap-3.5 text-right animate-in fade-in backdrop-blur-md font-['Cairo']`}
      dir="rtl"
    >
      {/* Top Unified Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-emerald-500/20">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950 font-black shadow-lg">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs md:text-sm font-black text-white flex items-center gap-1.5 flex-wrap">
              مصنع بناء وتوليد التطبيقات الذكي
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                محركات تشغيل حية
              </span>
            </h3>
            <p className="text-[10px] text-white/55">
              تطبيق حقيقي مخصص لمجالك + ربط واتساب والسوشيال + استوديو المحتوى في مكان واحد
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {step === 3 && generatedBrand && (
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem('ezzel_visitor_journey_v1');
                } catch {}
                setGeneratedBrand(null);
                setGeneratedAppUrl('');
                setClientPortalUrl('');
                setSsoStoreAdminUrl('');
                setProvisionError('');
                setStep(variant === 'modal' ? 4 : 1);
              }}
              className="min-h-[36px] text-[10px] text-white/80 hover:text-white bg-white/5 px-2.5 py-1 rounded-lg border border-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              + براند آخر
            </button>
          )}
          {variant === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة المصنع"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/70 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 4-Stage Visual Journey Stepper */}
      <div className="grid grid-cols-4 gap-1 text-[9.5px] sm:text-[10px] font-bold">
        {[
          { n: 1, label: '1. البداية', active: step === 1, done: step > 1 },
          { n: 2, label: '2. القطاع', active: isSetupView, done: step === 3 },
          { n: 3, label: '3. التطبيق', active: step === 3, done: false },
          { n: 4, label: '4. القنوات', active: false, done: false },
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
            {st.done ? '✓ ' : ''}
            {st.label}
          </div>
        ))}
      </div>

      {/* Google Account Binding Bar (Ensures brand saves cleanly to user's Google account) */}
      {!isMasterAdmin && step !== 3 && (
        storeUser?.email ? (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-emerald-200 font-bold truncate">
              ✅ مرتبط بحسابك الآمن: <span className="font-mono" dir="ltr">{storeUser.email}</span>
            </span>
          </div>
        ) : (
          <div className="px-3 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/35 space-y-2.5 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-cyan-100 font-bold">
                🔐 سجّل بـ Google أو الإيميل لربط براندك بحسابك واسترجاعه من أي جهاز
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isGoogleSigningIn || authLoading}
                  onClick={async () => {
                    setIsGoogleSigningIn(true);
                    setProvisionError('');
                    let settled = false;
                    const focusRecovery = () => {
                      setTimeout(() => {
                        if (!settled) {
                          settled = true;
                          setIsGoogleSigningIn(false);
                        }
                      }, 1200);
                    };
                    window.addEventListener('focus', focusRecovery, { once: true });
                    try {
                      const u = await Promise.race([
                        shadowDB.loginWithGoogle(),
                        new Promise<null>((_, reject) => setTimeout(() => reject(new Error('GOOGLE_POPUP_TIMEOUT')), 12000)),
                      ]);
                      settled = true;
                      if ((u as any)?.email) useAppStore.setState({ user: u as any });
                    } catch (err: any) {
                      settled = true;
                      const code = String(err?.code || err?.message || '');
                      if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
                        setProvisionError('تم إغلاق نافذة Google — يمكنك إعادة المحاولة أو التسجيل بالإيميل أو المتابعة مباشرة.');
                      } else if (code.includes('GOOGLE_POPUP_TIMEOUT')) {
                        setProvisionError('انتهت مهلة نافذة Google — جرّب التسجيل بالإيميل بالأسفل أو أعد المحاولة.');
                      } else {
                        setProvisionError('تعذر تسجيل الدخول بـ Google حالياً — يمكنك التسجيل بالإيميل بالأسفل أو متابعة بناء متجرك.');
                      }
                    } finally {
                      settled = true;
                      window.removeEventListener('focus', focusRecovery);
                      setIsGoogleSigningIn(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white text-slate-950 font-black text-[10.5px] cursor-pointer hover:bg-cyan-50 transition disabled:opacity-60"
                >
                  {isGoogleSigningIn ? 'بانتظار Google...' : 'تسجيل بـ Google'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEmailAuth((v) => !v);
                    setProvisionError('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/35 border border-cyan-300/40 text-cyan-100 font-black text-[10.5px] cursor-pointer transition"
                >
                  {showEmailAuth ? 'إخفاء الإيميل' : 'أو التسجيل بالإيميل'}
                </button>
              </div>
            </div>

            {showEmailAuth && (
              <div className="pt-2 border-t border-cyan-400/20 space-y-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEmailAuthMode('register')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      emailAuthMode === 'register' ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-white/75'
                    }`}
                  >
                    حساب جديد بالإيميل
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailAuthMode('login')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      emailAuthMode === 'login' ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-white/75'
                    }`}
                  >
                    لدي حساب بالفعل
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {emailAuthMode === 'register' && (
                    <input
                      type="text"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="اسمك"
                      className="bg-[#0b1326] border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                    />
                  )}
                  <input
                    type="email"
                    dir="ltr"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="bg-[#0b1326] border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                  />
                  <input
                    type="password"
                    dir="ltr"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="كلمة المرور (6+ أحرف)"
                    className="bg-[#0b1326] border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={async () => {
                      const cleanMail = authEmail.trim().toLowerCase();
                      if (!cleanMail || !cleanMail.includes('@')) {
                        setProvisionError('يرجى إدخال بريد إلكتروني صحيح.');
                        return;
                      }
                      if (authPassword.length < 6) {
                        setProvisionError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
                        return;
                      }
                      setAuthLoading(true);
                      setProvisionError('');
                      try {
                        const profile =
                          emailAuthMode === 'register'
                            ? await shadowDB.registerUser(cleanMail, authPassword, authName.trim() || brandName.trim() || cleanMail.split('@')[0], false)
                            : await shadowDB.loginUser(cleanMail, authPassword);
                        if (profile?.email) {
                          useAppStore.setState({ user: profile });
                          setShowEmailAuth(false);
                        }
                      } catch (e: any) {
                        setProvisionError(e?.message || 'تعذر تسجيل الدخول بالإيميل، راجع البيانات وحاول مرة أخرى.');
                      } finally {
                        setAuthLoading(false);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[10.5px] cursor-pointer disabled:opacity-50"
                  >
                    {authLoading ? 'جاري التحقق...' : emailAuthMode === 'register' ? 'تأكيد وإنشاء الحساب' : 'دخول بالحساب'}
                  </button>
                  <a href="/auth" className="text-[10px] text-cyan-300 underline">
                    فتح صفحة الدخول الكاملة ↗
                  </a>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* STAGE 1: HAS BUSINESS OR ZERO-TO-ONE (Inline Visitor Entry) */}
      {step === 1 && (
        <div className="space-y-3 py-1 animate-in zoom-in-95">
          <div className="p-3 rounded-2xl bg-black/50 border border-cyan-500/30 text-center space-y-1">
            <span className="text-xs text-cyan-300 font-bold">🗣️ جارفيس جاهز لبناء منظومتك:</span>
            <p className="text-xs md:text-sm font-bold text-white leading-relaxed">
              عندك بيزنس شغال حالياً وعاوزله تطبيق ومبيعات، ولا بتبدأ فكرة جديدة من الصفر؟
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSelectBusinessStatus(true)}
              className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-950/40 to-[#020d1a] border-2 border-cyan-500/40 hover:border-cyan-400 transition-all flex flex-col items-center text-center gap-1.5 group shadow-lg cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="text-xs font-black text-white">🏢 عندي نشاط وبيزنس قائم</div>
              <p className="text-[10px] text-white/60">اختر قطاعك المتخصص وشغّل تطبيقك + واتساب وميتا في دقيقة</p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectBusinessStatus(false)}
              className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-950/40 to-[#020d1a] border-2 border-emerald-500/40 hover:border-emerald-400 transition-all flex flex-col items-center text-center gap-1.5 group shadow-lg cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition">
                <Rocket className="w-5 h-5" />
              </div>
              <div className="text-xs font-black text-white">🚀 فكرة جديدة من الصفر (0→1)</div>
              <p className="text-[10px] text-white/60">اقتراح الاسم والشعار بالذكاء الاصطناعي + بناء التطبيق + 7 أيام مجاناً</p>
            </button>
          </div>
        </div>
      )}

      {/* UNIFIED STAGE 2 & 4: SINGLE SMART SETUP EXPERIENCE (3 PILLARS + 9 REAL SPECIALIZED ENGINES) */}
      {isSetupView && (
        <div className="space-y-3 py-0.5 animate-in zoom-in-95 max-h-[68vh] overflow-y-auto pr-0.5">
          {/* Quick Mode Switcher: Existing Business vs AI From Scratch */}
          <div className="flex items-center justify-between gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => {
                setHasExistingBusiness(true);
                setStep(4);
              }}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[10.5px] font-black transition cursor-pointer ${
                step === 4
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              🏢 لدي نشاط قائم
            </button>
            <button
              type="button"
              onClick={() => {
                setHasExistingBusiness(false);
                setStep(2);
              }}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[10.5px] font-black transition cursor-pointer ${
                step === 2
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              🚀 فكرة جديدة بالذكاء الاصطناعي
            </button>
          </div>

          {/* Admin-only Fast Activation Toggle (strictly hidden from non-admins) */}
          {isMasterAdmin && variant === 'modal' && (
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-black text-amber-300 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  وضع التفعيل السريع
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActivationMode('trial_7d')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                      activationMode === 'trial_7d'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-black/40 text-white/70 border-white/10'
                    }`}
                  >
                    تجربة 7 أيام مجانية (0 ج.م اليوم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivationMode('paid_client')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                      activationMode === 'paid_client'
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-black/40 text-white/70 border-white/10'
                    }`}
                  >
                    تفعيل باقة عميل فوري
                  </button>
                </div>
              </div>
              {activationMode === 'paid_client' && (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="اسم العميل / صاحب البيزنس"
                    className="w-full bg-[#0f172a] border border-amber-500/30 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {PAID_PLAN_OPTIONS.map((plan) => (
                      <button
                        key={plan.amount}
                        type="button"
                        onClick={() => setSelectedPlanAmount(plan.amount)}
                        className={`py-1.5 px-2 rounded-xl text-[10px] font-black border cursor-pointer ${
                          selectedPlanAmount === plan.amount
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-black/40 text-white/75 border-white/10 hover:text-white'
                        }`}
                      >
                        {plan.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3 Business Pillars */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-black text-cyan-300">1️⃣ اختر نوع منظومتك ثم حدد التطبيق المتخصص:</div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'products_erp' as const, label: '🛒 تجارة ومأكولات' },
                { id: 'services_booking' as const, label: '📅 حجوزات وقطاعات' },
                { id: 'personal_brand' as const, label: '🌟 براند شخصي' },
              ].map((pil) => (
                <button
                  key={pil.id}
                  type="button"
                  onClick={() => handleSelectPillar(pil.id)}
                  className={`p-2 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
                    businessPillar === pil.id
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100 shadow'
                      : 'bg-white/5 border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {pil.label}
                </button>
              ))}
            </div>
          </div>

          {/* Specialized Live Engines Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {visibleEngines.map((eng) => {
              const IconComp = eng.icon;
              const isSelected = selectedEngineId === eng.id;
              return (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => handleSelectEngine(eng)}
                  className={`p-2.5 rounded-2xl border text-right transition flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? `bg-gradient-to-br ${eng.accentClass} ring-1 ring-emerald-400/60 shadow-lg`
                      : 'bg-white/[0.03] border-white/10 hover:border-white/25 text-white/80'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-black/35 text-white' : 'bg-white/5 text-white/65'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-black text-white truncate">{eng.title}</span>
                    </div>
                    <p className="text-[9.5px] text-white/60 leading-snug mt-0.5">{eng.subtitle}</p>
                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded-md bg-black/40 border border-white/10 text-[8.5px] font-bold text-emerald-300">
                      ✓ {eng.engineBadge}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* AI Idea Name Generator Helper (when step === 2 New Idea) */}
          {step === 2 && (
            <div className="p-2.5 rounded-2xl bg-emerald-950/25 border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] text-emerald-200 font-bold">✨ محتاج مساعدة في اختيار الاسم والسلوجان؟</span>
                <button
                  type="button"
                  onClick={() => handleSuggestIdentity(true)}
                  disabled={isGenerating}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-black cursor-pointer disabled:opacity-50"
                >
                  {isGenerating ? 'جاري الاقتراح...' : 'اقترح لي 3 أسماء + شعار الآن'}
                </button>
              </div>
              {suggestedNames.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5">
                  {suggestedNames.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setBrandName(n)}
                      className={`p-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer ${
                        brandName === n
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-black/40 border-white/10 text-white/75 hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Core Required Fields: Brand Name + WhatsApp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-white/80 mb-1">اسم البراند / النشاط التجاري *</label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => {
                  setBrandName(e.target.value);
                  if (provisionError) setProvisionError('');
                }}
                placeholder={`مثال: ${
                  selectedEngine.id === 'car_rental'
                    ? 'أوسكار لتأجير السيارات'
                    : selectedEngine.id === 'cafe'
                      ? 'روست آند بيري كافيه'
                      : selectedEngine.id === 'restaurant'
                        ? 'مطعم لقمة هنية'
                        : selectedEngine.id === 'real_estate'
                          ? 'النيل للتطوير العقاري'
                          : selectedEngine.id === 'products_erp'
                            ? 'متجر فخامة للتجارة'
                            : selectedEngine.id === 'personal_brand'
                              ? 'د. أحمد — مستشار رقمي'
                              : 'عيادة النور التخصصية'
                }`}
                className="w-full bg-[#141b2d] border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-white/80 mb-1">رقم الموبايل / الواتساب *</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (phoneError) setPhoneError('');
                  if (provisionError) setProvisionError('');
                }}
                placeholder="010xxxxxxxx"
                className={`w-full bg-[#141b2d] border ${phoneError ? 'border-rose-500' : 'border-white/15 focus:border-cyan-400'} rounded-xl px-3 py-2 text-xs text-white font-mono outline-none`}
                dir="ltr"
              />
              {phoneError && <p className="text-[10px] text-rose-400 mt-1 font-bold">{phoneError}</p>}
            </div>
          </div>

          {/* Exact Industry Input (auto-synced with chosen engine, editable) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-white/65 mb-1">التخصص الدقيق لتجهيز الكتالوج:</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder={selectedEngine.defaultIndustry}
                className="w-full bg-[#141b2d] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-cyan-300 mb-1 flex items-center gap-1">
                <Search className="w-3 h-3" /> كلمات SEO (اختياري):
              </label>
              <input
                type="text"
                value={seoKeywords}
                onChange={(e) => setSeoKeywords(e.target.value)}
                placeholder="كلمات بحث لمجالك في جوجل..."
                className="w-full bg-[#141b2d] border border-cyan-500/25 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          {/* Optional Collapsible Branding & Website Assets (Zero clutter by default) */}
          <div className="rounded-2xl bg-black/35 border border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvancedOptions((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-[10.5px] font-bold text-white/75 hover:text-white cursor-pointer"
            >
              <span>🎨 إضافة شعار / سلوجان / موقع حالي (اختياري)</span>
              {showAdvancedOptions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showAdvancedOptions && (
              <div className="px-3 pb-3 pt-1 space-y-2 border-t border-white/10">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHasExistingLogo((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      hasExistingLogo ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-white/65'
                    }`}
                  >
                    {hasExistingLogo ? '✓ ' : ''}لدي شعار (لوجو)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasExistingWebsite((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      hasExistingWebsite ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-white/65'
                    }`}
                  >
                    {hasExistingWebsite ? '✓ ' : ''}لدي موقع إلكتروني حالي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSuggestIdentity(false)}
                    disabled={isGenerating}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold border bg-amber-500/15 border-amber-400/35 text-amber-200 cursor-pointer"
                  >
                    ✨ توليد شعار وسلوجان AI
                  </button>
                </div>

                {hasExistingLogo && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <label className="cursor-pointer px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-bold text-cyan-200 text-center">
                      📁 رفع صورة اللوجو
                      <input type="file" accept="image/*" onChange={handleLogoFileUpload} className="hidden" />
                    </label>
                    <input
                      type="text"
                      value={selectedSlogan}
                      onChange={(e) => setSelectedSlogan(e.target.value)}
                      placeholder="السلوجان (اختياري)"
                      className="w-full bg-[#141b2d] border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-white"
                    />
                  </div>
                )}

                {suggestedSlogans.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedSlogans.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSelectedSlogan(s)}
                        className={`px-2 py-1 rounded-lg text-[10px] border cursor-pointer ${
                          selectedSlogan === s ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-white/5 border-white/10 text-white/70'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}

                {hasExistingWebsite && (
                  <div className="space-y-1.5">
                    <input
                      type="url"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="w-full bg-[#141b2d] border border-cyan-500/30 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                      dir="ltr"
                    />
                    <label className="flex items-center gap-2 text-[10px] text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={existingAppChoice === 'existing_site'}
                        onChange={(e) => setExistingAppChoice(e.target.checked ? 'existing_site' : selectedEngine.appTemplate)}
                      />
                      <span>ربط موقعي الحالي بدل إنشاء تطبيق جديد</span>
                    </label>
                  </div>
                )}

                {suggestedLogoUrl && (
                  <div className="flex items-center gap-2 pt-1">
                    <img src={suggestedLogoUrl} alt="Logo" className="w-8 h-8 rounded-lg object-cover border border-white/20" />
                    <span className="text-[10px] text-emerald-300 font-bold">✓ تم اعتماد الشعار بنجاح</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {provisionError && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 font-bold text-center">
              ⚠️ {provisionError}
            </div>
          )}

          {/* Primary Launch Button */}
          <button
            type="button"
            onClick={handleProvisionBrand}
            disabled={isGenerating}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-cyan-500 to-blue-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs sm:text-sm shadow-[0_0_25px_rgba(16,185,129,0.35)] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>جاري بناء تطبيق {selectedEngine.title} وتجهيز الهوية والكتالوج...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 fill-current" />
                <span>
                  {isMasterAdmin && activationMode === 'paid_client'
                    ? `تفعيل باقة العميل (${selectedPlanAmount.toLocaleString('en-US')} ج.م) وبناء التطبيق الآن ⚡`
                    : `بناء وتشغيل تطبيق ${selectedEngine.title} (تجربة مجانية 7 أيام — 0 ج.م اليوم) ⚡`}
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* STAGE 3: UNIFIED GOLDEN DELIVERY ROOM (SPECIALIZED LIVE APP + SSO + GOLDEN CREDENTIALS + OAUTH) */}
      {step === 3 && (() => {
        const primaryStoreUrl = generatedAppUrl || (generatedBrand?.slug ? `${window.location.origin}/app/${generatedBrand.slug}` : '#');
        return (
        <div className="space-y-3 py-1 animate-in zoom-in-95 max-h-[68vh] overflow-y-auto pr-0.5">
          <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <CheckCircle className="w-6 h-6 text-emerald-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-black text-white truncate">
                  تم تجهيز تطبيقك المتخصص: {generatedBrand?.name || brandName}
                </h4>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap" dir="ltr">
                  <a
                    href={primaryStoreUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10.5px] text-emerald-300 hover:text-emerald-200 underline font-mono break-all"
                  >
                    {primaryStoreUrl}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        navigator.clipboard.writeText(primaryStoreUrl);
                        setCopiedStoreUrl(true);
                        setTimeout(() => setCopiedStoreUrl(false), 1800);
                      } catch {}
                    }}
                    className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[9.5px] text-white font-sans cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    {copiedStoreUrl ? <Check className="w-2.5 h-2.5 text-emerald-300" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedStoreUrl ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 shrink-0">
              <a
                href={primaryStoreUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center justify-center gap-1 shadow-md"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {existingAppChoice === 'existing_site' && hasExistingBusiness ? 'فتح موقعك المربوط' : 'فتح تطبيقك المتخصص الحي'}
              </a>
              {ssoStoreAdminUrl && (
                <a
                  href={ssoStoreAdminUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 border border-amber-400/50 text-[10px] font-black text-center flex items-center justify-center gap-1"
                >
                  <span>🔐 دخول لوحة الإدارة مباشرة</span>
                </a>
              )}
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
              {optionalFlagshipUrl && optionalFlagshipUrl !== generatedAppUrl && (
                <a
                  href={optionalFlagshipUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 text-[10px] font-bold text-center"
                >
                  + معاينة رابط بديل
                </a>
              )}
            </div>
          </div>

          {/* Real Developer OAuth & WhatsApp Pairing */}
          <BrandChannelsConnectPanel
            brandKey={generatedBrand?.slug || generatedBrand?.id || brandName || ''}
            brandName={generatedBrand?.name || brandName}
            portalToken={portalToken}
            defaultPhone={phone}
          />

          <button
            type="button"
            onClick={() => {
              onComplete?.(generatedBrand);
              if (variant === 'modal') onClose?.();
            }}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-emerald-500 to-cyan-500 text-black font-black text-xs shadow-[0_0_25px_rgba(16,185,129,0.4)] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            دخول غرفة عمليات البراند الآن ➔
          </button>
        </div>
        );
      })()}
    </div>
  );
};
