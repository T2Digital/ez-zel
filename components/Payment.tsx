import React, { useState, useRef, useMemo } from 'react';
import {
  Phone,
  ArrowRight,
  CheckCircle,
  Sparkles,
  Smartphone,
  ArrowLeft,
  ImagePlus,
  X,
  Loader2,
  CreditCard,
  Tag,
  AlertCircle,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { shadowDB } from '../services/dbService';

interface Props {
  planId: string;
  billingCycle: 'monthly' | 'yearly';
  brandId?: string;
  brandName?: string;
  onSuccess?: (proofData: string, finalCycle: 'monthly' | 'yearly') => void;
  onBack: () => void;
}

type PlanKey = 'starter_1750' | 'tier_5000' | 'tier_10000' | 'tier_25000' | 'tier_50000';

const PLAN_PRICING: Record<
  PlanKey,
  { id: PlanKey; shortLabel: string; name: string; monthly: number; yearly: number; yearlySavings: number; adsNote: string }
> = {
  starter_1750: {
    id: 'starter_1750',
    shortLabel: 'البداية 1,750',
    name: 'باقة البداية — سيستم فقط بدون إعلانات',
    monthly: 1750,
    yearly: 17500,
    yearlySavings: 3500,
    adsNote: '100% للمنصة والوكيل الذكي بدون إلزام بميزانية إعلانات',
  },
  tier_5000: {
    id: 'tier_5000',
    shortLabel: 'النمو 5,000',
    name: 'باقة النمو الذهبي (شاملة 2,500 ج.م إعلانات)',
    monthly: 5000,
    yearly: 50000,
    yearlySavings: 10000,
    adsNote: 'نصف القيمة إعلانات ممولة مُدارة + تطبيق ومحتوى تيتو ستوديو',
  },
  tier_10000: {
    id: 'tier_10000',
    shortLabel: 'الريادة 10,000',
    name: 'باقة الريادة Pro (شاملة 5,000 ج.م إعلانات)',
    monthly: 10000,
    yearly: 100000,
    yearlySavings: 20000,
    adsNote: 'محتوى يومي + 5,000 ج.م ميزانية إعلانات ممولة',
  },
  tier_25000: {
    id: 'tier_25000',
    shortLabel: 'المؤسسات 25,000',
    name: 'باقة المؤسسات VIP (شاملة 12,500 ج.م إعلانات)',
    monthly: 25000,
    yearly: 250000,
    yearlySavings: 50000,
    adsNote: 'توسع متعدد الفروع + استراتيجية تسويق وإنتاج مرئي كامل',
  },
  tier_50000: {
    id: 'tier_50000',
    shortLabel: 'الشركات 50,000',
    name: 'باقة الشركات والوكالات Corporate',
    monthly: 50000,
    yearly: 500000,
    yearlySavings: 100000,
    adsNote: 'أسطول براندات متعدد + دومينات مستقلة + إدارة شاملة 50/50',
  },
};

function normalizePlanKey(raw?: string): PlanKey {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'starter_1750' || s === 'starter') return 'starter_1750';
  if (s === 'tier_10000' || s === 'pro_10000' || s === 'agency_unlimited') return 'tier_10000';
  if (s === 'tier_25000' || s === 'enterprise_20000') return 'tier_25000';
  if (s === 'tier_50000' || s === 'sovereign_50000') return 'tier_50000';
  return 'tier_5000';
}

