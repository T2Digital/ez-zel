import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  MessageSquare,
  Smartphone,
  QrCode,
  Share2,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../../services/adminIdentity';

interface BrandChannelsConnectPanelProps {
  brandKey: string;
  brandName?: string;
  portalToken?: string;
  defaultPhone?: string;
  onStatusUpdated?: (status: any) => void;
}

const SOCIAL_PLATFORMS: Array<{
  key: 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'x' | 'snapchat' | 'google_business';
  oauthPlatform: 'meta' | 'youtube' | 'tiktok' | 'x' | 'snapchat' | 'google_business';
  label: string;
  roleLabel: string;
}> = [
  { key: 'facebook', oauthPlatform: 'meta', label: 'فيسبوك (Pages & Messenger)', roleLabel: 'نشر الاستوديو + رسائل وتعليقات الأجنت' },
  { key: 'instagram', oauthPlatform: 'meta', label: 'إنستجرام (Business & DM)', roleLabel: 'نشر الريلز والبوستات + الرد التلقائي' },
  { key: 'youtube', oauthPlatform: 'youtube', label: 'يوتيوب (Shorts & Video)', roleLabel: 'رفع الفيديوهات وإدارة القناة' },
  { key: 'tiktok', oauthPlatform: 'tiktok', label: 'تيك توك (Creator & Ads)', roleLabel: 'نشر المقاطع العمودية والإعلانات' },
  { key: 'x', oauthPlatform: 'x', label: 'منصة X (Twitter)', roleLabel: 'النشر والتغريدات المجدولة' },
  { key: 'snapchat', oauthPlatform: 'snapchat', label: 'سناب شات (Spotlight)', roleLabel: 'مشاركة الستوري والسبوت لايت' },
  { key: 'google_business', oauthPlatform: 'google_business', label: 'جوجل بزنس وخرائط جوجل (Google Business)', roleLabel: 'منشورات خرائط جوجل + الرد الذكي على التقييمات' },
];

