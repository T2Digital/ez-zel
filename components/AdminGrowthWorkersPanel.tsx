import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  Radar,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../services/adminIdentity';

export const AdminGrowthWorkersPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'vc_flow' | 'pain_radar' | 'social_scout' | 'mystery_shopper'>('vc_flow');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  // Virtual Computer + Google Flow state
  const [vcStatus, setVcStatus] = useState<any>(null);
  const [flowTools, setFlowTools] = useState<any[]>([]);
  const [flowJobs, setFlowJobs] = useState<any[]>([]);
  const [vcScreenshot, setVcScreenshot] = useState<string>('');
  const [vcFullScreen, setVcFullScreen] = useState(false);
  const [navUrl, setNavUrl] = useState('https://flow.google.com/shared/tool/7805d68f-1983-4937-982c-c72e33d41810');
  const [runToolId, setRunToolId] = useState('flow_tool_1');
  const [runBrandId, setRunBrandId] = useState(() => {
    try {
      return localStorage.getItem('t2_active_brand_id') || 't2_digital_os';
    } catch {
      return 't2_digital_os';
    }
  });
  const [flowBrandContext, setFlowBrandContext] = useState<any>(null);
  const [flowBrandLoading, setFlowBrandLoading] = useState(false);
  const [selectedProductUrl, setSelectedProductUrl] = useState('');
  const [selectedLocationUrl, setSelectedLocationUrl] = useState('');
  const [selectedActorUrl, setSelectedActorUrl] = useState('');
  const [swarmBusy, setSwarmBusy] = useState(false);
  const [lastSwarmSummary, setLastSwarmSummary] = useState<any>(null);
  const [runPrompt, setRunPrompt] = useState('');
  const [runTitle, setRunTitle] = useState('');
  const [vcBusy, setVcBusy] = useState(false);
  const [brandList, setBrandList] = useState<{ slug: string; name: string }[]>([]);

  // Pain Radar state
  const [radarLeads, setRadarLeads] = useState<any[]>([]);
  const [radarNiche, setRadarNiche] = useState('عيادات تجميل وأسنان');
  const [radarLocation, setRadarLocation] = useState('القاهرة والرياض');
  const [radarUrlsText, setRadarUrlsText] = useState('');
  const [radarBusy, setRadarBusy] = useState(false);

  // Social Scout Agent (Crawlee + Real Logged-In Chrome) state
  const [scoutOpportunities, setScoutOpportunities] = useState<any[]>([]);
  const [scoutBrandId, setScoutBrandId] = useState('t2_digital_os');
  const [scoutKeywords, setScoutKeywords] = useState('');
  const [scoutBusy, setScoutBusy] = useState(false);
  const [hijackingId, setHijackingId] = useState<string>('');
  const [sendingOfferId, setSendingOfferId] = useState<string>('');
  const [batchOfferBusy, setBatchOfferBusy] = useState(false);
  const [openingVcId, setOpeningVcId] = useState<string>('');
  const [scoutRecipientMap, setScoutRecipientMap] = useState<Record<string, string>>({});
  const [scoutOfferMsgMap, setScoutOfferMsgMap] = useState<Record<string, string>>({});
  const [autoOutreachCfg, setAutoOutreachCfg] = useState<{ globalEnabled: boolean; brands: Record<string, any> }>({
    globalEnabled: false,
    brands: {},
  });
  const [autoOutreachMaxDaily, setAutoOutreachMaxDaily] = useState<number>(10);
  const [autoOutreachWa, setAutoOutreachWa] = useState<boolean>(true);
  const [autoOutreachEmail, setAutoOutreachEmail] = useState<boolean>(true);
  const [autoOutreachBusy, setAutoOutreachBusy] = useState<boolean>(false);

  // Mystery Shopper Swarm & Deal Provisioner state
  const [audits, setAudits] = useState<any[]>([]);
  const [selectedAudit, setSelectedAudit] = useState<any>(null);
  const [msLeadId, setMsLeadId] = useState('');
  const [msName, setMsName] = useState('');
  const [msUrl, setMsUrl] = useState('');
  const [msSocial, setMsSocial] = useState('');
  const [msPhone, setMsPhone] = useState('');
  const [msNiche, setMsNiche] = useState('');
  const [msBusy, setMsBusy] = useState(false);
  const [provisionResult, setProvisionResult] = useState<any>(null);
  const [outreachChannel, setOutreachChannel] = useState<'whatsapp' | 'email' | 'messenger' | 'call_script'>('whatsapp');
  const [outreachRecipient, setOutreachRecipient] = useState('');
  const [outreachSubject, setOutreachSubject] = useState('');
  const [outreachMessage, setOutreachMessage] = useState('');
  const [outreachBusy, setOutreachBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const [vcRes, leadsRes, auditsRes, regRes, scoutRes, autoOutreachRes] = await Promise.all([
        fetch('/api/admin/virtual-computer/status', { headers }),
        fetch('/api/admin/pain-radar/leads', { headers }),
        fetch('/api/admin/mystery-shopper/audits', { headers }),
        fetch('/api/admin/brands/registry', { headers }),
        fetch('/api/admin/social-scout/opportunities', { headers }),
        fetch('/api/admin/social-scout/auto-outreach', { headers }),
      ]);
      const vcJson = vcRes.ok ? await vcRes.json().catch(() => null) : null;
      if (vcJson?.ok) {
        setVcStatus((prev: any) => {
          const keepExistingProxy = Boolean(prev?.online && prev?.vncProxyPath && vcJson.online);
          return keepExistingProxy
            ? { ...vcJson, vncProxyPath: prev.vncProxyPath, vncToken: prev.vncToken }
            : vcJson;
        });
        setFlowTools(Array.isArray(vcJson.tools) ? vcJson.tools : []);
        setFlowJobs(Array.isArray(vcJson.recentJobs) ? vcJson.recentJobs : []);
      }
      const leadsJson = leadsRes.ok ? await leadsRes.json().catch(() => null) : null;
      if (leadsJson?.ok && Array.isArray(leadsJson.leads)) {
        setRadarLeads(leadsJson.leads);
      }
      const auditsJson = auditsRes.ok ? await auditsRes.json().catch(() => null) : null;
      if (auditsJson?.ok && Array.isArray(auditsJson.audits)) {
        setAudits(auditsJson.audits);
        setSelectedAudit((prev: any) => prev || auditsJson.audits[0] || null);
      }
      const regJson = regRes.ok ? await regRes.json().catch(() => null) : null;
      if (regJson?.ok && Array.isArray(regJson.brands)) {
        setBrandList(
          regJson.brands
            .filter((b: any) => b?.slug || b?.canonicalId)
            .map((b: any) => ({ slug: String(b.slug || b.canonicalId), name: String(b.name || b.slug) }))
        );
      }
      const scoutJson = scoutRes.ok ? await scoutRes.json().catch(() => null) : null;
      if (scoutJson?.ok && Array.isArray(scoutJson.opportunities)) {
        setScoutOpportunities(scoutJson.opportunities);
      }
      const autoOutreachJson = autoOutreachRes.ok ? await autoOutreachRes.json().catch(() => null) : null;
      if (autoOutreachJson?.ok && autoOutreachJson.config) {
        setAutoOutreachCfg(autoOutreachJson.config);
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'تعذر تحميل بيانات الوكلاء المستقلين' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Listen to currently open brand synced from Jarvis Battle Station
  useEffect(() => {
    const onActiveBrandChanged = (evt: Event) => {
      const nextId = String((evt as CustomEvent)?.detail?.brandId || '').trim();
      if (nextId && nextId !== '__ALL__' && nextId !== '__all__') {
        setRunBrandId(nextId);
      }
    };
    window.addEventListener('t2_active_brand_changed', onActiveBrandChanged);
    return () => window.removeEventListener('t2_active_brand_changed', onActiveBrandChanged);
  }, []);

  const loadFlowBrandContext = useCallback(async (targetId: string) => {
    if (!targetId) return;
    setFlowBrandLoading(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/brands/${encodeURIComponent(targetId)}/flow-inputs`, { headers });
      const data = await res.json().catch(() => null);
      if (data?.ok && data.context) {
        setFlowBrandContext(data.context);
        setSelectedProductUrl(String(data.context.productImageUrl || ''));
        setSelectedLocationUrl(String(data.context.locationImageUrl || ''));
        setSelectedActorUrl(String(data.context.actorImageUrl || ''));
      }
    } catch {
    } finally {
      setFlowBrandLoading(false);
    }
  }, []);

  useEffect(() => {
    if (runBrandId) {
      try { localStorage.setItem('t2_active_brand_id', runBrandId); } catch {}
      loadFlowBrandContext(runBrandId);
    }
  }, [runBrandId, loadFlowBrandContext]);

  const handleRunOrganicSwarmForBrand = async () => {
    if (!runBrandId) return;
    setSwarmBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/brands/${encodeURIComponent(runBrandId)}/organic-pain-swarm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ syncToStudio: true, syncToAgent: true }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        setLastSwarmSummary(data);
        setStatusMsg({
          type: 'ok',
          text: `تم تشغيل ومزامنة سرب الأورجانيك لـ ${data.brandName} (${data.source === 'gemini_live_search' ? 'بحث حي AI' : 'خطة القطاع'}) • الاستوديو: ${data.wiring?.studioSynced ? '✅' : '⚠️'} • وكيل المبيعات: ${data.wiring?.agentSynced ? '✅' : '⚠️'}`,
        });
        await loadFlowBrandContext(runBrandId);
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تشغيل سرب الأورجانيك' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في تشغيل سرب الأورجانيك' });
    } finally {
      setSwarmBusy(false);
    }
  };

  const handleSaveTool = async (tool: any) => {
    setVcBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/virtual-computer/flow-tools/${encodeURIComponent(tool.id)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(tool),
      });
      const data = await res.json();
      if (data?.ok) {
        setStatusMsg({ type: 'ok', text: `تم حفظ إعدادات أداة (${tool.name}) بنجاح ✅` });
        await loadAll();
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر حفظ الأداة' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الحفظ' });
    } finally {
      setVcBusy(false);
    }
  };

  const handleVcNavigate = async (overrideUrl?: string) => {
    const targetUrl = String(overrideUrl || navUrl).trim();
    if (!targetUrl) return;
    setVcBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/virtual-computer/navigate', {
        method: 'POST',
        headers,
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json();
      if (data?.screenshotDataUrl) setVcScreenshot(data.screenshotDataUrl);
      setStatusMsg({
        type: data?.ok ? 'ok' : 'err',
        text: data?.ok ? `تم فتح (${data.currentUrl || targetUrl}) داخل الحاسوب الافتراضي ✅` : data?.message || data?.error || 'تعذر الفتح',
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الاتصال بالحاسوب الافتراضي' });
    } finally {
      setVcBusy(false);
    }
  };

  const handleCaptureScreenshot = async () => {
    setVcBusy(true);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/virtual-computer/screenshot', { headers });
      const data = await res.json();
      if (data?.screenshotDataUrl) setVcScreenshot(data.screenshotDataUrl);
      if (!data?.ok) setStatusMsg({ type: 'err', text: data?.message || data?.error || 'تعذر التقاط لقطة الشاشة' });
    } finally {
      setVcBusy(false);
    }
  };

  const handleRunFlowVideo = async () => {
    if (!runPrompt.trim()) {
      setStatusMsg({ type: 'err', text: 'اكتب وصف الفيديو أو السيناريو أولاً.' });
      return;
    }
    setVcBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/virtual-computer/flow-run', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          asyncMode: true,
          toolId: runToolId,
          brandId: runBrandId,
          prompt: runPrompt,
          title: runTitle,
          autoUploadToShowroom: true,
          logoUrl: flowBrandContext?.logoUrl || undefined,
          productImageUrl: selectedProductUrl || undefined,
          locationImageUrl: selectedLocationUrl || undefined,
          actorImageUrl: selectedActorUrl || undefined,
          dialect: flowBrandContext?.dialect || undefined,
        }),
      });
      const data = await res.json();
      if (data?.accepted && data?.jobId) {
        setStatusMsg({ type: 'ok', text: data.message || `بدأ الإنتاج الحي في الخلفية (${data.jobId}) ⚡` });
        const pollJobId = String(data.jobId);
        for (let attempt = 0; attempt < 95; attempt++) {
          await new Promise((r) => setTimeout(r, 4500));
          const pollHeaders = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
          const jRes = await fetch(`/api/admin/virtual-computer/jobs/${encodeURIComponent(pollJobId)}`, { headers: pollHeaders });
          const jData = await jRes.json().catch(() => null);
          const jb = jData?.job;
          if (!jb) continue;
          if (jb.screenshotDataUrl) setVcScreenshot(jb.screenshotDataUrl);
          if (jb.status === 'running') {
            const lastLog = Array.isArray(jb.logs) && jb.logs.length > 0 ? jb.logs[jb.logs.length - 1] : 'جاري المعالجة داخل Google Flow...';
            setStatusMsg({ type: 'ok', text: `⚡ قيد الإنتاج: ${lastLog}` });
            continue;
          }
          setStatusMsg({
            type: jb.status === 'completed' ? 'ok' : 'err',
            text:
              jb.status === 'completed'
                ? `تم إنتاج الفيديو ورفعه لصالة الاعتماد بنجاح ${jb.studioContentId ? `(${jb.studioContentId})` : ''} ✅`
                : jb.errorMessage || 'توقفت المهمة وتحتاج مراجعتك',
          });
          break;
        }
      } else {
        if (data?.job?.screenshotDataUrl) setVcScreenshot(data.job.screenshotDataUrl);
        setStatusMsg({
          type: data?.ok ? 'ok' : 'err',
          text: data?.message || (data?.ok ? 'تم تنفيذ مهمة Google Flow ✅' : 'توقفت المهمة وتحتاج مراجعتك'),
        });
      }
      await loadAll();
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في تشغيل أداة Google Flow' });
    } finally {
      setVcBusy(false);
    }
  };

  const handleRunRadarScan = async () => {
    setRadarBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const targetUrls = radarUrlsText
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/admin/pain-radar/scan', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          niche: radarNiche,
          location: radarLocation,
          targetUrls,
          maxLeads: 6,
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        if (Array.isArray(data.allLeads)) setRadarLeads(data.allLeads);
        setStatusMsg({ type: 'ok', text: `تم التقاط (${data.scannedCount || 0}) عملاء جدد يعانون من قصور رقمي ✅` });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تشغيل الرادار' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في اتصال الرادار' });
    } finally {
      setRadarBusy(false);
    }
  };

  const launchSwarmFromLead = (lead: any) => {
    setMsLeadId(lead.id || '');
    setMsName(lead.brandName || '');
    setMsUrl(lead.websiteUrl || '');
    setMsSocial(lead.socialUrl || '');
    setMsPhone(lead.phone || '');
    setMsNiche(lead.niche || '');
    setSubTab('mystery_shopper');
  };

  const handleRunSocialScout = async () => {
    setScoutBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const customKeywords = scoutKeywords
        .split(/[,،\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/admin/social-scout/scan', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          brandId: scoutBrandId || 't2_digital_os',
          customKeywords: customKeywords.length > 0 ? customKeywords : undefined,
          maxOpportunities: 8,
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        const fresh = Array.isArray(data.allBrandOpportunities)
          ? data.allBrandOpportunities
          : Array.isArray(data.opportunities)
          ? data.opportunities
          : [];
        setScoutOpportunities((prev) => {
          const map = new Map<string, any>();
          for (const item of fresh) map.set(item.id, item);
          for (const old of prev) if (!map.has(old.id)) map.set(old.id, old);
          return Array.from(map.values());
        });
        setStatusMsg({
          type: 'ok',
          text: `رصد أجنت كشافة السوشيال (${data.opportunities?.length || 0}) فرص عالية الاحتياج لبراند (${data.brandName}) عبر (${data.engineUsed}) ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تشغيل أجنت كشافة السوشيال' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في اتصال كشافة السوشيال' });
    } finally {
      setScoutBusy(false);
    }
  };

  const handleHijackScoutToStudio = async (opItem: any) => {
    const opportunityId = String(opItem?.id || '');
    if (!opportunityId) return;
    setHijackingId(opportunityId);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/social-scout/hijack-to-studio', {
        method: 'POST',
        headers,
        body: JSON.stringify({ opportunityId, opportunity: opItem }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        setScoutOpportunities((prev) =>
          prev.map((op) =>
            op.id === opportunityId
              ? {
                  ...op,
                  hijackedContentId: data.studioSavedId || op.hijackedContentId,
                  hijackedVisualUrl: data.visualUrl || op.hijackedVisualUrl,
                }
              : op
          )
        );
        setStatusMsg({
          type: 'ok',
          text: `تم تحويل ألم المنشور إلى تصميم إعلاني احترافي عبر محرك مصمم الاستوديو (${data.modelUsed || 'Nano Banana 3'}) وإضافته لصالة الاعتماد ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر توليد التصميم من فرصة السوشيال' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء التحويل للاستوديو' });
    } finally {
      setHijackingId('');
    }
  };

  const handleSendScoutDirectOffer = async (opItem: any, channel: 'whatsapp' | 'dm' | 'email') => {
    const opportunityId = String(opItem?.id || '');
    if (!opportunityId) return;
    const customRecipient = (scoutRecipientMap[opportunityId] ?? opItem.detectedPhone ?? opItem.detectedEmail ?? '').trim();
    const customMessage = (scoutOfferMsgMap[opportunityId] ?? opItem.directOfferMessage ?? opItem.suggestedReply ?? '').trim();

    if (channel === 'dm') {
      try {
        await navigator.clipboard?.writeText(customMessage);
      } catch {}
    }

    setSendingOfferId(`${opportunityId}:${channel}`);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/social-scout/send-offer', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          opportunityId,
          brandId: opItem.brandId || scoutBrandId,
          channel,
          recipient: customRecipient || undefined,
          message: customMessage || undefined,
          opportunity: opItem,
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        if (data.opportunity) {
          setScoutOpportunities((prev) =>
            prev.map((o) => (o.id === opportunityId ? { ...o, ...data.opportunity } : o))
          );
        }
        if (!data.delivered && data.externalActionUrl) {
          window.open(data.externalActionUrl, '_blank', 'noopener,noreferrer');
        }
        setStatusMsg({
          type: 'ok',
          text: data.delivered
            ? `تم إرسال العرض للعميل (${opItem.authorOrSource}) مباشرة عبر وكيل البراند (${data.deliveryMethod}) ✅`
            : channel === 'dm'
            ? `تم نسخ رسالة العرض وفتح محادثة الحساب المباشرة (${opItem.authorOrSource}) ✅`
            : `تم تجهيز وفتح رابط إرسال العرض المباشر للعميل (${opItem.authorOrSource}) ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر إرسال العرض للعميل' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء إرسال العرض' });
    } finally {
      setSendingOfferId('');
    }
  };

  const handleSendBatchScoutOffers = async () => {
    setBatchOfferBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/social-scout/send-batch-offers', {
        method: 'POST',
        headers,
        body: JSON.stringify({ brandId: scoutBrandId || 't2_digital_os', maxBatch: 5 }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        await loadAll();
        setStatusMsg({
          type: 'ok',
          text: `تمت معالجة دفعة العروض (${data.attempted || 0} حسابات): أُرسل تلقائياً عبر وكيل واتساب (${data.deliveredViaAgent || 0}) وجُهزت الروابط المباشرة للباقي ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر إرسال دفعة العروض' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء إرسال دفعة العروض' });
    } finally {
      setBatchOfferBusy(false);
    }
  };

  const handleOpenScoutInVc = async (opItem: any) => {
    const opportunityId = String(opItem?.id || '');
    const targetUrl = String(opItem?.postUrl || '').trim();
    if (!targetUrl) return;
    setOpeningVcId(opportunityId);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/social-scout/open-in-vc', {
        method: 'POST',
        headers,
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        if (data.screenshotDataUrl) setVcScreenshot(data.screenshotDataUrl);
        setNavUrl(targetUrl);
        setStatusMsg({
          type: 'ok',
          text: `تم فتح المنشور الحقيقي (${opItem.authorOrSource}) داخل متصفح الحاسوب الافتراضي — يمكنك التفاعل معه مباشرة في تبويب الحاسوب الافتراضي ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر فتح المنشور في الحاسوب الافتراضي' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في الحاسوب الافتراضي' });
    } finally {
      setOpeningVcId('');
    }
  };

  useEffect(() => {
    const bCfg = autoOutreachCfg?.brands?.[scoutBrandId];
    if (bCfg) {
      setAutoOutreachMaxDaily(Number(bCfg.maxDailyMessages || 10));
      const ch: string[] = Array.isArray(bCfg.channels) ? bCfg.channels : ['whatsapp', 'email'];
      setAutoOutreachWa(ch.includes('whatsapp'));
      setAutoOutreachEmail(ch.includes('email'));
    } else {
      setAutoOutreachMaxDaily(10);
      setAutoOutreachWa(true);
      setAutoOutreachEmail(true);
    }
  }, [scoutBrandId, autoOutreachCfg]);

  const handleSaveAutoOutreach = async (opts?: { toggleGlobal?: boolean; toggleBrand?: boolean; runNow?: boolean }) => {
    setAutoOutreachBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const prevBrand = autoOutreachCfg?.brands?.[scoutBrandId] || { enabled: false };
      const nextGlobal = opts?.toggleGlobal ? !autoOutreachCfg.globalEnabled : autoOutreachCfg.globalEnabled;
      const nextBrandEnabled = opts?.toggleBrand ? !prevBrand.enabled : Boolean(prevBrand.enabled);
      const channels: Array<'whatsapp' | 'email'> = [];
      if (autoOutreachWa) channels.push('whatsapp');
      if (autoOutreachEmail) channels.push('email');
      if (channels.length === 0) channels.push('whatsapp');
      const res = await fetch('/api/admin/social-scout/auto-outreach', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          globalEnabled: nextGlobal,
          brandId: scoutBrandId,
          brandSettings: {
            enabled: nextBrandEnabled,
            maxDailyMessages: Math.min(Math.max(Number(autoOutreachMaxDaily) || 10, 1), 15),
            channels,
          },
          runNow: Boolean(opts?.runNow),
          maxPerTick: 2,
        }),
      });
      const data = await res.json();
      if (data?.ok && data.config) {
        setAutoOutreachCfg(data.config);
        const execNote = data.execution
          ? ` • نُفّذ: ${data.execution.attempted || 0} محاولة / ${data.execution.delivered || 0} تم توصيلها (${data.execution.reason})`
          : '';
        setStatusMsg({
          type: 'ok',
          text: `تم حفظ إعدادات الإرسال التلقائي الآمن لـ (${scoutBrandId})${execNote} ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر حفظ إعدادات الإرسال التلقائي' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في تحديث إعدادات الإرسال التلقائي' });
    } finally {
      setAutoOutreachBusy(false);
    }
  };

  const handleRunMysteryShopper = async () => {
    setMsBusy(true);
    setStatusMsg(null);
    setProvisionResult(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/mystery-shopper/run', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          leadId: msLeadId,
          targetName: msName,
          targetUrl: msUrl,
          socialUrl: msSocial,
          whatsappPhone: msPhone,
          niche: msNiche,
        }),
      });
      const data = await res.json();
      if (data?.ok && data.audit) {
        setSelectedAudit(data.audit);
        setAudits((prev) => [data.audit, ...prev.filter((a) => a.id !== data.audit.id)]);
        setOutreachRecipient(data.audit.whatsappPhone || '');
        setOutreachSubject(data.audit.dealOffer?.emailSubject || '');
        setOutreachMessage(data.audit.dealOffer?.whatsappOutreach || data.audit.recommendedPitch || '');
        setStatusMsg({ type: 'ok', text: `أتم سرب الوكلاء فحص (${data.audit.targetName}) بنجاح — درجة التجربة ${data.audit.uxScore}/100 ✅` });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تشغيل سرب تجربة المستخدم' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ في فحص السرب' });
    } finally {
      setMsBusy(false);
    }
  };

  const handleProvisionDealBrand = async () => {
    if (!selectedAudit && !msLeadId) return;
    setMsBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/mystery-shopper/provision-deal', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          leadId: selectedAudit?.leadId || msLeadId,
          auditId: selectedAudit?.id || '',
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        setProvisionResult(data);
        setOutreachMessage(data.personalizedMessage || outreachMessage);
        setStatusMsg({ type: 'ok', text: `تم تجهيز براند (${data.brandName}) بـ 7 أيام مجانية + رابط دخول مباشر ✅` });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تجهيز البراند' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء تجهيز الديل' });
    } finally {
      setMsBusy(false);
    }
  };

  const handleSendOutreach = async () => {
    setOutreachBusy(true);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/mystery-shopper/outreach', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          leadId: selectedAudit?.leadId || msLeadId || '',
          channel: outreachChannel,
          recipient: outreachRecipient,
          subject: outreachSubject,
          message: outreachMessage,
        }),
      });
      const data = await res.json();
      if (data?.ok) {
        if (data.externalUrl && (data.deliveryMethod === 'wa_me_manual_link' || data.deliveryMethod === 'mailto_link')) {
          window.open(data.externalUrl, '_blank', 'noopener,noreferrer');
        }
        setStatusMsg({
          type: 'ok',
          text: data.delivered
            ? `تم الإرسال الآمن عبر (${data.deliveryMethod}) ✅`
            : `تم تجهيز رابط/سكربت التواصل (${data.deliveryMethod}) ✅`,
        });
      } else {
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر الإرسال' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'خطأ أثناء التواصل' });
    } finally {
      setOutreachBusy(false);
    }
  };

  return (
    <div className="w-full space-y-5 animate-fadeIn pb-24" dir="rtl">
      {/* Header & Sub-tabs */}
      <div className="bg-gradient-to-l from-indigo-500/15 via-cyan-500/10 to-slate-950 border border-cyan-500/35 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Monitor className="w-6 h-6 text-cyan-300" />
          <div>
            <h2 className="text-base font-black text-white">🖥️ الوكيل المستقل • Google Flow • رادار العملاء • سرب الـ Mystery Shopper</h2>
            <p className="text-xs text-white/60">
              منظومة الإنتاج والنمو الآلية: متصفح سحابي حي لـ Google Flow بضغطة زر + رادار اصطياد العملاء المتعطشين + سرب تجربة المستخدم وتجهيز عرض الـ 7 أيام.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'vc_flow', label: '🖥️ الحاسوب الافتراضي & Flow' },
            { id: 'social_scout', label: `🎯 كشافة السوشيال (${scoutOpportunities.length})` },
            { id: 'pain_radar', label: `📡 رادار العملاء (${radarLeads.length})` },
            { id: 'mystery_shopper', label: `🕵️ سرب التجربة والديل (${audits.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                subTab === t.id
                  ? 'bg-cyan-400 text-black border-cyan-300'
                  : 'bg-black/40 text-white/75 border-white/15 hover:border-cyan-400/50'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white cursor-pointer"
            title="تحديث"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* TAB 1: VIRTUAL COMPUTER & GOOGLE FLOW 2 CUSTOM TOOLS */}
      {subTab === 'vc_flow' && (
        <div className="space-y-5">
          {/* Live Status + VNC Screen */}
          <div
            className={`${
              vcFullScreen ? 'fixed inset-0 z-[260] bg-[#020612] p-4 flex flex-col' : 'bg-[#0b1020] border border-cyan-500/30 rounded-3xl p-5 space-y-4'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    vcStatus?.online ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span className="text-sm font-black text-white">
                  شاشة الحاسوب الافتراضي الحية ({vcStatus?.online ? 'متصل وجاهز 24/7' : vcStatus?.configured ? 'قيد الاستيقاظ' : 'في انتظار ربط حاوية Docker'})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={navUrl}
                  onChange={(e) => setNavUrl(e.target.value)}
                  className="w-64 sm:w-80 bg-black/60 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-cyan-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleVcNavigate()}
                  disabled={vcBusy}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" /> فتح الرابط
                </button>
                <button
                  type="button"
                  onClick={() => handleVcNavigate('https://accounts.google.com/')}
                  disabled={vcBusy}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" /> تسجيل دخول Google
                </button>
                <button
                  type="button"
                  onClick={handleCaptureScreenshot}
                  disabled={vcBusy}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> لقطة شاشة
                </button>
                <button
                  type="button"
                  onClick={() => setVcFullScreen((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {vcFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{vcFullScreen ? 'تصغير' : 'ملء الشاشة'}</span>
                </button>
              </div>
            </div>

            {vcStatus?.online && vcStatus?.vncProxyPath ? (
              <iframe
                src={vcStatus.vncProxyPath}
                title="Jarvis Virtual Computer noVNC"
                className={`w-full rounded-2xl border border-cyan-500/35 bg-black ${vcFullScreen ? 'flex-1 mt-3' : 'h-[460px]'}`}
                allow="clipboard-read; clipboard-write"
              />
            ) : (
              <div className="rounded-2xl border border-amber-500/30 bg-black/50 p-5 text-xs text-white/75 space-y-2">
                <p className="font-black text-amber-300">💡 تشغيل الشاشة الحية (noVNC):</p>
                <p>
                  اربط متغير البيئة <code dir="ltr" className="text-cyan-300">VIRTUAL_COMPUTER_URL</code> على السيرفر بعنوان خدمة{' '}
                  <code dir="ltr" className="text-cyan-300">t2os-virtual-computer</code> لتظهر هنا شاشة Chrome الحية وتسجّل دخولك في Google Flow مرة واحدة فقط.
                </p>
              </div>
            )}

            {vcScreenshot && (
              <div className="pt-2">
                <p className="text-[11px] font-bold text-white/60 mb-1.5">آخر لقطة ملتقطة من متصفح الوكيل:</p>
                <img src={vcScreenshot} alt="Virtual Computer Screenshot" className="max-h-72 rounded-2xl border border-white/15" />
              </div>
            )}
          </div>

          {/* 1-Click Video Generator + 2 Editable Flow Tools */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-[#0b1020] border border-emerald-500/30 rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-black text-emerald-300 flex items-center gap-2">
                <Film className="w-4 h-4" /> تشغيل فيديو بضغطة زر (Google Flow → Showroom)
              </h3>
              <div>
                <label className="block text-[11px] text-white/70 mb-1">اختر الأداة:</label>
                <select
                  value={runToolId}
                  onChange={(e) => setRunToolId(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {flowTools.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-white/70 mb-1">البراند المستهدف في صالة الاعتماد:</label>
                <select
                  value={runBrandId}
                  onChange={(e) => setRunBrandId(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="t2_digital_os">t2_digital_os (الافتراضي)</option>
                  {brandList.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name} ({b.slug})
                    </option>
                  ))}
                </select>
              </div>
              {/* Brand-aware resolved IDs + Auto-pulled Studio Media Library Inputs + Live Organic Swarm */}
              <div className="rounded-2xl border border-cyan-500/25 bg-black/50 p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {flowBrandContext?.logoUrl ? (
                      <img
                        src={flowBrandContext.logoUrl}
                        alt={flowBrandContext.brandName}
                        className="w-8 h-8 rounded-lg object-contain bg-white/10 border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 shrink-0 flex items-center justify-center text-[10px] text-white/40">
                        Logo
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {flowBrandLoading ? 'جاري جلب مدخلات البراند...' : flowBrandContext?.brandName || runBrandId}
                      </p>
                      <p className="text-[10px] font-mono text-cyan-300/80 truncate" dir="ltr">
                        ID: {flowBrandContext?.canonicalId || runBrandId} | Studio: {flowBrandContext?.titoStudioClinicId || '-'} | Agent: {flowBrandContext?.agentBrandId || '-'}
                      </p>
                    </div>
                  </div>
                </div>
                {flowBrandContext?.mediaAssets && (
                  <div className="grid grid-cols-1 gap-1.5 pt-1">
                    {((flowBrandContext.mediaAssets.products?.length || 0) > 0 || (flowBrandContext.mediaAssets.other?.length || 0) > 0) && (
                      <select
                        value={selectedProductUrl}
                        onChange={(e) => setSelectedProductUrl(e.target.value)}
                        className="w-full bg-black/70 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-emerald-200"
                      >
                        <option value="">
                          المنتج التلقائي ({(flowBrandContext.mediaAssets.products?.length || 0) + (flowBrandContext.mediaAssets.other?.length || 0)} متاح في الاستوديو)
                        </option>
                        {(flowBrandContext.mediaAssets.products || []).map((a: any) => (
                          <option key={a.id} value={a.url}>
                            منتج: {a.name || a.id}
                          </option>
                        ))}
                        {(flowBrandContext.mediaAssets.other || []).map((a: any) => (
                          <option key={`other_p_${a.id}`} value={a.url}>
                            مكتبة: {a.name || a.id}
                          </option>
                        ))}
                      </select>
                    )}
                    {((flowBrandContext.mediaAssets.places?.length || 0) > 0 || (flowBrandContext.mediaAssets.other?.length || 0) > 0) && (
                      <select
                        value={selectedLocationUrl}
                        onChange={(e) => setSelectedLocationUrl(e.target.value)}
                        className="w-full bg-black/70 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-sky-200"
                      >
                        <option value="">
                          المكان/العيادة التلقائي ({(flowBrandContext.mediaAssets.places?.length || 0) + (flowBrandContext.mediaAssets.other?.length || 0)} متاح)
                        </option>
                        {(flowBrandContext.mediaAssets.places || []).map((a: any) => (
                          <option key={a.id} value={a.url}>
                            مقر: {a.name || a.id}
                          </option>
                        ))}
                        {(flowBrandContext.mediaAssets.other || []).map((a: any) => (
                          <option key={`other_l_${a.id}`} value={a.url}>
                            مكتبة: {a.name || a.id}
                          </option>
                        ))}
                      </select>
                    )}
                    {flowBrandContext.mediaAssets.staff?.length > 0 && (
                      <select
                        value={selectedActorUrl}
                        onChange={(e) => setSelectedActorUrl(e.target.value)}
                        className="w-full bg-black/70 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-amber-200"
                      >
                        <option value="">الممثل/الدكتور التلقائي ({flowBrandContext.mediaAssets.staff.length} متاح)</option>
                        {flowBrandContext.mediaAssets.staff.map((a: any) => (
                          <option key={a.id} value={a.url}>
                            فريق: {a.name || a.id}
                          </option>
                        ))}
                      </select>
                    )}
                    {!(
                      flowBrandContext.mediaAssets.products?.length ||
                      flowBrandContext.mediaAssets.places?.length ||
                      flowBrandContext.mediaAssets.staff?.length ||
                      flowBrandContext.mediaAssets.other?.length
                    ) && (
                      <p className="text-[10px] text-white/50">
                        المدخلات الجاهزة: شعار البراند {flowBrandContext.logoUrl ? '✅' : '⚠️'} • صورة منتج {selectedProductUrl ? '✅' : '—'} • مقر/خلفية {selectedLocationUrl ? '✅' : '—'}
                      </p>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleRunOrganicSwarmForBrand}
                  disabled={swarmBusy}
                  className="w-full py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{swarmBusy ? 'جاري تشغيل ومزامنة السرب...' : 'تشغيل ومزامنة سرب الأورجانيك لهذا البراند'}</span>
                </button>
                {(lastSwarmSummary?.wiring || flowBrandContext?.lastOrganicSwarmAt) && (
                  <p className="text-[10px] text-white/55">
                    آخر مزامنة سرب:{' '}
                    {lastSwarmSummary?.wiring
                      ? `أفكار الاستوديو (+${lastSwarmSummary.wiring.savedIdeasCount ?? 0}) • Agent: ${lastSwarmSummary.wiring.agentSynced ? '✅' : '⚠️'}`
                      : new Date(flowBrandContext.lastOrganicSwarmAt).toLocaleString('ar-EG')}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[11px] text-white/70 mb-1">عنوان الفيديو (اختياري):</label>
                <input
                  type="text"
                  value={runTitle}
                  onChange={(e) => setRunTitle(e.target.value)}
                  placeholder="ريل عرض الافتتاح — Google Flow"
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-white/70 mb-1">وصف المشهد / الأمر (Prompt):</label>
                <textarea
                  rows={4}
                  value={runPrompt}
                  onChange={(e) => setRunPrompt(e.target.value)}
                  placeholder="اكتب برومبت الفيديو الذي ستنفذه أداة Google Flow تلقائياً..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleRunFlowVideo}
                disabled={vcBusy}
                className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                <span>{vcBusy ? 'جاري التنفيذ...' : '⚡ إنتاج الفيديو والرفع لصالة الاعتماد'}</span>
              </button>
            </div>

            {/* Editable Cards for Tool 1 & Tool 2 */}
            {flowTools.slice(0, 2).map((tool, idx) => (
              <div key={tool.id} className="bg-[#0b1020] border border-white/15 rounded-3xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-cyan-300">⚙️ إعدادات الأداة #{idx + 1}</span>
                  <span className="text-[10px] font-mono text-white/45">{tool.id}</span>
                </div>
                <input
                  type="text"
                  value={tool.name || ''}
                  onChange={(e) =>
                    setFlowTools((prev) => prev.map((x) => (x.id === tool.id ? { ...x, name: e.target.value } : x)))
                  }
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white font-bold"
                />
                <div>
                  <label className="block text-[10px] text-white/55 mb-0.5">رابط الأداة داخل Google Flow:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={tool.toolUrl || ''}
                    onChange={(e) =>
                      setFlowTools((prev) => prev.map((x) => (x.id === tool.id ? { ...x, toolUrl: e.target.value } : x)))
                    }
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-cyan-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/55 mb-0.5">Input Selector:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={tool.inputSelector || ''}
                    onChange={(e) =>
                      setFlowTools((prev) => prev.map((x) => (x.id === tool.id ? { ...x, inputSelector: e.target.value } : x)))
                    }
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-white/80"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/55 mb-0.5">Submit Button Selector:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={tool.submitSelector || ''}
                    onChange={(e) =>
                      setFlowTools((prev) => prev.map((x) => (x.id === tool.id ? { ...x, submitSelector: e.target.value } : x)))
                    }
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-white/80"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/55 mb-0.5">Download Selector:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={tool.downloadSelector || ''}
                    onChange={(e) =>
                      setFlowTools((prev) => prev.map((x) => (x.id === tool.id ? { ...x, downloadSelector: e.target.value } : x)))
                    }
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-white/80"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveTool(tool)}
                  disabled={vcBusy}
                  className="w-full py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-200 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> حفظ إعدادات الأداة
                </button>
              </div>
            ))}
          </div>

          {/* Flow Jobs Log */}
          {flowJobs.length > 0 && (
            <div className="bg-[#0b1020] border border-white/10 rounded-3xl p-4 space-y-2.5">
              <h3 className="text-xs font-black text-white">📜 سجل مهام Google Flow الأخيرة</h3>
              <div className="space-y-2">
                {flowJobs.slice(0, 8).map((j) => (
                  <div key={j.id} className="bg-black/40 border border-white/10 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-black text-white">{j.brandId}</span>{' '}
                      <span className="text-white/50">({j.toolId})</span>
                      <p className="text-[11px] text-white/65 truncate max-w-xl">{j.prompt}</p>
                      {j.errorMessage && <p className="text-[11px] text-rose-300 mt-0.5">{j.errorMessage}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold text-cyan-200">{j.status}</span>
                      {j.videoUrl && (
                        <a
                          href={j.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/25 text-emerald-200 text-[11px] font-bold flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" /> الفيديو
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PAIN & MARKET SPY RADAR */}
      {subTab === 'pain_radar' && (
        <div className="space-y-4">
          <div className="bg-[#0b1020] border border-amber-500/30 rounded-3xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-white/75 mb-1">المجال / القطاع المستهدف:</label>
              <input
                type="text"
                value={radarNiche}
                onChange={(e) => setRadarNiche(e.target.value)}
                className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-white/75 mb-1">المدينة / النطاق الجغرافي:</label>
              <input
                type="text"
                value={radarLocation}
                onChange={(e) => setRadarLocation(e.target.value)}
                className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-white/75 mb-1">روابط مواقع/حسابات للفحص المباشر (اختياري):</label>
              <input
                type="text"
                dir="ltr"
                value={radarUrlsText}
                onChange={(e) => setRadarUrlsText(e.target.value)}
                placeholder="https://example.com"
                className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleRunRadarScan}
              disabled={radarBusy}
              className="py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Radar className="w-4 h-4" />
              <span>{radarBusy ? 'جاري مسح السوق...' : '📡 إطلاق رادار اصطياد العملاء'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {radarLeads.map((lead) => (
              <div key={lead.id} className="bg-[#0b1020] border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-white">{lead.brandName}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 text-[10px] font-black">
                      فرصة {lead.opportunityScore}/100
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-white/10 text-white/70 text-[10px] font-bold">{lead.status}</span>
                  </div>
                  <p className="text-xs text-white/75">{lead.painSummary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(lead.painSignals || []).map((s: string, i: number) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-200 text-[10px]">
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-cyan-300/80 flex flex-wrap gap-3 pt-1" dir="ltr">
                    {lead.websiteUrl && <span>🌐 {lead.websiteUrl}</span>}
                    {lead.phone && <span>📱 {lead.phone}</span>}
                    {lead.email && <span>✉️ {lead.email}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => launchSwarmFromLead(lead)}
                    className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" /> 🕵️ إطلاق سرب التجربة والديل
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2B: SOCIAL SCOUT AGENT (REAL INDIVIDUAL POSTS & DIRECT CUSTOMER OUTREACH FOR ANY BRAND) */}
      {subTab === 'social_scout' && (
        <div className="space-y-4">
          <div className="bg-[#080d1a] border border-amber-400/25 rounded-3xl p-5 space-y-4 shadow-[0_18px_50px_rgba(0,0,0,0.5)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-3xl">
                <h3 className="text-sm font-black text-white flex items-center gap-2 flex-wrap">
                  <span>🎯 أجنت كشافة السوشيال والوصول المباشر للعملاء (Crawlee + Real Chrome)</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-300/35 text-emerald-200 text-[10px] font-black">
                    منشورات وحسابات حقيقية 100%
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[10px] font-black">
                    إرسال عروض مباشر عبر الأجنت والخاص
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  يستخرج منشورات فردية حقيقية وحسابات جمهور مستهدف (بأرقام الواتساب ومعرفات فيسبوك/إنستجرام/لينكدإن) لأي براند في المنظومة — ويرسل لهم عرضاً مخصصاً عبر واتساب وكيل المبيعات أو محادثة الحساب الخاصة (DM) مع توليد بوست إعلاني بمصمم الاستوديو الأصلي.
                </p>
              </div>

              {scoutOpportunities.filter((op) => (!scoutBrandId || op.brandId === scoutBrandId) && (op.detectedPhone || op.detectedEmail)).length > 0 && (
                <button
                  type="button"
                  onClick={handleSendBatchScoutOffers}
                  disabled={batchOfferBusy}
                  className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black flex items-center gap-2 shadow-[0_8px_24px_rgba(16,185,129,0.22)] cursor-pointer disabled:opacity-50"
                >
                  <Send className={`w-3.5 h-3.5 ${batchOfferBusy ? 'animate-pulse' : ''}`} />
                  <span>
                    {batchOfferBusy
                      ? 'جاري إرسال العروض بفاصل آمن...'
                      : `🚀 إرسال العرض تلقائياً للحسابات المستخرجة (${
                          scoutOpportunities.filter((op) => (!scoutBrandId || op.brandId === scoutBrandId) && (op.detectedPhone || op.detectedEmail)).length
                        })`}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">اختر البراند المستهدف بالكشافة وإرسال العروض</label>
                <select
                  value={scoutBrandId}
                  onChange={(e) => setScoutBrandId(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-amber-300"
                >
                  <option value="t2_digital_os">👑 T2OS | تي تو أو إس — منصة الحلول الرقمية لتطوير الأعمال</option>
                  {brandList
                    .filter((b) => b.slug !== 't2_digital_os')
                    .map((b) => (
                      <option key={b.slug} value={b.slug}>
                        {b.name} ({b.slug})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">كلمات بحث مخصصة (اختياري — يُولّد تلقائياً لمجال البراند)</label>
                <input
                  type="text"
                  value={scoutKeywords}
                  onChange={(e) => setScoutKeywords(e.target.value)}
                  placeholder="مثال: بكام متجر إلكتروني، محتاج شات بوت، دكتور زراعة أسنان..."
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-300"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleRunSocialScout}
                  disabled={scoutBusy}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(245,158,11,0.22)] cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className={`w-4 h-4 ${scoutBusy ? 'animate-spin' : ''}`} />
                  <span>{scoutBusy ? 'جاري استخراج المنشورات والحسابات الحقيقية...' : '🚀 استخراج عملاء ومنشورات حقيقية الآن'}</span>
                </button>
              </div>
            </div>

            {/* Safe Auto-Outreach Control Card */}
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.04] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-emerald-200 flex items-center gap-2 flex-wrap">
                    <span>🤖 الإرسال التلقائي الآمن (Anti-Ban Auto-Outreach)</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${autoOutreachCfg.globalEnabled ? 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40' : 'bg-white/10 text-slate-300 border-white/15'}`}>
                      العام: {autoOutreachCfg.globalEnabled ? 'مفعّل ✅' : 'متوقف ⏸️'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${autoOutreachCfg.brands?.[scoutBrandId]?.enabled ? 'bg-cyan-400/20 text-cyan-200 border-cyan-300/40' : 'bg-white/10 text-slate-300 border-white/15'}`}>
                      هذا البراند: {autoOutreachCfg.brands?.[scoutBrandId]?.enabled ? 'مفعّل ✅' : 'متوقف ⏸️'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    يرسل بفاصل بشري عشوائي (3–7 دقائق) مع منع تكرار المستلمين وسقف يومي أقصى 15 رسالة/براند للحماية من الحظر.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={autoOutreachBusy}
                    onClick={() => handleSaveAutoOutreach({ toggleGlobal: true })}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer disabled:opacity-50 ${
                      autoOutreachCfg.globalEnabled
                        ? 'bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border-amber-300/35'
                        : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-300'
                    }`}
                  >
                    {autoOutreachCfg.globalEnabled ? 'إيقاف العام مؤقتاً' : 'تفعيل الوضع العام'}
                  </button>
                  <button
                    type="button"
                    disabled={autoOutreachBusy}
                    onClick={() => handleSaveAutoOutreach({ toggleBrand: true })}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer disabled:opacity-50 ${
                      autoOutreachCfg.brands?.[scoutBrandId]?.enabled
                        ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-400/35'
                        : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-cyan-300'
                    }`}
                  >
                    {autoOutreachCfg.brands?.[scoutBrandId]?.enabled ? 'إيقاف لهذا البراند' : 'تفعيل لهذا البراند'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-white/10">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-bold text-slate-300">الحد اليومي:</label>
                  <select
                    value={autoOutreachMaxDaily}
                    onChange={(e) => setAutoOutreachMaxDaily(Number(e.target.value))}
                    className="bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-xs font-bold text-white"
                  >
                    <option value={5}>5 رسائل/يوم</option>
                    <option value={10}>10 رسائل/يوم</option>
                    <option value={15}>15 رسالة/يوم (أقصى حد آمن)</option>
                  </select>
                </div>

                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoOutreachWa}
                    onChange={(e) => setAutoOutreachWa(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span>واتساب</span>
                </label>

                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoOutreachEmail}
                    onChange={(e) => setAutoOutreachEmail(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>إيميل (Resend)</span>
                </label>

                <div className="mr-auto flex items-center gap-2">
                  <button
                    type="button"
                    disabled={autoOutreachBusy}
                    onClick={() => handleSaveAutoOutreach()}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold border border-white/15 cursor-pointer disabled:opacity-50"
                  >
                    💾 حفظ الإعدادات
                  </button>
                  <button
                    type="button"
                    disabled={autoOutreachBusy || !autoOutreachCfg.globalEnabled || !autoOutreachCfg.brands?.[scoutBrandId]?.enabled}
                    onClick={() => handleSaveAutoOutreach({ runNow: true })}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-black border border-emerald-400/35 cursor-pointer disabled:opacity-40"
                    title="يتطلب تفعيل الوضع العام وهذا البراند أولاً"
                  >
                    ⚡ إرسال دفعة آمنة الآن (2)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {scoutOpportunities
              .filter((op) => !scoutBrandId || op.brandId === scoutBrandId)
              .map((op) => {
                const phoneVal = scoutRecipientMap[op.id] ?? op.detectedPhone ?? '';
                const offerMsgVal = scoutOfferMsgMap[op.id] ?? op.directOfferMessage ?? op.suggestedReply ?? '';
                return (
                  <div
                    key={op.id}
                    className="bg-[#090e1c] border border-white/10 hover:border-amber-300/35 rounded-2xl p-4 space-y-3 transition"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1 min-w-[240px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-[10px] font-black uppercase">
                            {op.platform}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-white text-[10.5px] font-black">
                            👤 {op.authorOrSource || 'حساب عميل'}
                            {op.accountHandle ? ` (@${op.accountHandle})` : ''}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[10px] font-black">
                            {op.intentLabelAr}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[10px] font-black">
                            احتياج {op.needScore}% • {op.readinessLabel}
                          </span>
                          {op.detectedPhone && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10.5px] font-mono font-bold" dir="ltr">
                              📱 {op.detectedPhone}
                            </span>
                          )}
                          {op.outreachStatus && op.outreachStatus !== 'pending' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-black">
                              ✅ {op.outreachDeliveryNote || 'تم إرسال العرض'}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-black text-white">{op.postTitle}</h4>
                        <p className="text-xs text-slate-300 leading-relaxed">{op.snippet}</p>
                        <div className="text-[11px] text-amber-200/90 font-bold">
                          🧠 تشخيص الاحتياج: <span className="text-slate-200 font-normal">{op.painDiagnosis}</span>
                        </div>
                      </div>

                      <div className="w-36 shrink-0 bg-black/40 border border-white/10 rounded-2xl p-3 text-center space-y-1.5">
                        <div className="text-[10px] text-slate-400 font-bold">نسبة الاحتياج</div>
                        <div className="text-2xl font-black text-amber-300">{op.needScore}%</div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-amber-400"
                            style={{ width: `${Math.min(100, Math.max(20, Number(op.needScore || 80)))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Direct Customer Offer Dispatch Box */}
                    <div className="bg-black/50 border border-emerald-400/20 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-emerald-300 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>🎯 رسالة العرض المخصصة لحساب العميل (واتساب وكيل المبيعات / خاص الحساب DM):</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={phoneVal}
                            onChange={(e) =>
                              setScoutRecipientMap((prev) => ({ ...prev, [op.id]: e.target.value }))
                            }
                            placeholder="رقم واتساب العميل (010...)"
                            className="w-44 bg-black/70 border border-white/15 rounded-lg px-2.5 py-1 text-[11px] font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(offerMsgVal);
                              setStatusMsg({ type: 'ok', text: 'تم نسخ رسالة العرض المخصصة للحافظة ✅' });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> نسخ العرض
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={offerMsgVal}
                        onChange={(e) =>
                          setScoutOfferMsgMap((prev) => ({ ...prev, [op.id]: e.target.value }))
                        }
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-emerald-400/50"
                      />

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleSendScoutDirectOffer(op, 'whatsapp')}
                          disabled={sendingOfferId === `${op.id}:whatsapp`}
                          className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {sendingOfferId === `${op.id}:whatsapp`
                              ? 'جاري إرسال العرض...'
                              : '📲 إرسال العرض واتساب (عبر الأجنت)'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSendScoutDirectOffer(op, 'dm')}
                          disabled={sendingOfferId === `${op.id}:dm`}
                          className="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 text-indigo-100 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-indigo-300" />
                          <span>
                            {op.directDmUrl
                              ? '📩 مراسلة الحساب خاص (Messenger / IG DM)'
                              : '💬 نسخ العرض وفتح حساب العميل'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenScoutInVc(op)}
                          disabled={openingVcId === op.id}
                          className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Monitor className="w-3.5 h-3.5" />
                          <span>{openingVcId === op.id ? 'جاري الفتح...' : '🖥️ فتح في الحاسوب الافتراضي'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Public Smart Value Comment */}
                    <div className="bg-black/35 border border-white/[0.06] rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-300 flex-1 min-w-[200px]">
                        <span className="font-black text-sky-300">💬 تعليق عام مقترح تحت المنشور: </span>
                        <span>{op.suggestedReply}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(op.suggestedReply || '');
                          setStatusMsg({ type: 'ok', text: 'تم نسخ التعليق العام للحافظة ✅' });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" /> نسخ التعليق
                      </button>
                    </div>

                    {op.hijackedVisualUrl && (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
                        <img src={op.hijackedVisualUrl} alt="Generated Ad" className="w-16 h-16 rounded-xl object-cover border border-white/15" />
                        <div className="text-xs">
                          <div className="font-black text-emerald-200">✅ تم إنتاج بوست إعلاني بمصمم تيتو ستوديو الأصلي!</div>
                          <a
                            href={op.hijackedVisualUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-amber-300 hover:underline text-[11px] font-bold"
                          >
                            معاينة البوست الإعلاني بدقة 1K كاملة ↗
                          </a>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={op.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
                        <span>فتح المنشور الأصلي الحقيقي</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleHijackScoutToStudio(op)}
                        disabled={hijackingId === op.id}
                        className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${hijackingId === op.id ? 'animate-spin' : ''}`} />
                        <span>
                          {hijackingId === op.id
                            ? 'جاري تصميم البوست بمحرك مصمم الاستوديو...'
                            : '🎨 توليد بوست احترافي بمصمم الاستوديو'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMsName(op.authorOrSource || op.postTitle?.slice(0, 40) || 'عميل سوشيال محتمل');
                          setMsSocial(op.postUrl || '');
                          setMsPhone(phoneVal || '');
                          setMsNiche(op.painDiagnosis || '');
                          setSubTab('mystery_shopper');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>🕵️ فحص وتجهيز عرض 7 أيام</span>
                      </button>
                    </div>
                  </div>
                );
              })}

            {scoutOpportunities.filter((op) => !scoutBrandId || op.brandId === scoutBrandId).length === 0 && !scoutBusy && (
              <div className="bg-[#090e1c] border border-white/10 rounded-2xl p-8 text-center space-y-2">
                <div className="text-sm font-black text-white">جاهز للانطلاق — اضغط «🚀 استخراج عملاء ومنشورات حقيقية الآن»</div>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  سيقوم محرك Crawlee + متصفح الحاسوب الافتراضي الحقيقي باستخراج المنشورات الفردية وحسابات العملاء المستهدفين لبراندك المختار وتجهيز رسائل العرض المباشرة تلقائياً.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MYSTERY SHOPPER AGENT SWARM & DEAL PROVISIONER */}
      {subTab === 'mystery_shopper' && (
        <div className="space-y-4">
          <div className="bg-[#0b1020] border border-emerald-500/30 rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-black text-white">🕵️ تشغيل سرب تجربة المستخدم (4 وكلاء تحليل واستخراج كتالوج)</h3>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              <input
                type="text"
                value={msName}
                onChange={(e) => setMsName(e.target.value)}
                placeholder="اسم النشاط / البراند *"
                className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                dir="ltr"
                value={msUrl}
                onChange={(e) => setMsUrl(e.target.value)}
                placeholder="https://website.com"
                className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                dir="ltr"
                value={msSocial}
                onChange={(e) => setMsSocial(e.target.value)}
                placeholder="رابط صفحة فيسبوك / انستجرام"
                className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                dir="ltr"
                value={msPhone}
                onChange={(e) => setMsPhone(e.target.value)}
                placeholder="واتساب المسؤول (اختياري)"
                className="bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleRunMysteryShopper}
                disabled={msBusy}
                className="py-2 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{msBusy ? 'السرب يفحص...' : 'تشغيل السرب الآن'}</span>
              </button>
            </div>
          </div>

          {selectedAudit && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Audit Results & 7-Day Ready Brand Provisioner */}
              <div className="bg-[#0b1020] border border-cyan-500/30 rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-white">{selectedAudit.targetName}</h4>
                    <span className="text-xs text-cyan-300 font-bold">تقييم تجربة الشراء والتواصل: {selectedAudit.uxScore}/100</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleProvisionDealBrand}
                    disabled={msBusy}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-emerald-400 to-cyan-400 text-black text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-4 h-4" /> 🎁 تجهيز براند تجريبي 7 أيام تلقائياً
                  </button>
                </div>

                {provisionResult && (
                  <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-2xl p-3 space-y-1.5 text-xs">
                    <div className="font-black text-emerald-300">✅ تم بناء البراند الجاهز للعميل: {provisionResult.slug}</div>
                    <div className="flex items-center justify-between gap-2 bg-black/50 p-2 rounded-xl">
                      <span dir="ltr" className="text-[11px] text-cyan-200 truncate">{provisionResult.clientPortalUrl}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(provisionResult.clientPortalUrl)}
                        className="px-2 py-1 rounded bg-cyan-500/20 text-cyan-200 text-[10px] font-bold flex items-center gap-1 shrink-0"
                      >
                        <Copy className="w-3 h-3" /> نسخ
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <div className="font-black text-rose-300">⚠️ نقاط القصور المكتشفة:</div>
                  <ul className="list-disc pr-5 space-y-1 text-white/80">
                    {(selectedAudit.frictionPoints || []).map((f: string, idx: number) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                  <div className="font-black text-emerald-300 pt-2">
                    📦 الكتالوج والأسعار المستخرجة ({(selectedAudit.catalogExtracted || []).length}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedAudit.catalogExtracted || []).slice(0, 8).map((c: any, idx: number) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-white/85">
                        {c.name} — {c.price || c.numericPrice || 'متاح'}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Multi-Channel Safe Outreach */}
              <div className="bg-[#0b1020] border border-white/15 rounded-3xl p-5 space-y-3">
                <h4 className="text-sm font-black text-white">📬 التواصل وعرض التجربة المجانية 7 أيام (بحد أمان يومي يمنع الحظر)</h4>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'whatsapp', label: '💬 واتساب' },
                    { id: 'email', label: '✉️ إيميل (Resend)' },
                    { id: 'messenger', label: '📩 إنبوكس / DM' },
                    { id: 'call_script', label: '📞 سكربت مكالمة' },
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setOutreachChannel(ch.id as any);
                        if (ch.id === 'email' && selectedAudit.dealOffer?.emailBody) {
                          setOutreachMessage(selectedAudit.dealOffer.emailBody);
                        } else if (ch.id === 'call_script' && selectedAudit.dealOffer?.callScript) {
                          setOutreachMessage(selectedAudit.dealOffer.callScript);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                        outreachChannel === ch.id
                          ? 'bg-emerald-400 text-black border-emerald-300'
                          : 'bg-black/40 text-white/75 border-white/15'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                {(outreachChannel === 'whatsapp' || outreachChannel === 'email') && (
                  <input
                    type="text"
                    dir="ltr"
                    value={outreachRecipient}
                    onChange={(e) => setOutreachRecipient(e.target.value)}
                    placeholder={outreachChannel === 'email' ? 'owner@company.com' : '2010...'}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                  />
                )}
                {outreachChannel === 'email' && (
                  <input
                    type="text"
                    value={outreachSubject}
                    onChange={(e) => setOutreachSubject(e.target.value)}
                    placeholder="عنوان البريد الإلكتروني"
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                  />
                )}
                <textarea
                  rows={5}
                  value={outreachMessage}
                  onChange={(e) => setOutreachMessage(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(outreachMessage)}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> نسخ النص
                  </button>
                  <button
                    type="button"
                    onClick={handleSendOutreach}
                    disabled={outreachBusy}
                    className="flex-1 py-2 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{outreachBusy ? 'جاري التنفيذ...' : 'إرسال العرض الآن'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminGrowthWorkersPanel;
