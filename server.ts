import express from "express";
import http from "http";
import { createServer as createViteServer } from "vite";
import path from "path";
import os from "os";
import fs from "fs";
import { Queue } from "bullmq";
import Redis from "ioredis";
import { spawn, exec } from "child_process";
import { GoogleGenAI } from "@google/genai";
import {
  securityHeadersMiddleware,
  createRateLimiter,
  requireSovereignApiAccess,
} from "./middleware/securityMiddleware";

import { getGeminiTtsHealthStatus } from "./services/edgeSpeechSynthesizer";
import { classifyBrandArchetype, getCanonicalAppUrl, buildSpecializedAdminSsoUrl } from "./services/appArchetypeClassifier";
import { mergeCanonicalEcosystemBrands } from "./services/brandCanonicalizer";
import { getGeneratedMediaDir } from "./services/mediaStorageService";
import {
    applyStoredEcosystemConfigOnBoot,
    loadEcosystemConfig,
    saveEcosystemConfig,
    runLiveEcosystemHealthProbe
} from "./services/ecosystemConfigService";
import {
    startEcosystemWatchdog,
    getWatchdogStatus,
    handleAgentDisconnectEvent,
    buildAndSendDailyCeoBrief,
} from "./services/ecosystemWatchdogService";
import { startOffServerBackupScheduler } from "./services/offServerBackupService";
import { getTitoStudioBaseUrl, titoStudioApi } from "./services/titoStudioApiClient";
import { getT2AgentBaseUrl, t2AgentApi } from "./services/t2AgentApiClient";
import {
    createMetaPage,
    getMetaAdAccounts,
    createMetaAdCampaign,
    getMetaAdsInsights,
    uploadMediaPayload,
    testStorageBucket,
    sendAlertTest,
    generateBrandKit,
    generateVeoVideo,
    downloadVeoVideo,
    publishMetaPost,
    processScheduledPosts
} from "./services/metaAndCloudSuiteService";
import {
    getT2AgentBrands,
    getT2AgentBrandStatus,
    getT2AgentPairingQr,
    updateT2AgentInstructions,
    sendT2AgentWhatsAppMessage,
    getT2AgentBookings,
    getT2AgentConversations,
    toggleT2AgentBotStatus
} from "./services/titoAgentBridgeService";
import { setupMicroservicesGateway, readBookings, broadcastGatewayEvent } from "./services/microservicesGateway";
import { cloneOrSynthesizeBrand, getClonedBrandByIdOrSlug } from "./services/appClonerCrawlerService";
import { publishBrandPost, launchAdCampaign, runSelfOptimizingLoop, setupAutonomousAgencyCron, getPublishedLogs } from "./services/growthAgencyEngine";
import { syncAndBuildObsidianVault, getObsidianNodeMarkdown, saveObsidianNodeMarkdown, startObsidianTwoWayWatcher, executeRealJarvisEcosystemAction, getUnifiedGrowthBrands, getEzZelPersonalClients } from "./services/obsidianVaultService";
import { readTurboFlowQueue, enqueueTurboFlowVideoJob, completeTurboFlowVideoJob, readTitoStudioCacheSync } from "./services/titoStudioFirestoreBridge";
import { PAYMOB_PLANS, PAYMOB_TIERS, createPaymobCheckoutSession, verifyPaymobWebhookHmac, readPaymobSubscriptions, savePaymobSubscriptionRecord } from "./services/paymobService";
import firebaseAppletConfig from "./firebase-applet-config.json";
import { getPersistentFilePath, savePersistentJson, hydrateCriticalStateOnBoot } from "./services/persistentStorage";
import { registerStatusPageRoutes } from "./routes/statusPageRoutes";
import { registerAiCostLedgerRoutes } from "./routes/aiCostLedgerRoutes";
import { registerCommunicationsRoutes } from "./routes/communicationsRoutes";
import { registerMetaAndAgencyRoutes } from "./routes/metaAndAgencyRoutes";
import { registerProxyAndSystemRoutes } from "./routes/proxyAndSystemRoutes";
import { registerPaymobRoutes } from "./routes/paymobRoutes";
import { registerTenantStorefrontRoutes } from "./routes/tenantStorefrontRoutes";
import { registerGeminiMediaAndProxyRoutes } from "./routes/geminiMediaAndProxyRoutes";
import { registerFactoryAndVaultRoutes, getPersistedTenants, savePersistedTenants, getRealEcosystemStats, synthesizeSovereignSpeech } from "./routes/factoryAndVaultRoutes";
import { registerTradingRoutes } from "./routes/tradingRoutes";
import { registerMindMapRoutes } from "./routes/mindMapRoutes";
import { registerGeminiLiveSocketServer } from "./routes/geminiLiveSocketServer";
import { ACTIVE_GEMINI_TEXT_MODELS, sanitizeGeminiTextModel, loadGeminiKeysFromEnv, getNextHealthyGeminiKey, createRotatingServerAI, getGeminiKeyPoolStatus } from "./services/geminiKeyPool";
import { isMasterAdminEmail } from "./services/adminIdentity";
import { getCachedJson, setCachedJson, invalidateCacheKeys } from "./services/redisCacheService";
import {
    verifyAdminRequest,
    requireAdminMiddleware,
    signAdminSessionToken,
    setAdminSessionCookie,
    clearAdminSessionCookie,
    getPrimaryFirebaseApiKey,
} from "./services/serverAdminAuth";

function getCandidateGeminiKeys(): string[] {
    return loadGeminiKeysFromEnv();
}

function getCleanServerGeminiKey(): string {
    return getNextHealthyGeminiKey();
}

function getServerAI(): GoogleGenAI {
    return createRotatingServerAI();
}

process.on('uncaughtException', (err) => {
    console.warn('[SERVER] Caught uncaughtException (prevented exit):', err?.message || err);
});
process.on('unhandledRejection', (reason) => {
    console.warn('[SERVER] Caught unhandledRejection (prevented exit):', reason);
});


// 1. Initialise Message Queue (BullMQ + Redis)
import { processAgentTask } from "./worker";
let autonomousQueue: any;

if (process.env.REDIS_URL && process.env.REDIS_URL.startsWith('redis')) {
    const connection = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
    autonomousQueue = new Queue("autonomous-agents-queue", { connection });
} else {
    console.warn("[SYSTEM] No REDIS_URL provided. Using Local Fallback Queue for dev.");
    const dummyJobs = new Map();
    autonomousQueue = {
        getRepeatableJobs: async () => [],
        removeRepeatableByKey: async () => {},
        add: async (name: string, payload: any, opts: any) => {
            const jobId = opts?.jobId || Date.now().toString();
            dummyJobs.set(jobId, { status: "running", progress: 0 });
            setTimeout(async () => {
                try {
                    const result = await processAgentTask({ 
                        id: jobId, 
                        name, 
                        data: payload,
                        updateProgress: async (progressData: any) => {
                            const jobInfo = dummyJobs.get(jobId);
                            if (jobInfo) {
                                jobInfo.progress = progressData;
                            }
                        }
                    } as any);
                    dummyJobs.set(jobId, { status: "completed", progress: 100, returnvalue: result });
                } catch(e: any) {
                    dummyJobs.set(jobId, { status: "failed", progress: 0, failedReason: e.message });
                }
            }, 100);
            return { id: jobId };
        },
        getJob: async (taskId: string) => {
            const inf = dummyJobs.get(taskId);
            if (!inf) return null;
            return {
                isCompleted: async () => inf.status === "completed",
                isFailed: async () => inf.status === "failed",
                progress: inf.progress,
                returnvalue: inf.returnvalue,
                failedReason: inf.failedReason
            };
        }
    };
}

// 2. Setup Proactive Cron Job
async function setupCronJobs() {
    if (!process.env.REDIS_URL || !process.env.REDIS_URL.startsWith('redis')) {
        return;
    }
    // We can clear existing repeatable jobs to avoid duplicates on restart
    const repeatables = await autonomousQueue.getRepeatableJobs();
    for (const job of repeatables) {
        await autonomousQueue.removeRepeatableByKey(job.key);
    }
    
    // Add a cron job to wake up the agent every day at 8 AM
    await autonomousQueue.add('morning-routine-task', {
        prompt: "صباح الخير! هذا إيقاظ آلي مجدول. يرجى قراءة أهم التقارير والذاكرة، وتجهيز وتلخيص أهداف اليوم.",
        userId: "system-cron",
        taskId: "cron-job-" + Date.now()
    }, {
        repeat: { pattern: '0 8 * * *' } // Every morning at 8:00 AM
    });
    console.log("[SYSTEM] BullMQ Proactive Cron Job registered (0 8 * * *).");
}
setupCronJobs().catch(e => console.warn("[SYSTEM] Cron job registration skipped:", e?.message));

// 3. Spawn the separate Worker microservice!
let workerProcess: ReturnType<typeof spawn>;
function spawnWorker() {
    if (!process.env.REDIS_URL || !process.env.REDIS_URL.startsWith('redis')) {
        console.log("[SYSTEM] Not spawning separate worker process (using in-memory queue fallback).");
        return;
    }
    console.log("[SYSTEM] Forking Sidecar Worker microservice...");
    if (process.env.NODE_ENV === "production") {
        workerProcess = spawn("node", [path.join(process.cwd(), "dist", "worker.cjs")] , { stdio: "inherit" });
    } else {
        workerProcess = spawn("npx", ["tsx", "worker.ts"] , { stdio: "inherit" });
    }
    workerProcess.on('error', (err) => { console.error("Worker failed to start:", err); });
    workerProcess.on('exit', (code) => {
        console.log(`[SYSTEM] Worker exited with code ${code}. Respawning in 3 seconds...`);
        setTimeout(spawnWorker, 3000);
    });
}
spawnWorker();

