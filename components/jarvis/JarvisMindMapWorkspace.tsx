import React, { useMemo, useState, useEffect, useRef } from 'react';
import { TransformWrapper, TransformComponent, ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Plus,
  Trash2,
  Sparkles,
  ExternalLink,
  Search,
  Layers,
  Clapperboard,
  Bot,
  ShoppingBag,
  Globe,
  StickyNote,
  CheckCircle2,
  BrainCircuit,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Focus,
  Cloud,
} from 'lucide-react';
import { resolveBrandWebUrl } from '../../services/brandUrlResolver';
import { getAdminAuthHeaders } from '../../services/adminIdentity';

export interface MindMapNote {
  id: string;
  brandId: string;
  text: string;
  done: boolean;
  createdAt: number;
}

interface JarvisMindMapWorkspaceProps {
  brands: any[];
  selectedBrand: any | null;
  isMasterAdmin: boolean;
  adminPreviewVisitor: boolean;
  channelsStatus?: any;
  onSelectBrand: (brandId: string) => void;
  onOpenBrandHub: (brandId?: string) => void;
  onOpenCatalog: (brandId?: string) => void;
  onOpenStudio: (view?: string) => void;
  onOpenAgent: (windowName?: string) => void;
  onSendCommand: (cmd: string) => void;
  onStartTrial?: () => void;
}

const NOTES_STORAGE_KEY = 't2os_mindmap_notes_v1';

const SECTORS = [
  { id: 'all', label: 'الكل' },
  { id: 'commerce', label: 'متاجر وتجارة' },
  { id: 'services', label: 'خدمات وحجوزات' },
  { id: 'automotive', label: 'سيارات وعقارات' },
  { id: 'media', label: 'محتوى وإعلام' },
];

function classifySector(brand: any): string {
  const hay = `${brand?.industry || ''} ${brand?.category || ''} ${brand?.sector || ''} ${brand?.name || ''}`.toLowerCase();
  if (/(car|auto|real.?estate|سيارات|عقار|تأجير)/.test(hay)) return 'automotive';
  if (/(studio|media|youtube|podcast|content|محتوى|إعلام|ستوديو|تصميم)/.test(hay)) return 'media';
  if (/(clinic|clean|service|medical|doctor|salon|عياد|خدم|حجز|صيان|نظاف|مستشف)/.test(hay)) return 'services';
  return 'commerce';
}