export const BrandChannelsConnectPanel: React.FC<BrandChannelsConnectPanelProps> = ({
  brandKey,
  brandName,
  portalToken,
  defaultPhone = '',
  onStatusUpdated,
}) => {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState(defaultPhone);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingInfo, setPairingInfo] = useState<{
    mode?: string;
    pairingCode?: string;
    qrCode?: string | null;
    message?: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<string>('');

  const onStatusUpdatedRef = useRef(onStatusUpdated);
  onStatusUpdatedRef.current = onStatusUpdated;

  const buildHeaders = useCallback(async () => {
    const base = await getAdminAuthHeaders().catch(() => ({} as Record<string, string>));
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...base };
    if (portalToken) headers['x-portal-token'] = portalToken;
    return headers;
  }, [portalToken]);

  const loadChannelsStatus = useCallback(async (notifyParent = false) => {
    if (!brandKey) return;
    setLoading(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/channels-status`, {
        credentials: 'include',
        headers,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setStatus(data);
        if (notifyParent) {
          onStatusUpdatedRef.current?.(data);
        }
      }
    } catch {}
    setLoading(false);
  }, [brandKey, buildHeaders]);

  useEffect(() => {
    loadChannelsStatus(false);
  }, [loadChannelsStatus]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const t = event?.data?.type;
      if (t === 'T2_SOCIAL_CONNECTED' || t === 'SOCIAL_AUTH_SUCCESS' || t === 'META_AUTH_SUCCESS') {
        setFeedback(`✅ تم ربط منصة ${event?.data?.platform || 'السوشيال'} بنجاح وجاري تحديث الحالة...`);
        setTimeout(() => loadChannelsStatus(true), 800);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadChannelsStatus]);

  const handleConnectPlatform = async (oauthPlatform: 'meta' | 'youtube' | 'tiktok' | 'x' | 'snapchat' | 'google_business') => {
    setConnectingPlatform(oauthPlatform);
    setFeedback('');
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/social/connect-url`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          platform: oauthPlatform,
          returnUrl: window.location.href,
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.url) {
        const targetUrl = d.url.startsWith('http')
          ? d.url
          : `https://studio.t2os.app${d.url.startsWith('/') ? '' : '/'}${d.url}`;
        const popup = window.open(targetUrl, `t2_oauth_${oauthPlatform}`, 'width=640,height=740,noopener=no');
        if (!popup) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
        setFeedback(`تم فتح نافذة التفويض الرسمية لربط ${oauthPlatform.toUpperCase()} (${d.redirectUri || 'studio.t2os.app'})`);
      } else if (res.status === 401) {
        setFeedback('⚠️ الجلسة غير مصادقة حالياً — يرجى تسجيل الدخول بحساب الأدمن أو مالك البراند أولاً لإتمام ربط المنصة.');
      } else {
        setFeedback(d?.error || 'تعذر تجهيز رابط الربط حالياً');
      }
    } catch (err: any) {
      setFeedback(err?.message || 'خطأ في الاتصال بسيرفر الاستوديو');
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handlePairWhatsApp = async (useQr: boolean) => {
    setPairingBusy(true);
    setFeedback('');
    setPairingInfo(null);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/whatsapp/pair`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          phoneNumber: useQr ? '' : phoneInput.trim(),
        }),
      });
      const d = await res.json().catch(() => null);
      if (d) {
        setPairingInfo({
          mode: d.mode,
          pairingCode: d.pairingCode,
          qrCode: d.qrCode,
          message: d.message || d.error,
        });
        setFeedback(d.message || d.error || '');
      }
    } catch (err: any) {
      setFeedback(err?.message || 'تعذر طلب كود ربط واتساب');
    } finally {
      setPairingBusy(false);
    }
  };

  const waConnected = Boolean(status?.whatsapp?.connected);
  const socialMap = status?.social || {};
  const accountsMap = socialMap?.accounts || {};

  return (
    <div className="space-y-4 font-['Cairo'] text-right" dir="rtl">
      {feedback && (
        <div className="px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-100 text-xs font-bold">
          {feedback}
        </div>
      )}

      {/* 1. WHATSAPP AGENT PAIRING CARD */}
      <div className="p-4 rounded-2xl bg-[#041418]/90 border border-emerald-500/35 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <div>
              <h4 className="text-xs font-black text-emerald-200">
                ربط واتساب المباشر لوكيل المبيعات (T2 Agent) {brandName ? `— ${brandName}` : ''}
              </h4>
              <p className="text-[10.5px] text-white/60">
                {waConnected
                  ? `متصل حالياً بالرقم ${status?.whatsapp?.phone || 'المعتمد'} للرد التلقائي 24/7`
                  : 'اربط رقم الواتساب بكود الاقتران الفوري أو QR لبدء الرد على العملاء والإنبوكس'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                waConnected
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
              }`}
            >
              {waConnected ? '● متصل 24/7' : '○ غير مربوط'}
            </span>
            <button
              type="button"
              onClick={() => loadChannelsStatus(true)}
              disabled={loading}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/75 cursor-pointer"
              title="تحديث الحالة"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            dir="ltr"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="2010xxxxxxxx"
            className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white text-right font-mono focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={pairingBusy || !phoneInput.trim()}
            onClick={() => handlePairWhatsApp(false)}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{pairingBusy ? 'جاري الطلب...' : 'استخراج كود الربط'}</span>
          </button>
          <button
            type="button"
            disabled={pairingBusy}
            onClick={() => handlePairWhatsApp(true)}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>عرض QR Code</span>
          </button>
        </div>

        {pairingInfo?.pairingCode && (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-400/45 text-center space-y-1">
            <div className="text-[11px] text-emerald-200 font-bold">أدخل هذا الكود في واتساب &gt; الأجهزة المرتبطة:</div>
            <div className="text-xl font-black font-mono tracking-[0.25em] text-white" dir="ltr">
              {pairingInfo.pairingCode}
            </div>
          </div>
        )}
        {pairingInfo?.qrCode && (
          <div className="p-3 rounded-xl bg-white flex flex-col items-center gap-2 max-w-[220px] mx-auto">
            <img src={pairingInfo.qrCode} alt="WhatsApp QR Code" className="w-40 h-40 object-contain" />
            <span className="text-[10px] font-bold text-slate-800">امسح الكود بكاميرا واتساب</span>
          </div>
        )}
      </div>

      {/* 2. SOCIAL MEDIA REAL OAUTH CHANNELS */}
      <div className="p-4 rounded-2xl bg-[#04091a]/90 border border-white/10 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-cyan-400" />
            <div>
              <h4 className="text-xs font-black text-cyan-200">ربط منصات السوشيال ميديا (تيتو ستوديو + إنبوكس وتعليقات الأجنت)</h4>
              <p className="text-[10.5px] text-white/55">كل منصة تُربط مباشرة عبر التفويض الرسمي OAuth على studio.t2os.app</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SOCIAL_PLATFORMS.map((p) => {
            const isConnected = Boolean(socialMap?.[p.key]);
            const acctName =
              p.key === 'facebook'
                ? accountsMap.metaPageName
                : p.key === 'instagram'
                  ? accountsMap.instagramUsername
                  : p.key === 'youtube'
                    ? accountsMap.youtubeChannelName
                    : p.key === 'tiktok'
                      ? accountsMap.tiktokAccountName
                      : p.key === 'x'
                        ? accountsMap.xAccountName
                        : p.key === 'google_business'
                          ? accountsMap.googleBusinessTitle
                          : accountsMap.snapchatDisplayName;
            return (
              <div
                key={p.key}
                className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                  isConnected
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">{p.label}</div>
                    <div className="text-[10px] text-white/60 truncate">{p.roleLabel}</div>
                    {acctName && (
                      <div className="text-[10px] font-bold text-emerald-300 mt-0.5 truncate">{acctName}</div>
                    )}
                  </div>
                  {isConnected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400/80 shrink-0" />
                  )}
                </div>

                <button
                  type="button"
                  disabled={connectingPlatform === p.oauthPlatform}
                  onClick={() => handleConnectPlatform(p.oauthPlatform)}
                  className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isConnected
                      ? 'bg-white/10 hover:bg-white/20 text-cyan-200 border border-white/15'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white'
                  }`}
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>
                    {connectingPlatform === p.oauthPlatform
                      ? 'جاري الفتح...'
                      : isConnected
                        ? 'إعادة ربط / تحديث الحساب'
                        : 'ربط الحساب الآن'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
