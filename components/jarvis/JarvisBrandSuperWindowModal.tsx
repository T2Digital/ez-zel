import React from 'react';
import { Bot, Calendar, ExternalLink, FileText, Layers, MessageSquare, Send, Share2, Smartphone, X } from 'lucide-react';
import { resolveBrandWebUrl } from '../../services/brandUrlResolver';

export interface JarvisBrandSuperWindowModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSelectedBrand: any;
  allBrandsList: any[];
  handleSelectBrand: (brandId: string) => void;
  handleInspectObsidianNode: (brandId: string) => void;
  newServiceTitle: string;
  setNewServiceTitle: (val: string) => void;
  newServicePrice: string;
  setNewServicePrice: (val: string) => void;
  handleAddCatalogService: () => void;
  isSavingCatalog: boolean;
  handlePublishPost: (brandId: string, index: number) => void;
  isPublishingPost: boolean;
  handleOpenWhatsAppConnectModal: () => void;
  handleOpenMetaConnectModal: () => void;
  botPromptInput: string;
  setBotPromptInput: (val: string) => void;
  handleUpdateBotPrompt: () => void;
  obsidianNodeMarkdown: string;
  setObsidianNodeMarkdown: (val: string) => void;
  isEditingObsidianMd: boolean;
  setIsEditingObsidianMd: (val: boolean) => void;
  handleSaveObsidianMarkdown: () => void;
  isSavingObsidianMd: boolean;
}