export const JarvisMindMapWorkspace: React.FC<JarvisMindMapWorkspaceProps> = ({
  brands,
  selectedBrand,
  isMasterAdmin,
  adminPreviewVisitor,
  channelsStatus,
  onSelectBrand,
  onOpenBrandHub,
  onOpenCatalog,
  onOpenStudio,
  onOpenAgent,
  onSendCommand,
  onStartTrial,
}) => {
  const isAdminScope = isMasterAdmin && !adminPreviewVisitor;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [expandedPillar, setExpandedPillar] = useState<string | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sectorFilter, setSectorFilter] = useState('all');
  const [inspectedBrandId, setInspectedBrandId] = useState<string>(
    String(selectedBrand?.id || selectedBrand?.slug || brands?.[0]?.id || '')
  );

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        transformRef.current?.centerView(0.88, 120);
      } catch {}
    }, 90);
    return () => clearTimeout(t);
  }, [isFullscreen, showInspector, inspectedBrandId]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [isFullscreen]);
  const [notes, setNotes] = useState<MindMapNote[]>(() => {
    try {
      const raw = localStorage.getItem(NOTES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (selectedBrand?.id) {
      setInspectedBrandId(String(selectedBrand.id));
    }
  }, [selectedBrand?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {}
  }, [notes]);

  const scopedBrands = useMemo(() => {
    const list = Array.isArray(brands) ? brands : [];
    if (!isAdminScope) {
      return list;
    }
    return list.filter((b) => {
      if (sectorFilter !== 'all' && classifySector(b) !== sectorFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hay = `${b?.name || ''} ${b?.id || ''} ${b?.slug || ''} ${b?.industry || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [brands, isAdminScope, sectorFilter, searchTerm]);

  const inspectedBrand = useMemo(() => {
    return (
      scopedBrands.find((b) => String(b?.id || b?.slug) === inspectedBrandId) ||
      selectedBrand ||
      scopedBrands[0] ||
      null
    );
  }, [scopedBrands, inspectedBrandId, selectedBrand]);

  const inspectedNotes = useMemo(() => {
    const targetId = String(inspectedBrand?.id || 'global');
    return notes.filter((n) => n.brandId === targetId || (isAdminScope && n.brandId === 'global'));
  }, [notes, inspectedBrand?.id, isAdminScope]);

  const buildNotesAuthHeaders = async (bId?: string) => {
    const hdrs = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
    if (bId && bId !== 'global' && bId !== '__ALL__') {
      try {
        const pTok = sessionStorage.getItem(`t2_portal_token_${bId}`) || '';
        if (pTok) hdrs['x-portal-token'] = pTok;
      } catch {}
    }
    return hdrs;
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bId = String(inspectedBrand?.id || (isAdminScope ? 'global' : ''));
        const headers = await buildNotesAuthHeaders(bId);
        if (!headers['Authorization'] && !headers['x-admin-token'] && !headers['x-portal-token']) return;
        const res = await fetch(`/api/mindmap/notes?brandId=${encodeURIComponent(bId || 'global')}`, {
          credentials: 'include',
          headers,
        });
        const d = await res.json().catch(() => null);
        if (!cancelled && res.ok && d?.ok && Array.isArray(d.notes)) {
          setCloudSynced(true);
          setNotes(d.notes);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [inspectedBrand?.id, isAdminScope]);

  const addNote = async () => {
    const text = noteDraft.trim();
    if (!text) return;
    const brandId = String(inspectedBrand?.id || 'global');
    const tempId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const localNote: MindMapNote = { id: tempId, brandId, text, done: false, createdAt: Date.now() };
    setNotes((prev) => [localNote, ...prev]);
    setNoteDraft('');
    try {
      const headers = await buildNotesAuthHeaders(brandId);
      const res = await fetch('/api/mindmap/notes', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ brandId, text }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok && d?.note?.id) {
        setCloudSynced(true);
        setNotes((prev) => prev.map((n) => (n.id === tempId ? d.note : n)));
      }
    } catch {}
  };

  const toggleNote = async (id: string) => {
    const current = notes.find((n) => n.id === id);
    const nextDone = !current?.done;
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, done: nextDone } : n)));
    if (String(id).startsWith('local_')) return;
    try {
      const headers = await buildNotesAuthHeaders(current?.brandId);
      await fetch(`/api/mindmap/notes/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({ done: nextDone }),
      });
    } catch {}
  };

  const deleteNote = async (id: string) => {
    const current = notes.find((n) => n.id === id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (String(id).startsWith('local_')) return;
    try {
      const headers = await buildNotesAuthHeaders(current?.brandId);
      await fetch(`/api/mindmap/notes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
    } catch {}
  };

  const handleNodeFocus = (b: any) => {
    const bId = String(b?.id || b?.slug || '');
    if (!bId) return;
    setInspectedBrandId(bId);
    onSelectBrand(bId);
  };

  const visibleGridBrands = isAdminScope ? scopedBrands.slice(0, 18) : scopedBrands;

  const getPillarsForBrand = (brand: any) => {
    const productsCount = Array.isArray(brand?.productsCatalog) ? brand.productsCatalog.length : Number(brand?.productsCount || 0);
    const liveUrl = resolveBrandWebUrl(brand);
    const isWaOn = Boolean(
      (brand?.id === selectedBrand?.id && channelsStatus?.whatsapp) ||
        brand?.whatsappConnected ||
        brand?.agentConnected
    );
    const isMetaOn = Boolean(
      (brand?.id === selectedBrand?.id && (channelsStatus?.facebook || channelsStatus?.instagram)) ||
        brand?.facebookConnected ||
        brand?.instagramConnected
    );

    return [
      {
        key: 'storefront',
        title: 'المتجر والتطبيق الحي',
        subtitle: liveUrl ? liveUrl.replace(/^https?:\/\//, '') : 'جاهز للإطلاق الفوري',
        badge: liveUrl ? 'مباشر Live' : 'قيد التجهيز',
        color: 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200',
        icon: Globe,
        actionLabel: 'فتح المتجر',
        onClick: () => (liveUrl ? window.open(liveUrl, '_blank', 'noopener,noreferrer') : onOpenBrandHub(brand?.id)),
      },
      {
        key: 'studio',
        title: 'استوديو المحتوى T2 Studio',
        subtitle: isMetaOn ? 'قنوات ميتا والمحتوى مربوطة' : 'توليد البوستات والفيديوهات',
        badge: isMetaOn ? 'متصل' : 'جاهز',
        color: 'border-purple-400/45 bg-purple-500/10 text-purple-200',
        icon: Clapperboard,
        actionLabel: 'فتح الاستوديو',
        onClick: () => onOpenStudio('calendar'),
      },
      {
        key: 'agent',
        title: 'وكيل المبيعات والواتساب T2 Agent',
        subtitle: isWaOn ? 'واتساب والمبيعات الآلية نشطة' : 'ربط الواتساب وإدارة العملاء',
        badge: isWaOn ? 'نشط' : 'جاهز للربط',
        color: 'border-cyan-400/45 bg-cyan-500/10 text-cyan-200',
        icon: Bot,
        actionLabel: 'فتح الوكيل',
        onClick: () => onOpenAgent('crm'),
      },
      {
        key: 'catalog',
        title: 'الكتالوج والمنتجات والـ QR',
        subtitle: `${productsCount} منتج/خدمة مسجلة بالمنظومة`,
        badge: productsCount > 0 ? `${productsCount} عنصر` : 'أضف منتجاتك',
        color: 'border-amber-400/45 bg-amber-500/10 text-amber-200',
        icon: ShoppingBag,
        actionLabel: 'إدارة الكتالوج',
        onClick: () => onOpenCatalog(brand?.id),
      },
    ];
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-[9990] h-screen w-screen overflow-y-auto bg-[#030916] p-4 md:p-6 text-right font-['Cairo'] space-y-4"
          : "relative w-full rounded-3xl border border-cyan-500/30 bg-[#030916]/95 p-4 md:p-5 text-right font-['Cairo'] shadow-[0_0_50px_rgba(6,182,212,0.12)] space-y-4"
      }
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm md:text-base font-black text-white flex items-center gap-2">
              <span>مساحة العمل المرنة — الخريطة الذهنية الحية</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-200 border border-cyan-400/30">
                {isAdminScope ? `وضع الماستر: ${scopedBrands.length} براند` : `براندك المستقل (${scopedBrands.length})`}
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              {isAdminScope
                ? 'عرض إمبراطورية T2OS بالكامل — حرّك الخريطة، كبّر وصغّر، اضغط على أي براند للتحكم أو التوجيه بالذكاء.'
                : 'خريطة عملك التفاعلية — استعرض متجرك، استوديو المحتوى، وكيل المبيعات، والكتالوج وأضف ملاحظاتك الحية.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-200 text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
          >
            {showInspector ? <PanelRightClose className="w-3.5 h-3.5 text-amber-300" /> : <PanelRightOpen className="w-3.5 h-3.5 text-cyan-300" />}
            <span>{showInspector ? 'إخفاء القائمة الجانبية' : 'إظهار القائمة الجانبية'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-100 text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'إغلاق ملء الشاشة' : 'ملء الشاشة'}</span>
          </button>
        {isAdminScope && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="بحث بالاسم أو القطاع..."
                className="bg-white/[0.05] border border-white/15 rounded-xl pr-8 pl-3 py-1.5 text-[11px] text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 w-44"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {SECTORS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSectorFilter(sec.id)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                    sectorFilter === sec.id
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-white/[0.04] text-slate-300 border-white/10 hover:border-cyan-400/40'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Main Layout: Interactive Zoom-Pan Canvas + Collapsible Strategic Inspector Drawer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Interactive Zoom/Pan Mind-Map Canvas */}
        <div
          dir="ltr"
          className={`${showInspector ? 'xl:col-span-8' : 'xl:col-span-12'} relative ${
            isFullscreen ? 'h-[calc(100vh-170px)] min-h-[520px]' : 'h-[500px] md:h-[560px]'
          } rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.12)_0%,rgba(2,6,23,0.98)_70%)] overflow-hidden`}
        >
          {scopedBrands.length === 0 && !isAdminScope ? (
            <div dir="rtl" className="h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                <Layers className="w-8 h-8" />
              </div>
              <div className="space-y-1 max-w-md">
                <div className="text-base font-black text-white">خريطتك الذهنية بانتظار براندك الأول</div>
                <p className="text-xs text-slate-400">
                  بمجرد تأسيس براندك، ستظهر هنا خريطة متجرك واستوديو المحتوى ووكيل المبيعات بشكل حي وتفاعلي.
                </p>
              </div>
              {onStartTrial && (
                <button
                  type="button"
                  onClick={onStartTrial}
                  className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black text-xs shadow-lg cursor-pointer"
                >
                  ✨ أسّس براندك الآن (تجربة مجانية)
                </button>
              )}
            </div>
          ) : (
            <TransformWrapper
              ref={transformRef}
              initialScale={0.88}
              minScale={0.4}
              maxScale={2.2}
              centerOnInit={true}
              limitToBounds={false}
            >
              {({ zoomIn, zoomOut, centerView }) => (
                <>
                  <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-slate-950/85 backdrop-blur-md p-1.5 rounded-2xl border border-white/15">
                    <button
                      type="button"
                      onClick={() => zoomIn()}
                      title="تكبير"
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-slate-200 cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => zoomOut()}
                      title="تصغير"
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-slate-200 cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => centerView(0.88, 180)}
                      title="توسيط الخريطة"
                      className="px-2 py-1 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-200 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Focus className="w-3.5 h-3.5" />
                      <span>توسيط</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => centerView(0.95, 180)}
                      title="إعادة الضبط"
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-slate-200 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>

                  <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
                    <div dir="rtl" className="min-w-[820px] p-8 flex flex-col items-center gap-6 select-none">
                      {/* Root Node */}
                      <div className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-indigo-500/25 border-2 border-cyan-400/60 shadow-[0_0_30px_rgba(34,211,238,0.25)] text-center">
                        <div className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                          {isAdminScope ? 'T2OS SOVEREIGN CORE' : scopedBrands.length > 1 ? 'منظومة برانداتك' : 'المركز الذكي للبراند'}
                        </div>
                        <div className="text-base font-black text-white">
                          {isAdminScope
                            ? 'نواة جارفس التنفيذية الشاملة'
                            : scopedBrands.length === 1
                              ? scopedBrands[0]?.name || 'براندك الذكي'
                              : `${scopedBrands.length} براندات تحت إدارتك`}
                        </div>
                      </div>

                      {/* Vertical Connector */}
                      <div className="w-0.5 h-5 bg-gradient-to-b from-cyan-400/70 to-white/20" />

                      {/* Admin Multi-Brand Tree OR Multi-Brand Client Tree */}
                      {(isAdminScope || scopedBrands.length > 1) && (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 w-full max-w-4xl">
                          {visibleGridBrands.map((b) => {
                            const bId = String(b?.id || b?.slug || '');
                            const isSelected = String(inspectedBrand?.id || inspectedBrand?.slug) === bId;
                            const bProds = Array.isArray(b?.productsCatalog) ? b.productsCatalog.length : Number(b?.productsCount || 0);
                            const bPosts = Array.isArray(b?.weekContentPlan) ? b.weekContentPlan.length : Number(b?.studioPostsCount || 0);
                            const bWa = Boolean(b?.whatsappConnected || b?.agentConnected);
                            const bMeta = Boolean(b?.metaConnected || b?.facebookConnected || b?.instagramConnected);
                            return (
                              <button
                                key={bId}
                                type="button"
                                onClick={() => handleNodeFocus(b)}
                                className={`p-3 rounded-2xl border text-right transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-cyan-500/20 border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.25)]'
                                    : 'bg-slate-900/85 border-white/10 hover:border-cyan-400/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-black text-white truncate">{b?.name || bId}</span>
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/10 text-cyan-200 shrink-0">
                                    {classifySector(b)}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 truncate mt-1">
                                  {b?.industry || b?.category || b?.businessType || b?.slug || bId}
                                </div>
                                <div className="flex flex-wrap items-center gap-1 mt-2 text-[9px] font-bold">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/25">
                                    {bProds} منتج
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-200 border border-purple-400/25">
                                    {bPosts} محتوى
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded border ${bWa ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30' : 'bg-white/5 text-slate-400 border-white/10'}`}>
                                    {bWa ? 'WA ✓' : 'WA —'}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded border ${bMeta ? 'bg-sky-500/15 text-sky-200 border-sky-400/30' : 'bg-white/5 text-slate-400 border-white/10'}`}>
                                    {bMeta ? 'Meta ✓' : 'Meta —'}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Inspected Brand's 4 Operational Pillars */}
                      {inspectedBrand && (
                        <>
                          <div className="w-0.5 h-5 bg-gradient-to-b from-cyan-400/50 to-emerald-400/60" />
                          <div className="w-full max-w-4xl rounded-3xl border border-white/15 bg-slate-950/75 p-4 space-y-3">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                              <span className="text-xs font-black text-cyan-300">
                                تفرعات التشغيل الحي لـ: {inspectedBrand?.name || inspectedBrand?.id}
                              </span>
                              <span className="text-[10px] text-slate-400">اضغط على أي ذراع لعرض تفاصيله الحية تحت منه</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {getPillarsForBrand(inspectedBrand).map((pillar) => {
                                const Icon = pillar.icon;
                                const isExpanded = expandedPillar === pillar.key;
                                return (
                                  <div
                                    key={pillar.key}
                                    onClick={() => setExpandedPillar((prev) => (prev === pillar.key ? null : pillar.key))}
                                    className={`p-3.5 rounded-2xl border transition cursor-pointer hover:scale-[1.01] ${pillar.color} ${isExpanded ? 'ring-2 ring-cyan-400/70' : ''}`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <Icon className="w-4 h-4 shrink-0" />
                                        <span className="text-xs font-black text-white">{pillar.title}</span>
                                      </div>
                                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-black/40 border border-white/10">
                                        {pillar.badge}
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-200/80 mt-1.5 truncate">{pillar.subtitle}</div>
                                    <div className="mt-2 flex items-center justify-between text-[10px] font-black text-white/90 gap-1">
                                      <span className="text-cyan-300">{isExpanded ? 'إخفاء التفاصيل ▲' : 'عرض التفاصيل ▼'}</span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          pillar.onClick();
                                        }}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 hover:bg-black/60 border border-white/15 cursor-pointer"
                                      >
                                        <span>{pillar.actionLabel}</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Inline Expandable Details Panel for Selected Pillar */}
                            {expandedPillar && (() => {
                              const liveUrl = resolveBrandWebUrl(inspectedBrand);
                              const catalogItems: any[] = Array.isArray(inspectedBrand.productsCatalog) ? inspectedBrand.productsCatalog : [];
                              const weekPlan: any[] = Array.isArray(inspectedBrand.weekContentPlan) ? inspectedBrand.weekContentPlan : [];
                              const waConnected = Boolean((inspectedBrand?.id === selectedBrand?.id && channelsStatus?.whatsapp) || inspectedBrand?.whatsappConnected);
                              const metaConnected = Boolean((inspectedBrand?.id === selectedBrand?.id && (channelsStatus?.facebook || channelsStatus?.instagram)) || inspectedBrand?.metaConnected || inspectedBrand?.facebookConnected);
                              const activePillarObj = getPillarsForBrand(inspectedBrand).find((p) => p.key === expandedPillar);

                              return (
                                <div className="mt-3 p-4 rounded-2xl bg-black/50 border border-cyan-400/35 space-y-3 text-right">
                                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                                    <span className="text-xs font-black text-white">
                                      تفاصيل {activePillarObj?.title || expandedPillar}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      {activePillarObj && (
                                        <button
                                          type="button"
                                          onClick={activePillarObj.onClick}
                                          className="px-3 py-1 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
                                        >
                                          <span>{activePillarObj.actionLabel}</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setExpandedPillar(null)}
                                        className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                                      >
                                        إغلاق ✕
                                      </button>
                                    </div>
                                  </div>

                                  {expandedPillar === 'storefront' && (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                        <div className="text-slate-400 text-[10px]">الرابط الحي</div>
                                        <div className="font-bold text-emerald-300 truncate">{liveUrl || 'قيد النشر'}</div>
                                      </div>
                                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                        <div className="text-slate-400 text-[10px]">حالة الاشتراك</div>
                                        <div className="font-bold text-white">{inspectedBrand.subscriptionStatus || 'active'} • {inspectedBrand.planId || '5000'}</div>
                                      </div>
                                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                        <div className="text-slate-400 text-[10px]">عناصر الكتالوج</div>
                                        <div className="font-bold text-amber-300">{catalogItems.length} عنصر</div>
                                      </div>
                                    </div>
                                  )}

                                  {expandedPillar === 'studio' && (
                                    <div className="space-y-2 text-[11px]">
                                      <div className="flex flex-wrap gap-2">
                                        <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-400/30 text-purple-200">
                                          ميتا (FB/IG): {metaConnected ? 'متصل ✓' : 'غير مربوط'}
                                        </span>
                                        <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200">
                                          يوتيوب: {inspectedBrand.youtubeConnected ? 'متصل ✓' : 'افحص من جارفس'}
                                        </span>
                                        <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-200">
                                          خطة الأسبوع: {weekPlan.length} منشور
                                        </span>
                                      </div>
                                      {weekPlan.length > 0 && (
                                        <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-slate-200 truncate">
                                          آخر منشور مجدول: {weekPlan[0]?.title || weekPlan[0]?.caption || weekPlan[0]?.day || 'جاهز للنشر'}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {expandedPillar === 'agent' && (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                        <div className="text-slate-400 text-[10px]">ربط واتساب</div>
                                        <div className="font-bold text-emerald-300">{waConnected ? 'متصل ويعمل ✓' : 'جاهز للربط بـ QR'}</div>
                                      </div>
                                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                        <div className="text-slate-400 text-[10px]">الطلبات والحجوزات</div>
                                        <div className="font-bold text-cyan-300">{Number(inspectedBrand.ordersCount || inspectedBrand.bookingsCount || 0)}</div>
                                      </div>
                                      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                                        <div className="text-slate-400 text-[10px]">رقم التواصل</div>
                                        <div className="font-bold text-white" dir="ltr">{inspectedBrand.phone || inspectedBrand.whatsapp || '--'}</div>
                                      </div>
                                    </div>
                                  )}

                                  {expandedPillar === 'catalog' && (
                                    <div className="space-y-1.5 text-[11px]">
                                      {catalogItems.length === 0 ? (
                                        <div className="text-slate-400">لا توجد منتجات مضافة بعد — اضغط إدارة الكتالوج لإضافة منتجاتك.</div>
                                      ) : (
                                        catalogItems.slice(0, 5).map((item: any, idx: number) => (
                                          <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
                                            <span className="text-white font-bold truncate">{item?.name || item?.title || `منتج ${idx + 1}`}</span>
                                            <span className="text-amber-300 font-mono shrink-0">{item?.price || item?.numericPrice || '--'}</span>
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </>
                      )}
                    </div>
                  </TransformComponent>
                </>
              )}
            </TransformWrapper>
          )}
        </div>

        {/* Collapsible Right Inspector & Strategic Sticky Notes */}
        {showInspector && (
        <div className="xl:col-span-4 flex flex-col gap-3">
          {/* Selected Node Executive Card */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-white">مفتّش العقدة المحددة</span>
              {inspectedBrand && (
                <button
                  type="button"
                  onClick={() => onOpenBrandHub(inspectedBrand.id)}
                  className="text-[10px] font-black text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  فتح غرفة البراند ↗
                </button>
              )}
            </div>
            {inspectedBrand ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-black text-white truncate">{inspectedBrand.name}</div>
                    {resolveBrandWebUrl(inspectedBrand) && (
                      <a
                        href={resolveBrandWebUrl(inspectedBrand)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-black text-emerald-300 hover:text-emerald-200 shrink-0"
                      >
                        المتجر ↗
                      </a>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {inspectedBrand.industry || inspectedBrand.category || inspectedBrand.businessType || 'نشاط تجاري متكامل'} •{' '}
                    {inspectedBrand.slug || inspectedBrand.id}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
                    <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                      <div className="text-slate-400">المنتجات / الخدمات</div>
                      <div className="font-black text-amber-300">
                        {Array.isArray(inspectedBrand.productsCatalog) ? inspectedBrand.productsCatalog.length : Number(inspectedBrand.productsCount || 0)} عنصر
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                      <div className="text-slate-400">منشورات الاستوديو</div>
                      <div className="font-black text-purple-300">
                        {Array.isArray(inspectedBrand.weekContentPlan) ? inspectedBrand.weekContentPlan.length : Number(inspectedBrand.studioPostsCount || 0)} منشور
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                      <div className="text-slate-400">الطلبات / الحجوزات</div>
                      <div className="font-black text-cyan-300">
                        {Number(inspectedBrand.ordersCount || inspectedBrand.bookingsCount || 0)}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                      <div className="text-slate-400">واتساب وميتا</div>
                      <div className="font-black text-emerald-300">
                        {inspectedBrand.whatsappConnected ? 'WA متصل' : 'WA جاهز'} •{' '}
                        {inspectedBrand.metaConnected || inspectedBrand.facebookConnected ? 'Meta متصل' : 'Meta جاهز'}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSendCommand(`حلل أداء براند ${inspectedBrand.name} واقترح خطة تحسين فورية للمبيعات والمحتوى`)
                    }
                    className="col-span-2 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500/25 to-indigo-500/25 border border-cyan-400/40 text-cyan-100 text-[11px] font-black flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    <span>تحليل وأمر تنفيذي من جارفس لهذا البراند</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStudio('calendar')}
                    className="px-2.5 py-2 rounded-xl bg-purple-500/15 border border-purple-400/35 text-purple-200 text-[10px] font-black cursor-pointer hover:bg-purple-500/25"
                  >
                    🎬 استوديو المحتوى
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAgent('crm')}
                    className="px-2.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-black cursor-pointer hover:bg-emerald-500/25"
                  >
                    🤖 وكيل المبيعات
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-2">اختر عقدة من الخريطة لعرض تفاصيلها والتحكم بها.</div>
            )}
          </div>

          {/* Persisted Custom Sticky Notes */}
          <div className="flex-1 rounded-2xl border border-amber-400/25 bg-amber-500/[0.04] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-amber-200 text-xs font-black">
                <StickyNote className="w-4 h-4 text-amber-300" />
                <span>ملاحظات الخريطة الاستراتيجية</span>
                {cloudSynced && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[9px] font-bold flex items-center gap-0.5">
                    <Cloud className="w-2.5 h-2.5" /> سحابي
                  </span>
                )}
              </div>
              <span className="text-[10px] text-amber-200/70">{inspectedNotes.length} ملاحظة</span>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addNote()}
                placeholder="أضف فكرة أو مهمة على الخريطة..."
                className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-white placeholder-slate-400 focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={addNote}
                className="p-1.5 rounded-xl bg-amber-400 text-slate-950 font-black hover:bg-amber-300 cursor-pointer"
                title="إضافة ملاحظة"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
              {inspectedNotes.length === 0 ? (
                <div className="text-[11px] text-slate-400 py-3 text-center">
                  لا توجد ملاحظات بعد — أضف ملاحظة وتُحفظ تلقائياً في مساحتك.
                </div>
              ) : (
                inspectedNotes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-black/35 border border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => toggleNote(n.id)}
                      className="flex items-center gap-2 text-right flex-1 cursor-pointer"
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${n.done ? 'text-emerald-400' : 'text-slate-500'}`}
                      />
                      <span className={`text-[11px] ${n.done ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                        {n.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(n.id)}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
