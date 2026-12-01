import React, { useEffect, useState } from 'react';
import {
  X,
  ShoppingBag,
  CalendarClock,
  Plus,
  CheckCircle2,
  Smartphone,
  MessageSquare,
  Calendar,
  Layers,
  Trash2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface CatalogItem {
  id?: string;
  name: string;
  price: string;
  description?: string;
  image?: string;
  category?: string;
  stock?: number;
  durationMinutes?: number;
  depositEgp?: number;
}

interface JarvisUnifiedCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  brand: any;
  onProductSynced?: (catalog: CatalogItem[]) => void;
  inlineMode?: boolean;
}

export const JarvisUnifiedCatalogModal: React.FC<JarvisUnifiedCatalogModalProps> = ({
  isOpen,
  onClose,
  brand,
  onProductSynced,
  inlineMode = false,
}) => {
  const isServiceApp = brand?.appTemplate === 'services_booking';

  const [catalog, setCatalog] = useState<CatalogItem[]>(() => {
    return Array.isArray(brand?.productsCatalog) ? brand.productsCatalog : [];
  });
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [stock, setStock] = useState('25');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [depositEgp, setDepositEgp] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen || !brand) return;
    setCatalog(Array.isArray(brand.productsCatalog) ? brand.productsCatalog : []);
    const key = String(brand.slug || brand.id || '').trim();
    if (!key) return;
    let cancelled = false;
    fetch(`/api/brand-hub/${encodeURIComponent(key)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.ok && Array.isArray(d?.brand?.productsCatalog)) {
          setCatalog(d.brand.productsCatalog);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, brand?.id, brand?.slug, brand?.productsCatalog]);

  if (!isOpen || !brand) return null;

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSaving(true);
    setSuccessMessage('');
    setErrorMessage('');

    try {
      const payloadItem: Record<string, any> = {
        name: name.trim(),
        price: price.trim() || (isServiceApp ? '650 ج.م' : '450 ج.م'),
        category: category.trim() || (isServiceApp ? 'الخدمات المعتمدة' : 'الأكثر مبيعاً'),
        description:
          description.trim() ||
          (isServiceApp ? 'خدمة معتمدة وحجز فوري بالمواعيد' : 'منتج أصلي متاح للطلب الفوري عبر المتجر والواتساب'),
      };

      if (isServiceApp) {
        payloadItem.durationMinutes = Math.max(15, Number(durationMinutes) || 60);
        if (Number(depositEgp) > 0) payloadItem.depositEgp = Number(depositEgp);
      } else {
        payloadItem.stock = Math.max(0, Number(stock) || 25);
      }

      const res = await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          actionType: 'UPDATE_STORE_CATALOG',
          brandId: brand.id || brand.slug,
          data: {
            addService: payloadItem,
          },
        }),
      });

      const d = await res.json();
      if (d.success && Array.isArray(d.productsCatalog)) {
        setCatalog(d.productsCatalog);
        if (onProductSynced) onProductSynced(d.productsCatalog);
        const addedName = name.trim();
        setName('');
        setPrice('');
        setCategory('');
        setDescription('');
        setSuccessMessage(
          `تمت إضافة ${isServiceApp ? 'الخدمة' : 'المنتج'} "${addedName}" ومزامنته مع ${isServiceApp ? 'تقويم الحجوزات' : 'المتجر والمخزون'} وتيتو ستوديو وتيتو أجنت بنجاح!`
        );
        setTimeout(() => setSuccessMessage(''), 5000);
      } else {
        setErrorMessage(d?.error || 'تعذر حفظ العنصر، حاول مرة أخرى.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'حدث خطأ أثناء الاتصال بالسيرفر.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteItem = async (indexToDelete: number) => {
    const updated = catalog.filter((_, i) => i !== indexToDelete);
    setCatalog(updated);
    try {
      await fetch('/api/jarvis/execute-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          actionType: 'UPDATE_STORE_CATALOG',
          brandId: brand.id || brand.slug,
          data: { productsCatalog: updated },
        }),
      });
      if (onProductSynced) onProductSynced(updated);
    } catch {}
  };

  const appHref =
    brand.appUrl ||
    brand.vercelUrl ||
    (isServiceApp
      ? `https://book.t2os.app/b/${encodeURIComponent(brand.slug || brand.id)}`
      : `https://store.t2os.app/s/${encodeURIComponent(brand.slug || brand.id)}`);

  const cardInner = (
    <div
      className={`relative w-full ${inlineMode ? 'bg-[#030718]/90 rounded-2xl border border-cyan-500/25' : 'max-w-2xl bg-[#030718] border border-cyan-500/40 rounded-3xl shadow-[0_0_60px_rgba(0,240,255,0.25)] max-h-[90vh]'} flex flex-col overflow-hidden font-['Cairo'] text-right`}
      dir="rtl"
    >
      {/* Header */}
      <div className="p-3.5 sm:p-4 border-b border-cyan-500/20 flex items-center justify-between bg-[#040b22]/90">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${isServiceApp ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400'}`}>
            {isServiceApp ? <CalendarClock className="w-5 h-5" /> : <ShoppingBag className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-1.5 flex-wrap">
              <span>{isServiceApp ? 'إدارة خدمات وباقات الحجز' : 'إدارة منتجات ومخزون المتجر'}</span>
              <span className="text-cyan-300 font-bold">({brand.name})</span>
            </h3>
            <p className="text-[10.5px] text-white/60">
              {isServiceApp
                ? 'أي خدمة أو باقة تضيفها تتزامن مع تقويم الحجوزات وتيتو أجنت وتيتو ستوديو'
                : 'أي منتج تضيفه يتزامن مع سلة المتجر والمخزون ERP وتيتو أجنت وتيتو ستوديو'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* 4 Synced Pillars Pill Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2.5 bg-black/40 border-b border-white/5 text-[9.5px] font-mono">
        <div className="p-1.5 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center gap-1.5 text-blue-300">
          <Smartphone className="w-3.5 h-3.5 text-blue-400" />
          <span>{isServiceApp ? 'تطبيق الحجز (book.t2os)' : 'تطبيق المتجر (store.t2os)'}</span>
        </div>
        <div className="p-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-1.5 text-emerald-300">
          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
          <span>تيتو أجنت (واتساب)</span>
        </div>
        <div className="p-1.5 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center gap-1.5 text-purple-300">
          <Calendar className="w-3.5 h-3.5 text-purple-400" />
          <span>تيتو ستوديو (محتوى)</span>
        </div>
        <div className="p-1.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/30 flex items-center gap-1.5 text-fuchsia-300">
          <Layers className="w-3.5 h-3.5 text-fuchsia-400" />
          <span>السجل الموحّد</span>
        </div>
      </div>

      {/* Body content */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
        {successMessage && (
          <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold">
            {errorMessage}
          </div>
        )}

        {/* Add Form tailored to Store vs Service */}
        <form onSubmit={handleAddItem} className="p-3.5 rounded-2xl bg-[#040e2d]/80 border border-cyan-500/30 flex flex-col gap-2.5 shadow-inner">
          <div className="flex items-center justify-between pb-1 border-b border-cyan-500/20">
            <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              {isServiceApp ? 'إضافة خدمة / باقة حجز جديدة' : 'إضافة منتج جديد للمتجر والمخزون'}
            </span>
            <span className="text-[9px] font-mono text-white/50">
              {isServiceApp ? 'SERVICE CRM' : 'STORE ERP'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label className="text-[10px] text-white/70 font-bold">
                {isServiceApp ? 'اسم الخدمة / الباقة *' : 'اسم المنتج *'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isServiceApp ? 'مثال: تنظيف عميق، جلسة كشف وليزر...' : 'مثال: تيل فرامل أمامي أصلي، عطر عود...'}
                className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white placeholder-white/30 focus:border-cyan-400 focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-white/70 font-bold">السعر (ج.م)</label>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={isServiceApp ? 'مثال: 650 ج.م' : 'مثال: 450 ج.م'}
                className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white placeholder-white/30 focus:border-cyan-400 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-white/70 font-bold">
                {isServiceApp ? 'تصنيف الخدمة' : 'قسم المنتج'}
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={isServiceApp ? 'مثال: الكشوفات، العناية، الصيانة' : 'مثال: الأكثر مبيعاً، قطع غيار'}
                className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white placeholder-white/30 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {isServiceApp ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] text-white/70 font-bold">المدة (دقيقة)</label>
                  <input
                    type="number"
                    min={15}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white focus:border-cyan-400 focus:outline-none font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] text-white/70 font-bold">العربون (ج.م اختياري)</label>
                  <input
                    type="number"
                    min={0}
                    value={depositEgp}
                    onChange={(e) => setDepositEgp(e.target.value)}
                    placeholder="اختياري"
                    className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white focus:border-cyan-400 focus:outline-none font-mono"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-white/70 font-bold">الكمية المتاحة بالمخزون</label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white focus:border-cyan-400 focus:outline-none font-mono"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-white/70 font-bold">
              {isServiceApp ? 'تفاصيل الخدمة وشروط الحجز' : 'مواصفات المنتج ومزاياه'}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={
                isServiceApp
                  ? 'اكتب تفاصيل الخدمة والضمان والموعد ليستخدمها تيتو أجنت وتيتو ستوديو...'
                  : 'اكتب مواصفات المنتج وخامته والشحن ليستخدمها تيتو أجنت وتيتو ستوديو...'
              }
              className="px-3 py-2 bg-black/60 border border-white/10 rounded-xl text-xs text-white placeholder-white/30 focus:border-cyan-400 focus:outline-none resize-none leading-relaxed"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving || !name.trim()}
            className="mt-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-cyan-500 hover:from-cyan-400 hover:to-blue-500 text-black text-xs font-black shadow-[0_0_20px_rgba(0,240,255,0.4)] transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-black" />
            <span>
              {isSaving
                ? 'جاري الحفظ والمزامنة...'
                : isServiceApp
                  ? 'إضافة الخدمة ومزامنة التقويم والأجنت وستوديو'
                  : 'إضافة المنتج ومزامنة المتجر والمخزون والأجنت'}
            </span>
          </button>
        </form>

        {/* Current Catalog List */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-bold text-white/80 px-1">
            <span>
              {isServiceApp ? `الخدمات والباقات المتاحة (${catalog.length}):` : `المنتجات المتاحة بالمخزون (${catalog.length}):`}
            </span>
            <a
              href={appHref}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:underline flex items-center gap-1 text-[10px] font-mono"
            >
              <span>{isServiceApp ? 'معاينة تطبيق الحجز' : 'معاينة المتجر الحي'}</span>
              <ArrowRight className="w-3 h-3 rotate-180" />
            </a>
          </div>

          {catalog.length === 0 ? (
            <div className="p-6 text-center text-xs text-white/40 bg-black/30 rounded-2xl border border-white/5">
              {isServiceApp
                ? 'لا توجد خدمات مسجلة حتى الآن. استخدم النموذج أعلاه لإضافة أول خدمة!'
                : 'لا توجد منتجات مسجلة حتى الآن. استخدم النموذج أعلاه لإضافة أول منتج!'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {catalog.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="p-3 rounded-2xl bg-black/50 border border-white/10 flex flex-col justify-between gap-2 hover:border-cyan-500/40 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-white">{item.name}</span>
                      <span className="text-[11px] font-mono font-bold text-emerald-400">{item.price}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(idx)}
                      className="text-white/30 hover:text-rose-400 p-1 rounded-lg transition cursor-pointer"
                      title={isServiceApp ? 'حذف الخدمة' : 'حذف المنتج'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {item.description && (
                    <p className="text-[10px] text-white/60 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[9px] text-cyan-300/80 font-mono">
                    <span>✓ متزامن سحابياً</span>
                    {isServiceApp ? (
                      <span>{item.durationMinutes ? `${item.durationMinutes} دقيقة` : '60 دقيقة'}</span>
                    ) : (
                      <span>{item.stock !== undefined ? `مخزون: ${item.stock}` : 'متوفر'}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {!inlineMode && (
        <div className="p-3 border-t border-cyan-500/20 bg-[#040b22]/90 flex items-center justify-between text-xs">
          <span className="text-[10px] text-white/50">
            {isServiceApp ? 'T2OS Booking & Service Engine' : 'T2OS Unified Commerce & ERP Engine'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}
    </div>
  );

  if (inlineMode) {
    return cardInner;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xl animate-in fade-in font-['Cairo'] text-right" dir="rtl">
      {cardInner}
    </div>
  );
};