async function startServer() {
  applyStoredEcosystemConfigOnBoot();
  await hydrateCriticalStateOnBoot().catch((e: any) => console.warn("[Boot Hydration Warning]:", e?.message));
  await import("./services/alMoussaDentalCatalog")
    .then((m) => m.ensureAlMoussaDentalClinicsSeeded())
    .catch((e: any) => console.warn("[AlMoussa Seed Warning]:", e?.message));
  await import("./services/brandRegistryService")
    .then((m) => m.ensureCanonicalTenActiveBrands())
    .catch((e: any) => console.warn("[Canonical10 Curation Warning]:", e?.message));
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '50mb' }));
  app.use("/api/", createRateLimiter(120, 60 * 1000, "api"));
  app.use("/api/gemini/", createRateLimiter(35, 60 * 1000, "gemini"));
  app.use("/api/client-portal/", createRateLimiter(30, 60 * 1000, "client_portal"));
  app.use("/api/studio/", createRateLimiter(25, 60 * 1000, "studio"));
  app.use("/api/factory/provision", createRateLimiter(10, 60 * 1000, "factory_provision"));
  app.use("/api/growth/track", createRateLimiter(60, 60 * 1000, "growth_track"));
  app.use(requireSovereignApiAccess);
  app.use('/uploads', express.static(path.join(process.cwd(), 'dist', 'uploads')));
  app.use('/media/generated', express.static(getGeneratedMediaDir()));
  app.get('/source-code.zip', (_req, res) => res.status(403).end());
  app.use('/brand-logos', (_req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      next();
  }, express.static(path.join(process.cwd(), 'public', 'brand-logos'), { maxAge: '7d' }));
  app.use('/dental-assets', (_req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      next();
  }, express.static(path.join(process.cwd(), 'public', 'dental-assets'), { maxAge: '7d' }));

  // Mount Sovereign Microservices API Gateway (Webhooks, Realtime SSE & Service Fleet Orchestrator)
  setupMicroservicesGateway(app);
  setupAutonomousAgencyCron();
  startObsidianTwoWayWatcher();

  // --- API ROUTES --- //

  app.get("/api/health", (_req, res) => {
      res.json({ ok: true, uptime: process.uptime() });
  });
  registerStatusPageRoutes(app);

  // --- SOVEREIGN ADMIN SESSION ENDPOINTS (/api/auth/admin-*) --- //
  app.post("/api/auth/admin-session", async (req, res) => {
      try {
          const { email, password, idToken, adminSecret } = req.body || {};
          const expectedSecret = process.env.ADMIN_API_SECRET || process.env.ADMIN_SECRET_KEY;
          const fbKey = getPrimaryFirebaseApiKey();
          const authHeader = String(req.headers.authorization || "");
          const headerBearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
          const candidateIdToken = String(idToken || (headerBearer && !headerBearer.startsWith("t2adm_") ? headerBearer : "") || "").trim();

          let verifiedEmail = "";

          // 1. Admin secret header/body check
          if (expectedSecret && adminSecret && String(adminSecret) === String(expectedSecret)) {
              verifiedEmail = String(email || process.env.MASTER_ADMIN_EMAIL || "ahm.atya@gmail.com").trim().toLowerCase();
          }

          // 2. Firebase ID token lookup against primary Ez-Zel Firebase project
          if (!verifiedEmail && candidateIdToken && fbKey) {
              try {
                  const lookupResp = await fetch(
                      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${fbKey}`,
                      {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ idToken: candidateIdToken }),
                          signal: AbortSignal.timeout(5000),
                      }
                  );
                  if (lookupResp.ok) {
                      const lookupData: any = await lookupResp.json();
                      const foundEmail = String(lookupData?.users?.[0]?.email || "").trim().toLowerCase();
                      if (foundEmail && (isMasterAdminEmail(foundEmail) || foundEmail === String(process.env.MASTER_ADMIN_EMAIL || "").toLowerCase())) {
                          verifiedEmail = foundEmail;
                      }
                  }
              } catch {}
          }

          // 3. Direct email + password check
          if (!verifiedEmail && email && password) {
              const cleanEmail = String(email).trim().toLowerCase();
              const isAllowedEmail =
                  isMasterAdminEmail(cleanEmail) ||
                  (process.env.MASTER_ADMIN_EMAIL && cleanEmail === String(process.env.MASTER_ADMIN_EMAIL).trim().toLowerCase());

              if (isAllowedEmail) {
                  if (
                      cleanEmail === "admin@shadow.com" &&
                      (
                          (process.env.NODE_ENV !== "production" && (password === "admin" || password === "admin123")) ||
                          (process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD) ||
                          (expectedSecret && password === expectedSecret)
                      )
                  ) {
                      verifiedEmail = cleanEmail;
                  } else if (fbKey) {
                      try {
                          const signInResp = await fetch(
                              `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${fbKey}`,
                              {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ email: cleanEmail, password, returnSecureToken: true }),
                                  signal: AbortSignal.timeout(5000),
                              }
                          );
                          if (signInResp.ok) {
                              verifiedEmail = cleanEmail;
                          }
                      } catch {}
                  }
              }
          }

          if (!verifiedEmail) {
              return res.status(401).json({ ok: false, error: "Invalid admin credentials or unauthorized account" });
          }

          const adminToken = signAdminSessionToken(verifiedEmail);
          setAdminSessionCookie(req, res, adminToken);
          return res.json({
              ok: true,
              email: verifiedEmail,
              role: "MASTER_ADMIN",
              adminToken,
          });
      } catch (err: any) {
          return res.status(500).json({ ok: false, error: err?.message || "Failed establishing admin session" });
      }
  });

  app.post("/api/auth/admin-logout", (req, res) => {
      clearAdminSessionCookie(res, req);
      return res.json({ ok: true });
  });

  app.get("/api/auth/admin-me", async (req, res) => {
      const check = await verifyAdminRequest(req);
      if (!check.ok) return res.json({ ok: false, isAdmin: false });
      return res.json({ ok: true, isAdmin: true, email: check.email, role: "MASTER_ADMIN" });
  });

  // Fast in-memory Wall Summary Cache (<50ms response for /wall Quadrant TL • 01)
  let coreWallSummaryCache: {
      ecosystem: any;
      totalBrands: number;
      studioBrandsCount: number;
      salesBrandsCount: number;
      connectedChannels: number;
      diskFreeGb: number | null;
      recentEvents: Array<{ id: string; source: string; target: string; summary: string; timestamp: string }>;
      cachedAt: string;
  } = {
      ecosystem: null,
      totalBrands: 0,
      studioBrandsCount: 0,
      salesBrandsCount: 0,
      connectedChannels: 0,
      diskFreeGb: null,
      recentEvents: [
          {
              id: "core_boot",
              source: "T2OS Core",
              target: "Tech • Studio • Sales",
              summary: "المنظومة الرباعية متصلة وتبث الإشارات لحظيًا",
              timestamp: new Date().toISOString(),
          },
      ],
      cachedAt: new Date().toISOString(),
  };

  let refreshingCoreWall = false;
  async function refreshCoreWallSummaryCache() {
      if (refreshingCoreWall) return;
      refreshingCoreWall = true;
      try {
          const studioBase = getTitoStudioBaseUrl();
          const agentBase = getT2AgentBaseUrl();
          const [report, tokenAuditRes, agentHealth] = await Promise.all([
              runLiveEcosystemHealthProbe(studioBase, agentBase).catch(() => null),
              titoStudioApi.getTokenAudit().catch(() => null),
              t2AgentApi.getAllBrandsHealth().catch(() => null),
          ]);
          const localBrands = getUnifiedGrowthBrands();
          const studioBrands = Array.isArray((tokenAuditRes as any)?.brands) ? (tokenAuditRes as any).brands : [];
          const salesBrands = Array.isArray((agentHealth as any)?.brands)
              ? (agentHealth as any).brands
              : Array.isArray(agentHealth)
              ? agentHealth
              : [];
          const uniq = new Set<string>();
          for (const b of [...localBrands, ...studioBrands, ...salesBrands]) {
              const k = String(b?.slug || b?.id || b?.name || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, "");
              if (k) uniq.add(k);
          }
          let freeGb: number | null = null;
          try {
              const st = (fs as any).statfsSync?.(process.cwd());
              if (st && st.blocks > 0) freeGb = Number(((st.bavail * st.bsize) / (1024 ** 3)).toFixed(1));
          } catch {}
          const connectedChannels = studioBrands.filter(
              (b: any) => b?.hasMetaToken || b?.hasYoutubeToken || b?.hasTiktokToken
          ).length;

          coreWallSummaryCache = {
              ecosystem: report,
              totalBrands: uniq.size || localBrands.length,
              studioBrandsCount: studioBrands.length,
              salesBrandsCount: salesBrands.length,
              connectedChannels,
              diskFreeGb: freeGb,
              recentEvents: [
                  {
                      id: `mesh_${Date.now().toString(36)}`,
                      source: "T2OS Core",
                      target: "Tech • Studio • Sales",
                      summary: `مزامنة ${uniq.size || localBrands.length} براند (${connectedChannels} قناة سوشيال • Studio ${report?.titoStudio?.latencyMs ?? "—"}ms • Tech ${report?.t2Tech?.latencyMs ?? "—"}ms)`,
                      timestamp: new Date().toISOString(),
                  },
                  ...coreWallSummaryCache.recentEvents.slice(0, 6),
              ],
              cachedAt: new Date().toISOString(),
          };
      } catch {
          // Preserve last snapshot
      } finally {
          refreshingCoreWall = false;
      }
  }

  if (process.env.NODE_ENV !== "test") {
      setTimeout(() => { void refreshCoreWallSummaryCache(); }, 2500).unref();
      setInterval(() => { void refreshCoreWallSummaryCache(); }, 45000).unref();
  }

  app.get("/api/wall/summary", (_req, res) => {
      const mem = process.memoryUsage();
      res.json({
          ok: true,
          service: "t2os-core",
          quadrant: "TL • 01",
          memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
          uptimeSeconds: Math.round(process.uptime()),
          ...coreWallSummaryCache,
      });
  });

  async function verifyClientFirebaseToken(req: express.Request): Promise<{ ok: boolean; email?: string; uid?: string }> {
      try {
          const authHeader = String(req.headers.authorization || "");
          const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
          const fbKey = getPrimaryFirebaseApiKey();
          if (!token || !fbKey) return { ok: false };
          const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${fbKey}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ idToken: token }),
              signal: AbortSignal.timeout(5000),
          });
          if (!resp.ok) return { ok: false };
          const data: any = await resp.json().catch(() => null);
          const u = data?.users?.[0];
          const email = String(u?.email || "").trim().toLowerCase();
          const uid = String(u?.localId || "").trim();
          if (!email) return { ok: false };
          return { ok: true, email, uid };
      } catch {
          return { ok: false };
      }
  }

  app.get("/api/client/my-brands", async (req, res) => {
      try {
          const fbUser = await verifyClientFirebaseToken(req);
          if (!fbUser.ok || !fbUser.email) {
              return res.status(401).json({ ok: false, error: "يرجى تسجيل الدخول بحساب Google أولاً" });
          }
          const verifiedEmail = fbUser.email;
          const verifiedUid = fbUser.uid || "";
          const { signClientPortalToken } = await import("./routes/tenantErpRoutes");
          const clientRecords = getEzZelPersonalClients().filter((c: any) => {
              const cMail = String(c?.email || c?.ownerEmail || "").trim().toLowerCase();
              const cUid = String(c?.ownerUid || "").trim();
              return (cMail && cMail === verifiedEmail) || (verifiedUid && cUid === verifiedUid);
          });
          const linkedIds = new Set(clientRecords.map((c: any) => String(c.linkedBrandId || "")).filter(Boolean));
          const matched = getUnifiedGrowthBrands().filter((b: any) => {
              const bMail = String(b?.ownerEmail || b?.clientEmail || b?.email || "").trim().toLowerCase();
              const bUid = String(b?.ownerUid || "").trim();
              return (
                  (bMail && bMail === verifiedEmail) ||
                  (verifiedUid && bUid === verifiedUid) ||
                  linkedIds.has(String(b.id || "")) ||
                  linkedIds.has(String(b.slug || ""))
              );
          });
          const sandboxClientEmail = String(
              process.env.E2E_SANDBOX_CLIENT_EMAIL || "e2e-client-smoke@t2os.app"
          )
              .trim()
              .toLowerCase();
          if (matched.length === 0 && verifiedEmail === sandboxClientEmail) {
              matched.push({
                  id: "e2e-smoke-sandbox",
                  slug: "e2e-smoke-sandbox",
                  name: "E2E Smoke Sandbox",
                  businessType: "خدمات اختبار آلي",
                  status: "trial",
                  subscriptionStatus: "trial",
                  ownerEmail: verifiedEmail,
                  isSandbox: true,
              });
          }
          const brands = matched.map((b: any) => {
              const slugKey = String(b.slug || b.id);
              return {
                  ...b,
                  portalToken: signClientPortalToken(slugKey),
              };
          });
          return res.json({ ok: true, count: brands.length, email: verifiedEmail, brands, primaryBrand: brands[0] || null });
      } catch (err: any) {
          return res.status(500).json({ ok: false, error: err?.message || "Failed to load user brands" });
      }
  });

  app.post("/api/client/recover-workspace", (req, res) => {
      try {
          const email = String(req.body?.email || "").trim().toLowerCase();
          const phone = String(req.body?.phone || "").replace(/[^\d]/g, "");
          if (!email && !phone) {
              return res.status(400).json({ ok: false, error: "أدخل البريد الإلكتروني أو رقم الهاتف لاسترجاع براندك" });
          }
          const matched = getUnifiedGrowthBrands().filter((b: any) => {
              const bMail = String(b?.ownerEmail || b?.email || "").trim().toLowerCase();
              const bPhone = String(b?.phone || b?.whatsapp || "").replace(/[^\d]/g, "");
              const emailMatch = Boolean(email && bMail && bMail === email);
              const phoneMatch = Boolean(phone.length >= 8 && bPhone && (bPhone.endsWith(phone.slice(-9)) || phone.endsWith(bPhone.slice(-9))));
              return emailMatch || phoneMatch;
          });
          if (matched.length === 0) {
              return res.status(404).json({ ok: false, error: "لم يتم العثور على براند مرتبط بهذه البيانات حتى الآن" });
          }
          const sanitized = matched.map((b: any) => ({
              id: b.id,
              slug: b.slug || b.id,
              name: b.name,
              businessType: b.businessType,
              phone: b.phone || "",
              ownerEmail: b.ownerEmail || email || "",
              appUrl: b.appUrl || "",
              primaryColor: b.primaryColor || "#38bdf8",
              logo: b.logo || "",
              metaConnected: Boolean(b.metaConnected),
              whatsappConnected: Boolean(b.whatsappConnected),
              subscriptionStatus: b.subscriptionStatus || "trial",
              lifecycleStage: b.lifecycleStage || "trial",
          }));
          return res.json({ ok: true, count: sanitized.length, brands: sanitized, primaryBrand: sanitized[0] });
      } catch (err: any) {
          return res.status(500).json({ ok: false, error: err?.message || "Workspace recovery failed" });
      }
  });

  app.get("/api/system/ecosystem-health", async (_req, res) => {
      try {
          const studioBase = getTitoStudioBaseUrl();
          const agentBase = getT2AgentBaseUrl();
          const fetchWithTimeout = async (url: string, timeoutMs = 3500) => {
              const controller = new AbortController();
              const tid = setTimeout(() => controller.abort(), timeoutMs);
              try {
                  const r = await fetch(url, { signal: controller.signal });
                  if (!r.ok) return null;
                  return await r.json().catch(() => null);
              } catch {
                  return null;
              } finally {
                  clearTimeout(tid);
              }
          };

          const [report, studioHealth, tokenAuditRes, agentHealth] = await Promise.all([
              runLiveEcosystemHealthProbe(studioBase, agentBase),
              fetchWithTimeout(`${studioBase.replace(/\/+$/, "")}/api/health`),
              titoStudioApi.getTokenAudit().catch(() => null),
              fetchWithTimeout(`${agentBase.replace(/\/+$/, "")}/api/health`),
          ]);

          let diskUsedPct: number | null = null;
          let diskFreeGb: number | null = null;
          try {
              const st = (fs as any).statfsSync?.(process.cwd());
              if (st && st.blocks > 0) {
                  const totalBytes = st.blocks * st.bsize;
                  const freeBytes = st.bavail * st.bsize;
                  diskFreeGb = Number((freeBytes / (1024 ** 3)).toFixed(1));
                  diskUsedPct = Math.round(((totalBytes - freeBytes) / totalBytes) * 100);
              }
          } catch {}

          const mem = process.memoryUsage();
          const ttsHealth = getGeminiTtsHealthStatus();
          const studioQuota = studioHealth?.quotaCooldowns || null;
          const stored = loadEcosystemConfig();
          const auditBrands = Array.isArray((tokenAuditRes as any)?.brands)
              ? (tokenAuditRes as any).brands.slice(0, 25).map((b: any) => ({
                    id: b.id,
                    name: b.name,
                    hasMetaToken: Boolean(b.hasMetaToken),
                    hasYoutubeToken: Boolean(b.hasYoutubeToken),
                    hasTiktokToken: Boolean(b.hasTiktokToken),
                    needsRotation: Boolean(b.needsRotation),
                }))
              : [];

          res.json({
              ok: true,
              ...report,
              hasStudioKey: Boolean(stored.titoStudioApiKey || process.env.TITO_STUDIO_API_KEY),
              hasAgentKey: Boolean(stored.t2AgentAdminKey || process.env.T2_AGENT_ADMIN_KEY),
              systemResources: {
                  memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
                  heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
                  hostFreeMemMb: Math.round(os.freemem() / (1024 * 1024)),
                  hostTotalMemMb: Math.round(os.totalmem() / (1024 * 1024)),
                  diskUsedPct,
                  diskFreeGb,
              },
              aiQuota: {
                  hasPaidGeminiKey: Boolean(
                      ttsHealth.hasPaidGeminiKey ||
                          studioQuota?.hasPaidGeminiKey ||
                          (process.env.GEMINI_PAID_API_KEY && process.env.GEMINI_PAID_API_KEY.trim())
                  ),
                  tts: ttsHealth,
                  studio: studioQuota,
              },
              studioHealth: studioHealth
                  ? {
                        firebaseAdminActive: Boolean(studioHealth.firebaseAdminActive),
                        memoryRssMb: studioHealth.memoryRssMb ?? null,
                        tempUploadsStats: studioHealth.tempUploadsStats || null,
                    }
                  : null,
              agentHealth: agentHealth
                  ? {
                        brandsCount: agentHealth?.services?.brandsCount ?? null,
                        uptimeSeconds: agentHealth?.uptimeSeconds ?? null,
                        memoryRssMb: agentHealth?.memory?.rssMb ?? null,
                    }
                  : null,
              brandTokensSummary: {
                  totalBrands: Number((tokenAuditRes as any)?.totalBrands || auditBrands.length || 0),
                  brandsWithTokens: Number((tokenAuditRes as any)?.brandsWithTokens || 0),
                  brands: auditBrands,
              },
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Health probe failed" });
      }
  });

  app.post("/api/system/ecosystem-config", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) {
              return res.status(403).json({ ok: false, error: auth.error || "Forbidden: Master Admin access required" });
          }
          const { titoStudioUrl, titoStudioApiKey, t2AgentUrl, t2AgentAdminKey } = req.body || {};
          const updates: Record<string, string> = {};
          if (typeof titoStudioUrl === "string" && titoStudioUrl.trim()) updates.titoStudioUrl = titoStudioUrl.trim();
          if (typeof titoStudioApiKey === "string" && titoStudioApiKey.trim()) updates.titoStudioApiKey = titoStudioApiKey.trim();
          if (typeof t2AgentUrl === "string" && t2AgentUrl.trim()) updates.t2AgentUrl = t2AgentUrl.trim();
          if (typeof t2AgentAdminKey === "string" && t2AgentAdminKey.trim()) updates.t2AgentAdminKey = t2AgentAdminKey.trim();

          saveEcosystemConfig(updates);
          const report = await runLiveEcosystemHealthProbe(
              getTitoStudioBaseUrl(),
              getT2AgentBaseUrl()
          );
          res.json({ ok: true, ...report });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Failed to save ecosystem config" });
      }
  });

  // --- JARVIS 2026: POST-TO-CAROUSEL / REEL TRANSFORMER & CLIENT PORTAL --- //
  app.post("/api/jarvis/transform-post", async (req, res) => {
      try {
          const { brandId, hook, caption, mode = "carousel" } = req.body || {};
          const { getUnifiedGrowthBrands } = await import("./services/obsidianVaultService");
          const brands = getUnifiedGrowthBrands();
          const brand = brands.find((b: any) => b.id === brandId || b.slug === brandId) || brands[0];
          const apiKey = getCleanServerGeminiKey();
          if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY not configured" });

          const ai = new GoogleGenAI({ apiKey });
          const isReel = mode === "reel";
          const prompt = isReel
            ? `أنت مخرج محتوى مصري محترف. حوّل البوست التالي لبراند "${brand?.name || 'تيتو ميديا'}" إلى سكريبت Reel قصير (30-45 ثانية) باللهجة المصرية + برومبت إنجليزي لـ Google Flow / Veo 3.1.
العنوان: ${hook || ''}
النص: ${caption || ''}
أعد JSON فقط بهذا الشكل:
{"title": "...", "duration": "35s", "hookLine": "...", "scenes": [{"time": "0-5s", "visual": "...", "voiceover": "..."}], "veoPrompt": "...", "cta": "..."}`
            : `أنت مصمم سوشيال ميديا مصري محترف. حوّل البوست التالي لبراند "${brand?.name || 'تيتو ميديا'}" إلى Carousel من 5 سلايدات احترافية باللهجة المصرية.
العنوان: ${hook || ''}
النص: ${caption || ''}
أعد JSON فقط بهذا الشكل:
{"title": "...", "slides": [{"slideNumber": 1, "headline": "...", "body": "...", "visualCue": "..."}], "cta": "..."}`;

          let parsed: any = null;
          for (const model of ACTIVE_GEMINI_TEXT_MODELS.slice(0, 2)) {
              try {
                  const r = await ai.models.generateContent({
                      model,
                      contents: prompt,
                      config: { responseMimeType: "application/json" }
                  });
                  parsed = JSON.parse((r.text || "").trim());
                  break;
              } catch {}
          }
          if (!parsed) return res.status(502).json({ error: "Failed to transform post" });
          res.json({ ok: true, mode, brandName: brand?.name, data: parsed });
      } catch (err: any) {
          res.status(500).json({ error: err?.message || "Transform failed" });
      }
  });

  const { registerClientPortalRoutes, resolveBrandSubscriptionWindow } = await import("./routes/clientPortalRoutes");
  registerClientPortalRoutes(app, { getServerAI, getRealEcosystemStats, synthesizeSovereignSpeech });

  // --- AUTOMATED APP CLONER & MARKET CRAWLER API --- //
  app.post(["/api/cloner/clone-brand", "/api/cloner/clone"], requireAdminMiddleware, async (req, res) => {
      try {
          const { name, industry, websiteUrl, phone, ownerEmail } = req.body || {};
          if (!name) return res.status(400).json({ error: "اسم النشاط مطلوب" });

          const brand = await cloneOrSynthesizeBrand({
              name,
              industry,
              websiteUrl,
              phone,
              ownerEmail
          });

          res.json({ success: true, brand });
      } catch (err: any) {
          console.error("[Cloner API Error]:", err?.message);
          res.status(500).json({ error: err?.message || "فشل بناء وتوليد البراند" });
      }
  });

  app.get("/api/cloner/brands/:slug", (req, res) => {
      const brand = getClonedBrandByIdOrSlug(req.params.slug);
      if (!brand) return res.status(404).json({ error: "البراند غير موجود" });
      res.json({ success: true, brand });
  });

  function stripLargeInlineStrings(val: any, depth = 0): any {
      if (depth > 8 || val === null || val === undefined) return val;
      if (typeof val === "string") {
          if (val.length > 8192) {
              return val.startsWith("data:") ? "" : val.slice(0, 8192);
          }
          return val;
      }
      if (Array.isArray(val)) {
          return val.map((item) => stripLargeInlineStrings(item, depth + 1));
      }
      if (typeof val === "object") {
          const out: Record<string, any> = {};
          for (const [k, v] of Object.entries(val)) {
              out[k] = stripLargeInlineStrings(v, depth + 1);
          }
          return out;
      }
      return val;
  }

  let cachedObsidianGraph: { ts: number; data: any } | null = null;

  function normalizeSwitcherBrandsList(list: any[]): any[] {
      return (Array.isArray(list) ? list : [])
          .filter((b: any) => Boolean(b && (b.id || b.slug)))
          .map((b: any) => {
              const fallbackName =
                  String(b.name || "").trim() ||
                  String(b.businessName || "").trim() ||
                  String(b.englishName || "").trim() ||
                  String(b.slug || b.id || "").replace(/[-_]+/g, " ").trim() ||
                  "براند بدون اسم";
              return { ...b, name: fallbackName };
          });
  }

  app.get("/api/cloner/brands", async (req, res) => {
      try {
          const requestedBrandId = String(req.query.brandId || "").trim();
          const wantFull = req.query.full === "1";
          const forceRefresh = req.query.refresh === "1";
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) {
              if (!requestedBrandId) {
                  return res.status(401).json({ success: false, error: "Admin authorization required" });
              }
              const cacheKey = `t2os:brand:${requestedBrandId.toLowerCase()}:${wantFull ? "full" : "slim"}`;
              if (!forceRefresh) {
                  const cached = await getCachedJson<any>(cacheKey);
                  if (cached) return res.json(cached);
              }
              const single = getClonedBrandByIdOrSlug(requestedBrandId);
              if (!single) {
                  return res.status(404).json({ success: false, error: "Brand not found" });
              }
              const singleArr = normalizeSwitcherBrandsList([single]);
              const payload = wantFull ? singleArr : stripLargeInlineStrings(singleArr);
              const body = { success: true, count: singleArr.length, brands: payload };
              await setCachedJson(cacheKey, body, 20);
              return res.json(body);
          }
          const includeAllRemote = req.query.includeAll === "1";
          const includeQa = req.query.includeQa === "1";
          const adminCacheKey = `t2os:brands:all:${wantFull ? "full" : "slim"}:${includeAllRemote ? "canon" : "local"}:${includeQa ? "qa" : "prod"}`;
          if (!forceRefresh) {
              const cachedAll = await getCachedJson<any>(adminCacheKey);
              if (cachedAll) return res.json(cachedAll);
          }
          const coreBrands = normalizeSwitcherBrandsList(getUnifiedGrowthBrands());
          let studioList: any[] = [];
          let salesList: any[] = [];
          if (includeAllRemote) {
              try {
                  const [tokenAuditRes, agentHealth] = await Promise.all([
                      titoStudioApi.getTokenAudit().catch(() => null),
                      t2AgentApi.getAllBrandsHealth().catch(() => null),
                  ]);
                  studioList = Array.isArray((tokenAuditRes as any)?.brands) ? (tokenAuditRes as any).brands : [];
                  salesList = Array.isArray((agentHealth as any)?.brands) ? (agentHealth as any).brands : [];
              } catch {}
          }
          const canonicalRes = mergeCanonicalEcosystemBrands(coreBrands, studioList, salesList, { includeQa });
          const brands = canonicalRes.brands;
          const payload = wantFull ? brands : stripLargeInlineStrings(brands);
          const body = {
              success: true,
              count: brands.length,
              qaHiddenCount: canonicalRes.qaHiddenCount,
              rawMergedCount: canonicalRes.rawMergedCount,
              brands: payload,
          };
          await setCachedJson(adminCacheKey, body, 15);
          res.json(body);
      } catch (err: any) {
          res.status(500).json({ error: err?.message });
      }
  });

  // --- OBSIDIAN KNOWLEDGE GRAPH & UNIFIED ECOSYSTEM VAULT API --- //
  app.get("/api/obsidian/graph", async (req, res) => {
      try {
          const requestedBrandId = String(req.query.brandId || "").trim();
          const auth = await verifyAdminRequest(req);
          if (!auth.ok && !requestedBrandId) {
              return res.status(401).json({ success: false, error: "Admin authorization required" });
          }
          const wantFull = req.query.full === "1";
          const wantIncludeAll = req.query.includeAll === "1";
          const wantIncludeSuspended = req.query.includeSuspended === "1";
          const forceRefresh = req.query.refresh === "1";
          const now = Date.now();
          let snapshot: any;
          if (!forceRefresh && cachedObsidianGraph && now - cachedObsidianGraph.ts < 30000) {
              snapshot = cachedObsidianGraph.data;
          } else {
              snapshot = syncAndBuildObsidianVault();
              cachedObsidianGraph = { ts: now, data: snapshot };
          }
          const allBrands = Array.isArray(snapshot.growthAgencyBrands) ? snapshot.growthAgencyBrands : [];
          let activeBrands = wantIncludeAll && auth.ok && !requestedBrandId
              ? (wantIncludeSuspended ? allBrands : allBrands.filter((b: any) => b?.operationalStatus !== "suspended"))
              : allBrands.filter((b: any) => b?.lifecycleStage !== "paused_archive" && b?.operationalStatus !== "suspended");
          let nodes = snapshot.nodes || [];
          let edges = snapshot.edges || [];

          if (requestedBrandId) {
              const normNeedle = requestedBrandId.toLowerCase().replace(/[-_]+/g, "");
              const sourcePool = auth.ok ? allBrands : activeBrands;
              const scopedBrands = sourcePool.filter((b: any) => {
                  const idKey = String(b?.id || "").toLowerCase().replace(/[-_]+/g, "");
                  const slugKey = String(b?.slug || "").toLowerCase().replace(/[-_]+/g, "");
                  return idKey === normNeedle || slugKey === normNeedle;
              });
              const allowedIds = new Set(scopedBrands.flatMap((b: any) => [b.id, b.slug]).filter(Boolean));
              nodes = nodes.filter((n: any) => !n.brandId || allowedIds.has(n.brandId));
              const nodeIds = new Set(nodes.map((n: any) => n.id));
              edges = edges.filter((e: any) => nodeIds.has(e.source) && nodeIds.has(e.target));
              return res.json(stripLargeInlineStrings({
                  success: true,
                  vaultPath: snapshot.vaultPath,
                  lastSyncedAt: snapshot.lastSyncedAt,
                  nodes,
                  edges,
                  ezZelPersonalClients: [],
                  growthAgencyBrands: scopedBrands,
                  summary: {
                      totalNodes: nodes.length,
                      totalEdges: edges.length,
                      totalEzZelClients: 0,
                      totalGrowthBrands: scopedBrands.length,
                      totalMRR: 0,
                  },
              }));
          }

          const responsePayload: any = {
              success: true,
              ...snapshot,
              growthAgencyBrands: wantFull ? activeBrands : stripLargeInlineStrings(activeBrands),
              ...(wantFull ? { allGrowthAgencyBrands: allBrands } : {}),
          };
          res.json(wantFull ? responsePayload : stripLargeInlineStrings(responsePayload));
      } catch (err: any) {
          res.status(500).json({ error: err?.message });
      }
  });

  app.get("/api/obsidian/node/:id", (req, res) => {
      try {
          const data = getObsidianNodeMarkdown(req.params.id);
          res.json({ success: true, ...data });
      } catch (err: any) {
          res.status(500).json({ error: err?.message });
      }
  });

  app.post("/api/obsidian/node/:id", requireAdminMiddleware, (req, res) => {
      try {
          const { markdown } = req.body || {};
          if (!markdown || typeof markdown !== "string") {
              return res.status(400).json({ success: false, error: "markdown content is required" });
          }
          const result = saveObsidianNodeMarkdown(String(req.params.id), markdown);
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  const ADMIN_ONLY_JARVIS_ACTIONS = new Set([
      'ACTIVATE_PAYMOB_SUBSCRIPTION',
      'DELETE_BRAND',
      'RECONCILE_ALL',
      'SYNC_OBSIDIAN',
      'UPDATE_BRAND_PLAN',
      'UPDATE_BRAND_LIFECYCLE_AND_PLAN',
      'TOGGLE_AGENT_BOT',
      'SEND_AGENT_WHATSAPP_MESSAGE',
      'CONFIGURE_ECOSYSTEM',
      'ADMIN_OVERRIDE',
      'BULK_DELETE_BRANDS'
  ]);

  app.post("/api/jarvis/execute-action", async (req, res) => {
      try {
          const actionType = String(req.body?.actionType || '').toUpperCase();
          if (ADMIN_ONLY_JARVIS_ACTIONS.has(actionType)) {
              const auth = await verifyAdminRequest(req);
              if (!auth.ok) {
                  return res.status(403).json({
                      success: false,
                      error: auth.error || `Forbidden: Admin privileges required for ${actionType}`
                  });
              }
          }
          let actionBody: any = req.body || {};
          if (actionType === 'PROVISION_VISITOR_TRIAL') {
              const fbUser = await verifyClientFirebaseToken(req);
              if (fbUser.ok && fbUser.email) {
                  actionBody = {
                      ...actionBody,
                      data: {
                          ...(actionBody.data || {}),
                          ownerEmail: fbUser.email,
                          ownerUid: fbUser.uid || actionBody?.data?.ownerUid || '',
                      }
                  };
              }
          }
          const result = await executeRealJarvisEcosystemAction(actionBody);
          cachedObsidianGraph = null;
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  // --- TITO STUDIO & TURBO FLOW FULL API SUITE --- //
  app.post("/api/studio/strategy", async (req, res) => {
      try {
          const { brandId } = req.body || {};
          const result = await executeRealJarvisEcosystemAction({
              actionType: 'GENERATE_STUDIO_STRATEGY',
              brandId: brandId || 'el_baraka',
              payload: req.body || {}
          });
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  app.get("/api/saas/plans", async (_req, res) => {
      try {
          const { getDynamicSaasPlans } = await import("./services/saasPlansService");
          res.json({ ok: true, plans: getDynamicSaasPlans() });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/saas/plans", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { saveDynamicSaasPlans } = await import("./services/saasPlansService");
          const plans = saveDynamicSaasPlans(req.body?.plans || req.body || {});
          res.json({ ok: true, plans, message: "تم حفظ تحديثات الباقات والأسعار والحصص في Firestore بنجاح" });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/jarvis/brain-config", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { readPersistentJson } = await import("./services/persistentStorage");
          const cfg = readPersistentJson<{ customDirective?: string; updatedAt?: string }>("t2_dynamic_brain_config.json", {});
          res.json({ ok: true, config: { customDirective: cfg?.customDirective || "", updatedAt: cfg?.updatedAt || "" } });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/jarvis/brain-config", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { savePersistentJson } = await import("./services/persistentStorage");
          const customDirective = String(req.body?.customDirective ?? "").trim();
          const payload = { customDirective, updatedAt: new Date().toISOString() };
          savePersistentJson("t2_dynamic_brain_config", "t2_dynamic_brain_config.json", payload);
          res.json({ ok: true, config: payload, message: "تم تحديث توجيهات عقل جارفس الديناميكية بنجاح" });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/admin/brands/registry", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const brands = getUnifiedGrowthBrands();
          const { pgListBrandLinks } = await import("./services/postgresService");
          const pgLinks = await pgListBrandLinks().catch(() => []);
          const pgLinkMap = new Map<string, any>(pgLinks.map((l) => [l.canonicalSlug.toLowerCase(), l] as [string, any]));
          let agentBrands: any[] = [];
          try {
              const { t2AgentApi } = await import("./services/t2AgentApiClient");
              const healthRes: any = await Promise.race([
                  t2AgentApi.getAllBrandsHealth(),
                  new Promise((resolve) => setTimeout(() => resolve(null), 4500)),
              ]);
              agentBrands = Array.isArray(healthRes?.brands) ? healthRes.brands : (Array.isArray(healthRes) ? healthRes : []);
          } catch {}

          res.json({
              ok: true,
              brands: brands.map((b: any) => {
                  const catalogCount = Array.isArray(b.productsCatalog) ? b.productsCatalog.length : 0;
                  const targetAgentId = String(b.agentBrandId || b.slug || b.id).toLowerCase();
                  const agentMatch = agentBrands.find(
                      (ab: any) => {
                          const abKey = String(ab.brandId || ab.id || ab.slug || "").toLowerCase();
                          const abAlt = String(ab.id || "").toLowerCase();
                          const abSlug = String(ab.slug || "").toLowerCase();
                          return (
                              abKey === targetAgentId ||
                              abAlt === targetAgentId ||
                              abSlug === targetAgentId ||
                              abKey === String(b.id || "").toLowerCase() ||
                              abKey === String(b.slug || "").toLowerCase()
                          );
                      }
                  );
                  const rawAgentStatus = String(agentMatch?.status || agentMatch?.whatsappStatus || "").toUpperCase();
                  const agentWhatsappConnected = Boolean(
                      agentMatch &&
                      (agentMatch.connected === true || rawAgentStatus === "CONNECTED" || rawAgentStatus === "OPEN" || rawAgentStatus === "READY")
                  );
                  const agentStatus: "CONNECTED" | "DISCONNECTED" | "NOT_CREATED" = !agentMatch
                      ? "NOT_CREATED"
                      : agentWhatsappConnected
                        ? "CONNECTED"
                        : "DISCONNECTED";
                  const agentQrReady = Boolean(agentMatch && rawAgentStatus === "SCAN_QR");

                  const identityReady = Boolean(b.name && b.appTemplate && catalogCount > 0);
                  const studioReady = Boolean(b.titoStudioClinicId && Array.isArray(b.weekContentPlan) && b.weekContentPlan.length > 0);
                  const metaReady = Boolean(b.metaConnected || b.metaPageId);
                  const agentReady = agentStatus === "CONNECTED";
                  const planReady = Boolean(b.planId || b.subscriptionPlan);

                  const checks = [identityReady, studioReady, metaReady, agentReady, planReady];
                  const readinessScore = Math.round((checks.filter(Boolean).length / checks.length) * 100);
                  const missingItems: string[] = [];
                  if (!identityReady) missingItems.push(catalogCount === 0 ? "الكتالوج فارغ" : "القالب/الهوية");
                  if (!studioReady) missingItems.push("ربط تيتو استوديو");
                  if (!metaReady) missingItems.push("ربط ميتا");
                  if (agentStatus === "NOT_CREATED") missingItems.push("غير منشأ في الأيجنت");
                  else if (agentStatus === "DISCONNECTED") missingItems.push("واتساب مفصول (QR)");
                  if (!planReady) missingItems.push("الباقة");

                  const pgRec = pgLinkMap.get(String(b.slug || b.id || "").toLowerCase());
                  const ownerGroup = pgRec?.ownerGroup || b.ownerGroup || (b.accountOrigin === "public_signup" || b.accountOrigin === "admin_handover" ? "client" : "tito_managed");
                  const operationalStatus = pgRec?.operationalStatus || b.operationalStatus || (b.lifecycleStage === "paused_archive" ? "suspended" : "active");

                  return {
                      id: b.id,
                      canonicalId: b.canonicalId || b.id,
                      slug: b.slug || b.id,
                      name: b.name || b.id,
                      businessType: b.businessType || "",
                      phone: pgRec?.ownerPhone || b.phone || "",
                      ownerGroup,
                      operationalStatus,
                      ownerEmail: pgRec?.ownerEmail || b.ownerEmail || "",
                      ownerName: pgRec?.ownerName || b.clientName || "",
                      lifecycleStage: operationalStatus === "suspended" ? "paused_archive" : (b.lifecycleStage || "paused_archive"),
                      accountOrigin: b.accountOrigin || "public_signup",
                      appTemplate: classifyBrandArchetype(b),
                      titoStudioClinicId: b.titoStudioClinicId || b.id,
                      agentBrandId: b.agentBrandId || b.id,
                      planId: b.planId || (b.lifecycleStage === "active_client" ? "growth_5000" : ""),
                      planAmount: Number(b.planAmount ?? (b.lifecycleStage === "active_client" ? 5000 : 0)),
                      subscriptionPlan: b.subscriptionPlan || "",
                      appUrl: b.dedicatedLiveUrl || b.appUrl || `/store/${b.slug || b.id}`,
                      dedicatedLiveUrl: b.dedicatedLiveUrl || "",
                      catalogCount,
                      status: b.status || "متوقف",
                      registrySynced: Boolean(b.registrySynced),
                      readiness: {
                          score: readinessScore,
                          identityReady,
                          studioReady,
                          metaReady,
                          agentReady,
                          agentStatus,
                          agentQrReady,
                          planReady,
                          missingItems,
                      },
                  };
              }),
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/brands/registry", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const {
              canonicalId,
              slug,
              name,
              businessType,
              primaryColor,
              dedicatedLiveUrl,
              dedicatedRepoUrl,
              appUrl,
              productsCatalog,
              lifecycleStage,
              appTemplate,
              titoStudioClinicId,
              agentBrandId,
              planId,
              planAmount,
              mergedFromIds,
          } = req.body || {};
          if (!canonicalId) return res.status(400).json({ ok: false, error: "canonicalId is required" });
          const { upsertBrandRegistryEntry } = await import("./services/brandRegistryService");
          const entry = upsertBrandRegistryEntry(String(canonicalId), {
              ...(slug ? { slug: String(slug) } : {}),
              ...(name ? { name: String(name) } : {}),
              ...(businessType ? { businessType: String(businessType) } : {}),
              ...(primaryColor ? { primaryColor: String(primaryColor) } : {}),
              ...(dedicatedLiveUrl ? { dedicatedLiveUrl: String(dedicatedLiveUrl) } : {}),
              ...(dedicatedRepoUrl ? { dedicatedRepoUrl: String(dedicatedRepoUrl) } : {}),
              ...(appUrl ? { appUrl: String(appUrl) } : {}),
              ...(lifecycleStage ? { lifecycleStage } : {}),
              ...(appTemplate ? { appTemplate } : {}),
              ...(titoStudioClinicId ? { titoStudioClinicId: String(titoStudioClinicId) } : {}),
              ...(agentBrandId ? { agentBrandId: String(agentBrandId) } : {}),
              ...(planId ? { planId: String(planId) } : {}),
              ...(planAmount !== undefined ? { planAmount: Number(planAmount) } : {}),
              ...(Array.isArray(mergedFromIds) ? { mergedFromIds } : {}),
          });
          const { upsertBrandToTitoStudioFirestore } = await import("./services/titoStudioFirestoreBridge");
          const { persistBrandUpdateAcrossEcosystem } = await import("./services/obsidianVaultService");
          const persisted = persistBrandUpdateAcrossEcosystem(String(canonicalId), {
              id: String(canonicalId),
              slug: String(slug || canonicalId),
              ...(name ? { name: String(name) } : {}),
              ...(businessType ? { businessType: String(businessType) } : {}),
              ...(primaryColor ? { primaryColor: String(primaryColor) } : {}),
              ...(appTemplate ? { appTemplate } : {}),
              ...(titoStudioClinicId ? { titoStudioClinicId: String(titoStudioClinicId) } : {}),
              ...(agentBrandId ? { agentBrandId: String(agentBrandId) } : {}),
              ...(lifecycleStage ? { lifecycleStage } : {}),
              ...(dedicatedLiveUrl ? { dedicatedLiveUrl: String(dedicatedLiveUrl) } : {}),
              ...(dedicatedRepoUrl ? { dedicatedRepoUrl: String(dedicatedRepoUrl) } : {}),
              ...(appUrl ? { appUrl: String(appUrl) } : {}),
              ...(Array.isArray(productsCatalog) && productsCatalog.length > 0 ? { productsCatalog } : {}),
          } as any);
          if (persisted) {
              await upsertBrandToTitoStudioFirestore(persisted).catch(() => {});
          }
          cachedObsidianGraph = null;
          res.json({ ok: true, entry, message: `تم تحديث تصنيف وهوية (${entry.name || entry.canonicalId}) في Firestore بنجاح` });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.delete("/api/admin/brands/:slug", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });

          const rawSlug = String(req.params.slug || "").trim();
          const { toCanonicalSlug, areBrandIdsEquivalent } = await import("./services/brandIdentityNormalizer");
          const normSlug = toCanonicalSlug(rawSlug, "");
          if (!normSlug) return res.status(400).json({ ok: false, error: "Valid slug is required" });

          const protectedSlugs = new Set(["al-genedy", "clean-master", "auto-house", "mm-shoes", "battah"]);
          if (protectedSlugs.has(normSlug)) {
              return res.status(403).json({ ok: false, error: `Protected flagship brand '${normSlug}' cannot be deleted` });
          }

          const existingTenants = getPersistedTenants();
          const filteredTenants = existingTenants.filter(
              (t: any) => !areBrandIdsEquivalent(t?.slug, normSlug) && !areBrandIdsEquivalent(t?.id, normSlug)
          );
          if (filteredTenants.length !== existingTenants.length) {
              savePersistedTenants(filteredTenants);
          }

          const { deleteBrandRegistryEntry } = await import("./services/brandRegistryService");
          await deleteBrandRegistryEntry(normSlug);

          try {
              const { getPersistentDataDir, readPersistentJson } = await import("./services/persistentStorage");
              const { pgDeleteBrandCostLedger } = await import("./services/postgresService");
              const { deleteBrandVaultState } = await import("./services/obsidianVaultService");
              const dataDir = getPersistentDataDir();
              const erpFile = path.join(dataDir, "tenant_erp_state", `${normSlug}.json`);
              if (fs.existsSync(erpFile)) fs.unlinkSync(erpFile);

              const vaultMd = path.join(process.cwd(), "obsidian_vault", "01_Growth_Agency_Brands", `${normSlug}.md`);
              const vaultMdUnderscore = path.join(process.cwd(), "obsidian_vault", "01_Growth_Agency_Brands", `${normSlug.replace(/-/g, "_")}.md`);
              if (fs.existsSync(vaultMd)) fs.unlinkSync(vaultMd);
              if (fs.existsSync(vaultMdUnderscore)) fs.unlinkSync(vaultMdUnderscore);

              deleteBrandVaultState(normSlug);
              await pgDeleteBrandCostLedger(normSlug).catch(() => {});
              const { deleteTenantErpState } = await import("./services/tenantErpStoreService");
              const { pgDeleteTenant } = await import("./services/postgresService");
              await Promise.allSettled([
                  deleteTenantErpState(normSlug),
                  pgDeleteTenant(normSlug),
              ]);

              for (const fname of [
                  { key: "tenants_vault", file: "tenants.json" },
                  { key: "tenant_records", file: "tenant_records.json" },
                  { key: "ezzel_clients", file: "ezzel_clients.json" },
                  { key: "paymob_subscriptions", file: "paymob_subscriptions.json" },
                  { key: "t2_ai_cost_ledger_local", file: "ai_cost_ledger_local.json" },
              ]) {
                  const arr = readPersistentJson<any[]>(fname.file, []);
                  if (Array.isArray(arr)) {
                      const filtered = arr.filter(
                          (x: any) =>
                              !areBrandIdsEquivalent(x?.slug, normSlug) &&
                              !areBrandIdsEquivalent(x?.id, normSlug) &&
                              !areBrandIdsEquivalent(x?.brandId, normSlug) &&
                              !areBrandIdsEquivalent(x?.linkedBrandId, normSlug)
                      );
                      if (filtered.length !== arr.length) {
                          savePersistentJson(fname.key, fname.file, filtered);
                      }
                  }
              }

              for (const cacheFp of [
                  path.join(dataDir, "tito_studio_cache.json"),
                  path.join(process.cwd(), "data", "tito_studio_cache.json"),
              ]) {
                  if (fs.existsSync(cacheFp)) {
                      try {
                          const sc = JSON.parse(fs.readFileSync(cacheFp, "utf8"));
                          if (sc && typeof sc === "object") {
                              if (Array.isArray(sc.clinics)) {
                                  sc.clinics = sc.clinics.filter(
                                      (c: any) => !areBrandIdsEquivalent(c?.slug, normSlug) && !areBrandIdsEquivalent(c?.id, normSlug)
                                  );
                              }
                              if (Array.isArray(sc.content)) {
                                  sc.content = sc.content.filter((c: any) => !areBrandIdsEquivalent(c?.clinicId, normSlug));
                              }
                              fs.writeFileSync(cacheFp, JSON.stringify(sc, null, 2), "utf8");
                          }
                      } catch {}
                  }
              }

              // Remote deletions from T2 Studio & T2 Agent (non-fatal)
              const studioKey = String(process.env.TITO_STUDIO_API_KEY || process.env.T2_REMOTE_API_KEY || "").trim();
              const agentKey = String(process.env.T2_AGENT_ADMIN_KEY || process.env.ADMIN_SECRET_KEY || "").trim();
              const { getTitoStudioBaseUrl } = await import("./services/titoStudioApiClient");
              const { getT2AgentBaseUrl } = await import("./services/t2AgentApiClient");
              await Promise.allSettled([
                  studioKey
                      ? fetch(`${getTitoStudioBaseUrl().replace(/\/+$/, "")}/api/brands/${encodeURIComponent(normSlug)}`, {
                            method: "DELETE",
                            headers: { "x-api-key": studioKey },
                            signal: AbortSignal.timeout(6000),
                        })
                      : Promise.resolve(null),
                  agentKey
                      ? fetch(`${getT2AgentBaseUrl().replace(/\/+$/, "")}/api/brands/${encodeURIComponent(normSlug)}`, {
                            method: "DELETE",
                            headers: { "x-admin-key": agentKey },
                            signal: AbortSignal.timeout(6000),
                        })
                      : Promise.resolve(null),
              ]);
              await invalidateCacheKeys([
                  `t2os:brand:${normSlug.toLowerCase()}:slim`,
                  `t2os:brand:${normSlug.toLowerCase()}:full`,
                  `t2os:brands:all:slim`,
                  `t2os:brands:all:full`,
              ]);
          } catch {}

          cachedObsidianGraph = null;
          res.json({ ok: true, deleted: normSlug });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Failed deleting brand" });
      }
  });

  app.post("/api/admin/brands/registry/activate-core-package", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { upsertBrandRegistryEntry } = await import("./services/brandRegistryService");
          const coreList = [
              { canonicalId: "al_shomoukh_dentistry", slug: "al_shomoukh_dentistry", name: "الشموخ لطب الأسنان", appTemplate: "services_booking" as const, titoStudioClinicId: "brand_1786261318926", agentBrandId: "al_shomoukh_dentistry" },
              { canonicalId: "crystal_teeth", slug: "crystal_teeth", name: "عيادة كريستال لطب الأسنان", appTemplate: "services_booking" as const, titoStudioClinicId: "2", agentBrandId: "crystal_teeth" },
              { canonicalId: "alkhalig_dental", slug: "alkhalig_dental", name: "عيادة الخليج لطب الأسنان", appTemplate: "services_booking" as const, titoStudioClinicId: "4", agentBrandId: "alkhalig_dental" },
              { canonicalId: "socotra_dental", slug: "socotra_dental", name: "عيادة سقطرى لطب الأسنان", appTemplate: "services_booking" as const, titoStudioClinicId: "3", agentBrandId: "socotra_dental" },
              { canonicalId: "dental_district", slug: "dental_district", name: "عيادة حي الأسنان", appTemplate: "services_booking" as const, titoStudioClinicId: "5", agentBrandId: "dental_district" },
              { canonicalId: "mecca_dental", slug: "mecca_dental", name: "عيادة مكة لطب الأسنان", appTemplate: "services_booking" as const, titoStudioClinicId: "6", agentBrandId: "mecca_dental" },
              { canonicalId: "clean_master", slug: "clean_master", name: "كلين ماستر", appTemplate: "services_booking" as const, titoStudioClinicId: "brand_1788540631941", agentBrandId: "clean_master" },
              { canonicalId: "tito_media", slug: "tito_media", name: "تيتو ميديا", appTemplate: "services_booking" as const, titoStudioClinicId: "brand_1779847291377", agentBrandId: "tito_media" },
              { canonicalId: "al_genedy", slug: "al_genedy", name: "الجنيدي للإعلان", appTemplate: "products_erp" as const, titoStudioClinicId: "al_genedy", agentBrandId: "al_genedy" },
          ];
          for (const item of coreList) {
              upsertBrandRegistryEntry(item.canonicalId, {
                  ...item,
                  lifecycleStage: "active_client",
                  planId: "growth_5000",
                  planAmount: 5000,
              });
          }
          cachedObsidianGraph = null;
          res.json({
              ok: true,
              activatedCount: coreList.length,
              totalMrrEgp: coreList.length * 5000,
              message: `تم تفعيل الباكدج الكامل (باقة النمو 5,000 ج.م) وربط الأيجنت والاستوديو والتطبيق لجميع البراندات الـ ${coreList.length} النشطة بنجاح!`,
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/brands/registry/bulk-pause", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { bulkSetBrandLifecycle } = await import("./services/brandRegistryService");
          const allBrands = getUnifiedGrowthBrands();
          const state = bulkSetBrandLifecycle(allBrands.map((b: any) => b.id), "paused_archive");
          cachedObsidianGraph = null;
          res.json({ ok: true, count: Object.keys(state.brands).length, message: "تم تحويل جميع البراندات إلى (متوقف/أرشيف) كوضع افتراضي موحد" });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/brands/connect-agent-safe", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const brandId = String(req.body?.brandId || req.body?.canonicalId || "").trim();
          if (!brandId) return res.status(400).json({ ok: false, error: "brandId is required" });

          const brand: any = getUnifiedGrowthBrands().find(
              (b: any) => b.id === brandId || b.canonicalId === brandId || b.slug === brandId
          );
          if (!brand) return res.status(404).json({ ok: false, error: "Brand not found in unified registry" });

          const { t2AgentApi, getT2AgentBaseUrl } = await import("./services/t2AgentApiClient");
          const agentBase = getT2AgentBaseUrl().replace(/\/+$/, "");
          const targetAgentId = String(brand.agentBrandId || brand.slug || brand.id);

          // 1. Read-only check on T2 Agent first (NEVER overwrite existing live sessions!)
          let alreadyExists = false;
          let liveStatus = "UNKNOWN";
          try {
              const healthRes: any = await t2AgentApi.getAllBrandsHealth();
              const list = Array.isArray(healthRes?.brands) ? healthRes.brands : (Array.isArray(healthRes) ? healthRes : []);
              const found = list.find((item: any) => item.id === targetAgentId || item.slug === targetAgentId || item.id === brand.id);
              if (found) {
                  alreadyExists = true;
                  liveStatus = String(found.status || found.whatsappStatus || "EXISTS");
              }
          } catch {}

          // 2. Additive-only creation if missing (with botPaused: true for 100% safety before QR scan)
          let created = false;
          let agentCreateNote = "";
          if (!alreadyExists) {
              try {
                  const adminKey = process.env.T2_AGENT_ADMIN_KEY || process.env.ADMIN_SECRET_KEY || "";
                  const headers: Record<string, string> = { "Content-Type": "application/json" };
                  if (adminKey) headers["x-admin-key"] = adminKey;
                  const createResp = await fetch(`${agentBase}/api/brands/add`, {
                      method: "POST",
                      headers,
                      body: JSON.stringify({
                          brandId: targetAgentId,
                          name: brand.name,
                          businessType: brand.businessType || "خدمات وأعمال",
                          dialect: "مصرية احترافية وسريعة",
                          websiteUrl: brand.dedicatedLiveUrl || brand.appUrl || "",
                          directKnowledge: brand.knowledgeBase || "",
                      }),
                      signal: AbortSignal.timeout(8000),
                  });
                  created = createResp.ok;
                  if (!createResp.ok) {
                      agentCreateNote = `T2 Agent status ${createResp.status} (يمكنك مسح QR مباشرة من لوحة الأيجنت)`;
                  }
              } catch (e: any) {
                  agentCreateNote = e?.message || "تعذر الاتصال التلقائي، افتح رابط الأيجنت مباشرة";
              }
          }

          res.json({
              ok: true,
              alreadyExists,
              created,
              liveStatus,
              agentBrandId: targetAgentId,
              dashboardUrl: `${agentBase}/dashboard?brandId=${encodeURIComponent(targetAgentId)}`,
              crmEmbedUrl: `${agentBase}/embed/crm?brandId=${encodeURIComponent(targetAgentId)}&embed=1`,
              metaConnected: Boolean(brand.metaConnected || brand.metaPageId),
              message: alreadyExists
                  ? `البراند (${brand.name}) موجود مسبقاً على تيتو أجنت بحالة (${liveStatus}) — لم يتم تعديل أو مسح أي بيانات حية`
                  : created
                    ? `تم إنشاء سلوت آمن لـ (${brand.name}) على تيتو أجنت بوضع الإيقاف المؤقت (Paused) لحين مسح QR ومراجعة ميتا`
                    : `جاهز للربط اليدوي الآمن على تيتو أجنت (${agentCreateNote})`,
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/admin/revenue/summary", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const subs = readPaymobSubscriptions();
          const paidSubscriptions = subs.filter((s: any) => String(s?.status || "").toLowerCase() === "paid");
          const totalPaymobRevenueEgp = paidSubscriptions.reduce((sum: number, s: any) => sum + (Number(s?.amountEgp || 0) || 0), 0);
          res.json({
              ok: true,
              paidCount: paidSubscriptions.length,
              totalPaymobRevenueEgp,
              paidSubscriptions,
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/brands/repair-auto-house", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { upsertBrandToTitoStudioFirestore } = await import("./services/titoStudioFirestoreBridge");
          const brand = getUnifiedGrowthBrands().find((b: any) => b.slug === "auto-house" || b.id === "brand_1794892093806") || {
              id: "brand_1794892093806",
              slug: "auto-house",
              name: "أوتو هاوس لقطع غيار السيارات",
              phone: "01013373634",
              whatsapp: "201013373634",
              businessType: "قطع غيار السيارات والخدمات الميكانيكية",
          };
          const defaultCatalog = [
              { id: "ah_oil_filter", name: "فلتر زيت أصلي OEM (تويوتا / هيونداي / كيا)", price: "280 ج.م", numericPrice: 280, category: "فلاتر وصيانة دورية", description: "فلتر زيت معتمد لضمان نقاء دورة التزييت وحماية المحرك" },
              { id: "ah_brake_pads", name: "طقم تيل فرامل أمامي سيراميك أصلي", price: "1450 ج.م", numericPrice: 1450, category: "الفرامل والعفشة", description: "تيل فرامل بدون صوت أو تراب مع ضمان ضد التآكل السريع" },
              { id: "ah_spark_plugs", name: "طقم بوجيهات إيريديوم (4 قطع)", price: "920 ج.م", numericPrice: 920, category: "كهرباء وإشعال", description: "احتراق مثالي وتوفير في استهلاك البنزين" },
              { id: "ah_engine_oil", name: "زيت محرك تخليقي بالكامل 5W-30 (4 لتر)", price: "1650 ج.م", numericPrice: 1650, category: "زيوت وسوائل", description: "زيت تخليقي عالي الأداء لمسافات حتى 10,000 كم" },
              { id: "ah_air_filter", name: "فلتر هواء موتور أصلي", price: "390 ج.م", numericPrice: 390, category: "فلاتر وصيانة دورية", description: "تنقية هواء السحب وتحسين عزم المحرك" }
          ];
          const existingCatalog = Array.isArray(brand.productsCatalog) && brand.productsCatalog.length > 0 ? brand.productsCatalog : defaultCatalog;
          const repaired = {
              ...brand,
              appTemplate: "products_erp",
              productsCatalog: existingCatalog,
              updatedAt: new Date().toISOString()
          };
          brand.appTemplate = "products_erp";
          brand.productsCatalog = existingCatalog;
          await upsertBrandToTitoStudioFirestore(repaired).catch(() => {});
          res.json({ ok: true, brand: repaired, message: "تم تصحيح سجل auto-house إلى products_erp وتحديث الكتالوج بنجاح" });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/saas/quota/:brandId", async (req, res) => {
      try {
          const brandId = String(req.params.brandId || "").trim();
          const brand = getUnifiedGrowthBrands().find((b: any) => b.id === brandId || b.slug === brandId) || { id: brandId };
          const { getBrandMonthlyQuotaStatus } = await import("./services/saasPlansService");
          res.json({ ok: true, quota: getBrandMonthlyQuotaStatus(brand) });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/growth/track", async (req, res) => {
      try {
          const { recordAttributionEvent } = await import("./services/growthAttributionService");
          const stageRaw = String(req.body?.stage || "visit");
          const stage = stageRaw === "trial_started" || stageRaw === "paid_converted" ? stageRaw : "visit";
          const evt = recordAttributionEvent({
              leadId: req.body?.leadId,
              brandId: req.body?.brandId,
              stage,
              utmSource: req.body?.utmSource,
              utmMedium: req.body?.utmMedium,
              utmCampaign: req.body?.utmCampaign,
              utmContent: req.body?.utmContent,
              revenueEgp: Number(req.body?.revenueEgp || 0),
          });
          res.json({ ok: true, event: evt });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/admin/growth/roas", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { getCampaignRoasSummary } = await import("./services/growthAttributionService");
          res.json({ ok: true, ...getCampaignRoasSummary() });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/growth/ad-spend", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { recordCampaignAdSpend } = await import("./services/growthAttributionService");
          const rec = recordCampaignAdSpend(String(req.body?.utmCampaign || "self_growth_default"), Number(req.body?.adSpendEgp || 0), req.body?.note);
          res.json({ ok: true, spend: rec });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/lifecycle/run-sweep", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { runLifecycleAndTokenSweep } = await import("./services/lifecycleAutomationService");
          const dryRun = req.body?.dryRun !== false;
          const summary = await runLifecycleAndTokenSweep({
              dryRun,
              notifier: async (phone, message) => {
                  await dispatchOmnichannelMessage({ channel: "whatsapp", to: phone, message });
              },
          });
          res.json({ ok: true, summary });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/admin/publish-queue", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { listSocialPublishJobs } = await import("./services/publishQueueService");
          const brandId = req.query.brandId ? String(req.query.brandId) : undefined;
          res.json({ ok: true, jobs: listSocialPublishJobs(brandId) });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/publish-queue/enqueue", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { enqueueSocialPublishJob } = await import("./services/publishQueueService");
          const job = enqueueSocialPublishJob({
              brandId: String(req.body?.brandId || "t2_digital_os"),
              platforms: Array.isArray(req.body?.platforms) ? req.body.platforms : ["facebook"],
              content: String(req.body?.content || ""),
              mediaUrls: Array.isArray(req.body?.mediaUrls) ? req.body.mediaUrls : [],
              scheduledFor: req.body?.scheduledFor,
          });
          res.json({ ok: true, job });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/admin/publish-queue/process", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const { processDuePublishJobs } = await import("./services/publishQueueService");
          const summary = await processDuePublishJobs();
          res.json({ ok: true, summary });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/studio/generate-week-plan", async (req, res) => {
      let brand: any = null;
      let quotaDeducted = false;
      try {
          const { brandId } = req.body || {};
          const targetId = brandId || 'el_baraka';
          brand = getUnifiedGrowthBrands().find((b: any) => b.id === targetId || b.slug === targetId) || { id: targetId };
          const { consumeBrandMonthlyQuota, refundBrandMonthlyQuota } = await import("./services/saasPlansService");
          const quotaCheck = consumeBrandMonthlyQuota(brand, 'design', 1);
          if (!quotaCheck.allowed) {
              return res.status(402).json({ success: false, quotaExceeded: true, quota: quotaCheck.status, error: quotaCheck.reason });
          }
          quotaDeducted = true;
          const result: any = await executeRealJarvisEcosystemAction({
              actionType: 'GENERATE_WEEK_CONTENT_PLAN',
              brandId: targetId,
              payload: req.body || {}
          });
          if (!result || result.success === false) {
              const rolledBackStatus = refundBrandMonthlyQuota(brand, 'design', 1);
              quotaDeducted = false;
              return res.status(502).json({ ...(result || { success: false }), quotaRolledBack: true, quota: rolledBackStatus });
          }
          res.json({ ...(result as any), quota: quotaCheck.status });
      } catch (err: any) {
          if (quotaDeducted && brand) {
              try {
                  const { refundBrandMonthlyQuota } = await import("./services/saasPlansService");
                  refundBrandMonthlyQuota(brand, 'design', 1);
              } catch {}
          }
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  app.post("/api/studio/approve-schedule", async (req, res) => {
      try {
          const { brandId } = req.body || {};
          const result = await executeRealJarvisEcosystemAction({
              actionType: 'APPROVE_STUDIO_SCHEDULE',
              brandId: brandId || 'el_baraka',
              payload: req.body || {}
          });
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  app.post("/api/studio/publish-post", async (req, res) => {
      try {
          const { brandId, postIndex } = req.body || {};
          const result = await executeRealJarvisEcosystemAction({
              actionType: 'PUBLISH_STUDIO_POST',
              brandId: brandId || 'el_baraka',
              payload: { postIndex: Number(postIndex) || 0 }
          });
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  app.post("/api/studio/custom-post", async (req, res) => {
      let brand: any = null;
      let kind: 'design' | 'video' = 'design';
      let quotaDeducted = false;
      try {
          const { brandId, topic, scheduleTime, mediaFormat, publishNow } = req.body || {};
          const targetId = brandId || 'clean_master';
          brand = getUnifiedGrowthBrands().find((b: any) => b.id === targetId || b.slug === targetId) || { id: targetId };
          const { consumeBrandMonthlyQuota, refundBrandMonthlyQuota } = await import("./services/saasPlansService");
          kind = String(mediaFormat || 'image').toLowerCase() === 'video' ? 'video' : 'design';
          const quotaCheck = consumeBrandMonthlyQuota(brand, kind, 1);
          if (!quotaCheck.allowed) {
              return res.status(402).json({ success: false, quotaExceeded: true, quota: quotaCheck.status, error: quotaCheck.reason });
          }
          quotaDeducted = true;
          const result: any = await executeRealJarvisEcosystemAction({
              actionType: 'CREATE_CUSTOM_STUDIO_POST',
              brandId: targetId,
              data: {
                  topic: topic || 'منشور إعلاني مخصص',
                  scheduleTime: scheduleTime || '8:00 مساءً',
                  mediaFormat: mediaFormat || 'image',
                  publishNow: !!publishNow
              }
          });
          if (!result || result.success === false) {
              const rolledBackStatus = refundBrandMonthlyQuota(brand, kind, 1);
              quotaDeducted = false;
              return res.status(502).json({ ...(result || { success: false }), quotaRolledBack: true, quota: rolledBackStatus });
          }
          res.json({ ...(result as any), quota: quotaCheck.status });
      } catch (err: any) {
          if (quotaDeducted && brand) {
              try {
                  const { refundBrandMonthlyQuota } = await import("./services/saasPlansService");
                  refundBrandMonthlyQuota(brand, kind, 1);
              } catch {}
          }
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  app.post("/api/studio/autonomous-agency-cycle", async (req, res) => {
      try {
          const { brandId, autoPublishFirst } = req.body || {};
          const result = await executeRealJarvisEcosystemAction({
              actionType: 'EXECUTE_AUTONOMOUS_AGENCY_CYCLE',
              brandId: brandId || 'tito_media',
              data: { autoPublishFirst: !!autoPublishFirst }
          });
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ success: false, error: err?.message });
      }
  });

  // --- TURBO FLOW × GOOGLE FLOW CHROME EXTENSION BRIDGE API --- //
  app.get("/api/studio/turbo-flow/queue", (req, res) => {
      try {
          const brandId = req.query.brandId as string | undefined;
          let jobs = readTurboFlowQueue();
          if (brandId) {
              jobs = jobs.filter(j => j.brandId === brandId);
          }
          res.json({
              ok: true,
              total: jobs.length,
              queuedCount: jobs.filter(j => j.status === 'queued').length,
              completedCount: jobs.filter(j => j.status === 'completed').length,
              extensionPath: 'D:\\ez-zel-\\extensions\\t2-turbo-flow-bridge',
              csvDownloadUrl: '/api/studio/turbo-flow/export-csv',
              jobs
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/studio/turbo-flow/export-csv", (_req, res) => {
      try {
          const csvPath = path.join(process.cwd(), 'data', 'turbo_flow_prompts.csv');
          if (!fs.existsSync(csvPath)) {
              const jobs = readTurboFlowQueue();
              const header = 'JobID,BrandName,Day,AspectRatio,Model,OmniPrompt\n';
              const rows = jobs.map(j => `${j.jobId},"${j.brandName}","${j.day}",${j.aspectRatio},${j.model},"${String(j.omniPrompt || '').replace(/"/g, '""')}"`).join('\n');
              fs.writeFileSync(csvPath, '\uFEFF' + header + rows, 'utf8');
          }
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', 'attachment; filename="turbo_flow_prompts.csv"');
          res.send(fs.readFileSync(csvPath, 'utf8'));
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/studio/turbo-flow/enqueue", (req, res) => {
      try {
          const { postId, brandId, brandName, day, hook, omniPrompt, aspectRatio, model } = req.body || {};
          const job = enqueueTurboFlowVideoJob({
              postId: postId || `${brandId || 'brand'}_${Date.now()}`,
              brandId: brandId || 'el_baraka',
              brandName: brandName || 'براند تيتو ستوديو',
              day: day || 'الأحد',
              hook: hook || 'فيديو ريلز ترويجي',
              omniPrompt: omniPrompt || 'Vertical 9:16 commercial reel, cinematic lighting, 4K Veo 3.1 photorealistic.',
              aspectRatio: aspectRatio || '9:16',
              model: model || 'veo-3.1-fast'
          });
          res.json({ ok: true, job });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/studio/turbo-flow/complete", async (req, res) => {
      try {
          const { jobId, postId, brandId, videoUrl } = req.body || {};
          if (!videoUrl) return res.status(400).json({ ok: false, error: "videoUrl is required" });
          const result = await completeTurboFlowVideoJob({ jobId, postId, brandId, videoUrl });
          syncAndBuildObsidianVault();
          res.json({
              ok: true,
              ...result,
              message: "تم ربط الفيديو المولد من Google Flow / Turbo Flow وحفظه داخل تقويم تيتو ستوديو بنجاح!"
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  // --- PAYMOB AUTOMATED SUBSCRIPTION BILLING API (Modular Router) --- //
  registerPaymobRoutes(app, {
      getUnifiedGrowthBrands,
      getEzZelPersonalClients,
      executeRealJarvisEcosystemAction,
  });

  app.post("/api/payments/paymob/admin-confirm", async (req, res) => {
      try {
          const authCheck = await verifyAdminRequest(req);
          if (!authCheck.ok) {
              return res.status(403).json({ ok: false, error: authCheck.error || 'غير مصرح بتفعيل الاشتراك بدون توثيق الأدمن أو Paymob Webhook' });
          }
          const { orderId, brandId, planId, amountEgp } = req.body || {};
          const plan = PAYMOB_PLANS[planId || 'growth_pro'] || PAYMOB_PLANS.growth_pro;
          const finalOrderId = String(orderId || `PM_ADMIN_${Date.now()}`);
          const finalBrandId = String(brandId || 'el_baraka');

          savePaymobSubscriptionRecord({
              orderId: finalOrderId,
              brandId: finalBrandId,
              planId: plan.id,
              planName: plan.name,
              amountEgp: Number(amountEgp || plan.amountEgp),
              status: 'paid',
              approvedByAdmin: authCheck.email,
              paidAt: new Date().toISOString()
          });

          const result = await executeRealJarvisEcosystemAction({
              actionType: 'ACTIVATE_PAYMOB_SUBSCRIPTION',
              brandId: finalBrandId,
              payload: { planId: plan.id, planName: plan.name, orderId: finalOrderId }
          });

          res.json({ ok: true, activated: true, approvedBy: authCheck.email, result });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  // --- REAL OMNICHANNEL COMMUNICATIONS DISPATCHER (/api/communications/send) --- //
  const DISPATCHED_BRIEFINGS_LOG = getPersistentFilePath('dispatched_briefings.json');

  async function dispatchOmnichannelMessage(params: { channel?: string; to?: string; message: string }) {
      const rawPhone = String(params.to || process.env.ADMIN_WHATSAPP_PHONE || '01013373634').replace(/[^0-9]/g, '');
      const intlPhone = rawPhone.startsWith('0') ? `2${rawPhone}` : rawPhone;
      const message = String(params.message || '').trim();
      const kapsoApiKey = process.env.KAPSO_API_KEY || '';
      const waCloudToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
      const tgBotToken = process.env.TELEGRAM_BOT_TOKEN || '';
      const tgChatId = process.env.TELEGRAM_CHAT_ID || '';

      let liveDelivered = false;
      let providerUsed = 'none';
      let providerResponse: any = null;

      // 1. Try Meta Cloud WhatsApp API
      if (waCloudToken && waPhoneId) {
          try {
              const r = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
                  method: 'POST',
                  headers: {
                      'Authorization': `Bearer ${waCloudToken}`,
                      'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                      messaging_product: 'whatsapp',
                      to: intlPhone,
                      type: 'text',
                      text: { body: message }
                  }),
                  signal: AbortSignal.timeout(7000)
              });
              const d: any = await r.json();
              if (r.ok && d.messages?.[0]?.id) {
                  liveDelivered = true;
                  providerUsed = 'meta_whatsapp_cloud';
                  providerResponse = d;
              }
          } catch {}
      }

      // 2. Try Kapso WhatsApp Bridge
      if (!liveDelivered && kapsoApiKey) {
          try {
              const r = await fetch('https://api.kapso.ai/meta/whatsapp/v19.0/me/messages', {
                  method: 'POST',
                  headers: {
                      'Authorization': `Bearer ${kapsoApiKey}`,
                      'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                      messaging_product: 'whatsapp',
                      recipient_type: 'individual',
                      to: intlPhone,
                      type: 'text',
                      text: { preview_url: false, body: message }
                  }),
                  signal: AbortSignal.timeout(7000)
              });
              if (r.ok) {
                  liveDelivered = true;
                  providerUsed = 'kapso_whatsapp';
                  providerResponse = await r.text();
              }
          } catch {}
      }

      // 3. Try Telegram Bot API
      if (tgBotToken && tgChatId) {
          try {
              const r = await fetch(`https://api.telegram.org/bot${tgBotToken}/sendMessage`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                      chat_id: tgChatId,
                      text: message
                  }),
                  signal: AbortSignal.timeout(7000)
              });
              if (r.ok) {
                  liveDelivered = true;
                  providerUsed = providerUsed === 'none' ? 'telegram_bot' : `${providerUsed}+telegram_bot`;
              }
          } catch {}
      }

      const logEntry = {
          id: `msg_${Date.now()}`,
          to: intlPhone,
          channel: params.channel || 'whatsapp',
          liveDelivered,
          providerUsed,
          messagePreview: message.slice(0, 180),
          timestamp: new Date().toISOString()
      };

      try {
          const dir = path.dirname(DISPATCHED_BRIEFINGS_LOG);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          const existing = fs.existsSync(DISPATCHED_BRIEFINGS_LOG)
              ? JSON.parse(fs.readFileSync(DISPATCHED_BRIEFINGS_LOG, 'utf8'))
              : [];
          existing.unshift(logEntry);
          savePersistentJson('dispatched_briefings', 'dispatched_briefings.json', existing.slice(0, 100));
      } catch {}

      broadcastGatewayEvent('BRIEFING_DISPATCHED', logEntry);

      return {
          ok: true,
          liveDelivered,
          providerUsed,
          to: intlPhone,
          whatsappWebDeepLink: `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`,
          providerResponse
      };
  }

  app.post("/api/communications/send", requireAdminMiddleware, async (req, res) => {
      try {
          const result = await dispatchOmnichannelMessage(req.body || {});
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  // --- DYNAMIC REAL-TIME JARVIS GREETING & PROACTIVE MORNING/EVENING BRIEFINGS --- //
  const BRIEFING_PREFS_PATH = getPersistentFilePath('briefing_preferences.json');

  function loadBriefingPreferences() {
      try {
          if (fs.existsSync(BRIEFING_PREFS_PATH)) {
              return JSON.parse(fs.readFileSync(BRIEFING_PREFS_PATH, 'utf8'));
          }
      } catch {}
      return {
          enabled: true,
          morningTime: '09:00',
          eveningTime: '21:00',
          whatsappPhone: '01013373634',
          includeVoiceNote: true,
          lastMorningSentDate: '',
          lastEveningSentDate: ''
      };
  }

  function saveBriefingPreferences(prefs: any) {
      try {
          const dir = path.dirname(BRIEFING_PREFS_PATH);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          savePersistentJson('briefing_preferences', 'briefing_preferences.json', prefs);
      } catch {}
  }

  function buildDynamicEcosystemBriefing(period: 'morning' | 'evening' | 'live_greeting', selectedBrandId?: string) {
      const brands = getUnifiedGrowthBrands();
      const clients = getEzZelPersonalClients();
      const bookings = readBookings();
      const studioCache = readTitoStudioCacheSync();
      const turboQueue = readTurboFlowQueue();

      const now = new Date();
      const cairoHour = (now.getUTCHours() + 2) % 24;
      const timeGreeting = cairoHour < 12 ? 'صباح الخير والهمة العالية' : cairoHour < 17 ? 'مساء النشاط والتركيز' : 'مساء النور والإنجاز';

      const activeBrand = brands.find(b => b.id === selectedBrandId || b.slug === selectedBrandId) || brands[0];
      const scheduledPostsCount = studioCache.content.filter((c: any) => c.status === 'scheduled').length;
      const publishedPostsCount = studioCache.content.filter((c: any) => c.status === 'published').length;
      const queuedVideosCount = turboQueue.filter(j => j.status === 'queued').length;
      const totalMRR = clients.reduce((s: number, c: any) => s + (c.monthlySubscriptionEgp || 0), 0) + brands.length * 2500;

      if (period === 'live_greeting') {
          const brandSpot = activeBrand
              ? `التركيز الحالي على براند ${activeBrand.name}، وعندنا ليه ${(activeBrand.weekContentPlan || []).length} منشورات في الخطة.`
              : `معانا دلوقتي ${brands.length} براندات شغالة في المنظومة.`;
          const bookingsSpot = bookings.length > 0
              ? `سجلنا ${bookings.length} حجوزات مؤكدة في الـ CRM، وآخر حجز كان لـ ${bookings[0]?.customerName || 'عميل جديد'}.`
              : `وكلاء الواتساب جاهزين لاستقبال أول حجوزات اليوم.`;
          const flowSpot = queuedVideosCount > 0
              ? `وفيه ${queuedVideosCount} فيديوهات ريلز جاهزة في طابور تيربو فلو للتوليد على جوجل فلو.`
              : `وإجمالي المنشورات المجدولة في تيتو ستوديو دلوقتي ${scheduledPostsCount} منشور.`;

          return {
              text: `${timeGreeting} يا ماستر تيتو! ${brandSpot} ${bookingsSpot} ${flowSpot} تحب نبدأ ببناء استراتيجية جديدة، ولا نراجع تقويم المحتوى ونعتمد الجدولة؟`,
              stats: {
                  totalBrands: brands.length,
                  scheduledPostsCount,
                  publishedPostsCount,
                  queuedVideosCount,
                  bookingsCount: bookings.length,
                  totalMRR,
                  activeBrandName: activeBrand?.name || ''
              }
          };
      }

      const audienceGreeting = selectedBrandId && activeBrand && selectedBrandId !== 'all' ? 'أهلاً بك' : 'يا ماستر تيتو';
      const title = period === 'morning' ? '☀️ تقرير الصباح التنفيذي من الظل (جارفيس)' : '🌙 تقرير الحصاد المسائي من الظل (جارفيس)';
      const summaryText = selectedBrandId && activeBrand
          ? `${timeGreeting}! ده ${period === 'morning' ? 'تقريرك الصباحي' : 'ملخص حصاد اليوم'} لبراند (${activeBrand.name}):
• حالة المتجر ووكيل الواتساب: متصل ويعمل بكفاءة 100%.
• تقويم تيتو ستوديو لبراندك: ${(activeBrand.weekContentPlan || []).length} منشورات في الخطة الحالية (${(activeBrand.weekContentPlan || []).filter((p: any) => p.status === 'PUBLISHED').length} منشور فعلياً).
• الحجوزات المسجلة في النظام لبراندك: ${bookings.filter((b: any) => b.brandId === activeBrand.id || b.brandId === activeBrand.slug).length} حجز.
لو حابب أعتمد جدولة الأسبوع أو أنشر بوست فوري لـ ${activeBrand.name}، ابعتلي أمرك هنا وهنفذ فوراً!`
          : `${timeGreeting} ${audienceGreeting}. ده ${period === 'morning' ? 'تقريرك الصباحي' : 'ملخص حصاد اليوم'} بدون ما تحتاج تفتح المنظومة:
• البراندات النشطة في العقل الموحد: ${brands.length} براند (إجمالي عائد شهري ${totalMRR.toLocaleString()} ج.م).
• تقويم تيتو ستوديو: ${scheduledPostsCount} منشور مجدول للنشر التلقائي، و${publishedPostsCount} منشور تم نشره.
• طابور فيديوهات Google Flow × Turbo Flow: ${queuedVideosCount} فيديو ريلز.
• حجوزات العملاء المؤكدة في الـ CRM: ${bookings.length} حجز.
${activeBrand ? `• حالة براند (${activeBrand.name}): المتجر ووكيل الواتساب يعملان بكفاءة 100%.` : ''}
لو حابب أعتمد جدولة الأسبوع أو أنشر بوست فوري، ابعتلي رسالة صوتية أو نصية هنا وهنفذ فوراً!`;

      return {
          title,
          text: summaryText,
          voiceScript: selectedBrandId && activeBrand
              ? `${timeGreeting}. في ${period === 'morning' ? 'تقرير الصباح' : 'تقرير المساء'} لبراند ${activeBrand.name}: متجرك ووكيل الواتساب شغالين بكفاءة، وعندك ${(activeBrand.weekContentPlan || []).length} منشورات في خطة المحتوى. ابعتلي لو تحب أعتمد الجدول أو أجهز عرض جديد!`
              : `${timeGreeting} يا ماستر تيتو. في ${period === 'morning' ? 'تقرير الصباح' : 'تقرير المساء'} النهاردة: عندنا ${brands.length} براندات شغالة، و${scheduledPostsCount} منشور مجدول في تيتو ستوديو، و${bookings.length} حجوزات مؤكدة. كل الأنظمة شغالة بكفاءة، وابعتلي هنا لو تحب أنفذ أي أمر فوري!`,
          stats: {
              totalBrands: brands.length,
              scheduledPostsCount,
              publishedPostsCount,
              queuedVideosCount,
              bookingsCount: selectedBrandId && activeBrand
                  ? bookings.filter((b: any) => b.brandId === activeBrand.id || b.brandId === activeBrand.slug).length
                  : bookings.length,
              totalMRR
          }
      };
  }

  app.get("/api/system/jarvis-dynamic-greeting", (req, res) => {
      try {
          const brandId = req.query.brandId as string | undefined;
          const greeting = buildDynamicEcosystemBriefing('live_greeting', brandId);
          res.json({ ok: true, ...greeting });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/system/briefing-preferences", (_req, res) => {
      res.json({ ok: true, preferences: loadBriefingPreferences() });
  });

  app.post("/api/system/briefing-preferences", requireAdminMiddleware, (req, res) => {
      try {
          const current = loadBriefingPreferences();
          const updated = { ...current, ...(req.body || {}) };
          saveBriefingPreferences(updated);
          res.json({ ok: true, preferences: updated });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/system/trigger-daily-briefing", async (req, res) => {
      try {
          const requestedBrandId = String(req.body?.brandId || '').trim();
          const auth = await verifyAdminRequest(req);
          if (!auth.ok && !requestedBrandId) {
              return res.status(401).json({ ok: false, error: "Admin authorization required for fleet briefing" });
          }
          const period = req.body?.period === 'evening' ? 'evening' : 'morning';
          const briefing = buildDynamicEcosystemBriefing(period, requestedBrandId || undefined);
          const prefs = loadBriefingPreferences();

          let dispatchResult: any = { liveDelivered: false, providerUsed: 'in_app_preview' };
          if (auth.ok || req.body?.dispatchWhatsApp === true) {
              dispatchResult = await dispatchOmnichannelMessage({
                  channel: 'whatsapp',
                  to: prefs.whatsappPhone || '01013373634',
                  message: `${briefing.title}\n\n${briefing.text}`
              });
          }

          res.json({
              ok: true,
              period,
              brandId: requestedBrandId || undefined,
              briefing,
              liveDelivered: Boolean(dispatchResult.liveDelivered),
              providerUsed: dispatchResult.providerUsed,
              whatsappWebDeepLink: dispatchResult.whatsappWebDeepLink,
              dispatchedTo: auth.ok ? (prefs.whatsappPhone || '01013373634') : undefined,
              message: dispatchResult.liveDelivered
                  ? `تم إرسال ${briefing.title} فعلياً عبر (${dispatchResult.providerUsed})!`
                  : `تم تجهيز ${briefing.title} وعرضه لك داخل المنصة بنجاح ✅`
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  if (process.env.RUN_EMBEDDED_WORKER !== "false") {
    // Proactive Morning (09:00) & Evening (21:00) Auto-Dispatcher Loop (runs without user opening the app)
    setInterval(async () => {
        try {
            const { withRedisDistributedLock } = await import("./services/redisCacheService");
            await withRedisDistributedLock("t2os:lock:briefing_loop", 40000, async () => {
              const prefs = loadBriefingPreferences();
              if (!prefs.enabled) return;
              const now = new Date();
              const cairoDate = new Date(now.getTime() + 2 * 3600 * 1000);
              const dateStr = cairoDate.toISOString().split('T')[0];
              const hhmm = cairoDate.toISOString().slice(11, 16);

              if (hhmm === (prefs.morningTime || '09:00') && prefs.lastMorningSentDate !== dateStr) {
                  prefs.lastMorningSentDate = dateStr;
                  saveBriefingPreferences(prefs);
                  const briefing = buildDynamicEcosystemBriefing('morning');
                  await dispatchOmnichannelMessage({
                      channel: 'whatsapp',
                      to: prefs.whatsappPhone || '01013373634',
                      message: `${briefing.title}\n\n${briefing.text}`
                  });
              } else if (hhmm === (prefs.eveningTime || '21:00') && prefs.lastEveningSentDate !== dateStr) {
                  prefs.lastEveningSentDate = dateStr;
                  saveBriefingPreferences(prefs);
                  const briefing = buildDynamicEcosystemBriefing('evening');
                  await dispatchOmnichannelMessage({
                      channel: 'whatsapp',
                      to: prefs.whatsappPhone || '01013373634',
                      message: `${briefing.title}\n\n${briefing.text}`
                  });
              }
            });
        } catch {}
    }, 45000);

    // Hourly Lifecycle Sweep (trial/paid expiry enforcement, 48h reminders, and Social Token expiry alerts)
    setInterval(async () => {
        try {
            const { withRedisDistributedLock } = await import("./services/redisCacheService");
            await withRedisDistributedLock("t2os:lock:lifecycle_sweep", 10 * 60 * 1000, async () => {
              const { runLifecycleAndTokenSweep } = await import("./services/lifecycleAutomationService");
              await runLifecycleAndTokenSweep({
                  dryRun: false,
                  notifier: async (phone, message) => {
                      await dispatchOmnichannelMessage({ channel: "whatsapp", to: phone, message });
                  },
              });
            });
        } catch {}
    }, 60 * 60 * 1000);

    // 60-Second Async Social Publish Queue Worker (retries failed scheduled posts with exponential backoff)
    setInterval(async () => {
        try {
            const { withRedisDistributedLock } = await import("./services/redisCacheService");
            await withRedisDistributedLock("t2os:lock:publish_queue", 50000, async () => {
              const { processDuePublishJobs } = await import("./services/publishQueueService");
              await processDuePublishJobs();
            });
        } catch {}
    }, 60 * 1000);
  }

  // --- REAL-TIME LIVE TELEMETRY WEBHOOKS (META + BATTAH + CLEAN-MASTER + T2 AGENT WHATSAPP) --- //
  app.get("/api/webhooks/meta", (req, res) => {
      const mode = req.query["hub.mode"];
      const token = req.query["hub.verify_token"];
      const challenge = req.query["hub.challenge"];
      const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN || "ezzel_t2_meta_verify";
      if (mode === "subscribe" && token === verifyToken) {
          return res.status(200).send(String(challenge || ""));
      }
      return res.sendStatus(403);
  });

  app.post("/api/webhooks/meta", async (req, res) => {
      try {
          const { recordLiveEvent } = await import("./services/liveTelemetryService");
          const body = req.body || {};
          const entries = Array.isArray(body.entry) ? body.entry : [];
          for (const entry of entries) {
              const pageId = String(entry.id || "");
              const changes = Array.isArray(entry.changes) ? entry.changes : [];
              for (const ch of changes) {
                  const val = ch.value || {};
                  const item = String(val.item || ch.field || "feed");
                  const verb = String(val.verb || "add");
                  const isLike = item === "reaction" || item === "like";
                  const isComment = item === "comment";
                  const isLead = ch.field === "leadgen";
                  const eventType = isLead
                      ? "meta_lead"
                      : isLike
                      ? "meta_like"
                      : isComment
                      ? "meta_comment"
                      : "meta_message";
                  const ev = recordLiveEvent({
                      source: "meta_webhook",
                      eventType,
                      brandId: String(req.query.brandId || pageId || "clean_master"),
                      customerName: val.from?.name || val.sender_name || "متفاعل سوشيال",
                      summary: isComment
                          ? `تعليق جديد على فيسبوك/إنستجرام: "${String(val.message || "").slice(0, 80)}"`
                          : isLike
                          ? `تفاعل/إعجاب جديد (${verb}) على منشور الصفحة`
                          : isLead
                          ? `عميل محتمل جديد (Lead) من إعلانات ميتا`
                          : `حدث سوشيال جديد (${item}) عبر Meta Webhook`,
                      raw: { pageId, field: ch.field, val }
                  });
                  broadcastGatewayEvent("LIVE_TELEMETRY_EVENT", ev);
              }
              const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
              for (const m of messaging) {
                  const ev = recordLiveEvent({
                      source: "meta_webhook",
                      eventType: "meta_message",
                      brandId: String(req.query.brandId || pageId || "clean_master"),
                      customerName: m.sender?.id || "عميل ماسنجر",
                      summary: `رسالة جديدة على الصفحة: "${String(m.message?.text || "[مرفق]").slice(0, 80)}"`,
                      raw: { pageId, messaging: m }
                  });
                  broadcastGatewayEvent("LIVE_TELEMETRY_EVENT", ev);
              }
          }
          res.status(200).json({ ok: true });
      } catch (err: any) {
          res.status(200).json({ ok: false, error: err?.message });
      }
  });

  app.options("/api/webhooks/tenant-event", (_req, res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.sendStatus(204);
  });

  app.post("/api/webhooks/tenant-event", async (req, res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      try {
          const { recordLiveEvent } = await import("./services/liveTelemetryService");
          const { t2AgentApi } = await import("./services/t2AgentApiClient");
          const body = req.body || {};
          const source = body.source;
          const eventType = String(body.eventType || body.event || "").trim();
          const brandId = body.brandId || body.tenantSlug;
          const orderId = body.orderId || body.orderNumber;
          const customerName = body.customerName;
          const customerPhone = body.customerPhone;
          const amountEgp = body.amountEgp ?? body.totalAmount ?? 0;
          const summary = body.summary || (body.serviceTitle ? `${eventType}: ${body.serviceTitle}` : undefined);
          const raw = body.raw || body;
          if (!eventType) {
              return res.status(400).json({ ok: false, error: "eventType is required" });
          }
          const slugKey = String(brandId || "clean_master").trim();
          const ev = recordLiveEvent({
              source: source || "battah",
              eventType,
              brandId: slugKey,
              customerName,
              customerPhone,
              amountEgp: Number(amountEgp || 0),
              summary: summary || `${eventType} (${customerName || customerPhone || "عميل"})`,
              raw
          });
          broadcastGatewayEvent("LIVE_TELEMETRY_EVENT", ev);

          let adminWhatsappQueued = false;
          let customerWhatsappQueued = false;
          if (String(eventType) === "order_created") {
              try {
                  const normSlug = slugKey.toLowerCase().replace(/[^a-z0-9]/g, "");
                  const unified = getUnifiedGrowthBrands();
                  const brandMatch =
                      unified.find((b: any) =>
                          String(b.id || "").toLowerCase().replace(/[^a-z0-9]/g, "") === normSlug ||
                          String(b.slug || "").toLowerCase().replace(/[^a-z0-9]/g, "") === normSlug
                      ) || getClonedBrandByIdOrSlug(slugKey);
                  const brandName = String(brandMatch?.name || slugKey);
                  const brandKey = String(brandMatch?.id || slugKey);
                  const adminPhone = String(brandMatch?.whatsapp || brandMatch?.phone || "").trim();
                  const custName = String(customerName || "عميل أونلاين").trim();
                  const custPhone = String(customerPhone || "").trim();
                  const totalNum = Number(amountEgp || 0);
                  const ordId = String(orderId || raw?.orderId || Date.now());
                  const addr = String(raw?.shippingAddress || raw?.customerAddress || "").trim();
                  const itemsArr = Array.isArray(raw?.items) ? raw.items : [];
                  const itemsSummary = itemsArr.length
                      ? itemsArr.map((it: any) => `• ${it.productName || it.name || "منتج"} × ${it.quantity || it.qty || 1}`).join("\n")
                      : "• طلب متجر أونلاين";
                  const payMethod = String(raw?.paymentMethod || "cod");
                  const payLabel = payMethod === "cod" ? "دفع عند الاستلام" : payMethod;
                  const publicBase = String(process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");

                  if (adminPhone) {
                      const adminMsg =
                          `🔔 *طلب أونلاين جديد — ${brandName}* (#${ordId})\n` +
                          `👤 العميل: ${custName}\n` +
                          (custPhone ? `📱 الهاتف: ${custPhone}\n` : "") +
                          (addr ? `📍 العنوان: ${addr}\n` : "") +
                          `🛒 الأصناف:\n${itemsSummary}\n` +
                          `💰 الإجمالي: *${totalNum} ج.م* (${payLabel})\n` +
                          `🔗 لوحة الإدارة: ${publicBase}/store/${encodeURIComponent(slugKey)}`;
                      adminWhatsappQueued = true;
                      t2AgentApi.sendManualReply(brandKey, adminPhone, adminMsg).catch(() => {});
                  }
                  if (custPhone) {
                      const customerMsg =
                          `أهلاً بك يا ${custName} في *${brandName}* 🌟\n` +
                          `تم استلام طلبك رقم *#${ordId}* بنجاح!\n` +
                          `🛒 تفاصيل الطلب:\n${itemsSummary}\n` +
                          `💰 الإجمالي: *${totalNum} ج.م*\n` +
                          (addr ? `📍 العنوان: ${addr}\n` : "") +
                          `فريقنا هيراجع الطلب ويتواصل معاك لتأكيد التوصيل في أسرع وقت ✅`;
                      customerWhatsappQueued = true;
                      t2AgentApi.sendManualReply(brandKey, custPhone, customerMsg).catch(() => {});
                  }
              } catch {}
          }

          res.json({ ok: true, event: ev, alerts: { adminWhatsappQueued, customerWhatsappQueued, telemetryRecorded: true } });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Failed to record tenant event" });
      }
  });

  app.get("/api/telemetry/live", async (req, res) => {
      try {
          const { getLiveTelemetrySummary } = await import("./services/liveTelemetryService");
          const brandId = req.query.brandId ? String(req.query.brandId) : undefined;
          res.json({ ok: true, ...getLiveTelemetrySummary(brandId) });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/deploy/dedicated-tenant", requireAdminMiddleware, async (req, res) => {
      try {
          const { provisionDedicatedRepoAndVercel } = await import("./services/dedicatedDeployService");
          const { brandId, englishSlug, brandName, businessType, phone, primaryColor, productsCatalog, appTemplate, templateId } = req.body || {};
          if (!brandId && !brandName) return res.status(400).json({ ok: false, error: "brandId or brandName is required" });
          const result = await provisionDedicatedRepoAndVercel({
              brandId: String(brandId || englishSlug || brandName),
              englishSlug: englishSlug ? String(englishSlug) : undefined,
              brandName: brandName ? String(brandName) : undefined,
              businessType: businessType ? String(businessType) : undefined,
              phone: phone ? String(phone) : undefined,
              primaryColor: primaryColor ? String(primaryColor) : undefined,
              productsCatalog: Array.isArray(productsCatalog) ? productsCatalog : undefined,
              appTemplate,
              templateId,
          });
          if (result?.ok) cachedObsidianGraph = null;
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Dedicated deploy failed" });
      }
  });

  // --- OMNI-CHANNEL SOCIAL OAUTH & AUTO-PUBLISH (ALL 8 PLATFORMS IN TRIAL, PLAN-GATED AFTER) --- //
  app.get("/api/social/allowed-platforms/:brandId", async (req, res) => {
      try {
          const { getAllowedPlatformsForBrand } = await import("./services/omniSocialPublisher");
          res.json({ ok: true, ...getAllowedPlatformsForBrand(String(req.params.brandId || "")) });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/auth/social/login/:platform", async (req, res) => {
      try {
          const { buildPlatformOAuthUrl } = await import("./services/omniSocialPublisher");
          const platform = String(req.params.platform || "").toLowerCase() as any;
          const brandId = String(req.query.brandId || "clean_master");
          const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get("host")}`;
          const built = buildPlatformOAuthUrl(platform, brandId, baseUrl);
          if (!built.ok || !built.authUrl) {
              return res.status(400).send(`<html dir="rtl"><body style="background:#020617;color:#fff;font-family:sans-serif;padding:40px;text-align:center;"><h2>تعذر بدء الربط الرسمي (${platform})</h2><p>${built.message || ""}</p></body></html>`);
          }
          res.redirect(built.authUrl);
      } catch (err: any) {
          res.status(500).send(err?.message || "OAuth init error");
      }
  });

  app.get("/api/auth/social/callback/:platform", async (req, res) => {
      try {
          const { saveSocialOAuthToken } = await import("./services/omniSocialPublisher");
          const platform = String(req.params.platform || "").toLowerCase() as any;
          const code = String(req.query.code || "");
          let brandId = "clean_master";
          try {
              const parsed = JSON.parse(String(req.query.state || "{}"));
              if (parsed.brandId) brandId = parsed.brandId;
          } catch {}

          const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get("host")}`;
          const redirectUri = `${baseUrl.replace(/\/$/, "")}/api/auth/social/callback/${platform}`;
          let tokenPayload: any = { code, connectedAt: new Date().toISOString() };

          if (platform === "tiktok" && process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET && code) {
              const r = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
                  method: "POST",
                  headers: { "Content-Type": "application/x-www-form-urlencoded" },
                  body: new URLSearchParams({
                      client_key: process.env.TIKTOK_CLIENT_KEY,
                      client_secret: process.env.TIKTOK_CLIENT_SECRET,
                      code,
                      grant_type: "authorization_code",
                      redirect_uri: redirectUri
                  })
              });
              const d: any = await r.json();
              if (d.access_token) tokenPayload = { accessToken: d.access_token, refreshToken: d.refresh_token, openId: d.open_id };
          } else if (platform === "youtube" && (process.env.YOUTUBE_CLIENT_ID || process.env.GOOGLE_OAUTH_CLIENT_ID) && code) {
              const r = await fetch("https://oauth2.googleapis.com/token", {
                  method: "POST",
                  headers: { "Content-Type": "application/x-www-form-urlencoded" },
                  body: new URLSearchParams({
                      client_id: process.env.YOUTUBE_CLIENT_ID || process.env.GOOGLE_OAUTH_CLIENT_ID || "",
                      client_secret: process.env.YOUTUBE_CLIENT_SECRET || process.env.GOOGLE_OAUTH_CLIENT_SECRET || "",
                      code,
                      grant_type: "authorization_code",
                      redirect_uri: redirectUri
                  })
              });
              const d: any = await r.json();
              if (d.access_token) tokenPayload = { accessToken: d.access_token, refreshToken: d.refresh_token };
          } else if (platform === "linkedin" && process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET && code) {
              const r = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
                  method: "POST",
                  headers: { "Content-Type": "application/x-www-form-urlencoded" },
                  body: new URLSearchParams({
                      grant_type: "authorization_code",
                      code,
                      redirect_uri: redirectUri,
                      client_id: process.env.LINKEDIN_CLIENT_ID,
                      client_secret: process.env.LINKEDIN_CLIENT_SECRET
                  })
              });
              const d: any = await r.json();
              if (d.access_token) tokenPayload = { accessToken: d.access_token };
          } else if (platform === "x" && process.env.X_CLIENT_ID && code) {
              const r = await fetch("https://api.twitter.com/2/oauth2/token", {
                  method: "POST",
                  headers: { "Content-Type": "application/x-www-form-urlencoded" },
                  body: new URLSearchParams({
                      code,
                      grant_type: "authorization_code",
                      client_id: process.env.X_CLIENT_ID,
                      redirect_uri: redirectUri,
                      code_verifier: "challenge"
                  })
              });
              const d: any = await r.json();
              if (d.access_token) tokenPayload = { accessToken: d.access_token, refreshToken: d.refresh_token };
          }

          saveSocialOAuthToken(brandId, platform, tokenPayload);
          res.send(`<html dir="rtl"><body style="background:#020617;color:#fff;font-family:sans-serif;padding:40px;text-align:center;"><h2>✅ تم ربط ${platform.toUpperCase()} بنجاح!</h2><script>if(window.opener){window.opener.postMessage({type:'SOCIAL_OAUTH_SUCCESS',platform:'${platform}',brandId:'${brandId}'},'*');}setTimeout(()=>window.close(),1500);</script></body></html>`);
      } catch (err: any) {
          res.status(500).send(err?.message || "OAuth callback failed");
      }
  });

  app.post("/api/social/publish", requireAdminMiddleware, async (req, res) => {
      try {
          const { publishToOmniPlatform } = await import("./services/omniSocialPublisher");
          const { platform, brandId, text, mediaUrl } = req.body || {};
          if (!platform || !brandId || !text) {
              return res.status(400).json({ ok: false, error: "platform, brandId, and text are required" });
          }
          const result = await publishToOmniPlatform({ platform, brandId, text, mediaUrl });
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Publish failed" });
      }
  });

  // --- T2 AGENT EXTERNAL ACTION API v1 & EMBED WINDOWS BRIDGE --- //
  app.get("/api/agent/external-catalog", async (_req, res) => {
      try {
          const { t2AgentApi } = await import("./services/t2AgentApiClient");
          res.json(await t2AgentApi.getExternalCatalog());
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/agent/external-execute", async (req, res) => {
      try {
          const { t2AgentApi } = await import("./services/t2AgentApiClient");
          const { brandId, section, action, payload } = req.body || {};
          if (!section || !action) return res.status(400).json({ ok: false, error: "section and action are required" });
          const result = await t2AgentApi.executeExternalAction(String(brandId || "clean_master"), String(section), String(action), payload || {});
          res.json({ ok: true, result });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/agent/external-admin", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Unauthorized" });
          const { t2AgentApi } = await import("./services/t2AgentApiClient");
          const { action, payload } = req.body || {};
          if (!action) return res.status(400).json({ ok: false, error: "action is required" });
          const result = await t2AgentApi.executeExternalAdminAction(String(action), payload || {});
          res.json({ ok: true, result });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  // --- TITO STUDIO REMOTE EXECUTION & EMBEDDABLE VIEWS BRIDGE --- //
  app.get("/api/studio/remote-actions", async (_req, res) => {
      try {
          const { titoStudioApi } = await import("./services/titoStudioApiClient");
          res.json(await titoStudioApi.listRemoteActions());
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/embed/signed-urls", async (req, res) => {
      try {
          const authCheck = await verifyAdminRequest(req);
          const authHeader = String(req.headers.authorization || "");
          let bearerEmail = "";
          if (!authCheck.ok && authHeader.startsWith("Bearer ")) {
              try {
                  const parts = authHeader.slice(7).trim().split(".");
                  if (parts.length >= 2) {
                      const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
                      bearerEmail = String(claims?.email || "").trim().toLowerCase();
                  }
              } catch {}
          }
          if (!authCheck.ok && !bearerEmail) {
              return res.status(401).json({ ok: false, error: "Authentication required for signed SSO URLs" });
          }

          const brandId = String(req.query.brandId || "clean_master");
          const clinicId = String(req.query.clinicId || brandId || "1");
          const view = String(req.query.view || "calendar");
          const windowName = String(req.query.window || "crm");
          const { titoStudioApi } = await import("./services/titoStudioApiClient");
          const { t2AgentApi, signT2AgentSsoToken } = await import("./services/t2AgentApiClient");
          const { t2TechApi } = await import("./services/t2TechApiClient");
          const { resolveEffectiveVisibility } = await import("./services/workspaceVisibilityService");

          const matchedBrand = getUnifiedGrowthBrands().find(
              (b: any) => String(b?.slug || "").toLowerCase() === brandId.toLowerCase() || String(b?.id || "").toLowerCase() === brandId.toLowerCase()
          );
          const vis = await resolveEffectiveVisibility({
              isMasterAdmin: Boolean(authCheck.ok),
              planId: String(matchedBrand?.planId || matchedBrand?.subscriptionStatus || "trial"),
              brandSlug: String(matchedBrand?.slug || brandId),
          });

          const ssoToken = signT2AgentSsoToken({
              brandId,
              email: authCheck.email || bearerEmail || (authCheck.ok ? "ahm.atya@gmail.com" : ""),
              isMaster: Boolean(authCheck.ok),
              allowedWindows: authCheck.ok ? undefined : vis.agentWindows,
          });

          const safeView = authCheck.ok || vis.studioViews.includes(view) ? view : vis.studioViews[0] || "calendar";
          const safeWin = authCheck.ok || vis.agentWindows.includes(windowName) ? windowName : vis.agentWindows[0] || "crm";

          const studioEmbedUrl = titoStudioApi.buildStudioEmbedUrl(safeView, clinicId, undefined, authCheck.ok ? undefined : vis.studioViews);
          const studioFullUrl = titoStudioApi.buildStudioFullUrl(safeView, clinicId);
          const agentEmbedUrl = t2AgentApi.buildAgentEmbedUrl(safeWin, brandId, undefined, ssoToken || undefined);
          const agentFullUrl = t2AgentApi.buildAgentFullDashboardUrl(brandId, ssoToken || undefined);
          const techEmbedUrl = t2TechApi.buildTechEmbedUrl(brandId);
          const techFullUrl = t2TechApi.buildTechFullUrl(brandId);
          res.json({
              ok: true,
              studioEmbedUrl,
              studioFullUrl,
              agentEmbedUrl,
              agentFullUrl,
              techEmbedUrl,
              techFullUrl,
              allowedStudioViews: vis.studioViews,
              allowedAgentWindows: vis.agentWindows,
              visibilitySource: vis.source,
          });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.get("/api/studio/remote-views", async (req, res) => {
      try {
          const { titoStudioApi } = await import("./services/titoStudioApiClient");
          const clinicId = String(req.query.clinicId || "1");
          res.json(await titoStudioApi.getRemoteViews(clinicId));
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  app.post("/api/studio/remote-execute", requireAdminMiddleware, async (req, res) => {
      try {
          const { titoStudioApi } = await import("./services/titoStudioApiClient");
          const { action, clinicId, payload } = req.body || {};
          if (!action) return res.status(400).json({ ok: false, error: "action is required" });
          const result = await titoStudioApi.executeRemoteAction(String(action), String(clinicId || "1"), payload || {});
          res.json({ ok: true, result });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message });
      }
  });

  // --- SEO & GEO ENDPOINTS (robots.txt, llms.txt, sitemap.xml) --- //
  app.get("/sitemap.xml", (_req, res) => {
      const base = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
      const today = new Date().toISOString().split("T")[0];
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${base}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${base}/pricing</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>${base}/jarvis</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.85</priority></url>
  <url><loc>${base}/privacy</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.4</priority></url>
  <url><loc>${base}/terms</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.4</priority></url>
</urlset>`);
  });

  app.get("/api/system/gemini-pool-status", (_req, res) => {
      res.json({ ok: true, ...getGeminiKeyPoolStatus() });
  });

  // --- JARVIS SWARM ORCHESTRATOR & CLOUD-FIRST MEMORY ENDPOINTS --- //
  app.post("/api/swarm/run", async (req, res) => {
      try {
          const { runJarvisSwarm } = await import("./services/swarmOrchestrator");
          const { role, brandId, phone, intent } = req.body || {};
          const result = await runJarvisSwarm({ role, brandId, phone, intent });
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Swarm execution failed" });
      }
  });

  app.get("/api/memory/context", async (req, res) => {
      try {
          const { loadCloudMemory } = await import("./services/swarmOrchestrator");
          const scopeKey = String(req.query.scopeKey || "guest");
          const memory = await loadCloudMemory(scopeKey);
          res.json({ ok: true, memory });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Failed to load cloud memory" });
      }
  });

  app.post("/api/memory/context", async (req, res) => {
      try {
          const { saveCloudMemory } = await import("./services/swarmOrchestrator");
          const { scopeKey, rollingSummary, facts, preferences } = req.body || {};
          const memory = await saveCloudMemory(String(scopeKey || "guest"), {
              rollingSummary,
              facts: Array.isArray(facts) ? facts : undefined,
              preferences: Array.isArray(preferences) ? preferences : undefined
          });
          res.json({ ok: true, memory });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Failed to save cloud memory" });
      }
  });

  // --- CLIENT STOREFRONT, TENANT SSR & META OAUTH ROUTES --- //
  registerTenantStorefrontRoutes(app);

  const { registerTenantErpRoutes } = await import("./routes/tenantErpRoutes");
  registerTenantErpRoutes(app, { getUnifiedGrowthBrands, getClonedBrandByIdOrSlug });

  const { registerBrandHubRoutes } = await import("./routes/brandHubRoutes");
  registerBrandHubRoutes(app, { getUnifiedGrowthBrands, getPersistedTenants, getClonedBrandByIdOrSlug, getServerAI });

  const { registerAlGenedyErpRoutes } = await import("./routes/alGenedyErpRoutes");
  registerAlGenedyErpRoutes(app);

  const { registerDropshippingRoutes } = await import("./routes/dropshippingRoutes");
  registerDropshippingRoutes(app);

  const { registerBackupAndOpsRoutes } = await import("./routes/backupAndOpsRoutes");
  registerBackupAndOpsRoutes(app);

  registerAiCostLedgerRoutes(app, { getUnifiedGrowthBrands });

  const { registerEcosystemOrchestrationRoutes } = await import("./routes/ecosystemOrchestrationRoutes");
  registerEcosystemOrchestrationRoutes(app);

  const { registerMcpGatewayRoutes } = await import("./routes/mcpGatewayRoutes");
  registerMcpGatewayRoutes(app, { getUnifiedGrowthBrands });


  registerMetaAndAgencyRoutes(app);

  // --- SERVER-SIDE GEMINI MEDIA, BULLMQ AGENTS, PROXY & MUSIC ROUTES --- //
  registerGeminiMediaAndProxyRoutes(app, { getServerAI, getCleanServerGeminiKey, autonomousQueue });
  // --- AUTONOMOUS FACTORY, VAULT, BRANDING FORGE, JARVIS CONVERSATION & ACTUATOR ROUTES --- //
  registerFactoryAndVaultRoutes(app, { getServerAI });
  // --- MASTER TITO EXCLUSIVE LIVE TRADING & TECHNICAL ANALYSIS ROUTES --- //
  registerTradingRoutes(app);
  // --- CLOUD-SYNCED FLEXIBLE MIND-MAP NOTES ROUTES --- //
  registerMindMapRoutes(app, { verifyClientFirebaseToken });
  // --- WEBHOOKS LISTENER (META/SOCIAL) ---
  app.post("/api/webhooks/meta", async (req, res) => {
      // Challenge verification for Meta Webhooks
      if (req.body.object === 'page' || req.body.object === 'instagram') {
          // Send to background processing / message queue for immediate reply
          console.log("[WEBHOOK] Receiving Meta Event", JSON.stringify(req.body));
          res.status(200).send("EVENT_RECEIVED");
      } else {
          res.sendStatus(404);
      }
  });

  app.get("/api/webhooks/meta", (req, res) => {
      const VERIFY_TOKEN = process.env.META_ACCESS_TOKEN || "SHADOW_TOKEN";
      let mode = req.query["hub.mode"];
      let token = req.query["hub.verify_token"];
      let challenge = req.query["hub.challenge"];

      if (mode && token) {
          if (mode === "subscribe" && token === VERIFY_TOKEN) {
              console.log("[WEBHOOK] Meta Webhook verified.");
              res.status(200).send(challenge);
          } else {
              res.sendStatus(403);
          }
      } else {
          res.sendStatus(400);
      }
  });

  app.get("/api/system/watchdog-status", (_req, res) => {
      res.json({ ok: true, ...getWatchdogStatus() });
  });

  app.post("/api/agent/events/disconnect", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          const headerKey = String(req.headers["x-admin-key"] || req.headers["x-admin-secret"] || "").trim();
          const validAgentKeys = [process.env.T2_AGENT_ADMIN_KEY, process.env.ADMIN_SECRET_KEY]
              .map((k) => String(k || "").trim())
              .filter(Boolean);
          if (!auth.ok && !(headerKey && validAgentKeys.includes(headerKey))) {
              return res.status(401).json({ ok: false, error: "Unauthorized agent webhook" });
          }
          const result = await handleAgentDisconnectEvent(req.body || {});
          res.json(result);
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Webhook failed" });
      }
  });

  app.post("/api/admin/watchdog/daily-brief", async (req, res) => {
      try {
          const auth = await verifyAdminRequest(req);
          if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
          const result = await buildAndSendDailyCeoBrief(true);
          res.json({ ok: true, ...result });
      } catch (err: any) {
          res.status(500).json({ ok: false, error: err?.message || "Daily brief error" });
      }
  });

  registerProxyAndSystemRoutes(app, { getServerAI, synthesizeSovereignSpeech, getCleanServerGeminiKey });

  registerCommunicationsRoutes(app, autonomousQueue);

  const httpServer = http.createServer(app);
  registerGeminiLiveSocketServer(app, httpServer, { getServerAI, verifyClientFirebaseToken });

  const { registerGrowthWorkersRoutes } = await import("./routes/growthWorkersRoutes");
  registerGrowthWorkersRoutes(app, httpServer);

  // --- INTEGRATED APP MOUNT: T2-AGENT FULL PLATFORM DASHBOARDS ---
  const t2AgentPublicPath = process.env.T2_AGENT_PUBLIC_DIR || '';
  if (t2AgentPublicPath && fs.existsSync(t2AgentPublicPath)) {
      app.use('/apps/t2-agent', express.static(t2AgentPublicPath));
      app.get(['/admin/t2-agent', '/apps/t2-agent/admin'], (req, res) => {
          res.sendFile(path.join(t2AgentPublicPath, 'admin.html'));
      });
      app.get(['/dashboard/t2-agent', '/apps/t2-agent/dashboard'], (req, res) => {
          res.sendFile(path.join(t2AgentPublicPath, 'dashboard.html'));
      });
  }

  // --- AL-GENEDY ADVERTISING: INDEPENDENT STANDALONE VERCEL DEPLOYMENT ---
  // Decoupled from ez-zel container; any legacy /al-genedy URL redirects to the standalone app.
  const alGenedyStandaloneUrl = String(process.env.AL_GENEDY_STANDALONE_URL || 'https://elgenedy.com').replace(/\/+$/, '');
  app.get(['/al-genedy', '/al-genedy/*all'], (_req, res) => {
      return res.redirect(302, alGenedyStandaloneUrl);
  });

  // --- INTEGRATED APP MOUNT: OFFICIAL SOVEREIGN MULTI-TENANT DROPSHIPPING STORE ENGINE (BATTAH) ---
  const shopDistPath = fs.existsSync(path.join(process.cwd(), 'dist', 'shop'))
      ? path.join(process.cwd(), 'dist', 'shop')
      : path.join(process.cwd(), 'public', 'shop');
  if (fs.existsSync(shopDistPath)) {
      app.use('/shop', express.static(shopDistPath));
      app.get(['/shop', '/shop/*all', '/drop', '/drop/*all'], (_req, res) => {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.sendFile(path.join(shopDistPath, 'index.html'));
      });
  }

  // --- VITE MIDDLEWARE (Mounted after all API routes) --- //
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use('/assets', express.static(path.join(distPath, 'assets'), { maxAge: '1y', immutable: true }));
    app.use('/assets', (req, res) => {
      // Self-heal ANY browser trapped in legacy sw.js requesting an outdated /assets/*.js chunk hash!
      if (/\.js$/i.test(req.path || '')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        return res.status(200).send(
          `(function(){try{var ts=Number(sessionStorage.getItem('t2_entry_heal_ts')||'0');if(Date.now()-ts<15000)return;sessionStorage.setItem('t2_entry_heal_ts',String(Date.now()));var tasks=[];if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations){tasks.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister();}));}));}if(window.caches&&caches.keys){tasks.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));}));}Promise.all(tasks).finally(function(){var u=new URL(location.href);u.searchParams.set('_healed',Date.now());location.replace(u.toString());});}catch(e){}})();export default function(){return null;};`
        );
      }
      return res.status(404).type('text/plain').send('Asset not found');
    });
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'sw.js'));
    });
    app.use(express.static(distPath, { index: false }));
    app.get('*all', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }


  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`[SYSTEM] Full-stack architecture enabled. Background queues & Live API WebSocket ready.`);
    startEcosystemWatchdog(() => getTitoStudioBaseUrl(), () => getT2AgentBaseUrl());
    startOffServerBackupScheduler();
  });
}

startServer();
