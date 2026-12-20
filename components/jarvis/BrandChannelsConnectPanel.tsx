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
  Youtube,
  Plus,
  Star,
  Trash2,
  Send,
  Clock,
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
  { key: 'facebook', oauthPlatform: 'meta', label: 'فيسبوك وماسنجر', roleLabel: 'النشر الآلي + رسائل وتعليقات الصفحات' },
  { key: 'instagram', oauthPlatform: 'meta', label: 'إنستجرام ورسائل DM', roleLabel: 'نشر الريلز والبوستات + الرد التلقائي' },
  { key: 'youtube', oauthPlatform: 'youtube', label: 'يوتيوب وشورتس', roleLabel: 'رفع الفيديوهات وإدارة القناة' },
  { key: 'tiktok', oauthPlatform: 'tiktok', label: 'تيك توك', roleLabel: 'نشر المقاطع العمودية والإعلانات' },
  { key: 'x', oauthPlatform: 'x', label: 'منصة X', roleLabel: 'النشر والتغريدات المجدولة' },
  { key: 'snapchat', oauthPlatform: 'snapchat', label: 'سناب شات', roleLabel: 'مشاركة الستوري والسبوت لايت' },
  { key: 'google_business', oauthPlatform: 'google_business', label: 'جوجل بزنس وخرائط جوجل', roleLabel: 'منشورات خرائط جوجل + الرد الذكي على التقييمات' },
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
  const [ytChannels, setYtChannels] = useState<any[]>([]);
  const [ytQuota, setYtQuota] = useState<any>(null);
  const [ytQueue, setYtQueue] = useState<any[]>([]);
  const [ytLoginHint, setYtLoginHint] = useState<string>('');
  const [ytBusy, setYtBusy] = useState<boolean>(false);
  const [ytShowPublisher, setYtShowPublisher] = useState<boolean>(false);
  const [ytPublishVideoUrl, setYtPublishVideoUrl] = useState<string>('');
  const [ytPublishTitle, setYtPublishTitle] = useState<string>('');
  const [ytPublishSchedule, setYtPublishSchedule] = useState<string>('');
  const [ytAutoQuota, setYtAutoQuota] = useState<boolean>(true);
  const [ytSelectedChannelIds, setYtSelectedChannelIds] = useState<string[]>([]);
  const [ytPublishing, setYtPublishing] = useState<boolean>(false);

  const onStatusUpdatedRef = useRef(onStatusUpdated);
  onStatusUpdatedRef.current = onStatusUpdated;

  const buildHeaders = useCallback(async () => {
    const base = await getAdminAuthHeaders().catch(() => ({} as Record<string, string>));
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...base };
    if (portalToken) headers['x-portal-token'] = portalToken;
    return headers;
  }, [portalToken]);

  const loadYouTubeHub = useCallback(async () => {
    if (!brandKey) return;
    try {
      const controller = new AbortController();
      const timerId = setTimeout(() => controller.abort(), 8000);
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/youtube/channels`, {
        credentials: 'include',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timerId);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        const list = Array.isArray(data.channels) ? data.channels : [];
        setYtChannels(list);
        setYtQuota(data.quota || null);
        setYtQueue(Array.isArray(data.queue) ? data.queue : []);
        setYtSelectedChannelIds((prev) => {
          const valid = prev.filter((id) => list.some((c: any) => c.channelId === id));
          if (valid.length > 0) return valid;
          const def = list.find((c: any) => c.isDefault) || list[0];
          return def?.channelId ? [def.channelId] : [];
        });
      }
    } catch {}
  }, [brandKey, buildHeaders]);

  const loadChannelsStatus = useCallback(async (notifyParent = false) => {
    if (!brandKey) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const controller = new AbortController();
      const timerId = setTimeout(() => controller.abort(), 8000);
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/channels-status${notifyParent ? '?refresh=1' : ''}`, {
        credentials: 'include',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timerId);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setStatus(data);
        if (notifyParent) {
          onStatusUpdatedRef.current?.(data);
        }
      }
    } catch {
    } finally {
      await loadYouTubeHub().catch(() => {});
      setLoading(false);
    }
  }, [brandKey, buildHeaders, loadYouTubeHub]);

  useEffect(() => {
    loadChannelsStatus(false);
  }, [loadChannelsStatus]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const t = event?.data?.type;
      if (t === 'T2_SOCIAL_CONNECTED' || t === 'SOCIAL_AUTH_SUCCESS' || t === 'META_AUTH_SUCCESS' || t === 'OAUTH_SUCCESS') {
        setFeedback(`✅ تم ربط منصة ${event?.data?.platform || 'السوشيال'} بنجاح وجاري تحديث الحالة...`);
        setTimeout(() => loadChannelsStatus(true), 800);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadChannelsStatus]);

  const handleConnectPlatform = async (
    oauthPlatform: 'meta' | 'youtube' | 'tiktok' | 'x' | 'snapchat' | 'google_business',
    opts?: { loginHint?: string; addChannel?: boolean; includeAds?: boolean }
  ) => {
    setConnectingPlatform(oauthPlatform);
    setFeedback('');
    // Open popup synchronously inside user gesture to bypass mobile/desktop async popup blockers
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
    const preOpenedPopup = !isMobileViewport
      ? window.open('about:blank', `t2_oauth_${oauthPlatform}`, 'width=640,height=740')
      : null;
    if (preOpenedPopup && preOpenedPopup.document) {
      try {
        preOpenedPopup.document.write(
          '<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"/><title>جاري فتح التفويض...</title></head><body style="background:#020617;color:#38bdf8;font-family:Cairo,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><h3>جاري تجهيز صفحة الربط الرسمية...</h3></body></html>'
        );
      } catch {}
    }
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/social/connect-url`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          platform: oauthPlatform,
          returnUrl: window.location.href,
          ...(opts?.loginHint ? { loginHint: opts.loginHint.trim() } : {}),
          ...(opts?.addChannel ? { addChannel: true } : {}),
          ...(opts?.includeAds ? { includeAds: true } : {}),
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.url) {
        const targetUrl = d.url.startsWith('http')
          ? d.url
          : `https://studio.t2os.app${d.url.startsWith('/') ? '' : '/'}${d.url}`;
        if (preOpenedPopup && !preOpenedPopup.closed) {
          preOpenedPopup.location.href = targetUrl;
        } else if (isMobileViewport) {
          window.location.assign(targetUrl);
          return;
        } else {
          window.location.assign(targetUrl);
          return;
        }
        setFeedback(`تم فتح نافذة التفويض الرسمية لربط ${oauthPlatform.toUpperCase()} (${d.redirectUri || 'studio.t2os.app'})`);
      } else if (res.status === 401) {
        if (preOpenedPopup && !preOpenedPopup.closed) preOpenedPopup.close();
        setFeedback('⚠️ الجلسة غير مصادقة حالياً — يرجى تسجيل الدخول بحساب الأدمن أو مالك البراند أولاً لإتمام ربط المنصة.');
      } else {
        if (preOpenedPopup && !preOpenedPopup.closed) preOpenedPopup.close();
        setFeedback(d?.error || 'تعذر تجهيز رابط الربط حالياً');
      }
    } catch (err: any) {
      if (preOpenedPopup && !preOpenedPopup.closed) preOpenedPopup.close();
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

  const handleSetDefaultYtChannel = async (channelId: string) => {
    setYtBusy(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/youtube/channels/default`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ channelId }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok) {
        setFeedback('✅ تم تعيين القناة الافتراضية للنشر المباشر');
        await loadYouTubeHub();
      } else {
        setFeedback(d?.error || 'تعذر تعيين القناة الافتراضية');
      }
    } catch {}
    setYtBusy(false);
  };

  const handleRemoveYtChannel = async (channelId: string) => {
    setYtBusy(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(
        `/api/brand-hub/${encodeURIComponent(brandKey)}/youtube/channels/${encodeURIComponent(channelId)}`,
        { method: 'DELETE', credentials: 'include', headers }
      );
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok) {
        setFeedback('🗑️ تم فصل القناة المختارة مع الحفاظ على باقي القنوات');
        await loadChannelsStatus(true);
      } else {
        setFeedback(d?.error || 'تعذر فصل القناة');
      }
    } catch {}
    setYtBusy(false);
  };

  const handleRefreshYtStats = async () => {
    setYtBusy(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/youtube/channels/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({}),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok) {
        setYtChannels(Array.isArray(d.channels) ? d.channels : ytChannels);
        if (d.quota) setYtQuota(d.quota);
        if (Array.isArray(d.queue)) setYtQueue(d.queue);
        setFeedback('🔄 تم تحديث إحصائيات القنوات وحصة النشر اليومية');
      }
    } catch {}
    setYtBusy(false);
  };

  const handleYtPublishOrSchedule = async () => {
    if (!ytPublishVideoUrl.trim() || !ytPublishTitle.trim() || ytSelectedChannelIds.length === 0) {
      setFeedback('⚠️ أدخل رابط الفيديو والعنوان واختر قناة واحدة على الأقل');
      return;
    }
    setYtPublishing(true);
    setFeedback('');
    try {
      const headers = await buildHeaders();
      const res = await fetch(`/api/brand-hub/${encodeURIComponent(brandKey)}/youtube/publish`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          videoUrl: ytPublishVideoUrl.trim(),
          title: ytPublishTitle.trim(),
          channelIds: ytSelectedChannelIds,
          scheduledTime: ytPublishSchedule ? new Date(ytPublishSchedule).toISOString() : undefined,
          autoDistributeQuota: ytAutoQuota,
        }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.ok) {
        setFeedback(d.message || '✅ تم تنفيذ النشر/الجدولة على القنوات المختارة');
        setYtPublishVideoUrl('');
        setYtPublishTitle('');
        setYtPublishSchedule('');
        await loadYouTubeHub();
      } else {
        setFeedback(d?.error || 'تعذر النشر على قنوات يوتيوب');
      }
    } catch (err: any) {
      setFeedback(err?.message || 'خطأ في إرسال مهمة النشر');
    } finally {
      setYtPublishing(false);
    }
  };

  const handleCancelYtQueueJob = async (jobId: string) => {
    setYtBusy(true);
    try {
      const headers = await buildHeaders();
      const res = await fetch(
        `/api/brand-hub/${encodeURIComponent(brandKey)}/youtube/queue/${encodeURIComponent(jobId)}`,
        { method: 'DELETE', credentials: 'include', headers }
      );
      if (res.ok) {
        await loadYouTubeHub();
      }
    } catch {}
    setYtBusy(false);
  };

  const quotaPct = ytQuota?.dailyLimit
    ? Math.min(100, Math.round(((ytQuota.usedUnits || 0) / ytQuota.dailyLimit) * 100))
    : 0;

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
              <h4 className="text-xs font-black text-cyan-200">ربط منصات السوشيال ميديا (النشر التلقائي على القنوات + الرد على الرسائل والتعليقات)</h4>
              <p className="text-[10.5px] text-white/55">كل منصة تُربط مباشرة عبر التفويض الرسمي OAuth على منصتك</p>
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

      {/* 3. YOUTUBE MULTI-CHANNEL HUB (10+ CHANNELS + SMART QUOTA SCHEDULER) */}
      <div className="p-4 rounded-2xl bg-[#0b0714]/90 border border-rose-500/35 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Youtube className="w-4 h-4 text-rose-400 shrink-0" />
            <div>
              <h4 className="text-xs font-black text-rose-200">
                مركز قنوات يوتيوب المتعددة (YouTube Multi-Channel Hub)
              </h4>
              <p className="text-[10.5px] text-white/60">
                اربط حتى 10+ قنوات Brand Account من أي حساب Gmail بدون استبدال القنوات السابقة + جدولة ذكية للحصة اليومية
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[10.5px] font-black bg-rose-500/20 border border-rose-400/35 text-rose-200">
              {ytChannels.length} قناة متصلة
            </span>
            <button
              type="button"
              disabled={ytBusy}
              onClick={handleRefreshYtStats}
              className="min-h-[36px] px-2.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/80 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="تحديث القنوات والحصة"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ytBusy ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* Quota Progress Bar */}
        {ytQuota && (
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] text-white/75 flex-wrap gap-1">
              <span>
                الحصة اليومية: <b className="text-white">{ytQuota.usedUnits}</b> / {ytQuota.dailyLimit} وحدة
              </span>
              <span className="text-emerald-300 font-bold">
                متبقي {ytQuota.remainingUploadsToday} رفعة اليوم (حد أقصى {ytQuota.maxUploadsPerDay}/يوم)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaPct >= 85 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Second Gmail Quick Hint + Add Another Channel Button */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            dir="ltr"
            value={ytLoginHint}
            onChange={(e) => setYtLoginHint(e.target.value)}
            placeholder="إيميل Gmail التاني (اختياري لتسهيل تبديل الحساب)"
            className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white text-right focus:border-rose-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={connectingPlatform === 'youtube'}
            onClick={() => handleConnectPlatform('youtube', { loginHint: ytLoginHint, addChannel: true })}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{connectingPlatform === 'youtube' ? 'جاري فتح جوجل...' : '+ ربط قناة يوتيوب أخرى'}</span>
          </button>
        </div>

        {/* Connected Channels Grid */}
        {ytChannels.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ytChannels.map((ch: any) => (
              <div
                key={ch.channelId}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                  ch.isDefault
                    ? 'bg-rose-500/15 border-rose-400/45'
                    : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {ch.thumbnailUrl ? (
                    <img
                      src={ch.thumbnailUrl}
                      alt={ch.channelTitle}
                      className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-rose-500/20 border border-rose-400/30 flex items-center justify-center shrink-0">
                      <Youtube className="w-4 h-4 text-rose-300" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate flex items-center gap-1">
                      <span className="truncate">{ch.channelTitle}</span>
                      {ch.isDefault && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold shrink-0">
                          افتراضية
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-white/60 truncate">
                      {ch.customUrl || ch.channelId}
                      {ch.subscriberCount !== undefined ? ` • ${ch.subscriberCount} مشترك` : ''}
                      {ch.viewCount !== undefined ? ` • ${ch.viewCount} مشاهدة` : ''}
                      {ch.videoCount !== undefined ? ` • ${ch.videoCount} فيديو` : ''}
                    </div>
                    {ch.googleAccountEmail && (
                      <div className="text-[9.5px] text-cyan-300/90 truncate" dir="ltr">
                        {ch.googleAccountEmail}
                      </div>
                    )}
                    {!ch.hasToken && !ch.hasRefreshToken && (
                      <div className="text-[9.5px] font-bold text-amber-300 mt-0.5">
                        ⚠️ أعد الربط مرة واحدة لحفظ التوكن الدائم
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!ch.isDefault && (
                    <button
                      type="button"
                      disabled={ytBusy}
                      onClick={() => handleSetDefaultYtChannel(ch.channelId)}
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-white/5 hover:bg-amber-500/20 text-white/70 hover:text-amber-300 flex items-center justify-center cursor-pointer"
                      title="تعيين كافتراضية"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={ytBusy}
                    onClick={() => handleRemoveYtChannel(ch.channelId)}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-white/5 hover:bg-red-500/25 text-white/70 hover:text-red-300 flex items-center justify-center cursor-pointer"
                    title="فصل هذه القناة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-black/30 border border-white/10 text-[11px] text-white/65">
            اضغط «+ ربط قناة يوتيوب أخرى» واختر حساب Gmail التاني ثم حدد القناة الأولى — وكرر الخطوة لكل قناة من قنواتك العشر ليتم حفظها جميعاً هنا.
          </div>
        )}

        {/* Expandable Multi-Channel Publish & Smart Quota Queue */}
        {ytChannels.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => setYtShowPublisher((v) => !v)}
              className="min-h-[40px] w-full px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-black text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-rose-300" />
              <span>{ytShowPublisher ? 'إخفاء أداة النشر والجدولة الذكية' : 'نشر / جدولة ذكية على قنواتك المختارة'}</span>
            </button>

            {ytShowPublisher && (
              <div className="p-3 rounded-xl bg-black/45 border border-white/15 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-white/80 flex-wrap gap-2">
                  <span className="font-bold">اختر القنوات المستهدفة ({ytSelectedChannelIds.length}/{ytChannels.length}):</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setYtSelectedChannelIds(ytChannels.map((c: any) => c.channelId))}
                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold cursor-pointer"
                    >
                      تحديد الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setYtSelectedChannelIds([])}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/15 text-[10px] font-bold cursor-pointer"
                    >
                      إلغاء الكل
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ytChannels.map((ch: any) => {
                    const checked = ytSelectedChannelIds.includes(ch.channelId);
                    return (
                      <button
                        key={ch.channelId}
                        type="button"
                        onClick={() =>
                          setYtSelectedChannelIds((prev) =>
                            checked ? prev.filter((id) => id !== ch.channelId) : [...prev, ch.channelId]
                          )
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                          checked
                            ? 'bg-rose-500/25 border-rose-400 text-white'
                            : 'bg-white/5 border-white/10 text-white/65'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {ch.channelTitle}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  dir="ltr"
                  value={ytPublishVideoUrl}
                  onChange={(e) => setYtPublishVideoUrl(e.target.value)}
                  placeholder="https://... (رابط الفيديو المباشر MP4 أو ملف الصوت/الفيديو)"
                  className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white text-right focus:border-rose-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={ytPublishTitle}
                  onChange={(e) => setYtPublishTitle(e.target.value)}
                  placeholder="عنوان الفيديو / الشورتس (#Shorts)"
                  className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:border-rose-400 focus:outline-none"
                />
                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <input
                    type="datetime-local"
                    value={ytPublishSchedule}
                    onChange={(e) => setYtPublishSchedule(e.target.value)}
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                  <label className="flex items-center gap-1.5 text-[11px] text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ytAutoQuota}
                      onChange={(e) => setYtAutoQuota(e.target.checked)}
                    />
                    <span>توزيع تلقائي عند امتلاء الحصة اليومية</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={ytPublishing}
                  onClick={handleYtPublishOrSchedule}
                  className="min-h-[40px] w-full px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {ytPublishing
                      ? 'جاري التنفيذ...'
                      : ytPublishSchedule
                        ? `جدولة على ${ytSelectedChannelIds.length} قناة`
                        : `نشر الآن / جدولة ذكية على ${ytSelectedChannelIds.length} قناة`}
                  </span>
                </button>
              </div>
            )}

            {ytQueue.filter((j: any) => j.status === 'queued' || j.status === 'publishing').length > 0 && (
              <div className="p-2.5 rounded-xl bg-black/35 border border-white/10 space-y-1.5">
                <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>طابور النشر التلقائي الذكي ({ytQueue.filter((j: any) => j.status === 'queued' || j.status === 'publishing').length})</span>
                </div>
                {ytQueue
                  .filter((j: any) => j.status === 'queued' || j.status === 'publishing')
                  .slice(0, 8)
                  .map((job: any) => (
                    <div key={job.id} className="flex items-center justify-between gap-2 text-[10.5px] bg-white/5 px-2.5 py-1.5 rounded-lg">
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{job.title} — {job.channelTitle}</div>
                        <div className="text-white/55 truncate">
                          موعد التنفيذ: {new Date(job.scheduledFor).toLocaleString('ar-EG')} ({job.status})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCancelYtQueueJob(job.id)}
                        className="px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/35 text-red-200 text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
