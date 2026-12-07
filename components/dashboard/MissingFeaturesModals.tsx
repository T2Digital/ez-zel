import React from 'react';
import { X } from 'lucide-react';
import ShadowVisual from '../ShadowVisual';

export const ResearchCenterModal = ({ onClose }: { onClose: () => void }) => (
    <div className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-xl flex items-center justify-center p-2 md:p-6 animate-in fade-in zoom-in">
        <div className="w-full max-w-2xl bg-[#050505] border border-blue-500/25 rounded-[32px] p-6 relative shadow-[0_0_50px_rgba(59,130,246,0.12)] text-center font-['Cairo']">
            <button onClick={onClose} className="absolute top-5 left-5 p-2 bg-white/5 rounded-full hover:bg-white/10 text-white/50 hover:text-white">
                <X className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-black text-cyan-400 mb-2">مركز الأبحاث الموحد انتقل إلى غرفة قيادة جارفس</h2>
            <p className="text-xs text-white/70 leading-relaxed">تم دمج أبحاث السوق والـ RAG والذاكرة الكونية داخل الخريطة الذهنية المرنة ومحطة جارفس المركزية بدلاً من النوافذ المكررة.</p>
        </div>
    </div>
);

export const AdvisoryBoardModal = ({ onClose }: { onClose: () => void }) => (
    <div className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-xl flex items-center justify-center p-2 md:p-6 animate-in fade-in zoom-in">
        <div className="w-full max-w-2xl bg-[#050505] border border-amber-500/25 rounded-[32px] p-6 relative shadow-[0_0_50px_rgba(245,158,11,0.12)] text-center font-['Cairo']">
            <button onClick={onClose} className="absolute top-5 left-5 p-2 bg-white/5 rounded-full hover:bg-white/10 text-white/50 hover:text-white">
                <X className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-black text-amber-400 mb-2">المجلس التنفيذي يعمل الآن عبر حلقات جارفس الوكيلية</h2>
            <p className="text-xs text-white/70 leading-relaxed">يمكنك توجيه أوامر التحليل والتنفيذ متعددة الخطوات مباشرة لجارفس وسيستدعي الوكلاء والبيانات الحية لحظياً.</p>
        </div>
    </div>
);

export const HologramModal = ({ onClose }: { onClose: () => void }) => (
    <div className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center animate-in fade-in zoom-in p-6">
         <button onClick={onClose} className="absolute top-6 left-6 p-3 bg-white/10 rounded-full hover:bg-white/20 z-50 transition-all text-white">
             <X className="w-6 h-6" />
         </button>
         <h2 className="absolute top-10 right-10 text-xl md:text-3xl font-black text-purple-400 tracking-widest uppercase z-40 drop-shadow-[0_0_20px_rgba(168,85,247,0.5)]">Hologram Engine</h2>
         
         <div className="relative w-full h-full flex flex-col items-center justify-center transform scale-125">
             <ShadowVisual pulse="spiritual" size="normal" />
         </div>
         
         <div className="absolute bottom-10 left-1/2 -translate-x-1/2 text-center z-40">
            <p className="text-white/50 text-sm font-bold uppercase tracking-[0.4em] mb-2">النواة الهولوجرامية نشطة</p>
         </div>
    </div>
);
