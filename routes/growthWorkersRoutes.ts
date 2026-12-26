import type { Express, Request, Response } from "express";
import type http from "http";
import crypto from "crypto";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { parseCookies, verifyAdminRequest, verifyAdminSessionToken } from "../services/serverAdminAuth";
import {
  captureVirtualComputerScreenshot,
  getFlowJobById,
  getVirtualComputerConfig,
  getVirtualComputerStatus,
  navigateVirtualComputer,
  resolveBrandFlowContext,
  runGoogleFlowVideoJob,
  saveFlowTool,
  signVncToken,
  startAsyncGoogleFlowVideoJob,
  verifyVncToken,
} from "../services/virtualComputerService";
import { listPainRadarLeads, runPainRadarScan } from "../services/painRadarService";
import {
  getSocialScoutAutoOutreachConfig,
  hijackSocialPainToStudioDesign,
  listSocialScoutOpportunities,
  openScoutTargetInVirtualComputer,
  runSafeAutoOutreachForBrand,
  runSocialScoutScan,
  sendBatchOffersToScoutTargets,
  sendDirectOfferToScoutTarget,
  updateSocialScoutAutoOutreachConfig,
} from "../services/socialScoutAgentService";
import {
  dispatchProspectOutreach,
  listMysteryShopperAudits,
  provisionProspectIntoReadyBrand,
  runMysteryShopperSwarm,
} from "../services/mysteryShopperSwarmService";

