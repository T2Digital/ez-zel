/**
 * Complete Enterprise REST Client for Tito Studio v3.0 (49 Endpoints)
 * Connects Ez-Zel / Jarvis Brain directly to Tito Studio Cloud Run API.
 */

const DEFAULT_TITO_STUDIO_URL = "https://studio.t2os.app";

export function getTitoStudioBaseUrl(): string {
  return (
    process.env.TITO_STUDIO_API_URL || DEFAULT_TITO_STUDIO_URL
  ).replace(/\/+$/, "");
}

async function studioRequest<T = any>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  endpoint: string,
  body?: any,
  query?: Record<string, string | undefined>,
  timeoutMs = 8000
): Promise<T> {
  const baseUrl = getTitoStudioBaseUrl();
  const url = new URL(`${baseUrl}${endpoint}`);

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== "") url.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (process.env.T2_REMOTE_API_KEY || process.env.TITO_STUDIO_API_KEY) {
    headers["x-api-key"] = process.env.T2_REMOTE_API_KEY || process.env.TITO_STUDIO_API_KEY || "";
  }

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body !== undefined && method !== "GET" ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await res.text();
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("text/html") || /^\s*<!doctype html/i.test(text)) {
    throw new Error(
      `Tito Studio API returned an HTML page instead of JSON for ${method} ${endpoint}. ` +
        `The URL (${baseUrl}) is either a static SPA frontend without /api routes or behind a login check. ` +
        `Ensure Tito Studio backend API is deployed and TITO_STUDIO_API_URL points to it.`
    );
  }
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    throw new Error(
      data?.error || data?.message || `Tito Studio API ${method} ${endpoint} failed (${res.status})`
    );
  }
  return data as T;
}