export const JarvisBrandSuperWindowModal: React.FC<JarvisBrandSuperWindowModalProps> = ({
  isOpen,
  onClose,
  currentSelectedBrand,
  allBrandsList,
  handleSelectBrand,
  handleInspectObsidianNode,
  newServiceTitle,
  setNewServiceTitle,
  newServicePrice,
  setNewServicePrice,
  handleAddCatalogService,
  isSavingCatalog,
  handlePublishPost,
  isPublishingPost,
  handleOpenWhatsAppConnectModal,
  handleOpenMetaConnectModal,
  botPromptInput,
  setBotPromptInput,
  handleUpdateBotPrompt,
  obsidianNodeMarkdown,
  setObsidianNodeMarkdown,
  isEditingObsidianMd,
  setIsEditingObsidianMd,
  handleSaveObsidianMarkdown,
  isSavingObsidianMd,
}) => {
  if (!isOpen || !currentSelectedBrand) return null;

  return (
    <div
      className="fixed inset-2 md:inset-5 z-[80] bg-[#01030b]/98 border-2 border-cyan-400/60 rounded-3xl shadow-[0_0_120px_rgba(0,240,255,0.4)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 font-['Cairo']"
      dir="rtl"
    >
      {/* Top Bar: Brand Switcher + Close */}
      <div className="flex items-center justify-between px-5 py-3 bg-[#020618] border-b border-cyan-500/35 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_15px_rgba(0,240,255,0.3)]">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm md:text-base font-black text-white flex items-center gap-2">
              نافذة القيادة المتعددة لبراند: <span className="text-cyan-300">{currentSelectedBrand.name}</span>
              <span className="text-[10px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 px-2 py-0.5 rounded-full">
                4 نوافذ حية • العقل الثاني
              </span>
            </h2>
            <p className="text-[11px] text-white/60">
              عرض وتحكم متزامن في: متجر وتطبيق البراند PWA • تقويم وتصميمات تيتو ستوديو • وكيل الواتساب وميتا • عقدة أوبسيديان الحية
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={currentSelectedBrand.id}
            onChange={(e) => {
              handleSelectBrand(e.target.value);
              handleInspectObsidianNode(e.target.value);
            }}
            className="bg-[#01040f] border border-cyan-500/50 text-cyan-200 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-none"
          >
            {allBrandsList.map((b: any) => (
              <option key={b.id || b.slug} value={b.id || b.slug}>
                {b.name} ({b.businessType || b.category || 'نشاط تجاري'})
              </option>
            ))}
          </select>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/25 text-white/70 hover:text-rose-300 border border-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 4-Window Fiber-Optic Grid Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 overflow-y-auto bg-[#010208]">
        {/* WINDOW 1: STOREFRONT PWA & LIVE CATALOG EDITOR */}
        <div className="rounded-2xl bg-[#020614] border border-blue-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(59,130,246,0.15)]">
          <div className="flex items-center justify-between pb-2 border-b border-blue-500/25">
            <span className="text-xs font-black text-blue-300 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-blue-400" />
              النافذة 1: متجر وتطبيق البراند الرسمي (PWA Storefront)
            </span>
            <button
              onClick={() => window.open(resolveBrandWebUrl(currentSelectedBrand), '_blank', 'noopener,noreferrer')}
              className="px-2.5 py-1 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-[10px] font-black flex items-center gap-1 transition"
            >
              <ExternalLink className="w-3 h-3" />
              <span>فتح المتجر في تبويب مستقل</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-mono">
            <div className="p-2 rounded-xl bg-black/60 border border-white/10">
              <span className="text-white/40 block text-[8.5px]">المسار المباشر</span>
              <span className="text-cyan-300 font-bold truncate block">/store/{currentSelectedBrand.slug || currentSelectedBrand.id}</span>
            </div>
            <div className="p-2 rounded-xl bg-black/60 border border-white/10">
              <span className="text-white/40 block text-[8.5px]">واتساب المبيعات</span>
              <span className="text-cyan-400 font-bold block">{currentSelectedBrand.phone || 'غير محدد'}</span>
            </div>
            <div className="p-2 rounded-xl bg-black/60 border border-white/10">
              <span className="text-white/40 block text-[8.5px]">عناصر الكتالوج</span>
              <span className="text-amber-300 font-bold block">{(currentSelectedBrand.productsCatalog || []).length || 4} خدمات/منتجات</span>
            </div>
          </div>

          <div className="flex-1 max-h-40 overflow-y-auto space-y-1.5 pr-1">
            {((currentSelectedBrand.productsCatalog && currentSelectedBrand.productsCatalog.length > 0)
              ? currentSelectedBrand.productsCatalog
              : [
                  { name: 'الخدمة الرئيسية الأولى', price: 'حسب الطلب', description: 'خدمة فورية مع ضمان الجودة' },
                  { name: 'العرض المتكامل المميز', price: 'حسب الطلب', description: 'شاملة المتابعة والدعم الكامل' },
                ]
            ).map((item: any, i: number) => (
              <div key={i} className="p-2 rounded-xl bg-black/50 border border-white/5 flex items-center justify-between text-xs">
                <span className="font-bold text-white truncate">{item.name || item.title}</span>
                <span className="font-mono text-cyan-400 font-bold shrink-0">{item.price || 'حسب الطلب'}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-1.5 pt-2 border-t border-blue-500/20">
            <input
              type="text"
              value={newServiceTitle}
              onChange={(e) => setNewServiceTitle(e.target.value)}
              placeholder="إضافة منتج/خدمة جديدة للمتجر..."
              className="flex-1 px-2.5 py-1.5 rounded-xl bg-black/70 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={newServicePrice}
              onChange={(e) => setNewServicePrice(e.target.value)}
              placeholder="السعر"
              className="w-24 px-2.5 py-1.5 rounded-xl bg-black/70 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
            />
            <button
              onClick={handleAddCatalogService}
              disabled={isSavingCatalog || !newServiceTitle.trim()}
              className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs transition disabled:opacity-40"
            >
              + إضافة
            </button>
          </div>
        </div>

        {/* WINDOW 2: TITO STUDIO 7-DAY CONTENT CALENDAR & VISUAL DESIGN */}
        <div className="rounded-2xl bg-[#020614] border border-cyan-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(0,240,255,0.15)]">
          <div className="flex items-center justify-between pb-2 border-b border-cyan-500/25">
            <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-cyan-400" />
              النافذة 2: تقويم وتصميمات تيتو ستوديو السحابي (7 أيام Omni-CTA)
            </span>
            <button
              onClick={() => handlePublishPost(currentSelectedBrand.id, 0)}
              disabled={isPublishingPost}
              className="px-2.5 py-1 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-[10px] font-black flex items-center gap-1 transition"
            >
              <Send className="w-3 h-3" />
              <span>{isPublishingPost ? 'جاري النشر...' : 'نشر بوست اليوم'}</span>
            </button>
          </div>

          <div className="flex-1 max-h-56 overflow-y-auto space-y-2 pr-1">
            {(currentSelectedBrand.weekContentPlan || []).map((post: any, idx: number) => (
              <div key={idx} className="p-2.5 rounded-xl bg-black/60 border border-cyan-500/25 flex items-start gap-2.5">
                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt={post.day}
                    className="w-14 h-14 rounded-lg object-cover border border-cyan-500/30 shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black text-cyan-300">
                      {post.day} • {post.contentType}
                    </span>
                    <span className="text-[9px] font-mono text-cyan-300 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/30">
                      {post.ctaBadge || 'Omni-CTA'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white truncate mt-0.5">🎯 {post.hook}</p>
                  <p className="text-[10px] text-white/60 line-clamp-1">{post.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* WINDOW 3: WHATSAPP VOICE AGENT, META GRAPH & LIVE CHANNELS */}
        <div className="rounded-2xl bg-[#020614] border border-cyan-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(0,240,255,0.15)]">
          <div className="flex items-center justify-between pb-2 border-b border-cyan-500/25">
            <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-cyan-400" />
              النافذة 3: وكيل الواتساب الصوتي وقنوات ميتا
            </span>
            <span className="text-[10px] font-bold bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-500/30">
              نشط 24/7
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleOpenWhatsAppConnectModal}
              className="p-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-black flex items-center justify-center gap-2 transition"
            >
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              <span>ربط واتساب (كود / QR)</span>
            </button>
            <button
              onClick={handleOpenMetaConnectModal}
              className="p-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-200 text-xs font-black flex items-center justify-center gap-2 transition"
            >
              <Share2 className="w-4 h-4 text-indigo-400" />
              <span>ربط فيسبوك وإنستجرام</span>
            </button>
          </div>

          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={botPromptInput}
              onChange={(e) => setBotPromptInput(e.target.value)}
              placeholder="توجيه فوري لوكيل الواتساب (مثال: قدم خصم 20% اليوم)..."
              className="flex-1 px-3 py-2 rounded-xl bg-black/70 border border-white/15 text-white text-xs focus:outline-none focus:border-cyan-400"
            />
            <button
              onClick={handleUpdateBotPrompt}
              disabled={isSavingCatalog || !botPromptInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xs transition disabled:opacity-40"
            >
              تحديث الأيجنت
            </button>
          </div>
        </div>

        {/* WINDOW 4: OBSIDIAN SECOND BRAIN MARKDOWN NODE (TWO-WAY SYNC) */}
        <div className="rounded-2xl bg-[#020614] border border-fuchsia-500/40 p-4 flex flex-col gap-3 shadow-[0_0_25px_rgba(217,70,239,0.15)]">
          <div className="flex items-center justify-between pb-2 border-b border-fuchsia-500/25">
            <span className="text-xs font-black text-fuchsia-300 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-fuchsia-400" />
              النافذة 4: عقدة أوبسيديان الحية (<code className="text-cyan-300 font-mono">{currentSelectedBrand.id}.md</code>)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsEditingObsidianMd(!isEditingObsidianMd)}
                className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-500/40 text-[10px] font-bold"
              >
                {isEditingObsidianMd ? 'معاينة' : '✏️ تحرير العقدة'}
              </button>
              {isEditingObsidianMd && (
                <button
                  onClick={handleSaveObsidianMarkdown}
                  disabled={isSavingObsidianMd}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-[10px] font-black"
                >
                  {isSavingObsidianMd ? 'حفظ...' : '💾 حفظ ومزامنة'}
                </button>
              )}
            </div>
          </div>

          {isEditingObsidianMd ? (
            <textarea
              value={obsidianNodeMarkdown}
              onChange={(e) => setObsidianNodeMarkdown(e.target.value)}
              rows={7}
              className="w-full flex-1 text-[10.5px] font-mono text-cyan-100 bg-[#01030a] p-3 rounded-xl border border-fuchsia-400/50 focus:outline-none leading-relaxed text-right"
            />
          ) : (
            <pre className="w-full flex-1 max-h-44 overflow-y-auto text-[10.5px] font-mono text-cyan-100/85 bg-[#01030a] p-3 rounded-xl border border-white/10 whitespace-pre-wrap leading-relaxed text-right">
              {obsidianNodeMarkdown ||
                `# ${currentSelectedBrand.name}\n- **Storefront PWA**: [[Storefront_${currentSelectedBrand.id}|/store/${currentSelectedBrand.slug || currentSelectedBrand.id}]]\n- **Tito Studio Calendar**: [[Studio_Calendar_${currentSelectedBrand.id}|7 Days Active]]\n- **WhatsApp Agent**: [[WA_Agent_${currentSelectedBrand.id}|Connected 24/7]]`}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
