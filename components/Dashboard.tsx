import React, { useEffect, useState, useRef } from 'react';
import { Brain, Target, Zap, Activity, Clock, Database, CheckCircle2, Globe, BookOpen, Lightbulb, Play, Pause, DollarSign, MessageSquare, LogOut, ChevronRight, Fingerprint, Crown, User, Briefcase, Cpu, Link as LinkIcon, Save, X, Trash2, Megaphone, ExternalLink, Info, Shield, Terminal, FolderOpen, Wallet, Mic, Music } from 'lucide-react';
import { shadowDB, DBTask, DBFact, UserProfile } from '../services/dbService';
import { isMasterAdminEmail } from '../services/adminIdentity';
import { playShadowVoice, stopVoice, getShadowVoice } from '../services/geminiService';
import SovereignVault from './SovereignVault';
import ApiKeysVault from './dashboard/ApiKeysVault';
import SystemOverride from './dashboard/SystemOverride';
import WorkspaceExplorer from './WorkspaceExplorer';
import { MemoryVault } from './MemoryVault';
import { TasksModal } from './dashboard/TasksModal';
import { WorkspaceModal } from './dashboard/WorkspaceModal';
import { BrandManagerModal } from './dashboard/BrandManagerModal';
import { ShadowWalletModal } from './dashboard/ShadowWalletModal';
import { LiveSessionModal } from './dashboard/LiveSessionModal';
import { BrainRouterModal } from './dashboard/BrainRouterModal';
import { ProactiveReportsModal } from './dashboard/ProactiveReportsModal';
import { SocialMatrixModal } from './dashboard/SocialMatrixModal';
import { ContactsManagerModal } from './dashboard/ContactsManagerModal';
const TafraDashboard = React.lazy(() => import('./TafraDashboard').then(m => ({ default: m.TafraDashboard })));
const JarvisBrandCommandHub = React.lazy(() => import('./jarvis/JarvisBrandCommandHub').then(m => ({ default: m.JarvisBrandCommandHub })));
import { Network, ActivitySquare, Share2, Orbit, Users, Phone } from 'lucide-react';
import { ResearchCenterModal, AdvisoryBoardModal, HologramModal } from './dashboard/MissingFeaturesModals';
import { AutonomousManager } from './AutonomousManager';
import { HumanVoiceToneModal } from './chat/HumanVoiceToneModal';

// --- ORBITAL UI COMPONENTS ---
const OrbitalStyles = () => (
    <style>
        {`
            @keyframes float-depth {
              0%, 100% { transform: translateY(0px) scale(1.0); }
              50% { transform: translateY(-15px) scale(1.1); filter: drop-shadow(0 20px 30px rgba(0,0,0,0.5)); }
            }
            @keyframes core-pulse {
              0%, 100% { transform: translate(-50%, -50%) scale(1); box-shadow: 0 0 80px rgba(168,85,247,0.3); }
              50% { transform: translate(-50%, -50%) scale(1.05); box-shadow: 0 0 120px rgba(168,85,247,0.6); }
            }
            .floater {
              animation: float-depth 6s ease-in-out infinite alternate;
              transform-style: preserve-3d;
              will-change: transform;
            }
            .scrollbar-hide::-webkit-scrollbar {
              display: none;
            }
        `}
    </style>
);

interface SatelliteProps {
    id: string;
    icon?: any;
    label: string;
    value?: string | number;
    colorClass: string;
    bgClass: string;
    borderClass: string;
    onClick?: () => void;
    size?: string;
    onDragStart: (id: string, e: React.PointerEvent) => void;
}

const SatelliteCard: React.FC<SatelliteProps> = ({ id, icon: Icon, label, value, colorClass, bgClass, borderClass, onClick, size = 'w-20 h-20 lg:w-24 lg:h-24', onDragStart }) => (
    <div 
        role="button"
        tabIndex={0}
        aria-label={label}
        onPointerDown={(e) => onDragStart(id, e)}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick?.();
          }
        }}
        className={`group relative ${size} rounded-full flex flex-col items-center justify-center cursor-pointer transition-transform hover:scale-125 shadow-lg ${bgClass} ${borderClass} border backdrop-blur-md canvas-bypass focus:outline-none focus:ring-2 focus:ring-cyan-400`}
    >
        {Icon && <Icon className={`${value !== undefined ? 'w-7 h-7 lg:w-9 lg:h-9' : 'w-1/2 h-1/2'} ${colorClass} relative z-10 transition-transform duration-[10s] ease-linear`} />}
        {value !== undefined && <div className={`mt-0.5 font-black text-xs lg:text-base leading-none ${colorClass}`}>{value}</div>}
        <div className="absolute -bottom-14 opacity-0 group-hover:opacity-100 transition-all pointer-events-none flex flex-col items-center z-50">
             <span className={`text-xs lg:text-sm font-bold ${colorClass} bg-black/90 px-3 py-1.5 rounded-xl border ${borderClass} whitespace-nowrap shadow-[0_10px_30px_rgba(0,0,0,0.8)] uppercase tracking-widest`}>
                 {label}
             </span>
        </div>
        <div className="absolute inset-0 rounded-full border border-white/5 opacity-50 group-hover:animate-ping"></div>
    </div>
);