export const titoStudioApi = {
  // --- 1. Brands & Branding ---
  listBrands: () => studioRequest("GET", "/api/brands"),
  getBrand: (id: string) => studioRequest("GET", `/api/brands/${encodeURIComponent(id)}`),
  createBrand: (payload: {
    name: string;
    industry?: string;
    dialect?: string;
    primaryColor?: string;
    phone?: string;
    description?: string;
    [k: string]: any;
  }) => studioRequest("POST", "/api/brands", payload),
  updateBrand: (id: string, payload: Record<string, any>) =>
    studioRequest("PATCH", `/api/brands/${encodeURIComponent(id)}`, payload),
  deleteBrand: (id: string, cascade = false) =>
    studioRequest("DELETE", `/api/brands/${encodeURIComponent(id)}`, undefined, {
      cascade: cascade ? "1" : "0",
    }),
  generateBrandKit: (payload: {
    brandName: string;
    industry: string;
    currentDescription?: string;
    dialect?: string;
  }) => studioRequest("POST", "/api/brand/generateKit", payload),

  // --- 2. Content, Calendar & 30-Day Recycle ---
  listContent: (clinicId?: string, status?: string) =>
    studioRequest("GET", "/api/content", undefined, { clinicId, status }),
  createContent: (payload: {
    clinicId: string;
    title: string;
    type?: string;
    caption: string;
    visualUrl?: string;
    status?: string;
    date?: string;
    scheduledPlatforms?: string[];
  }) => studioRequest("POST", "/api/content", payload),
  updateContent: (id: string, payload: Record<string, any>) =>
    studioRequest("PATCH", `/api/content/${encodeURIComponent(id)}`, payload),
  deleteContent: (id: string) =>
    studioRequest("DELETE", `/api/content/${encodeURIComponent(id)}`),
  recycleContent: (id: string, daysAhead = 30, platforms = ["instagram", "facebook"]) =>
    studioRequest("POST", `/api/content/${encodeURIComponent(id)}/recycle`, {
      daysAhead,
      platforms,
    }),
  processScheduledPosts: () => studioRequest("POST", "/api/cron/process-scheduled-posts", {}),

  // --- 3. Ideas Bank & Appointments ---
  listIdeas: (clinicId: string) =>
    studioRequest("GET", "/api/ideas", undefined, { clinicId }),
  createIdea: (payload: {
    clinicId: string;
    title: string;
    description?: string;
    type?: string;
    pillar?: string;
  }) => studioRequest("POST", "/api/ideas", payload),
  listAppointments: (clinicId: string) =>
    studioRequest("GET", "/api/appointments", undefined, { clinicId }),
  createAppointment: (payload: {
    clinicId: string;
    patientName: string;
    phone: string;
    service: string;
    date?: string;
    time?: string;
    status?: string;
  }) => studioRequest("POST", "/api/appointments", payload),
  updateAppointment: (id: string, payload: { status?: string; notes?: string; [k: string]: any }) =>
    studioRequest("PATCH", `/api/appointments/${encodeURIComponent(id)}`, payload),

  // --- 4. Meta Pages & Ads ---
  getMetaPages: (accessToken?: string) =>
    studioRequest("GET", "/api/meta/pages", undefined, { accessToken }),
  createMetaPage: (payload: Record<string, any>) =>
    studioRequest("POST", "/api/meta/pages/create", payload),
  linkInstagram: (payload: { accessToken?: string; pageId: string; igUserId?: string }) =>
    studioRequest("POST", "/api/meta/pages/link-instagram", payload),
  getMetaAdAccounts: (accessToken?: string) =>
    studioRequest("GET", "/api/meta/ads/accounts", undefined, { accessToken }),
  generateMetaAdCampaign: (payload: {
    campaignName: string;
    objective?: string;
    dailyBudget?: number;
    currency?: string;
    targetAudience?: string;
    offerDetails?: string;
    dialect?: string;
    clinicId?: string;
  }) => studioRequest("POST", "/api/meta/ads/generate", payload),
  listMetaCampaigns: (clinicId: string) =>
    studioRequest("GET", "/api/meta/ads/campaigns", undefined, { clinicId }),
  createMetaAdCampaign: (payload: Record<string, any>) =>
    studioRequest("POST", "/api/meta/ads/campaigns/create", payload),
  setMetaCampaignStatus: (payload: {
    accessToken?: string;
    docId?: string;
    metaCampaignId?: string;
    status: "ACTIVE" | "PAUSED";
  }) => studioRequest("POST", "/api/meta/ads/campaigns/status", payload),
  getMetaInsights: (campaignId: string, accessToken?: string) =>
    studioRequest("GET", "/api/meta/ads/insights", undefined, { campaignId, accessToken }),

  // --- 5. Multi-Platform Publishing & Comments ---
  publishMeta: (payload: {
    accessToken?: string;
    pageId?: string;
    mediaUrl?: string;
    caption: string;
    mediaType?: "IMAGE" | "VIDEO";
    platform?: "facebook" | "instagram" | "both";
  }) => studioRequest("POST", "/api/meta/publish", payload),
  getMetaComments: (pageId: string, platform = "instagram", accessToken?: string) =>
    studioRequest("GET", "/api/meta/comments", undefined, { pageId, platform, accessToken }),
  replyMetaComment: (payload: {
    accessToken?: string;
    commentId: string;
    message: string;
    platform?: string;
  }) => studioRequest("POST", "/api/meta/reply", payload),
  publishTikTok: (payload: {
    clinicId: string;
    videoUrl: string;
    title: string;
    caption?: string;
    privacyLevel?: string;
  }) => studioRequest("POST", "/api/tiktok/publish", payload),
  publishYouTube: (payload: {
    clinicId: string;
    videoUrl: string;
    title: string;
    description?: string;
    channelId?: string;
    channelIds?: string[];
    scheduledTime?: string;
    autoDistributeQuota?: boolean;
    privacyStatus?: "public" | "unlisted" | "private";
  }) => studioRequest("POST", "/api/youtube/publish", payload),
  publishSnapchat: (payload: { clinicId: string; mediaUrl: string; caption?: string; destination?: "story" | "spotlight" }) =>
    studioRequest("POST", "/api/snapchat/publish", payload),
  replySnapchatComment: (payload: {
    clinicId: string;
    commentId?: string;
    senderName?: string;
    commentText: string;
    replyText?: string;
    autoGenerateAiReply?: boolean;
  }) => studioRequest("POST", "/api/snapchat/comments/reply", payload),
  publishX: (payload: { clinicId: string; caption: string }) =>
    studioRequest("POST", "/api/x/publish", payload),
  publishGoogleBusiness: (payload: {
    clinicId: string;
    caption: string;
    mediaUrl?: string;
    topicType?: "STANDARD" | "OFFER" | "EVENT";
    ctaType?: string;
    ctaUrl?: string;
  }) => studioRequest("POST", "/api/google-business/publish", payload),
  listGoogleBusinessReviews: (clinicId: string) =>
    studioRequest("GET", "/api/google-business/reviews", undefined, { clinicId }),
  replyGoogleBusinessReview: (payload: {
    clinicId: string;
    reviewId: string;
    comment?: string;
    reviewerName?: string;
    starRating?: number;
    replyText?: string;
    autoGenerateAiReply?: boolean;
  }) => studioRequest("POST", "/api/google-business/reviews/reply", payload),

  // --- 6. AI, Images, Veo 3D Video, TTS & Zain Copilot ---
  generateGeminiText: (contents: string, model = "gemini-3.1-flash-lite") =>
    studioRequest("POST", "/api/gemini/generateContent", { model, contents }),
  generateGeminiImage: (prompt: string, model = "gemini-3.1-flash-lite-image") =>
    studioRequest("POST", "/api/gemini/generateImages", { model, prompt }),
  startVeoVideo: (prompt: string, aspectRatio = "9:16", durationSeconds = 5) =>
    studioRequest("POST", "/api/gemini/generateVideos", {
      model: "veo-3.1-generate-preview",
      prompt,
      config: { aspectRatio, durationSeconds },
    }),
  checkVeoOperation: (operationName: string) =>
    studioRequest("POST", "/api/gemini/getVideosOperation", {
      operation: { name: operationName },
    }),
  downloadVeoVideo: (videoUri: string) =>
    studioRequest("POST", "/api/gemini/downloadVideo", { videoUri }),
  synthesizeStudioTts: (text: string, voiceName = "Puck", dialect = "egyptian") =>
    studioRequest("POST", "/api/tts", { text, voiceName, dialect }),
  zainCopilotChat: (message: string, brandContext?: any) =>
    studioRequest("POST", "/api/copilot/chat", { message, brandContext }),

  // --- 7. Autopilot & Virtual Browse ---
  runAutopilot: (clinicId: string) =>
    studioRequest("POST", "/api/autopilot/run", { clinicId }),
  runVirtualBrowse: (clinicId: string, queryFocus: string) =>
    studioRequest("POST", "/api/autopilot/virtual-browse", { clinicId, queryFocus }),

  // --- 8. Sales Radar & WhatsApp ---
  listLeads: (clinicId: string) =>
    studioRequest("GET", "/api/leads", undefined, { clinicId }),
  analyzeLeadComment: (payload: {
    comment: string;
    competitorContext?: string;
    clinic: { id: string; name: string; industry?: string; whatsappNumber?: string };
  }) => studioRequest("POST", "/api/leads/analyze", payload),
  spinLeadOffer: (payload: {
    personalizedOffer: string;
    user?: string;
    commentText?: string;
    clinic: { name: string; industry?: string };
  }) => studioRequest("POST", "/api/leads/spin", payload),
  sendStudioWhatsApp: (phone: string, message: string, providerSettings?: any) =>
    studioRequest("POST", "/api/whatsapp/send", {
      phone,
      message,
      providerSettings: providerSettings || { provider: "t2_agent_baileys" },
    }),

  // --- 9. Cloud Storage, Media Library & Scraper ---
  getBrandMediaAssets: (clinicId: string) =>
    studioRequest("GET", "/api/media", undefined, { clinicId }, 10000),
  syncOrganicSwarmToStudio: (clinicId: string, payload: Record<string, any>) =>
    studioRequest("POST", `/api/brands/${encodeURIComponent(clinicId)}/organic-swarm`, payload, undefined, 12000),
  uploadMediaAsset: (data: string, fileName: string) =>
    studioRequest("POST", "/api/upload", { data, fileName }),
  testStorageBucket: (storageConfig: Record<string, any>) =>
    studioRequest("POST", "/api/storage/test", { storageConfig }),
  scrapeUrlToBrand: (url: string, clinicId: string) =>
    studioRequest("POST", "/api/scrape", { url, clinicId }),

  // --- 10. Health Alerts ---
  sendAlertTest: (clinicId: string, message: string, type = "success") =>
    studioRequest("POST", "/api/alerts/test", { clinicId, message, type }),

  // --- 11. Unified Action Execution API & Embeddable Views (60 Actions + 25 Views) ---
  listRemoteActions: () => studioRequest("GET", "/api/v1/actions"),
  getRemoteViews: (clinicId?: string) =>
    studioRequest("GET", "/api/v1/views", undefined, clinicId ? { clinicId } : undefined),
  executeRemoteAction: (action: string, clinicId: string, payload: Record<string, any> = {}, timeoutMs = 55000) =>
    studioRequest("POST", "/api/v1/execute", { action, clinicId, payload }, undefined, timeoutMs),
  sendUiCommand: (command: string, view: string, clinicId: string, payload?: Record<string, any>) =>
    studioRequest("POST", "/api/v1/ui/command", { command, view, clinicId, payload }),
  buildStudioEmbedUrl: (view: string, clinicId: string, apiKey?: string, allowedViews?: string[]) => {
    const base = getTitoStudioBaseUrl();
    const norm = String(clinicId || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
    const aliasMap: Record<string, string> = {
      titomedia: "brand_1779847291377",
      t2media: "brand_1779847291377",
      t2studio: "brand_1779847291377",
      t2digitalos: "t2_digital_os",
      cleanmaster: "clean-master",
      crystalteeth: "2",
      alkhaligdental: "4",
      alshomoukhdentistry: "al-shomoukh-dentistry",
      socotradental: "socotra-dental",
      dentaldistrict: "dental-district",
      meccadental: "mecca-dental",
      autohouse: "brand_1794892093806",
      alkhedr: "brand_1785774967683",
      kyan: "brand_1782148514207",
      albaraka: "brand_1780863827841",
      skyvip: "brand_1780593467882",
      fazaa: "brand_1783239457203",
      almeshwar: "brand_1789888817820",
      cryptobelarabi: "brand_1779846650608",
    };
    const safeClinicId = aliasMap[norm] || (clinicId && clinicId !== "1" ? clinicId : "brand_1779847291377");
    const isPublicClientView = view === "clientPortal" || view === "showroom";
    const qs = new URLSearchParams({
      embed: "1",
      view: view || "calendar",
      hideSidebar: "1",
      hideHeader: "1",
      clinicId: safeClinicId,
      brandId: safeClinicId,
      theme: "dark",
    });
    if (Array.isArray(allowedViews) && allowedViews.length > 0) {
      qs.set("allowedViews", allowedViews.join(","));
    }
    const resolvedKey = (apiKey || process.env.T2_REMOTE_API_KEY || process.env.TITO_STUDIO_API_KEY || "").trim();
    if (resolvedKey && !isPublicClientView) qs.set("apiKey", resolvedKey);
    return `${base}/?${qs.toString()}`;
  },
  buildStudioFullUrl: (view: string, clinicId: string, apiKey?: string) => {
    const base = getTitoStudioBaseUrl();
    const norm = String(clinicId || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
    const aliasMap: Record<string, string> = {
      titomedia: "brand_1779847291377",
      t2media: "brand_1779847291377",
      t2studio: "brand_1779847291377",
      t2digitalos: "t2_digital_os",
      cleanmaster: "clean-master",
      crystalteeth: "2",
      alkhaligdental: "4",
      alshomoukhdentistry: "al-shomoukh-dentistry",
      socotradental: "socotra-dental",
      dentaldistrict: "dental-district",
      meccadental: "mecca-dental",
      autohouse: "brand_1794892093806",
      alkhedr: "brand_1785774967683",
      kyan: "brand_1782148514207",
      albaraka: "brand_1780863827841",
      skyvip: "brand_1780593467882",
      fazaa: "brand_1783239457203",
      almeshwar: "brand_1789888817820",
      cryptobelarabi: "brand_1779846650608",
    };
    const safeClinicId = aliasMap[norm] || (clinicId && clinicId !== "1" ? clinicId : "brand_1779847291377");
    const isPublicClientView = view === "clientPortal" || view === "showroom";
    const qs = new URLSearchParams({
      view: view || "calendar",
      clinicId: safeClinicId,
      brandId: safeClinicId,
      theme: "dark",
    });
    const resolvedKey = (apiKey || process.env.T2_REMOTE_API_KEY || process.env.TITO_STUDIO_API_KEY || "").trim();
    if (resolvedKey && !isPublicClientView) qs.set("apiKey", resolvedKey);
    return `${base}/?${qs.toString()}`;
  },

  // --- 12. Authoritative Strategy & Social OAuth Connect ---
  generateFullStrategyAndPlan: (payload: {
    clinicId: string;
    brandName: string;
    industry?: string;
    appTemplate?: string;
    city?: string;
    dialect?: string;
    productsSample?: string[];
    organicPainPoints?: string[];
    trendingAngles?: string[];
    planMode?: "trial_3" | "paid_monthly";
    planId?: string;
    targetDesignsCount?: number;
    targetVideosCount?: number;
    planPriceEgp?: number;
    autoEnqueueExecution?: boolean;
    notifyEzZelUrl?: string;
  }) => studioRequest("POST", "/api/strategy/generate", payload, undefined, 25000),

  getOAuthConnectUrl: (
    platform: "meta" | "youtube" | "tiktok" | "x" | "snapchat" | "google_business",
    clinicId: string,
    clinicName?: string,
    returnUrl?: string,
    extraParams?: { loginHint?: string; addChannel?: string }
  ) => {
    const routeSegment = platform === "google_business" ? "google-business" : platform;
    return studioRequest("GET", `/api/${routeSegment}/url`, undefined, {
      clinicId,
      clinicName,
      returnUrl,
      ...(extraParams?.loginHint ? { loginHint: extraParams.loginHint } : {}),
      ...(extraParams?.addChannel ? { addChannel: extraParams.addChannel } : {}),
    });
  },

  getYouTubeChannels: (clinicId: string) =>
    studioRequest("GET", "/api/youtube/channels", undefined, { clinicId }),

  getYouTubeAnalytics: (clinicId: string, channelId?: string) =>
    studioRequest("GET", "/api/youtube/analytics", undefined, {
      clinicId,
      ...(channelId ? { channelId } : {}),
    }),

  getMetaPageInsights: (clinicId: string) =>
    studioRequest("GET", "/api/meta/insights", undefined, { clinicId }),

  getTokenAudit: () =>
    studioRequest("GET", "/api/security/token-audit", undefined, undefined, 4500),

  setDefaultYouTubeChannel: (clinicId: string, channelId: string) =>
    studioRequest("POST", "/api/youtube/channels/default", { clinicId, channelId }),

  removeYouTubeChannel: (clinicId: string, channelId: string) =>
    studioRequest("DELETE", `/api/youtube/channels/${encodeURIComponent(channelId)}`, undefined, { clinicId }),

  refreshYouTubeChannels: (clinicId: string, channelId?: string) =>
    studioRequest("POST", "/api/youtube/channels/refresh-stats", {
      clinicId,
      ...(channelId ? { channelId } : {}),
    }),

  cancelYouTubeQueueJob: (jobId: string) =>
    studioRequest("DELETE", `/api/youtube/queue/${encodeURIComponent(jobId)}`),

  getBrandConnectionsStatus: async (clinicId: string) => {
    const res: any = await studioRequest("GET", `/api/brands/${encodeURIComponent(clinicId)}`);
    const b = res?.brand || {};
    const rawYtChannels = Array.isArray(b.youtubeChannels) ? b.youtubeChannels : [];
    const realYtChannels = rawYtChannels.filter((c: any) => c?.channelId && c.channelId !== "legacy_primary");
    const ytChannels = realYtChannels.length > 0 ? realYtChannels : rawYtChannels;
    const defaultYt = ytChannels.find((c: any) => c?.isDefault) || ytChannels[0];
    const resolvedYtTitle =
      realYtChannels.length > 0
        ? (defaultYt?.channelTitle || realYtChannels[0]?.channelTitle || b.youtubeChannelName || "")
        : (b.youtubeChannelName || defaultYt?.channelTitle || "");
    return {
      ok: true,
      clinicId,
      facebook: Boolean(b.metaToken || b.metaPageId || b.selectedMetaPage?.id),
      instagram: Boolean(b.instagramAccountId || b.selectedMetaPage?.id || b.metaToken),
      youtube: Boolean(b.hasYoutubeToken || b.youtubeToken || b.youtubeChannelName || ytChannels.length > 0),
      youtubeChannelCount: Number(ytChannels.length || b.youtubeChannelCount || (b.youtubeToken ? 1 : 0)),
      youtubeChannels: ytChannels,
      tiktok: Boolean(b.tiktokToken || b.tiktokAccountName),
      x: Boolean(b.xToken || b.xAccountName),
      snapchat: Boolean(b.snapchatToken || b.snapchatDisplayName),
      google_business: Boolean(b.googleBusinessToken || b.googleBusinessTitle),
      accounts: {
        metaPageName: b.metaPageName || b.selectedMetaPage?.name || "",
        instagramUsername: b.instagramUsername || "",
        youtubeChannelName: resolvedYtTitle,
        tiktokAccountName: b.tiktokAccountName || "",
        xAccountName: b.xAccountName || "",
        snapchatDisplayName: b.snapchatDisplayName || "",
        googleBusinessTitle: b.googleBusinessTitle || "",
      },
    };
  },
};