const Payment: React.FC<Props> = ({
  planId,
  billingCycle,
  brandId: propBrandId,
  brandName: propBrandName,
  onSuccess,
  onBack,
}) => {
  const queryParams = useMemo(() => {
    try {
      const sp = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
      return {
        plan: sp.get('plan') || '',
        cycle: sp.get('cycle') || '',
        brandId: sp.get('brandId') || '',
        brandName: sp.get('brandName') || '',
      };
    } catch {
      return { plan: '', cycle: '', brandId: '', brandName: '' };
    }
  }, []);

  const [activePlanKey, setActivePlanKey] = useState<PlanKey>(() =>
    normalizePlanKey(queryParams.plan || planId)
  );
  const [currentCycle, setCurrentCycle] = useState<'monthly' | 'yearly'>(() =>
    queryParams.cycle === 'yearly' ? 'yearly' : billingCycle || 'monthly'
  );
  const [brandInput, setBrandInput] = useState<string>(
    queryParams.brandName || propBrandName || ''
  );
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [resolvedBrandId] = useState<string>(
    queryParams.brandId || propBrandId || ''
  );

  const [method, setMethod] = useState<'vodafone' | 'instapay' | 'orange' | 'etisalat' | 'we' | null>('instapay');
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSubmittingReceipt, setIsSubmittingReceipt] = useState(false);
  const [isCardLoading, setIsCardLoading] = useState(false);
  const [cardNotice, setCardNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<{ orderId: string; message: string } | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponStatus, setCouponStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const planSpec = PLAN_PRICING[activePlanKey];
  const basePrice = currentCycle === 'yearly' ? planSpec.yearly : planSpec.monthly;
  const finalPrice = Math.max(0, basePrice - discount);
  const priceEGP = finalPrice.toLocaleString();
  const adsAllocation = activePlanKey === 'starter_1750' ? 0 : Math.round(basePrice / 2);
  const platformAllocation = basePrice - adsAllocation;
  const baseLabel = planSpec.name.replace(/\s*\(شاملة[^)]+\)/, '');
  const planName = activePlanKey === 'starter_1750'
    ? `${baseLabel} (${currentCycle === 'yearly' ? 'سنوي' : 'شهري'})`
    : `${baseLabel} (${currentCycle === 'yearly' ? 'سنوي' : 'شهري'} — شاملة ${adsAllocation.toLocaleString()} ج.م إعلانات)`;
  const dynamicAdsNote = activePlanKey === 'starter_1750'
    ? '100% للمنصة والوكيل الذكي بدون إلزام بميزانية إعلانات'
    : `${platformAllocation.toLocaleString()} ج.م للمنصة + ${adsAllocation.toLocaleString()} ج.م لمحفظة الإعلانات (50%)`;

  const WALLET_NUMBER = String((import.meta as any).env?.VITE_BUSINESS_WALLET_NUMBER || '').trim();
  const BUSINESS_INSTAPAY_HANDLE = String((import.meta as any).env?.VITE_BUSINESS_INSTAPAY_HANDLE || '').trim();
  const BUSINESS_INSTAPAY_URL = String((import.meta as any).env?.VITE_BUSINESS_INSTAPAY_URL || '').trim();
  const hasDirectWallet = Boolean(WALLET_NUMBER);

  const wallets = {
    vodafone: {
      name: 'فودافون كاش',
      color: 'border-red-500 bg-red-500/10',
      iconColor: 'text-red-500',
      ussd: hasDirectWallet ? `*9*7*${WALLET_NUMBER}*${finalPrice}#` : 'يظهر الرقم الرسمي بعد فتح طلب الدفع',
      dialCode: hasDirectWallet ? `*9*7*${WALLET_NUMBER}*${finalPrice}%23` : '',
    },
    orange: {
      name: 'أورانج كاش',
      color: 'border-orange-500 bg-orange-500/10',
      iconColor: 'text-orange-500',
      ussd: hasDirectWallet ? `*7115*${WALLET_NUMBER}*${finalPrice}#` : 'يظهر الرقم الرسمي بعد فتح طلب الدفع',
      dialCode: hasDirectWallet ? `*7115*${WALLET_NUMBER}*${finalPrice}%23` : '',
    },
    etisalat: {
      name: 'إي آند (اتصالات)',
      color: 'border-emerald-500 bg-emerald-500/10',
      iconColor: 'text-emerald-500',
      ussd: hasDirectWallet ? `*777*${WALLET_NUMBER}*${finalPrice}#` : 'يظهر الرقم الرسمي بعد فتح طلب الدفع',
      dialCode: hasDirectWallet ? `*777*${WALLET_NUMBER}*${finalPrice}%23` : '',
    },
    we: {
      name: 'وي باي (WE)',
      color: 'border-purple-500 bg-purple-500/10',
      iconColor: 'text-purple-500',
      ussd: hasDirectWallet ? `*322*${WALLET_NUMBER}*${finalPrice}#` : 'يظهر الرقم الرسمي بعد فتح طلب الدفع',
      dialCode: hasDirectWallet ? `*322*${WALLET_NUMBER}*${finalPrice}%23` : '',
    },
  };

  const instapayLink = BUSINESS_INSTAPAY_URL;

  const handleDial = (code: string) => {
    window.open(`tel:${code}`, '_self');
  };

  const handlePaymobCardCheckout = async () => {
    setIsCardLoading(true);
    setCardNotice(null);
    try {
      const res = await fetch('/api/payments/paymob/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: resolvedBrandId || `web_${Date.now()}`,
          brandName: brandInput.trim() || resolvedBrandId || 'عميل منظومة النمو',
          planId: planSpec.id,
          amountEgp: finalPrice,
          customerName: brandInput.trim() || undefined,
          customerPhone: phoneInput.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.mode === 'live_paymob' && String(data?.paymentUrl || '').startsWith('https://accept.paymob.com/')) {
        window.open(data.paymentUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      setCardNotice(
        'بوابة البطاقات (Paymob) قيد اعتماد التفعيل النهائي لدى البنك — يمكنك إتمام الدفع الآن فوراً عبر إنستاباي (InstaPay) أو المحافظ المصرية بالأسفل وسيتم تفعيل اشتراكك خلال دقائق.'
      );
    } catch {
      setCardNotice('تعذر فتح صفحة البطاقة حالياً — استخدم الدفع الفوري عبر إنستاباي أو المحافظ المصرية بالأسفل.');
    } finally {
      setIsCardLoading(false);
    }
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة محلياً.'));
      reader.readAsDataURL(file);
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setSubmitError(null);
    setIsProcessing(true);

    try {
      const apiKey = (import.meta as any).env?.VITE_IMGBB_API_KEY || '';
      if (apiKey) {
        const formData = new FormData();
        formData.append('image', file);
        const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
          method: 'POST',
          body: formData,
        });
        const data = await response.json();
        if (data?.success && data?.data?.url) {
          setProofImage(data.data.url);
          return;
        }
      }
      const fallbackDataUrl = await readFileAsDataUrl(file);
      if (fallbackDataUrl) {
        setProofImage(fallbackDataUrl);
      } else {
        setUploadError('فشل رفع الصورة، يرجى اختيار صورة صالحة والمحاولة مرة أخرى.');
      }
    } catch {
      try {
        const fallbackDataUrl = await readFileAsDataUrl(file);
        if (fallbackDataUrl) {
          setProofImage(fallbackDataUrl);
          return;
        }
      } catch {}
      setUploadError('تعذر رفع صورة الإيصال، يرجى المحاولة بصورة أصغر حجماً.');
    } finally {
      setIsProcessing(false);
    }
  };

  const verifyCoupon = async () => {
    if (!couponCode) return;
    try {
      const coupon = await shadowDB.getCoupon(couponCode);
      if (coupon && coupon.maxUses > coupon.usedCount) {
        setDiscount(coupon.discountAmount);
        setCouponStatus('valid');
      } else {
        setDiscount(0);
        setCouponStatus('invalid');
      }
    } catch {
      setDiscount(0);
      setCouponStatus('invalid');
    }
  };

  const handleSubmitReceipt = async () => {
    if (!proofImage) return;
    setIsSubmittingReceipt(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/payments/manual-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: resolvedBrandId || `web_${Date.now()}`,
          brandName: brandInput.trim() || resolvedBrandId || 'عميل منظومة T2OS',
          planId: planSpec.id,
          billingCycle: currentCycle,
          amountEgp: finalPrice,
          method: method || 'instapay',
          proofImageUrl: proofImage,
          customerName: brandInput.trim() || undefined,
          customerPhone: phoneInput.trim() || undefined,
          couponCode: couponStatus === 'valid' ? couponCode : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setSubmitError(data?.error || 'تعذر تسجيل طلب التأكيد، حاول مرة أخرى أو أرسل الإيصال على واتساب.');
        return;
      }
      setSubmittedOrder({
        orderId: data.orderId,
        message: data.message || 'تم استلام إيصال التحويل بنجاح وجاري المراجعة والتفعيل الفوري!',
      });
      if (onSuccess) {
        try {
          await Promise.resolve(onSuccess(proofImage, currentCycle));
        } catch {}
      }
    } catch {
      setSubmitError('حدث خطأ في الاتصال بالسيرفر أثناء تسجيل الإيصال.');
    } finally {
      setIsSubmittingReceipt(false);
    }
  };

  const whatsappConfirmUrl = `https://wa.me/20${WALLET_NUMBER.slice(1)}?text=${encodeURIComponent(
    `مرحباً، قمت بتحويل ${finalPrice} ج.م لاشتراك (${planSpec.name}) — رقم الطلب: ${submittedOrder?.orderId || 'جديد'}${brandInput ? ` — البراند: ${brandInput}` : ''}`
  )}`;

  return (
    <div className="min-h-screen w-full bg-[#020510] text-white relative overflow-y-auto font-['Cairo'] px-4 sm:px-6 py-6 md:p-10 pb-28" dir="rtl">
      <div className="max-w-2xl mx-auto relative z-10 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-white/60 hover:text-white transition-all text-xs font-black group cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> العودة للباقات
          </button>
          <span className="text-[11px] font-bold text-cyan-300/80 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> دفع آمن وموحد — T2OS
          </span>
        </div>

        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">بوابة الدفع وتفعيل الاشتراك</h1>
          <p className="text-cyan-300 text-xs sm:text-sm font-bold">{planName}</p>
          <p className="text-white/50 text-[11px]">{dynamicAdsNote}</p>
        </div>

        {/* Compact Plan Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['starter_1750', 'tier_5000', 'tier_10000', 'tier_25000'] as PlanKey[]).map((key) => {
            const active = activePlanKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActivePlanKey(key)}
                className={`py-2 px-3 rounded-xl border text-xs font-black transition cursor-pointer ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {PLAN_PRICING[key].shortLabel}
              </button>
            );
          })}
        </div>

        {/* CYCLE TOGGLE */}
        <div className="flex justify-center">
          <div className="bg-white/5 p-1 rounded-full border border-white/10 flex relative w-72 h-11 items-center overflow-hidden">
            <button
              type="button"
              onClick={() => setCurrentCycle('monthly')}
              className={`flex-1 rounded-full text-xs font-black transition-all h-full flex items-center justify-center cursor-pointer ${
                currentCycle === 'monthly' ? 'bg-purple-600 text-white shadow-lg' : 'text-white/50 hover:text-white'
              }`}
            >
              شهري
            </button>
            <button
              type="button"
              onClick={() => setCurrentCycle('yearly')}
              className={`flex-1 rounded-full text-xs font-black transition-all h-full flex items-center justify-center cursor-pointer ${
                currentCycle === 'yearly' ? 'bg-purple-600 text-white shadow-lg' : 'text-white/50 hover:text-white'
              }`}
            >
              سنوي (وفر {planSpec.yearlySavings.toLocaleString()} ج.م)
            </button>
          </div>
        </div>

        {/* Amount + Coupon */}
        <div className="text-center space-y-3">
          <div className="px-7 py-3 bg-white text-black rounded-2xl text-3xl font-black inline-block shadow-[0_0_30px_rgba(255,255,255,0.18)]">
            {priceEGP} <span className="text-sm align-top">ج.م</span>
          </div>
          {currentCycle === 'yearly' && (
            <span className="text-emerald-400 text-[11px] font-bold bg-emerald-900/25 px-3 py-1 rounded-full border border-emerald-500/30 block w-fit mx-auto">
              ⚡ شهران مجاناً عند الاشتراك السنوي
            </span>
          )}

          <div className="flex items-center justify-center gap-2 max-w-xs mx-auto">
            <div className="relative flex-1">
              <Tag className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="text"
                placeholder="معاك كود خصم؟"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pr-9 pl-2 text-xs text-white focus:border-purple-500/50 outline-none text-center font-mono tracking-widest"
              />
            </div>
            <button
              type="button"
              onClick={verifyCoupon}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold text-white transition-all cursor-pointer"
            >
              تفعيل
            </button>
          </div>
          {couponStatus === 'valid' && <p className="text-[11px] text-emerald-400 font-bold">تم تفعيل الخصم! (-{discount} ج.م)</p>}
          {couponStatus === 'invalid' && <p className="text-[11px] text-red-400 font-bold">الكود غير صالح أو انتهى.</p>}
        </div>

        {/* Optional Brand / WhatsApp Identification */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={brandInput}
            onChange={(e) => setBrandInput(e.target.value)}
            placeholder="اسم النشاط / البراند (اختياري)"
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-cyan-400/50 outline-none"
          />
          <input
            type="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="رقم الواتساب للتفعيل السريع (010...)"
            dir="ltr"
            className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 focus:border-cyan-400/50 outline-none text-right"
          />
        </div>

        {/* Section A: Paymob Online Card Gateway */}
        <div className="rounded-3xl border border-cyan-500/30 bg-[#081228]/90 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5 text-cyan-300" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-black text-white">الدفع الفوري بالبطاقة البنكية (Paymob)</h2>
                <p className="text-[11px] text-white/55">Visa • MasterCard • Meeza — تفعيل آلي فوري للنظام</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={isCardLoading}
            onClick={handlePaymobCardCheckout}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-black text-sm hover:brightness-105 transition cursor-pointer flex items-center justify-center gap-2"
          >
            {isCardLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
            <span>ادفع الآن بالبطاقة عبر Paymob ({priceEGP} ج.م)</span>
          </button>
          {cardNotice && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{cardNotice}</span>
            </div>
          )}
        </div>

        {/* Section B: Instant Transfer (InstaPay + Egyptian Wallets) */}
        <div className="space-y-4">
          <div className="text-center text-xs font-bold text-white/50">أو ادفع فوراً عبر التحويل البنكي / المحافظ المصرية</div>

          <div
            onClick={() => setMethod('instapay')}
            className={`glass p-5 rounded-[24px] border-2 transition-all cursor-pointer flex items-center gap-4 ${
              method === 'instapay' ? 'border-purple-500 bg-purple-500/10' : 'border-white/10 hover:border-white/25'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-purple-400" />
            </div>
            <div className="flex-1">
              <h3 className="text-base sm:text-lg font-black text-white">إنستاباي (InstaPay)</h3>
              <p className="text-white/50 text-[11px]">تحويل لحظي مباشر بدون عمولة — ينصح به للتفعيل الفوري</p>
            </div>
            {method === 'instapay' && <CheckCircle className="w-5 h-5 text-purple-400 shrink-0" />}
          </div>

          {method === 'instapay' && (
            <div className="animate-in slide-in-from-top-4 fade-in space-y-1.5">
              {instapayLink ? (
                <a
                  href={instapayLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full py-3 bg-purple-600 hover:bg-purple-500 rounded-[20px] text-center text-white font-black shadow-lg shadow-purple-900/50 transition-all text-sm"
                >
                  فتح تطبيق InstaPay والدفع ({priceEGP} ج.م)
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handlePaymobCardCheckout}
                  className="block w-full py-3 bg-purple-600 hover:bg-purple-500 rounded-[20px] text-center text-white font-black shadow-lg shadow-purple-900/50 transition-all text-sm cursor-pointer"
                >
                  متابعة الدفع الرسمي الآمن ({priceEGP} ج.م)
                </button>
              )}
              <p className="text-center text-white/50 text-[11px]">
                {BUSINESS_INSTAPAY_HANDLE
                  ? `الحساب التجاري المعتمد: ${BUSINESS_INSTAPAY_HANDLE}`
                  : 'استخدم الدفع الإلكتروني عبر Paymob أو ارفع إيصال التحويل البنكي للتفعيل الفوري'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(Object.keys(wallets) as Array<keyof typeof wallets>).map((key) => (
              <div
                key={key}
                onClick={() => setMethod(key)}
                className={`glass p-4 rounded-[20px] border-2 transition-all cursor-pointer flex flex-col items-center text-center gap-2 ${
                  method === key ? wallets[key].color : 'border-white/10 hover:border-white/25'
                }`}
              >
                <Smartphone className={`w-6 h-6 ${wallets[key].iconColor}`} />
                <span className="text-xs font-black text-white">{wallets[key].name}</span>
              </div>
            ))}
          </div>

          {method && method !== 'instapay' && (
            <div className="glass p-5 rounded-[24px] border border-white/10 space-y-3">
              <div className="bg-black/50 p-3 rounded-xl text-center border border-white/10">
                <p className="text-white/50 text-[11px] mb-1">كود التحويل المباشر على رقم {WALLET_NUMBER}</p>
                <p className="text-white font-mono text-base font-bold tracking-widest" dir="ltr">
                  {wallets[method as keyof typeof wallets].ussd}
                </p>
                {currentCycle === 'yearly' && (
                  <p className="text-amber-400 text-[10px] mt-2 font-bold">
                    تنبيه: تأكد أن محفظتك تسمح بتحويل {priceEGP} ج.م في عملية واحدة أو استخدم InstaPay.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDial(wallets[method as keyof typeof wallets].dialCode)}
                className={`w-full py-3 rounded-[20px] font-black text-white flex items-center justify-center gap-2 transition-all text-sm cursor-pointer ${
                  method === 'vodafone'
                    ? 'bg-red-600'
                    : method === 'orange'
                    ? 'bg-orange-600'
                    : method === 'etisalat'
                    ? 'bg-emerald-600'
                    : 'bg-purple-600'
                }`}
              >
                <Phone className="w-4 h-4 fill-current" />
                <span>اتصال وتحويل فوري (Dial)</span>
              </button>
            </div>
          )}

          {/* Proof Upload / Receipt Submission */}
          {submittedOrder ? (
            <div className="glass p-6 rounded-[28px] border border-emerald-400/50 bg-emerald-950/30 text-center space-y-3">
              <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto" />
              <h4 className="text-base font-black text-white">{submittedOrder.message}</h4>
              <p className="text-xs text-emerald-200 font-mono" dir="ltr">
                Order ID: {submittedOrder.orderId}
              </p>
              <a
                href={whatsappConfirmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تأكيد فوري عبر واتساب الإدارة</span>
              </a>
            </div>
          ) : (
            <div className="glass p-6 rounded-[28px] border border-white/10 space-y-4">
              <h4 className="text-sm font-black text-white text-center">إرفاق سكرين شوت إيصال التحويل للتفعيل</h4>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />

              {!proofImage ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-8 border-2 border-dashed border-purple-500/35 rounded-[22px] text-white/50 hover:text-purple-300 hover:border-purple-400 transition-all flex flex-col items-center gap-2 group cursor-pointer"
                >
                  <div className="p-3 bg-white/5 rounded-full group-hover:bg-purple-500/20 transition-colors">
                    <ImagePlus className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-xs">اضغط لرفع صورة الإيصال</span>
                </button>
              ) : (
                <div className="relative group">
                  <img src={proofImage || undefined} alt="إيصال التحويل" className="w-full h-40 object-cover rounded-[20px] border border-emerald-500" />
                  <button
                    type="button"
                    onClick={() => setProofImage(null)}
                    className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-full shadow-lg hover:scale-110 transition-transform cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-2 left-0 right-0 text-center pointer-events-none">
                    <span className="bg-black/80 px-4 py-1 rounded-full text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                      تم إرفاق الإيصال بنجاح
                    </span>
                  </div>
                </div>
              )}

              {uploadError && (
                <p className="text-xs text-red-400 font-bold text-center">{uploadError}</p>
              )}
              {submitError && (
                <p className="text-xs text-red-400 font-bold text-center">{submitError}</p>
              )}

              <button
                type="button"
                disabled={!proofImage || isProcessing || isSubmittingReceipt}
                onClick={handleSubmitReceipt}
                className={`w-full py-3.5 rounded-[20px] font-black text-base transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  proofImage
                    ? 'bg-white text-black shadow-[0_0_30px_rgba(255,255,255,0.25)] hover:brightness-95'
                    : 'bg-white/5 text-white/25 cursor-not-allowed'
                }`}
              >
                {isProcessing || isSubmittingReceipt ? <Loader2 className="animate-spin w-5 h-5" /> : 'إرسال الإيصال لتفعيل الاشتراك'}
                {!isProcessing && !isSubmittingReceipt && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Payment;