export function registerGrowthWorkersRoutes(app: Express, httpServer: http.Server): void {
  const vcWss = new WebSocketServer({ noServer: true });

  // WebSocket upgrade bridge for authenticated noVNC live desktop inside Admin panel
  httpServer.on("upgrade", (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
      if (!reqUrl.pathname.startsWith("/api/admin/virtual-computer/")) return;

      if (reqUrl.pathname === "/api/admin/virtual-computer/websockify") {
        const cookies = parseCookies(request as any);
        const queryTok = reqUrl.searchParams.get("vncToken") || "";
        const cookieTok = cookies.t2_vnc_tok || "";
        const candidateTok = verifyVncToken(queryTok) ? queryTok : verifyVncToken(cookieTok) ? cookieTok : "";
        const adminCookieOk = Boolean(cookies.t2os_admin_session && verifyAdminSessionToken(cookies.t2os_admin_session).ok);
        if (!candidateTok && !adminCookieOk) {
          socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
          socket.destroy();
          return;
        }
        const upstreamTok = candidateTok || signVncToken(20 * 60 * 1000);
        const cfg = getVirtualComputerConfig();
        if (!cfg.configured) {
          socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
          socket.destroy();
          return;
        }

        vcWss.handleUpgrade(request, socket, head, (clientWs) => {
          const upstreamUrl = cfg.url.replace(/^http/i, "ws") + `/websockify?vncToken=${encodeURIComponent(upstreamTok)}`;
          const upstreamWs = new WebSocket(upstreamUrl, {
            headers: { "x-worker-secret": cfg.secret },
          });
          const pendingToUpstream: Array<{ data: any; isBinary: boolean }> = [];

          upstreamWs.on("open", () => {
            while (pendingToUpstream.length > 0 && upstreamWs.readyState === WebSocket.OPEN) {
              const frame = pendingToUpstream.shift()!;
              upstreamWs.send(frame.data, { binary: frame.isBinary });
            }
          });
          upstreamWs.on("message", (data, isBinary) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(data, { binary: isBinary });
            }
          });
          clientWs.on("message", (data, isBinary) => {
            if (upstreamWs.readyState === WebSocket.OPEN) {
              upstreamWs.send(data, { binary: isBinary });
            } else if (upstreamWs.readyState === WebSocket.CONNECTING && pendingToUpstream.length < 64) {
              pendingToUpstream.push({ data, isBinary });
            }
          });
          const closeBoth = () => {
            try {
              if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
            } catch {}
            try {
              if (upstreamWs.readyState === WebSocket.OPEN) upstreamWs.close();
            } catch {}
          };
          upstreamWs.on("close", closeBoth);
          upstreamWs.on("error", closeBoth);
          clientWs.on("close", closeBoth);
          clientWs.on("error", closeBoth);
        });
      } else {
        socket.destroy();
      }
    } catch {
      try {
        socket.destroy();
      } catch {}
    }
  });

  // 1. Virtual Computer & Google Flow 1-Click Routes (Strict Admin Only)
  app.get("/api/admin/virtual-computer/status", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const status = await getVirtualComputerStatus();
      return res.json({ ok: true, ...status });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed reading Virtual Computer status" });
    }
  });

  app.put("/api/admin/virtual-computer/flow-tools/:toolId", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const toolId = String(req.params.toolId || "").trim();
      const updated = await saveFlowTool(toolId, req.body || {});
      return res.json({ ok: true, tool: updated });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed saving Flow tool" });
    }
  });

  app.post("/api/admin/virtual-computer/navigate", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const url = String(req.body?.url || "https://labs.google/fx/tools/flow").trim();
      const result = await navigateVirtualComputer(url);
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Navigate failed" });
    }
  });

  app.get("/api/admin/virtual-computer/screenshot", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const result = await captureVirtualComputerScreenshot();
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Screenshot failed" });
    }
  });

  app.get("/api/admin/virtual-computer/jobs/:jobId", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const job = await getFlowJobById(String(req.params.jobId || "").trim());
      if (!job) return res.status(404).json({ ok: false, error: "Job not found" });
      return res.json({ ok: true, job });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed reading Flow job" });
    }
  });

  app.post("/api/admin/virtual-computer/flow-run", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const toolId = String(req.body?.toolId || "flow_tool_1").trim();
      const brandId = String(req.body?.brandId || "").trim();
      const prompt = String(req.body?.prompt || "").trim();
      const title = String(req.body?.title || "").trim();
      const autoUploadToShowroom = req.body?.autoUploadToShowroom !== false;
      if (!prompt) return res.status(400).json({ ok: false, error: "يرجى كتابة وصف الفيديو (Prompt)" });
      const jobPayload = {
        toolId,
        brandId,
        prompt,
        title,
        autoUploadToShowroom,
        polishWithReelsEngine: Boolean(req.body?.polishWithReelsEngine),
        logoUrl: req.body?.logoUrl ? String(req.body.logoUrl).trim() : undefined,
        productImageUrl: req.body?.productImageUrl ? String(req.body.productImageUrl).trim() : undefined,
        locationImageUrl: req.body?.locationImageUrl ? String(req.body.locationImageUrl).trim() : undefined,
        actorImageUrl: req.body?.actorImageUrl ? String(req.body.actorImageUrl).trim() : undefined,
        dialect: req.body?.dialect ? String(req.body.dialect).trim() : undefined,
        duration: req.body?.duration ? String(req.body.duration).trim() : undefined,
        aspectRatio: req.body?.aspectRatio ? String(req.body.aspectRatio).trim() : undefined,
        resolution: req.body?.resolution ? String(req.body.resolution).trim() : undefined,
        engine: req.body?.engine ? String(req.body.engine).trim() : undefined,
        logoMode: req.body?.logoMode ? String(req.body.logoMode).trim() : undefined,
      };
      if (req.body?.asyncMode === true) {
        const queued = await startAsyncGoogleFlowVideoJob(jobPayload);
        return res.status(202).json(queued);
      }
      const result = await runGoogleFlowVideoJob(jobPayload);
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Flow execution failed" });
    }
  });

  // Proxy generated MP4 downloads from isolated worker (Admin OR signed dlToken for Studio preview/publish)
  app.get("/api/admin/virtual-computer/downloads/:filename", async (req: Request, res: Response) => {
    const dlTok = String(req.query?.dlToken || "");
    const tokValid = verifyVncToken(dlTok);
    const admin = tokValid ? { ok: true } : await verifyAdminRequest(req).catch(() => ({ ok: false }));
    if (!admin.ok) return res.status(401).json({ ok: false, error: "Unauthorized media access" });

    const cfg = getVirtualComputerConfig();
    if (!cfg.configured) return res.status(503).json({ ok: false, error: "Virtual computer unconfigured" });
    const safeFile = path.basename(String(req.params.filename || ""));
    try {
      const upstream = await fetch(`${cfg.url}/api/downloads/${encodeURIComponent(safeFile)}`, {
        headers: { "x-worker-secret": cfg.secret },
        signal: AbortSignal.timeout(30000),
      });
      if (!upstream.ok) return res.status(upstream.status).end();
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.send(buf);
    } catch {
      return res.status(502).json({ ok: false, error: "Failed proxying video download" });
    }
  });

  // Reverse proxy for noVNC static assets (requires signed short-lived vncToken query/cookie OR admin session)
  app.use("/api/admin/virtual-computer/vnc", async (req: Request, res: Response) => {
    const cookieHeader = String(req.headers.cookie || "");
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)t2_vnc_tok=([^;]+)/);
    const cookieTok = cookieMatch ? decodeURIComponent(cookieMatch[1]) : "";
    const queryTok = String(req.query?.vncToken || "");
    const vncToken = queryTok || cookieTok;
    const tokOk = verifyVncToken(vncToken);
    const admin = tokOk ? { ok: true } : await verifyAdminRequest(req).catch(() => ({ ok: false }));
    if (!admin.ok) return res.status(401).send("Unauthorized VNC access");

    if (queryTok && tokOk) {
      res.setHeader(
        "Set-Cookie",
        `t2_vnc_tok=${encodeURIComponent(queryTok)}; Path=/api/admin/virtual-computer; HttpOnly; SameSite=Lax; Max-Age=900`
      );
    }

    const cfg = getVirtualComputerConfig();
    if (!cfg.configured) return res.status(503).send("Virtual Computer worker is not configured");

    const cleanSubPath = req.path === "/" ? "/vnc.html" : req.path;
    const targetUrl = `${cfg.url}/vnc${cleanSubPath}${vncToken ? `?vncToken=${encodeURIComponent(vncToken)}` : ""}`;
    try {
      const upstream = await fetch(targetUrl, {
        headers: { "x-worker-secret": cfg.secret },
        signal: AbortSignal.timeout(15000),
      });
      res.status(upstream.status);
      const ct = upstream.headers.get("content-type");
      if (ct) res.setHeader("Content-Type", ct);
      if (upstream.status === 200 && /\.(?:js|mjs|css|svg|png|ico|woff|woff2|ttf)$/i.test(cleanSubPath)) {
        res.setHeader("Cache-Control", "private, max-age=3600");
      }
      const ab = await upstream.arrayBuffer();
      return res.send(Buffer.from(ab));
    } catch (err: any) {
      return res.status(502).send(err?.message || "VNC proxy unavailable");
    }
  });

  // 2. Pain & Market Spy Radar Routes
  app.get("/api/admin/pain-radar/leads", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const leads = await listPainRadarLeads(200);
      return res.json({ ok: true, leads });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed listing leads" });
    }
  });

  app.post("/api/admin/pain-radar/scan", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const result = await runPainRadarScan({
        niche: String(req.body?.niche || ""),
        location: String(req.body?.location || "مصر والخليج"),
        sources: Array.isArray(req.body?.sources) ? req.body.sources : undefined,
        targetUrls: Array.isArray(req.body?.targetUrls) ? req.body.targetUrls : undefined,
        maxLeads: Number(req.body?.maxLeads || 6),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Pain radar scan failed" });
    }
  });

  // 3. Mystery Shopper Agent Swarm & 7-Day Trial Deal Provisioner Routes
  app.get("/api/admin/mystery-shopper/audits", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const audits = await listMysteryShopperAudits(60);
      return res.json({ ok: true, audits });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed listing audits" });
    }
  });

  app.post("/api/admin/mystery-shopper/run", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const result = await runMysteryShopperSwarm({
        leadId: String(req.body?.leadId || ""),
        targetName: String(req.body?.targetName || ""),
        targetUrl: String(req.body?.targetUrl || ""),
        socialUrl: String(req.body?.socialUrl || ""),
        whatsappPhone: String(req.body?.whatsappPhone || ""),
        niche: String(req.body?.niche || ""),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Mystery shopper swarm failed" });
    }
  });

  app.post("/api/admin/mystery-shopper/provision-deal", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const result = await provisionProspectIntoReadyBrand({
        leadId: String(req.body?.leadId || ""),
        auditId: String(req.body?.auditId || ""),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Deal provision failed" });
    }
  });

  // Internal service-to-service bridge: Tito Studio -> Ez-Zel -> Virtual Computer (Google Flow)
  app.post("/api/internal/flow/enqueue", async (req: Request, res: Response) => {
    const provided = String(
      req.headers["x-api-key"] || req.headers["x-worker-secret"] || req.headers["x-admin-key"] || ""
    ).trim();
    const validSecrets = [
      process.env.TITO_STUDIO_API_KEY,
      process.env.VIRTUAL_COMPUTER_SECRET,
      process.env.ADMIN_API_SECRET,
      process.env.ADMIN_SECRET_KEY,
    ]
      .map((s) => String(s || "").trim())
      .filter(Boolean);

    const authorized =
      Boolean(provided) &&
      validSecrets.some((sec) => {
        const a = Buffer.from(provided, "utf8");
        const b = Buffer.from(sec, "utf8");
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      });
    if (!authorized) {
      return res.status(401).json({ ok: false, error: "Internal service authorization required" });
    }

    const prompt = String(req.body?.prompt || req.body?.videoPrompt || "").trim();
    const brandId = String(req.body?.brandId || req.body?.clinicId || "").trim();
    const toolId = String(req.body?.toolId || "flow_tool_1").trim();
    const title = String(req.body?.title || "فيديو إعلاني من الاستوديو").trim();
    if (!prompt) {
      return res.status(400).json({ ok: false, error: "prompt is required" });
    }

    // Dispatch asynchronously so Studio contentExecutionWorker never blocks waiting on video render
    void runGoogleFlowVideoJob({
      toolId,
      brandId,
      prompt,
      title,
      autoUploadToShowroom: req.body?.autoUploadToShowroom !== false,
    }).catch((err: any) => {
      console.warn("[FlowBridge] Async Google Flow job warning:", err?.message || err);
    });

    return res.status(202).json({
      ok: true,
      accepted: true,
      toolId,
      brandId,
      status: "queued",
    });
  });

  app.post("/api/admin/mystery-shopper/outreach", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const channel = (req.body?.channel || "whatsapp") as "whatsapp" | "email" | "messenger" | "call_script";
      const result = await dispatchProspectOutreach({
        leadId: String(req.body?.leadId || ""),
        channel,
        recipient: String(req.body?.recipient || ""),
        subject: String(req.body?.subject || ""),
        message: String(req.body?.message || ""),
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Outreach dispatch failed" });
    }
  });

  // 2.5 Brand-aware Flow inputs preview (canonical IDs + Studio Media Library assets + Organic Swarm status)
  app.get("/api/admin/brands/:brandId/flow-inputs", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const brandId = String(req.params.brandId || "").trim();
      const context = await resolveBrandFlowContext(brandId);
      return res.json({ ok: true, context });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed resolving brand flow inputs" });
    }
  });

  // 3. Per-Brand Dynamic Organic Marketing Swarm (Live AI + auto-wired to Studio & Sales Agent)
  app.post("/api/admin/brands/:brandId/organic-pain-swarm", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const brandId = String(req.params.brandId || "").trim();
      const { runAndWireOrganicSwarmForBrand } = await import("../services/organicPainSwarmService");
      const result = await runAndWireOrganicSwarmForBrand({
        brandId,
        brandName: req.body?.brandName ? String(req.body.brandName) : undefined,
        businessType: req.body?.businessType ? String(req.body.businessType) : undefined,
        appTemplate: req.body?.appTemplate ? String(req.body.appTemplate) : undefined,
        city: req.body?.city ? String(req.body.city) : undefined,
        dialect: req.body?.dialect ? String(req.body.dialect) : undefined,
        liveUrl: req.body?.liveUrl ? String(req.body.liveUrl) : undefined,
        syncToStudio: req.body?.syncToStudio !== false,
        syncToAgent: req.body?.syncToAgent !== false,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Organic pain swarm failed" });
    }
  });

  // 4. Universal Reels Engine v5.0 Routes (Health, Render, Status)
  app.get("/api/admin/reels/health", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    const { checkReelsEngineHealth } = await import("../services/reelsEngineClient");
    return res.json(await checkReelsEngineHealth());
  });

  app.get("/api/admin/reels/status/:jobId", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const { getReelsJobStatus } = await import("../services/reelsEngineClient");
      return res.json(await getReelsJobStatus(String(req.params.jobId || "")));
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "Failed reading reels status" });
    }
  });

  // Signed-token MP4 download proxy for Universal Reels Engine (safe for Studio Showroom & social publishing without exposing REELS_API_KEY)
  app.get("/api/admin/reels/download/:jobId", async (req: Request, res: Response) => {
    const dlTok = String(req.query?.dlToken || "");
    const tokValid = verifyVncToken(dlTok);
    const admin = tokValid ? { ok: true } : await verifyAdminRequest(req).catch(() => ({ ok: false }));
    if (!admin.ok) return res.status(401).json({ ok: false, error: "Unauthorized media access" });
    try {
      const { getReelsEngineBaseUrl, getReelsAuthHeaders } = await import("../services/reelsEngineClient");
      const base = getReelsEngineBaseUrl();
      const safeId = String(req.params.jobId || "").replace(/[^a-zA-Z0-9_-]/g, "");
      const upstream = await fetch(`${base}/api/download/${encodeURIComponent(safeId)}`, {
        headers: getReelsAuthHeaders(),
        signal: AbortSignal.timeout(45000),
      });
      if (!upstream.ok) return res.status(upstream.status).json({ ok: false, error: "Reel MP4 not ready" });
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Cache-Control", "public, max-age=86400");
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.send(buf);
    } catch (err: any) {
      return res.status(502).json({ ok: false, error: err?.message || "Failed proxying Reel MP4" });
    }
  });

  app.post("/api/admin/brands/:brandId/render-reel", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const brandId = String(req.params.brandId || "").trim();
      const videoUrl = String(req.body?.videoUrl || "").trim();
      if (!videoUrl) return res.status(400).json({ ok: false, error: "videoUrl is required" });
      const { enqueueBrandReelRender, getReelsJobStatus } = await import("../services/reelsEngineClient");
      const ctx = await resolveBrandFlowContext(brandId);
      const safeLogo = String(req.body?.logoUrl || ctx.logoUrl || "").trim();
      const rasterLogo = safeLogo && !/\.svg(\?|$)/i.test(safeLogo) ? safeLogo : "";
      const out = await enqueueBrandReelRender({
        videoUrl,
        brand: {
          id: ctx.canonicalId,
          industry: String(req.body?.industry || ctx.industry || "general"),
          name_ar: String(req.body?.brandName || ctx.brandName || brandId),
          subtitle_ar: String(req.body?.subtitle || ctx.slogan || ctx.industry || ""),
          feature_ar: String(req.body?.feature || ""),
          address_ar: String(req.body?.address || ctx.city || ""),
          phone: String(req.body?.phone || ctx.phone || ""),
          cta_text: String(req.body?.ctaText || (ctx.appTemplate === "services_booking" ? "احجز الآن" : "اطلب الآن")),
          theme: String(req.body?.theme || "obsidian_gold"),
        },
        logoUrl: rasterLogo || undefined,
        outroBgUrl: req.body?.outroBgUrl ? String(req.body.outroBgUrl) : undefined,
        beforeUrl: req.body?.beforeUrl ? String(req.body.beforeUrl) : undefined,
        afterUrl: req.body?.afterUrl ? String(req.body.afterUrl) : undefined,
        wipeStart: req.body?.wipeStart !== undefined ? Number(req.body.wipeStart) : undefined,
        wipeEnd: req.body?.wipeEnd !== undefined ? Number(req.body.wipeEnd) : undefined,
        hookTag: req.body?.hookTag ? String(req.body.hookTag) : undefined,
        hookLine1: req.body?.hookLine1 ? String(req.body.hookLine1) : undefined,
        hookLine2: req.body?.hookLine2 ? String(req.body.hookLine2) : undefined,
        segments: Array.isArray(req.body?.segments) ? req.body.segments : undefined,
        musicStyle: req.body?.musicStyle ? String(req.body.musicStyle) : undefined,
        sfxEnabled: req.body?.sfxEnabled !== false,
      });

      // Auto-upload finished montaged Reel straight into Tito Studio Showroom in background
      if (out.ok && out.jobId && req.body?.autoUploadToShowroom !== false) {
        const publicBase = String(process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
        const jobId = out.jobId;
        void (async () => {
          try {
            const { titoStudioApi } = await import("../services/titoStudioApiClient");
            for (let p = 0; p < 30; p++) {
              await new Promise((r) => setTimeout(r, 2500));
              const st = await getReelsJobStatus(jobId).catch(() => null);
              if (st?.status === "done") {
                const proxiedUrl = `${publicBase}/api/admin/reels/download/${encodeURIComponent(jobId)}?dlToken=${encodeURIComponent(
                  signVncToken(7 * 24 * 3600 * 1000)
                )}`;
                await titoStudioApi.createContent({
                  clinicId: ctx.titoStudioClinicId,
                  title: String(req.body?.hookLine1 || `ريل مونتاج احترافي (${ctx.brandName})`),
                  type: "video",
                  caption: String(req.body?.feature || req.body?.hookLine1 || `ريل جديد لـ ${ctx.brandName}`),
                  visualUrl: proxiedUrl,
                  status: "in_showroom",
                  date: new Date().toISOString().slice(0, 10),
                  scheduledPlatforms: ["instagram", "tiktok", "facebook", "youtube"],
                });
                break;
              }
              if (st?.status === "error") break;
            }
          } catch {}
        })();
      }

      return res.status(out.ok ? 200 : 502).json(out);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Reel render failed" });
    }
  });

  // 4. Open-Source Crawlee + Playwright Social Scout Agent Routes
  app.get("/api/admin/social-scout/opportunities", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const brandId = String(req.query?.brandId || "").trim();
      const opportunities = await listSocialScoutOpportunities(brandId || undefined);
      return res.json({ ok: true, opportunities });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed reading social scout leads" });
    }
  });

  app.post("/api/admin/social-scout/scan", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const brandId = String(req.body?.brandId || "t2_digital_os").trim();
      const customKeywords = Array.isArray(req.body?.customKeywords)
        ? req.body.customKeywords.map((s: any) => String(s || "").trim()).filter(Boolean)
        : [];
      const maxOpportunities = Number(req.body?.maxOpportunities || 8);
      const out = await runSocialScoutScan({
        brandId,
        customKeywords,
        maxOpportunities,
      });
      return res.json(out);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Social scout scan failed" });
    }
  });

  app.post("/api/admin/social-scout/hijack-to-studio", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const opportunityId = String(req.body?.opportunityId || req.body?.opportunity?.id || "").trim();
      if (!opportunityId) return res.status(400).json({ ok: false, error: "opportunityId is required" });
      const out = await hijackSocialPainToStudioDesign(opportunityId, req.body?.opportunity);
      return res.status(out.ok ? 200 : 400).json(out);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed converting social post to Studio design" });
    }
  });

  app.post("/api/admin/social-scout/send-offer", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const opportunityId = String(req.body?.opportunityId || req.body?.opportunity?.id || "").trim();
      if (!opportunityId) return res.status(400).json({ ok: false, error: "opportunityId is required" });
      const rawChannel = String(req.body?.channel || "whatsapp").trim().toLowerCase();
      const channel: "whatsapp" | "dm" | "email" =
        rawChannel === "email" ? "email" : rawChannel === "dm" ? "dm" : "whatsapp";
      const out = await sendDirectOfferToScoutTarget({
        opportunityId,
        brandId: req.body?.brandId ? String(req.body.brandId).trim() : undefined,
        channel,
        recipient: req.body?.recipient ? String(req.body.recipient).trim() : undefined,
        message: req.body?.message ? String(req.body.message).trim() : undefined,
        opportunity: req.body?.opportunity,
      });
      return res.status(out.ok ? 200 : 400).json(out);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed dispatching direct offer" });
    }
  });

  app.post("/api/admin/social-scout/send-batch-offers", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const brandId = String(req.body?.brandId || "t2_digital_os").trim();
      const maxBatch = Number(req.body?.maxBatch || 5);
      const out = await sendBatchOffersToScoutTargets(brandId, maxBatch);
      return res.json(out);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed sending batch scout offers" });
    }
  });

  app.post("/api/admin/social-scout/open-in-vc", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const url = String(req.body?.url || "").trim();
      if (!url) return res.status(400).json({ ok: false, error: "url is required" });
      const out = await openScoutTargetInVirtualComputer(url);
      return res.json(out);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed opening post in Virtual Computer" });
    }
  });

  app.get("/api/admin/social-scout/auto-outreach", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const config = getSocialScoutAutoOutreachConfig();
      return res.json({ ok: true, config });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed reading auto-outreach config" });
    }
  });

  app.post("/api/admin/social-scout/auto-outreach", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
    if (!auth.ok) return res.status(401).json({ ok: false, error: "Admin authorization required" });
    try {
      const config = updateSocialScoutAutoOutreachConfig({
        globalEnabled: typeof req.body?.globalEnabled === "boolean" ? req.body.globalEnabled : undefined,
        brandId: req.body?.brandId ? String(req.body.brandId).trim() : undefined,
        brandSettings: req.body?.brandSettings || undefined,
      });
      let execution: any = null;
      if (req.body?.runNow === true && req.body?.brandId) {
        execution = await runSafeAutoOutreachForBrand(
          String(req.body.brandId).trim(),
          Math.min(Math.max(Number(req.body?.maxPerTick || 1), 1), 2)
        );
      }
      return res.json({ ok: true, config, execution });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed updating auto-outreach config" });
    }
  });
}