interface Props {
  user: UserProfile;
  initialAction?: string | null;
  onClearAction?: () => void;
  onOpenChat: () => void;
  onOpenJarvis?: () => void;
  onOpenAffiliate: () => void;
  onLogout: () => void;
  onUpgrade?: () => void; 
  onStartAffiliate?: () => void; 
  onOpenWorkspace?: () => void;
}

const ORBIT_RADII = [225, 355, 485];
const ORBIT_SPEEDS = [0.005, -0.003, 0.002]; // radians per frame

import { VoiceSecurityGate } from './VoiceSecurityGate';

  // inside the Dashboard functional component:
const Dashboard: React.FC<Props> = ({ user, initialAction, onClearAction, onOpenChat, onOpenJarvis, onOpenAffiliate, onLogout, onUpgrade, onStartAffiliate, onOpenWorkspace }) => {
  const [tasks, setTasks] = useState<DBTask[]>([]);
  const [memory, setMemory] = useState<DBFact[]>([]);
  const [syncRate, setSyncRate] = useState(0);
  const [liveSync, setLiveSync] = useState("0.00");
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'playing'>('idle');
  
  // Voice Gate
  const [pendingSecureAction, setPendingSecureAction] = useState<'nexus' | 'admin' | null>(null);

  // Nexus / IoT Modal State
  const [showNexusConfig, setShowNexusConfig] = useState(false);
  const [iotActions, setIotActions] = useState<{ [key: string]: string }>(user.iotActions || {});
  const [newActionKey, setNewActionKey] = useState('');
  const [newActionUrl, setNewActionUrl] = useState('');

  // Vault State
  const [showVault, setShowVault] = useState(false);
  const [showApiVault, setShowApiVault] = useState(false);
  const [showSystemOverride, setShowSystemOverride] = useState(false);
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [showTasksModal, setShowTasksModal] = useState(false);
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [showBrandsModal, setShowBrandsModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showAutonomousManager, setShowAutonomousManager] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [showBrainRouter, setShowBrainRouter] = useState(false);
  const [showProactiveReports, setShowProactiveReports] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [showHologram, setShowHologram] = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [showAdvisory, setShowAdvisory] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [showTafraDashboard, setShowTafraDashboard] = useState(false);
  const [showHumanVoiceModal, setShowHumanVoiceModal] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Identity Resolver
  const getIdentity = () => {
      if (user.phone === 'GUEST') return { label: 'زائر مؤقت', sub: 'Guest Access', color: 'text-white/60', bg: 'bg-white/10', border: 'border-white/10', icon: User };
      if (user.affiliate?.isMarketer && user.tier === 'lite') return { label: 'شريك نجاح', sub: 'Affiliate Partner', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: Briefcase };
      if (isMasterAdminEmail(user.email)) return { label: 'الماستر', sub: 'System Admin', color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20', icon: Crown };
      return { label: 'عضو نخبة', sub: 'Sovereign Tier', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', icon: Fingerprint };
  };
  const identity = getIdentity();
  const isAdmin = isMasterAdminEmail(user.email);

  // ORBITAL DRAG & DROP STATE (Balanced 6 / 8 / 11 distribution with zero center/ring overlap)
  const [orbitMap, setOrbitMap] = useState<Record<string, number>>({
      'brands': 0, 'tasks': 0, 'memory': 0, 'phone_agent': 0, 'sync': 0, 'wallet': 0,
      'live': 1, 'identity': 1, 'affiliate': 1, 'social': 1, 'contacts': 1, 'hologram': 1, 'research': 1, 'advisory': 1,
      'override': 2, 'tafra': 2, 'brains': 2, 'reports': 2, 'vault': 2, 'nexus': 2, 'workspace': 2,
      'human_voice': 2, 'voice': 2, 'upgrade': 2, 'logout': 2
  });

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const dragStartTimer = useRef<any>(null);
  const dragStartPos = useRef<{ x: number, y: number } | null>(null);
  const satelliteRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const orbitAngles = useRef<number[]>([0, 0, 0]);

  // Keep latest state mapped for RAF
  const activeOrbitGroups = useRef<Record<number, any[]>>({ 0: [], 1: [], 2: [] });
  const activeDraggingId = useRef(draggingId);
  const activeDragPos = useRef(dragPos);

  useEffect(() => { activeDraggingId.current = draggingId; activeDragPos.current = dragPos; }, [draggingId, dragPos]);

  useEffect(() => {
      setLiveSync(Number(syncRate || 0).toFixed(2));
  }, [syncRate]);

  useEffect(() => {
      let frame: number;
      const loop = () => {
          orbitAngles.current[0] += ORBIT_SPEEDS[0];
          orbitAngles.current[1] += ORBIT_SPEEDS[1];
          orbitAngles.current[2] += ORBIT_SPEEDS[2];
          
          Object.keys(activeOrbitGroups.current).forEach(orbitIdxStr => {
              const orbitIdx = parseInt(orbitIdxStr);
              const items = activeOrbitGroups.current[orbitIdx];
              const r = ORBIT_RADII[orbitIdx];
              const currentAngleOffset = orbitAngles.current[orbitIdx];
              
              items.forEach((item, i) => {
                  const el = satelliteRefs.current[item.id];
                  if (!el) return;

                  if (activeDraggingId.current === item.id) {
                      el.style.transform = `translate3d(${activeDragPos.current.x}px, ${activeDragPos.current.y}px, 0)`;
                  } else {
                      const spreadAngle = (Math.PI * 2) / items.length;
                      const elementAngle = currentAngleOffset + (spreadAngle * i);
                      const x = Math.cos(elementAngle) * r;
                      const y = Math.sin(elementAngle) * r;
                      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
                  }
              });
          });
          
          frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(frame);
  }, []);

  const handlePointerDown = (id: string, e: React.PointerEvent) => {
      // Long press detection
      e.stopPropagation();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      
      const scale = rect.width / 1200;
      const x = (e.clientX - rect.left - rect.width / 2) / scale;
      const y = (e.clientY - rect.top - rect.height / 2) / scale;
      
      dragStartPos.current = { x: e.clientX, y: e.clientY };
      
      dragStartTimer.current = setTimeout(() => {
          setDraggingId(id);
          setDragPos({ x, y });
      }, 250); // 250ms long press to drag
  };

  const handleGlobalPointerMove = (e: PointerEvent) => {
      if (!draggingId && dragStartTimer.current && dragStartPos.current) {
          const dx = e.clientX - dragStartPos.current.x;
          const dy = e.clientY - dragStartPos.current.y;
          if (Math.hypot(dx, dy) > 10) {
              clearTimeout(dragStartTimer.current);
              dragStartTimer.current = null;
          }
      }
      if (draggingId) {
          const rect = containerRef.current?.getBoundingClientRect();
          if (!rect) return;
          const scale = rect.width / 1200;
          const x = (e.clientX - rect.left - rect.width / 2) / scale;
          const y = (e.clientY - rect.top - rect.height / 2) / scale;
          setDragPos({ x, y });
      }
  };

  const handleGlobalPointerUp = (e: PointerEvent) => {
      if (dragStartTimer.current) {
          clearTimeout(dragStartTimer.current);
          dragStartTimer.current = null;
      }
      if (draggingId) {
          // Snap to nearest orbit
          const dist = Math.hypot(dragPos.x, dragPos.y);
          let targetOrbit = 0;
          let minDist = Infinity;
          ORBIT_RADII.forEach((r, i) => {
              const d = Math.abs(dist - r);
              if (d < minDist) {
                  minDist = d;
                  targetOrbit = i;
              }
          });
          
          setOrbitMap(prev => ({ ...prev, [draggingId]: targetOrbit }));
          setDraggingId(null);
      }
  };

  useEffect(() => {
      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handleGlobalPointerUp);
      return () => {
          window.removeEventListener('pointermove', handleGlobalPointerMove);
          window.removeEventListener('pointerup', handleGlobalPointerUp);
      };
  }, [draggingId, dragPos]);

  useEffect(() => {
      if (initialAction) {
          if (initialAction === 'open_vault') setShowVault(true);
          else if (initialAction === 'open_nexus') setShowNexusConfig(true);
          if (onClearAction) onClearAction();
      }
      loadData();
  }, [initialAction]);

  useEffect(() => {
      const handleDbUpdate = () => {
          console.log("[Dashboard Sync] Live update triggered!");
          loadData();
      };

      const handleOpenModal = (e: Event) => {
          const customEvent = e as CustomEvent;
          const modal = customEvent.detail?.modal;
          if (modal) {
              console.log(`[Dashboard Sync] Direct modal navigation: ${modal}`);
              if (modal === 'tasks') setShowTasksModal(true);
              else if (modal === 'memory') setShowMemoryModal(true);
              else if (modal === 'contacts') setShowContacts(true);
              else if (modal === 'brands') setShowBrandsModal(true);
              else if (modal === 'wallet') setShowWalletModal(true);
              else if (modal === 'live') setShowLiveModal(true);
              else if (modal === 'workspace') setShowWorkspace(true);
              else if (modal === 'vault') setShowVault(true);
              else if (modal === 'api_vault') setShowApiVault(true);
              else if (modal === 'brain_router') setShowBrainRouter(true);
              else if (modal === 'social') setShowSocialModal(true);
              else if (modal === 'hologram') setShowHologram(true);
              else if (modal === 'research') setShowResearch(true);
              else if (modal === 'advisory') setShowAdvisory(true);
              else if (modal === 'tafra') setShowTafraDashboard(true);
              else if (modal === 'autonomous' || modal === 'jarvis') setShowAutonomousManager(true);
          }
      };

      window.addEventListener('shadow_db_updated', handleDbUpdate);
      window.addEventListener('shadow_open_modal', handleOpenModal);

      return () => {
          window.removeEventListener('shadow_db_updated', handleDbUpdate);
          window.removeEventListener('shadow_open_modal', handleOpenModal);
      };
  }, [user.phone, user.email]);

  const loadData = async () => {
        const [allTasks, allMemory, rate] = await Promise.all([
            shadowDB.getTasks(user.phone), 
            shadowDB.getMemory(user.phone),
            shadowDB.getSyncStats()
        ]);
        setTasks(allTasks.reverse());
        setMemory(allMemory.reverse());
        setSyncRate(rate);
  };

  const handleVoiceGreeting = async () => {
      setVoiceStatus('playing');
      const name = user.name.split(' ')[0];
      const gender = user.voicePreference || 'male'; 
      const greeting = `يا ريس، أنا مش مجرد تطبيق.. أنا ظلك.
      عقلك التاني اللي مبيناش.
      شيل من دماغك، وارميه عليا.
      أنا هنا عشان أحفظ أسرارك، وأدير حياتك، وأخليك دايماً سابق بخطوة.
      صباحك زي الفل يا ${name}.. أنا جاهز.`;
      await playShadowVoice(greeting, gender, undefined, () => setVoiceStatus('idle'));
  };

  const toggleVoice = () => {
      if (voiceStatus === 'playing') { stopVoice(); setVoiceStatus('idle'); } else { handleVoiceGreeting(); }
  };

  // Nexus Config
  const saveAction = async () => {
      if (!newActionKey || !newActionUrl) return;
      const cleanKey = newActionKey.trim().replace(/\s+/g, '_').toLowerCase();
      const updatedActions = { ...iotActions, [cleanKey]: newActionUrl };
      setIotActions(updatedActions);
      await shadowDB.saveProfile({ ...user, iotActions: updatedActions });
      setNewActionKey('');
      setNewActionUrl('');
  };

  const deleteAction = async (key: string) => {
      const updatedActions = { ...iotActions };
      delete updatedActions[key];
      setIotActions(updatedActions);
      await shadowDB.saveProfile({ ...user, iotActions: updatedActions });
  };

  // Full Sovereign Orbital Satellites (Restored all 22 orbital icons across the 3 rings)
  const allItems = [
      { id: 'tasks', icon: Target, label: "المهام النشطة", value: tasks.filter(t => t.status === 'pending').length, colorClass: "text-blue-400", bgClass: "bg-blue-500/10", borderClass: "border-blue-500/30", onClick: () => setShowTasksModal(true) },
      { id: 'phone_agent', icon: Phone, label: "الوكيل الهاتفي الذكي", colorClass: "text-emerald-400", bgClass: "bg-emerald-500/10", borderClass: "border-emerald-500/30", onClick: () => setShowAutonomousManager(true) },
      { id: 'memory', icon: Database, label: "خزنة الذاكرة", value: memory.length, colorClass: "text-purple-400", bgClass: "bg-purple-500/10", borderClass: "border-purple-500/30", onClick: () => setShowMemoryModal(true) },
      { id: 'contacts', icon: Users, label: "جهات الاتصال", colorClass: "text-cyan-400", bgClass: "bg-cyan-500/10", borderClass: "border-cyan-500/30", onClick: () => setShowContacts(true) },
      { id: 'social', icon: Share2, label: "مصفوفة السوشيال", colorClass: "text-pink-400", bgClass: "bg-pink-500/10", borderClass: "border-pink-500/30", onClick: () => setShowSocialModal(true) },
      ...(user.phone !== 'GUEST' ? [
          { id: 'brands', icon: Briefcase, label: "غرفة قيادة براندي", value: undefined, colorClass: "text-cyan-400", bgClass: "bg-cyan-500/15", borderClass: "border-cyan-500/40", onClick: () => setShowBrandsModal(true) },
          { id: 'wallet', icon: Wallet, label: "المحفظة السيادية", colorClass: "text-amber-400", bgClass: "bg-amber-500/10", borderClass: "border-amber-500/30", onClick: () => setShowWalletModal(true) },
          { id: 'live', icon: Mic, label: "المستشار الصوتي (جارفيس)", colorClass: "text-blue-400", bgClass: "bg-blue-500/10", borderClass: "border-blue-500/30", onClick: () => setShowLiveModal(true) },
          { id: 'hologram', icon: Orbit, label: "الهولوجرام والفضاء", colorClass: "text-cyan-300", bgClass: "bg-cyan-500/10", borderClass: "border-cyan-500/30", onClick: () => setShowHologram(true) },
          { id: 'research', icon: Globe, label: "مركز الأبحاث", colorClass: "text-teal-400", bgClass: "bg-teal-500/10", borderClass: "border-teal-500/30", onClick: () => setShowResearch(true) },
          { id: 'advisory', icon: Users, label: "المجلس الاستشاري", colorClass: "text-violet-400", bgClass: "bg-violet-500/10", borderClass: "border-violet-500/30", onClick: () => setShowAdvisory(true) },
      ] : []),
      { id: 'sync', icon: Activity, label: "معدل التزامن العصبي", value: `${liveSync}%`, colorClass: "text-emerald-400", bgClass: "bg-emerald-500/10", borderClass: "border-emerald-500/30", onClick: loadData },
      { id: 'identity', icon: identity.icon, label: identity.label, colorClass: identity.color, bgClass: identity.bg, borderClass: identity.border, onClick: () => setShowVault(true) },
      { id: 'affiliate', icon: user.phone === 'GUEST' ? Megaphone : DollarSign, label: user.phone === 'GUEST' ? "سوق للظل واربح" : "بيزنس العيلة (تسويق)", colorClass: "text-emerald-400", bgClass: "bg-emerald-500/10", borderClass: "border-emerald-500/30", onClick: user.phone === 'GUEST' ? onStartAffiliate : onOpenAffiliate },
      ...(user.tier !== 'sovereign' ? [
          { id: 'upgrade', icon: Crown, label: "الباقة والترقية", colorClass: "text-amber-300", bgClass: "bg-amber-500/15", borderClass: "border-amber-500/35", onClick: onUpgrade }
      ] : []),
      { id: 'human_voice', icon: Mic, label: "نبرة صوت الظل 🎙️", colorClass: "text-emerald-300", bgClass: "bg-emerald-500/15", borderClass: "border-emerald-400/40", onClick: () => setShowHumanVoiceModal(true) },
      { id: 'voice', icon: voiceStatus === 'playing' ? Pause : Play, label: voiceStatus === 'playing' ? "إيقاف التحية الصوتية" : "التحية الصوتية للظل", colorClass: "text-amber-400", bgClass: "bg-amber-500/10", borderClass: "border-amber-500/30", onClick: toggleVoice },
      ...(isAdmin ? [
          { id: 'override', icon: Terminal, label: "لوحة الحوكمة (Admin HQ)", colorClass: "text-red-400", bgClass: "bg-red-900/20", borderClass: "border-red-500/35", onClick: () => setPendingSecureAction('admin') },
          { id: 'tafra', icon: Cpu, label: "مختبر الطفرة ⚡", colorClass: "text-purple-400", bgClass: "bg-purple-500/10", borderClass: "border-purple-500/30", onClick: () => setShowTafraDashboard(true) },
          { id: 'brains', icon: Network, label: "توجيه العقول", colorClass: "text-indigo-400", bgClass: "bg-indigo-500/10", borderClass: "border-indigo-500/30", onClick: () => setShowBrainRouter(true) },
          { id: 'reports', icon: ActivitySquare, label: "التقارير الاستباقية", colorClass: "text-amber-400", bgClass: "bg-amber-500/10", borderClass: "border-amber-500/30", onClick: () => setShowProactiveReports(true) },
          { id: 'vault', icon: Shield, label: "مفاتيح API", colorClass: "text-rose-400", bgClass: "bg-rose-500/10", borderClass: "border-rose-500/30", onClick: () => setShowApiVault(true) },
          { id: 'nexus', icon: LinkIcon, label: "بوابة Nexus IoT", colorClass: "text-cyan-400", bgClass: "bg-cyan-500/10", borderClass: "border-cyan-500/30", onClick: () => setPendingSecureAction('nexus') },
          { id: 'workspace', icon: FolderOpen, label: "مساحة العمل", colorClass: "text-purple-400", bgClass: "bg-purple-900/20", borderClass: "border-purple-500/30", onClick: onOpenWorkspace }
      ] : []),
      { id: 'logout', icon: LogOut, label: "خروج مؤقت", colorClass: "text-gray-400", bgClass: "bg-white/5", borderClass: "border-white/10", onClick: onLogout }
  ];

  // Group items by orbit
  const orbitGroups: { [key: number]: typeof allItems } = { 0: [], 1: [], 2: [] };
  allItems.forEach(item => {
      let o = orbitMap[item.id];
      if (o === undefined) o = 1; // default fallback
      orbitGroups[o].push(item);
  });
  activeOrbitGroups.current = orbitGroups;

  return (
    <div className="fixed inset-0 w-full h-full bg-transparent text-white font-['Cairo'] overflow-hidden flex items-center justify-center select-none touch-none">
        <OrbitalStyles />
        
        {/* Responsive scaling container (fits cleanly inside 1440x900 without clipping top/bottom rings) */}
        <div ref={containerRef} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1200px] h-[1200px] pointer-events-none flex items-center justify-center scale-[0.32] sm:scale-[0.48] md:scale-[0.62] lg:scale-[0.70] xl:scale-[0.76] 2xl:scale-[0.88]" style={{ transformOrigin: 'center center' }}>
            
            {/* Draw Ring Lines */}
            {ORBIT_RADII.map((r, i) => (
                <div key={i} className={`absolute inset-0 rounded-full border-[1.5px] opacity-100 m-auto pointer-events-none transition-all duration-300 ${isOffline ? 'border-cyan-500/40' : 'border-white/40'}`} 
                     style={{ width: `${r * 2}px`, height: `${r * 2}px`, boxShadow: draggingId ? `0 0 50px rgba(100, 200, 255, 0.3)` : (isOffline ? '0 0 30px rgba(6, 182, 212, 0.1), inset 0 0 20px rgba(6, 182, 212, 0.1)' : '0 0 30px rgba(255, 255, 255, 0.05), inset 0 0 20px rgba(255,255,255,0.05)') }}>
                </div>
            ))}

            {/* Orbiting Elements */}
            {Object.keys(orbitGroups).map((orbitIdxStr) => {
                const orbitIdx = parseInt(orbitIdxStr);
                const items = orbitGroups[orbitIdx];
                
                return items.map((item, i) => {
                    const isDragging = draggingId === item.id;

                    return (
                        <div 
                            key={item.id}
                            ref={el => { satelliteRefs.current[item.id] = el }}
                            className={`absolute flex items-center justify-center pointer-events-auto ${isDragging ? 'z-[100] scale-125 transition-transform' : ''}`}
                            style={{ 
                                opacity: isDragging ? 0.9 : 1
                            }}
                        >
                            <div className="floater">
                                <SatelliteCard 
                                    id={item.id}
                                    icon={item.icon} 
                                    label={item.label} 
                                    value={item.value} 
                                    colorClass={item.colorClass} 
                                    bgClass={item.bgClass} 
                                    borderClass={item.borderClass} 
                                    onClick={item.onClick}
                                    onDragStart={handlePointerDown}
                                />
                            </div>
                        </div>
                    );
                });
            })}

            {/* --- OFFLINE BANNER --- */}
            {isOffline && (
                <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-cyan-900/40 border border-cyan-500/50 backdrop-blur-md px-8 py-3 rounded-full flex items-center gap-3 z-[100] animate-in slide-in-from-top-10 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></div>
                    <span className="text-cyan-100 font-bold text-sm tracking-widest">إتصال بشبكة العقد (Offline Edge AI Mode)</span>
                </div>
            )}

            {/* --- THE CORE (SUN) --- */}
            <div 
                onClick={onOpenChat}
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 lg:w-64 lg:h-64 rounded-full ${isOffline ? 'bg-gradient-to-br from-cyan-600/40 to-black border-cyan-500/50 hover:bg-cyan-900/60' : 'bg-gradient-to-br from-purple-600/40 to-black border-purple-500/50 hover:bg-purple-900/60'} border flex flex-col items-center justify-center cursor-pointer group pointer-events-auto z-50 transition-all font-cairo shadow-2xl`}
                style={{ animation: 'core-pulse 4s ease-in-out infinite' }}
            >
                <div className={`absolute inset-0 rounded-full ${isOffline ? 'bg-cyan-500/20' : 'bg-purple-500/20'} animate-ping opacity-20`}></div>
                <Brain className={`w-16 h-16 lg:w-24 lg:h-24 text-white relative z-10 mb-2 ${isOffline ? 'fill-cyan-300/30' : 'fill-purple-300/30'} group-hover:scale-110 transition-transform duration-500`} />
                <span className="text-white text-lg lg:text-3xl font-black tracking-widest uppercase relative z-10 drop-shadow-[0_2px_10px_rgba(255,255,255,0.5)]">الظل الرقمي</span>
                {isOffline && <span className="text-cyan-400 text-[10px] lg:text-xs mt-1 font-bold tracking-[0.3em]">LOCAL NODE</span>}
                {!isOffline && (
                    <span className="text-xs lg:text-base text-purple-200 font-bold uppercase relative z-10 tracking-[0.3em] mt-1 shadow-black drop-shadow-md">
                        {user.phone === 'GUEST' ? 'تجربة محدودة' : 'الدخول للاجتماع'}
                    </span>
                )}
            </div>

        </div>

        {/* Viewport-Pinned Glowing Jarvis & Human Voice Tone Launcher Buttons (never clipped by orbital scale) */}
        <div className="fixed top-4 right-4 pointer-events-auto z-[90] flex flex-wrap items-center justify-end gap-2 max-w-[calc(100vw-2rem)]">
            <button
                type="button"
                onClick={() => {
                    sessionStorage.setItem('jarvis_battlestation_open', 'true');
                    sessionStorage.setItem('jarvis_battlestation_persona', 'tito');
                    if (onOpenJarvis) {
                      onOpenJarvis();
                    } else {
                      onOpenChat();
                    }
                }}
                className="min-h-[38px] flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-gradient-to-r from-[#020617] via-cyan-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 border-2 border-cyan-400 text-cyan-200 text-[11px] sm:text-xs md:text-sm font-black shadow-[0_0_30px_rgba(0,240,255,0.65)] transition-all cursor-pointer hover:scale-105 active:scale-95"
            >
                <Cpu className="w-4 h-4 md:w-5 md:h-5 text-cyan-300 animate-pulse shrink-0" />
                <span>⚡ كابينة جارفيس</span>
                <span className="hidden sm:inline">(العقل التاني الشامل)</span>
            </button>
            <button
                type="button"
                onClick={() => setShowHumanVoiceModal(true)}
                className="min-h-[38px] flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-gradient-to-r from-emerald-600/40 via-teal-600/40 to-cyan-600/40 hover:from-emerald-500/60 hover:to-cyan-500/60 border-2 border-emerald-400 text-emerald-200 text-[11px] sm:text-xs md:text-sm font-black shadow-[0_0_25px_rgba(16,185,129,0.45)] transition-all cursor-pointer hover:scale-105 active:scale-95"
            >
                <Mic className="w-4 h-4 md:w-5 md:h-5 text-emerald-300 shrink-0" />
                <span>🎙️ نبرة صوت الظل</span>
            </button>
        </div>

        {/* --- MODALS REUSED EXACTLY AS BEFORE --- */}
        {showVault && (
            <SovereignVault user={user} onVaultReady={() => setShowVault(false)} />
        )}

        {pendingSecureAction && (
            <VoiceSecurityGate 
                onClose={() => setPendingSecureAction(null)} 
                onSuccess={() => {
                    const action = pendingSecureAction;
                    setPendingSecureAction(null);
                    if (action === 'nexus') setShowNexusConfig(true);
                    if (action === 'admin') setShowSystemOverride(true);
                }}
            />
        )}

        {showApiVault && (
            <ApiKeysVault user={user} onClose={() => setShowApiVault(false)} onSave={(updatedUser) => {
                setShowApiVault(false);
            }} />
        )}

        {showNexusConfig && (
            <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-6 animate-in fade-in zoom-in">
                <div className="w-full max-w-2xl bg-[#080808] border border-cyan-500/20 rounded-[40px] p-8 relative shadow-[0_0_50px_rgba(6,182,212,0.1)] overflow-y-auto max-h-[90vh] scrollbar-hide">
                    <button onClick={() => setShowNexusConfig(false)} className="absolute top-6 left-6 p-2 bg-white/5 rounded-full hover:bg-white/10 transition-colors"><X className="w-5 h-5 text-white/50" /></button>
                    
                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 bg-cyan-900/20 rounded-xl border border-cyan-500/30">
                            <Cpu className="w-8 h-8 text-cyan-400" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white">إعدادات التحكم المنزلي</h2>
                            <p className="text-cyan-200/50 text-xs font-bold uppercase tracking-widest">Smart Home / IoT Nexus</p>
                        </div>
                    </div>

                    <div className="bg-white/5 p-5 rounded-[24px] border border-white/5 mb-6">
                        <h4 className="flex items-center gap-2 text-sm font-black text-white mb-2">
                             <Info className="w-4 h-4 text-cyan-400" />
                             طريقة الربط (Home Assistant Local Bridge / eWeLink):
                        </h4>
                        <ol className="text-xs text-white/70 space-y-3 list-decimal list-inside leading-relaxed p-2">
                            <li>ادخل شبكة الماستر المنزلية <b>Home Assistant</b> أو <b>IFTTT.com</b> واعمل Webhooks.</li>
                            <li>في حالة (Home Assistant)، قم بكتابة روابط اللوكال الخاصة بك هنا (http://192.168.1.10:8123/api/webhook/YOUR_ID). </li>
                            <li>يعمل النظام كعميل (Capacitor/Native) ويستطيع الجسر إرسال الأوامر للشبكة المحلية مباشرة بحرية على هاتفك.</li>
                            <li>ضيف الرابط ده هنا تحت باسم الحدث. وقول للظل: "ولع النور"، وهو هينفذ.</li>
                        </ol>
                        <p className="text-[10px] text-white/40 mt-3 font-medium">ملاحظة: استخدام شبكات الـ Local Proxy يستلزم أن يكون الهاتف على نفس الشبكة المنزلية.</p>
                        <a href="https://ifttt.com/maker_webhooks" target="_blank" className="inline-flex items-center gap-1 mt-3 px-4 py-2 bg-cyan-900/30 rounded-lg text-xs font-bold text-cyan-400 hover:text-cyan-300 border border-cyan-500/20">
                            فتح موقع IFTTT للإعداد <ExternalLink className="w-3 h-3" />
                        </a>
                    </div>

                    <div className="space-y-4 mb-6">
                        {Object.entries(iotActions).map(([key, url]) => (
                            <div key={key} className="flex items-center gap-3 p-3 bg-[#111] rounded-2xl border border-white/5">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Zap className="w-3 h-3 text-amber-500" />
                                        <span className="text-sm font-bold text-white">{key}</span>
                                    </div>
                                    <span className="text-[10px] text-white/30 font-mono truncate block max-w-[200px] md:max-w-md">{url}</span>
                                </div>
                                <button onClick={() => deleteAction(key)} className="p-2 text-red-500/50 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"><Trash2 className="w-4 h-4" /></button>
                            </div>
                        ))}
                    </div>

                    <div className="bg-[#151515] p-4 rounded-[24px] border border-white/10">
                        <h4 className="text-xs font-black text-white/50 mb-3 uppercase">إضافة جهاز جديد</h4>
                        <div className="flex flex-col gap-3">
                            <input 
                                type="text" 
                                placeholder="اسم الأمر (مثلاً: living_room)" 
                                value={newActionKey} 
                                onChange={(e) => setNewActionKey(e.target.value)} 
                                className="bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-cyan-500/50 outline-none" 
                            />
                            <input 
                                type="text" 
                                placeholder="رابط الويب هوك (Webhook URL)" 
                                value={newActionUrl} 
                                onChange={(e) => setNewActionUrl(e.target.value)} 
                                className="bg-black border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-cyan-500/50 outline-none font-mono" 
                            />
                            <button onClick={saveAction} className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/20">
                                <Save className="w-4 h-4" /> حفظ الجهاز
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        )}

        {showSystemOverride && (
          <SystemOverride 
            user={user} 
            onClose={() => setShowSystemOverride(false)} 
            onSave={() => setShowSystemOverride(false)} 
          />
        )}

        {showTasksModal && (
            <TasksModal 
                tasks={tasks}
                onClose={() => setShowTasksModal(false)}
                onTasksChanged={loadData}
            />
        )}

        {showMemoryModal && (
            <MemoryVault onClose={() => setShowMemoryModal(false)} />
        )}

        {showContacts && (
            <ContactsManagerModal onClose={() => setShowContacts(false)} />
        )}

        {showWorkspace && (
            <WorkspaceModal user={user} onClose={() => setShowWorkspace(false)} />
        )}

        {showBrandsModal && (
            <div className="fixed inset-0 z-[200] bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-5">
                <div className="w-full max-w-5xl max-h-[92vh] bg-[#020614] border border-cyan-500/40 rounded-3xl p-4 sm:p-6 flex flex-col overflow-hidden shadow-[0_0_60px_rgba(0,240,255,0.2)]">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
                        <h3 className="text-sm sm:text-base font-black text-white">غرفة قيادة البراند الموحدة (4 أركان)</h3>
                        <button onClick={() => setShowBrandsModal(false)} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/25 text-white cursor-pointer">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <React.Suspense fallback={<div className="p-8 text-center text-cyan-300 text-xs">جاري تحميل غرفة قيادة البراند...</div>}>
                        {(() => {
                            const resolvedBrandId = (user as any).brandSlug || (user as any).brandId || (typeof window !== 'undefined' ? localStorage.getItem('t2_active_brand_slug') : '') || (isAdmin ? 'auto-house' : '');
                            if (!resolvedBrandId) {
                                return (
                                    <div className="p-8 text-center space-y-3 text-slate-300 text-xs">
                                        <div className="text-sm font-black text-cyan-300">لم يتم ربط براند نشط بحسابك بعد</div>
                                        <p>ابدأ محادثة مع جارفيس أو افتح مصنع التطبيقات لبناء براندك خلال دقيقتين.</p>
                                    </div>
                                );
                            }
                            return (
                                <JarvisBrandCommandHub
                                    brandId={resolvedBrandId}
                                    isMasterAdmin={isAdmin}
                                />
                            );
                        })()}
                    </React.Suspense>
                </div>
            </div>
        )}

        {showWalletModal && (
            <ShadowWalletModal onClose={() => setShowWalletModal(false)} />
        )}

        {showLiveModal && (
            <LiveSessionModal user={user} onClose={() => setShowLiveModal(false)} />
        )}

        {showBrainRouter && (
            <BrainRouterModal onClose={() => setShowBrainRouter(false)} />
        )}

        {showProactiveReports && (
            <ProactiveReportsModal onClose={() => setShowProactiveReports(false)} />
        )}

        {showSocialModal && (
            <SocialMatrixModal user={user} onClose={() => setShowSocialModal(false)} />
        )}

        {showHologram && (
            <HologramModal onClose={() => setShowHologram(false)} />
        )}

        {showResearch && (
            <ResearchCenterModal onClose={() => setShowResearch(false)} />
        )}

        {showAdvisory && (
            <AdvisoryBoardModal onClose={() => setShowAdvisory(false)} />
        )}

        {showTafraDashboard && (
            <React.Suspense fallback={<div className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center text-white text-xs">جاري تحميل مختبر الطفرة...</div>}>
                <TafraDashboard onClose={() => setShowTafraDashboard(false)} />
            </React.Suspense>
        )}

        {showAutonomousManager && (
            <AutonomousManager onClose={() => setShowAutonomousManager(false)} />
        )}

        {showHumanVoiceModal && (
            <HumanVoiceToneModal
                onClose={() => setShowHumanVoiceModal(false)}
                user={user}
            />
        )}

    </div>
  );
};

export default Dashboard;
