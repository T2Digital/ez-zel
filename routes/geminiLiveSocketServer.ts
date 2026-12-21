import type { Express, Request } from "express";
import type http from "http";
import crypto from "crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Modality, type GoogleGenAI } from "@google/genai";
import { synthesizeSpeechAudio, pcmToWavBuffer } from "../services/edgeSpeechSynthesizer";
import { getUnifiedGrowthBrands } from "../services/obsidianVaultService";
import { verifyAdminRequest } from "../services/serverAdminAuth";
import { analyzeMarketSymbol } from "../services/tradingAnalysisService";
import { titoStudioApi } from "../services/titoStudioApiClient";
import { pgGetBrandLink } from "../services/postgresService";

export interface GeminiLiveSocketDeps {
  getServerAI: () => GoogleGenAI;
  verifyClientFirebaseToken: (req: Request) => Promise<{ ok: boolean; email?: string; uid?: string }>;
}

interface LiveTicketPayload {
  role: "admin" | "client" | "visitor";
  email: string;
  brandId: string;
  brandName: string;
  persona: string;
  exp: number;
}

/**
 * Registers short-lived ticket minting (/api/gemini/live-token) and the
 * authenticated WebSocket bridge (/api/gemini/live & /api/jarvis/voice-stream)
 * supporting Gemini 3.8 Live audio, context compression, session resumption,
 * NON_BLOCKING workspace tools, and resilient offline fallback synthesis.
 */
export function registerGeminiLiveSocketServer(
  app: Express,
  httpServer: http.Server,
  deps: GeminiLiveSocketDeps
): void {
  const { getServerAI, verifyClientFirebaseToken } = deps;

  const LIVE_TICKET_SECRET =
    String(process.env.TENANT_AUTH_SECRET || process.env.ADMIN_API_SECRET || process.env.ADMIN_SECRET_KEY || "").trim() ||
    crypto.randomBytes(32).toString("hex");
  const liveTicketRateMap = new Map<string, { count: number; resetAt: number }>();

  function signLiveSessionTicket(payload: LiveTicketPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const sig = crypto.createHmac("sha256", LIVE_TICKET_SECRET).update(encoded).digest("base64url");
    return `${encoded}.${sig}`;
  }

  function verifyLiveSessionTicket(ticket: string): LiveTicketPayload | null {
    try {
      const parts = String(ticket || "").split(".");
      if (parts.length !== 2) return null;
      const [encoded, sig] = parts;
      const expected = crypto.createHmac("sha256", LIVE_TICKET_SECRET).update(encoded).digest("base64url");
      const sigBuf = Buffer.from(sig);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
      const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
      if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  app.post("/api/gemini/live-token", async (req, res) => {
    try {
      const originHeader = String(req.headers.origin || req.headers.referer || "");
      if (originHeader) {
        const allowedHosts = ["t2os.app", "www.t2os.app", "studio.t2os.app", "agent.t2os.app", "sales.t2os.app", "localhost", "127.0.0.1"];
        let parsedHost = "";
        try {
          parsedHost = new URL(originHeader).hostname.toLowerCase();
        } catch {}
        if (!parsedHost || !allowedHosts.some((h) => parsedHost === h || parsedHost.endsWith(`.${h}`))) {
          return res.status(403).json({ ok: false, error: "Origin not permitted for Live session" });
        }
      }

      const adminAuth = await verifyAdminRequest(req);
      const fbUser = !adminAuth.ok ? await verifyClientFirebaseToken(req) : { ok: false };
      const role: "admin" | "client" | "visitor" = adminAuth.ok ? "admin" : fbUser.ok ? "client" : "visitor";
      const email = String((adminAuth as any).email || (fbUser as any).email || "").trim().toLowerCase();

      const clientIp = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
      const rlKey = `${role}:${clientIp}`;
      const maxPerHour = role === "visitor" ? 15 : 90;
      const now = Date.now();
      const entry = liveTicketRateMap.get(rlKey);
      if (!entry || now > entry.resetAt) {
        liveTicketRateMap.set(rlKey, { count: 1, resetAt: now + 3600_000 });
      } else if (entry.count >= maxPerHour) {
        return res.status(429).json({ ok: false, error: "تم تجاوز الحد الساعي لجلسات الصوت الحي" });
      } else {
        entry.count += 1;
      }

      const expiresInSec = 300;
      const ticket = signLiveSessionTicket({
        role,
        email,
        brandId: String(req.body?.brandId || "").slice(0, 80),
        brandName: String(req.body?.brandName || "").slice(0, 100),
        persona: String(req.body?.persona || (role === "admin" ? "tito" : role === "client" ? "client" : "visitor")).slice(0, 32),
        exp: now + expiresInSec * 1000,
      });
      return res.json({ ok: true, ticket, role, expiresInSec });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed to issue live ticket" });
    }
  });

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
      if (reqUrl.pathname === "/api/gemini/live" || reqUrl.pathname === "/api/jarvis/voice-stream") {
        const ticket = reqUrl.searchParams.get("ticket") || "";
        const verifiedTicket = verifyLiveSessionTicket(ticket);
        if (!verifiedTicket) {
          socket.write("HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nUnauthorized\n");
          socket.destroy();
          return;
        }
        (request as any).liveTicket = verifiedTicket;
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request);
        });
      } else if (!reqUrl.pathname.startsWith("/api/admin/virtual-computer/")) {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", async (ws: WebSocket, request: http.IncomingMessage) => {
    let liveSession: any = null;
    const pendingMessages: string[] = [];
    const liveTicket = (request as any).liveTicket as LiveTicketPayload | undefined;
    const maxSessionMs = liveTicket?.role === "visitor" ? 3 * 60_000 : 15 * 60_000;
    const sessionExpiryTimer = setTimeout(() => {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ error: "انتهت مدة جلسة الصوت الحي، يمكنك إعادة الاتصال في أي وقت." }));
          ws.close(1000, "Session limit reached");
        }
      } catch {}
    }, maxSessionMs);

    const reqUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    const voiceParam = reqUrl.searchParams.get("voice") || "male";
    const userName = reqUrl.searchParams.get("user") || liveTicket?.email?.split("@")[0] || "";
    let liveBrandId = reqUrl.searchParams.get("brandId") || liveTicket?.brandId || "";
    let liveBrandName = reqUrl.searchParams.get("brandName") || liveTicket?.brandName || "";
    const persona = reqUrl.searchParams.get("persona") || liveTicket?.persona || "visitor";
    const resumeHandle = reqUrl.searchParams.get("resumeHandle") || "";
    const voiceName = voiceParam === "female" ? "Kore" : "Puck";

    const normArBrand = (s: any) =>
      String(s || "")
        .trim()
        .toLowerCase()
        .replace(/[أإآ]/g, "ا")
        .replace(/ة/g, "ه")
        .replace(/ى/g, "ي")
        .replace(/[\s_-]+/g, "");

    const resolveLiveBrandSnapshot = (overrideBrandQuery?: string) => {
      try {
        const all = getUnifiedGrowthBrands();
        const needleRaw = String(overrideBrandQuery || liveBrandId || "").trim();
        if (!overrideBrandQuery && (!needleRaw || needleRaw === "__ALL__")) {
          if (liveTicket?.role === "admin") return null;
        }
        const needleId = needleRaw.toLowerCase();
        const needleNorm = normArBrand(overrideBrandQuery || liveBrandId);
        const needleNameNorm = normArBrand(overrideBrandQuery || liveBrandName);
        const found = all.find((b: any) => {
          const bId = String(b?.id || "").toLowerCase();
          const bSlug = String(b?.slug || "").toLowerCase();
          const bNormId = normArBrand(b?.id);
          const bNormSlug = normArBrand(b?.slug);
          const bNormName = normArBrand(b?.name || b?.englishName);
          return (
            (needleId &&
              needleId !== "__all__" &&
              (bId === needleId ||
                bSlug === needleId ||
                (needleNorm && (bNormId === needleNorm || bNormSlug === needleNorm || bNormName.includes(needleNorm))))) ||
            (needleNameNorm && bNormName && (bNormName === needleNameNorm || bNormName.includes(needleNameNorm)))
          );
        });
        if (!found) return null;
        const catalog = Array.isArray(found.productsCatalog) ? found.productsCatalog : [];
        const topItems = catalog
          .slice(0, 4)
          .map((p: any) => `${p?.name || "منتج"} (${p?.price || p?.numericPrice || "متاح"})`)
          .join("، ");
        return {
          id: found.id,
          slug: found.slug,
          name: found.name,
          titoStudioClinicId: (found as any).titoStudioClinicId || "",
          businessType: found.businessType || "نشاط تجاري",
          catalogCount: catalog.length,
          topItems,
          whatsappConnected: Boolean((found as any).whatsappConnected),
          studioPostsCount: Array.isArray(found.weekContentPlan) ? found.weekContentPlan.length : 0,
          liveUrl: (found as any).appUrl || (found as any).liveUrl || "",
          socialChannelsNote:
            "حالة وقنوات يوتيوب وفيسبوك وإنستجرام الفعلية تُقرأ حصراً عبر أداة get_brand_social_analytics — استدعِها دائماً قبل الإجابة عن السوشيال أو اليوتيوب.",
        };
      } catch {
        return null;
      }
    };

    const isAdminLiveSession = liveTicket?.role === "admin";
    let activeBrandSnap = resolveLiveBrandSnapshot();

    const handleClientPayload = (rawStr: string) => {
      if (!liveSession) return;
      try {
        const data = JSON.parse(rawStr);
        if (data.type === "update_context") {
          if (typeof data.brandId === "string") liveBrandId = data.brandId.trim();
          if (typeof data.brandName === "string") liveBrandName = data.brandName.trim();
          activeBrandSnap = resolveLiveBrandSnapshot();
          return;
        }
        if (data.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: data.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (data.audioStreamEnd === true) {
          liveSession.sendRealtimeInput({ audioStreamEnd: true });
        } else if (data.video) {
          liveSession.sendRealtimeInput({
            video: { data: data.video, mimeType: "image/jpeg" },
          });
        } else if (data.text) {
          liveSession.sendRealtimeInput({ text: String(data.text) });
        } else if (data.toolResponse) {
          const fnResponses = Array.isArray(data.toolResponse)
            ? data.toolResponse
            : data.toolResponse?.functionResponses || [data.toolResponse];
          liveSession.sendToolResponse({ functionResponses: fnResponses });
        }
      } catch (err: any) {
        console.warn("[Gemini Live WS] Invalid client message:", err?.message);
      }
    };

    ws.on("message", (raw) => {
      const str = raw.toString();
      if (!liveSession) {
        pendingMessages.push(str);
      } else {
        handleClientPayload(str);
      }
    });

    ws.on("close", () => {
      clearTimeout(sessionExpiryTimer);
      if (liveSession) {
        try {
          liveSession.close();
        } catch {}
        liveSession = null;
      }
    });

    try {
      const ai = getServerAI();
      const totalBrandsCount = isAdminLiveSession ? getUnifiedGrowthBrands().length : 0;
      const brandLine = activeBrandSnap
        ? `البراند النشط حالياً هو "${activeBrandSnap.name}" (${activeBrandSnap.businessType}) — الكتالوج: ${activeBrandSnap.catalogCount} عناصر${activeBrandSnap.topItems ? ` (أبرزها: ${activeBrandSnap.topItems})` : ""}، منشورات الاستوديو: ${activeBrandSnap.studioPostsCount}، واتساب: ${activeBrandSnap.whatsappConnected ? "متصل" : "غير مربوط بعد"}. `
        : isAdminLiveSession
        ? `أنت حالياً في وضع "القيادة الشاملة" على مستوى منظومة T2OS بالكامل (${totalBrandsCount} براند مسجل في المنظومة). `
        : liveBrandName
        ? `البراند النشط حالياً هو "${liveBrandName}". `
        : "";
      const personaLine =
        isAdminLiveSession
          ? "أنت تخاطب القائد المؤسس (ماستر تيتو) مباشرة."
          : persona === "client" || persona === "trial"
          ? "أنت تخاطب عميل ومالك براند على منظومة T2OS."
          : "أنت تتحدث مع زائر جديد يستكشف منظومة T2OS لتأسيس متجره واستوديو المحتوى ووكيل مبيعات الواتساب.";

      const baseFunctionDeclarations: any[] = [
            {
              name: "get_brand_live_stats",
              description:
                "Returns live real-time metrics for the user's active brand (catalog items count, connected channels, studio posts count, and WhatsApp/Meta status).",
              behavior: "NON_BLOCKING",
              parameters: {
                type: "OBJECT",
                properties: {
                  scope: {
                    type: "STRING",
                    description: "Optional scope: summary, catalog, or channels",
                  },
                },
              },
            },
            {
              name: "open_t2os_workspace",
              description:
                "Opens one of the T2OS Jarvis workspace panels (brand_hub, mind_map, catalog, studio, sales, meta_ads, pricing, or trading_desk for admin) immediately on the user's screen.",
              behavior: "NON_BLOCKING",
              parameters: {
                type: "OBJECT",
                properties: {
                  tab: {
                    type: "STRING",
                    description: "Workspace tab to open: brand_hub, mind_map, catalog, studio, sales, meta_ads, pricing, or trading_desk",
                  },
                },
                required: ["tab"],
              },
            },
            {
              name: "execute_jarvis_action",
              description:
                "Dispatches an actionable T2OS ecosystem command (such as creating a brand, generating content, adding/editing products, or inspecting WhatsApp/Meta status) to the Jarvis backend executor.",
              behavior: "NON_BLOCKING",
              parameters: {
                type: "OBJECT",
                properties: {
                  command: {
                    type: "STRING",
                    description: "Clear Arabic command describing the requested T2OS action.",
                  },
                },
                required: ["command"],
              },
            },
            {
              name: "get_brand_social_analytics",
              description:
                "Fetches verified real-time social media & content analytics for Facebook, Instagram, and YouTube (followers, recent posts engagement: likes/comments/shares, and top posts). Never invent missing view metrics.",
              behavior: "NON_BLOCKING",
              parameters: {
                type: "OBJECT",
                properties: {
                  brandNameOrId: {
                    type: "STRING",
                    description: "Optional brand name or ID; defaults to the active brand.",
                  },
                },
              },
            },
            {
              name: "close_voice_session",
              description:
                "Gracefully closes the active live voice microphone session and returns Jarvis to standby mode when the user says goodbye, stop listening, or close mic (e.g. 'اقفل المايك', 'كفاية', 'استريح', 'خلاص').",
              behavior: "NON_BLOCKING",
              parameters: {
                type: "OBJECT",
                properties: {
                  reason: { type: "STRING", description: "Short reason e.g. user_requested" },
                },
              },
            },
      ];

      if (isAdminLiveSession) {
        baseFunctionDeclarations.push(
          {
            name: "get_ecosystem_overview",
            description:
              "Master Tito exclusive tool: Returns full T2OS fleet telemetry across ALL brands (total count, names, WhatsApp connected count, Meta connected count, active stores).",
            behavior: "NON_BLOCKING",
            parameters: {
              type: "OBJECT",
              properties: {
                filter: { type: "STRING", description: "Optional filter: all, whatsapp, or meta" },
              },
            },
          },
          {
            name: "toggle_matrix_wall",
            description:
              "Master Tito exclusive tool: Opens or closes the 2x2 Fullscreen Sovereign Matrix Wall (/wall-matrix) overlay on screen.",
            behavior: "NON_BLOCKING",
            parameters: {
              type: "OBJECT",
              properties: {
                action: { type: "STRING", description: "open or close" },
              },
              required: ["action"],
            },
          },
          {
            name: "switch_workspace_scope",
            description:
              "Master Tito exclusive tool: Switches between Sovereign Global Scope ('global' / القيادة الشاملة) and a specific brand workspace ('brand').",
            behavior: "NON_BLOCKING",
            parameters: {
              type: "OBJECT",
              properties: {
                scope: { type: "STRING", description: "global or brand" },
                brandNameOrId: { type: "STRING", description: "Brand name or ID when scope is brand" },
              },
              required: ["scope"],
            },
          },
          {
            name: "analyze_market_technicals",
            description:
              "Master Tito exclusive tool: Fetches real-time OHLCV market candles and computes EMA20, EMA50, RSI-14, MACD, support, and resistance levels for crypto, Gold (XAUUSD), Forex, or Nasdaq.",
            behavior: "NON_BLOCKING",
            parameters: {
              type: "OBJECT",
              properties: {
                symbol: {
                  type: "STRING",
                  description: "Market ticker e.g. BTCUSDT, ETHUSDT, SOLUSDT, XAUUSD, EURUSD, NAS100",
                },
                interval: {
                  type: "STRING",
                  description: "Timeframe: 15m, 1h, 4h, or 1d",
                },
              },
              required: ["symbol"],
            },
          },
          {
            name: "open_live_trading_chart",
            description:
              "Master Tito exclusive tool: Opens the live interactive TradingView Trading Desk directly inside Jarvis Core on the requested symbol and interval.",
            behavior: "NON_BLOCKING",
            parameters: {
              type: "OBJECT",
              properties: {
                symbol: {
                  type: "STRING",
                  description: "Market ticker e.g. BTCUSDT, XAUUSD, EURUSD",
                },
                interval: {
                  type: "STRING",
                  description: "Timeframe: 15m, 1h, 4h, or 1d",
                },
              },
              required: ["symbol"],
            },
          }
        );
      }

      const liveTools = [
        {
          functionDeclarations: baseFunctionDeclarations,
        },
      ];

      const liveConfig: any = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        contextWindowCompression: { slidingWindow: {} },
        sessionResumption: resumeHandle ? { handle: resumeHandle } : {},
        realtimeInputConfig: {
          automaticActivityDetection: { disabled: false },
        },
        tools: liveTools,
        systemInstruction: {
          parts: [
            {
              text: `أنت "جارفس" (العقل التنفيذي الموحد لمنظومة T2OS من تيتو ديجيتال)، مساعد ذكي مصري سريع البديهة وعملي${userName ? ` يتحدث مع ${userName}` : ""}. ${brandLine}${personaLine} تحدث باللهجة المصرية الودودة والواضحة بإيجاز عملي. لديك أدوات حية متكاملة:
- قاعدة صارمة: أي سؤال عن يوتيوب أو فيسبوك أو إنستجرام أو القنوات أو المتابعين أو المنشورات أو التفاعل أو المشاهدات لأي براند، يجب استدعاء get_brand_social_analytics فوراً (مع تمرير brandNameOrId إذا ذكر المتحدث اسم البراند) وممنوع تماماً الادعاء بأن قناة غير مربوطة بناءً على الذاكرة الأولية دون فحص get_brand_social_analytics!
- لإحصائيات البراند أو الكتالوج: استخدم get_brand_live_stats.
- التزم حرفياً بأرقام get_brand_social_analytics (وإذا كانت viewsAvailable = false فوضّح أن Graph API لم يُعد مشاهدات للبوستات بدون أي تخمين).
${isAdminLiveSession ? "- لمعرفة كل البراندات في المنظومة وحالتها: استخدم get_ecosystem_overview.\n- للتبديل بين القيادة الشاملة أو الدخول لبراند معين: استخدم switch_workspace_scope.\n- لفتح أو إغلاق شاشة Matrix Wall بملء الشاشة: استخدم toggle_matrix_wall.\n- للتحليل الفني الحقيقي للأسواق وفتح شارت التداول: استخدم analyze_market_technicals و open_live_trading_chart." : ""}
- لفتح أي تبويب (brand_hub, mind_map, catalog, studio, sales, meta_ads, trading_desk): استخدم open_t2os_workspace.
- لإغلاق المايك والعودة لوضع الاستعداد عند قول «اقفل المايك / كفاية / استريح»: استخدم close_voice_session فوراً.
- لتنفيذ أوامر تشغيلية أخرى: استخدم execute_jarvis_action ثم لخّص النتيجة التي تعود لك بصوتك فقط.`,
            },
          ],
        },
      };

      const liveCallbacks = {
        onopen: () => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ status: "connected" }));
          }
        },
        onmessage: async (message: any) => {
          if (ws.readyState !== WebSocket.OPEN) return;

          if (message.sessionResumptionUpdate?.newHandle) {
            ws.send(JSON.stringify({ sessionResumptionHandle: message.sessionResumptionUpdate.newHandle }));
          }
          if (message.goAway) {
            ws.send(JSON.stringify({ goAway: true }));
          }
          if (message.serverContent?.interrupted) {
            ws.send(JSON.stringify({ interrupted: true }));
          }

          const parts = message.serverContent?.modelTurn?.parts || [];
          for (const part of parts) {
            if (part.inlineData?.data) {
              ws.send(JSON.stringify({ audio: part.inlineData.data }));
            }
          }

          if (message.serverContent?.inputTranscription?.text) {
            ws.send(JSON.stringify({ inputTranscript: message.serverContent.inputTranscription.text }));
          }
          if (message.serverContent?.outputTranscription?.text) {
            ws.send(JSON.stringify({ outputTranscript: message.serverContent.outputTranscription.text }));
          }
          if (message.toolCall) {
            const incomingCalls = Array.isArray(message.toolCall?.functionCalls) ? message.toolCall.functionCalls : [];
            const serverResponses: any[] = [];
            const browserCalls: any[] = [];
            for (const call of incomingCalls) {
              if (call?.name === "get_brand_live_stats") {
                const latestSnap = resolveLiveBrandSnapshot();
                serverResponses.push({
                  id: call.id,
                  name: call.name,
                  response: latestSnap || {
                    found: false,
                    message: isAdminLiveSession
                      ? "أنت حالياً في وضع القيادة الشاملة لجميع البراندات — حدد اسم براند أو استخدم get_ecosystem_overview."
                      : "لا يوجد براند محدد حالياً",
                    totalVaultBrands: isAdminLiveSession ? getUnifiedGrowthBrands().length : 0,
                  },
                });
              } else if (call?.name === "get_ecosystem_overview") {
                if (!isAdminLiveSession) {
                  serverResponses.push({
                    id: call.id,
                    name: call.name,
                    response: { ok: false, error: "عرض كافة البراندات متاح للماستر تيتو فقط" },
                  });
                } else {
                  const all = getUnifiedGrowthBrands();
                  serverResponses.push({
                    id: call.id,
                    name: call.name,
                    response: {
                      ok: true,
                      totalBrands: all.length,
                      whatsappConnectedCount: all.filter((b: any) => b?.whatsappConnected).length,
                      metaConnectedCount: all.filter((b: any) => b?.metaConnected || b?.facebookConnected).length,
                      brands: all.slice(0, 45).map((b: any) => ({
                        id: b.id,
                        slug: b.slug,
                        name: b.name,
                        businessType: b.businessType || "",
                        productsCount: Array.isArray(b.productsCatalog) ? b.productsCatalog.length : 0,
                        whatsappConnected: Boolean(b?.whatsappConnected),
                        metaConnected: Boolean(b?.metaConnected || b?.facebookConnected),
                      })),
                    },
                  });
                }
              } else if (call?.name === "get_brand_social_analytics") {
                try {
                  const targetQuery = String(call?.args?.brandNameOrId || "").trim();
                  const snap = resolveLiveBrandSnapshot(targetQuery || undefined) || activeBrandSnap;
                  if (!snap && !isAdminLiveSession && !targetQuery && !liveBrandId) {
                    serverResponses.push({
                      id: call.id,
                      name: call.name,
                      response: { ok: false, error: "يرجى تحديد البراند أولاً لجلب إحصائيات منصاته" },
                    });
                  } else {
                    const lookupKey = String(snap?.slug || snap?.id || targetQuery || liveBrandId || "").trim();
                    const pgLink = lookupKey ? await pgGetBrandLink(lookupKey).catch(() => null) : null;
                    let clinicId = String(pgLink?.studioClinicId || snap?.titoStudioClinicId || "").trim();
                    const studioTimeoutSent = { __timedOut: true } as const;
                    if (!clinicId || clinicId === "1") {
                      try {
                        const listed: any = await Promise.race([
                          titoStudioApi.listBrands(),
                          new Promise((r) => setTimeout(() => r(null), 4500)),
                        ]);
                        const listArr = Array.isArray(listed?.brands) ? listed.brands : Array.isArray(listed) ? listed : [];
                        const candNorms = [
                          normArBrand(snap?.titoStudioClinicId),
                          normArBrand(snap?.id),
                          normArBrand(snap?.slug),
                          normArBrand(snap?.name),
                          normArBrand(targetQuery),
                          normArBrand(liveBrandName),
                          normArBrand(liveBrandId),
                        ].filter(Boolean);
                        // 1) Exact match FIRST (prevents 2-letter names like "ai" from colliding with unrelated brands via .includes())
                        const matchStudioExact = listArr.find((s: any) => {
                          const sId = normArBrand(s?.id);
                          const sSlug = normArBrand(s?.slug || s?.landingPageConfig?.brandSlug);
                          const sName = normArBrand(s?.name);
                          const sEn = normArBrand(s?.englishName);
                          return candNorms.some(
                            (cn) =>
                              (sId && sId === cn) ||
                              (sSlug && sSlug === cn) ||
                              (sName && sName === cn) ||
                              (sEn && sEn === cn)
                          );
                        });
                        // 2) Substring fallback ONLY for names >= 4 chars (never "ai"!)
                        const matchStudioFuzzy = !matchStudioExact
                          ? listArr.find((s: any) => {
                              const sName = normArBrand(s?.name || s?.englishName);
                              return candNorms.some(
                                (cn) => sName && cn.length >= 4 && (sName.includes(cn) || cn.includes(sName))
                              );
                            })
                          : null;
                        const matchStudio = matchStudioExact || matchStudioFuzzy;
                        if (matchStudio?.id) clinicId = String(matchStudio.id);
                      } catch {}
                    }
                    if (!clinicId) {
                      clinicId = String(snap?.slug || snap?.id || targetQuery || liveBrandId || "").trim();
                    }

                    if (!clinicId) {
                      serverResponses.push({
                        id: call.id,
                        name: call.name,
                        response: {
                          ok: false,
                          status: "brand_not_linked",
                          error: "لم يتم العثور على معرّف البراند في الاستوديو — تأكد من اختيار البراند أولاً.",
                        },
                      });
                    } else {
                      const withTimeout = <T,>(p: Promise<T>, ms: number) =>
                        Promise.race([
                          p.catch(() => studioTimeoutSent as any),
                          new Promise<any>((r) => setTimeout(() => r(studioTimeoutSent), ms)),
                        ]);
                      const [connRaw, ytRaw, metaRaw]: [any, any, any] = await Promise.all([
                        withTimeout(titoStudioApi.getBrandConnectionsStatus(clinicId), 4500),
                        withTimeout(titoStudioApi.getYouTubeAnalytics(clinicId), 6000),
                        withTimeout(titoStudioApi.getMetaPageInsights(clinicId), 6000),
                      ]);
                      const connTimedOut = Boolean(connRaw?.__timedOut);
                      const ytTimedOut = Boolean(ytRaw?.__timedOut);
                      const metaTimedOut = Boolean(metaRaw?.__timedOut);
                      const connStatus = connTimedOut ? null : connRaw;
                      const ytAnalytics = ytTimedOut ? null : ytRaw;
                      const metaInsights = metaTimedOut ? null : metaRaw;

                      const ytChannelsFallback =
                        Array.isArray(ytAnalytics?.channels) && ytAnalytics.channels.length > 0
                          ? ytAnalytics.channels
                          : Array.isArray(connStatus?.youtubeChannels)
                            ? connStatus.youtubeChannels
                            : [];

                      const fbPosts = Array.isArray(metaInsights?.facebook?.recentPosts) ? metaInsights.facebook.recentPosts : [];
                      const igMedia = Array.isArray(metaInsights?.instagram?.recentMedia) ? metaInsights.instagram.recentMedia : [];
                      const totalRecentImpressions = fbPosts.reduce((s: number, p: any) => s + (Number(p?.impressions) || Number(p?.views) || 0), 0);
                      const totalRecentReach = fbPosts.reduce((s: number, p: any) => s + (Number(p?.reach) || 0), 0);
                      const viewsAvailable = fbPosts.some((p: any) => Number(p?.impressions || p?.views || p?.reach || 0) > 0);
                      const allTimedOut = connTimedOut && ytTimedOut && metaTimedOut;
                      const anyTimedOut = connTimedOut || ytTimedOut || metaTimedOut;
                      serverResponses.push({
                        id: call.id,
                        name: call.name,
                        response: {
                          ok: !allTimedOut,
                          fetchStatus: allTimedOut ? "timeout" : anyTimedOut ? "partial_timeout" : "ok",
                          ...(anyTimedOut
                            ? {
                                warning:
                                  "تعذر جلب بعض البيانات بسبب مهلة اتصال لحظية بالاستوديو — أخبر المستخدم أن الاتصال بالاستوديو تأخر لحظياً ولا تدّعِ أن القناة غير مربوطة!",
                              }
                            : {}),
                          brandName: snap?.name || targetQuery || liveBrandName || clinicId,
                          studioClinicId: clinicId,
                          facebook: metaInsights?.facebook
                            ? {
                                connected: Boolean(metaInsights.facebook.connected ?? connStatus?.facebook),
                                pageName: metaInsights.facebook.pageName || connStatus?.accounts?.metaPageName || "",
                                fans: Number(metaInsights.facebook.fans || 0),
                                followers: Number(metaInsights.facebook.followers || 0),
                                recentPostsCount: fbPosts.length,
                                totalRecentLikes: fbPosts.reduce((s: number, p: any) => s + (Number(p?.likes) || 0), 0),
                                totalRecentComments: fbPosts.reduce((s: number, p: any) => s + (Number(p?.comments) || 0), 0),
                                totalRecentShares: fbPosts.reduce((s: number, p: any) => s + (Number(p?.shares) || 0), 0),
                                totalRecentImpressions,
                                totalRecentReach,
                                topPost: metaInsights.facebook.topPost || null,
                                recentPosts: fbPosts.slice(0, 5),
                                viewsAvailable,
                                postsNote: metaInsights.facebook.postsNote || null,
                                note: metaInsights.facebook.note || (viewsAvailable ? undefined : "إحصائيات المشاهدات (read_insights) غير متوفرة لهذه الصفحة — يُرجى إعادة ربط صفحة ميتا لتفعيل صلاحية read_insights."),
                              }
                            : connTimedOut || metaTimedOut
                              ? { status: "timeout_unavailable", note: "انتهت مهلة الاتصال بالاستوديو لصفحة فيسبوك — أعد المحاولة لحظة." }
                              : { connected: Boolean(connStatus?.facebook), viewsAvailable: false },
                          instagram: metaInsights?.instagram
                            ? {
                                connected: Boolean(metaInsights.instagram.connected ?? connStatus?.instagram),
                                username: metaInsights.instagram.username || connStatus?.accounts?.instagramUsername || "",
                                followers: Number(metaInsights.instagram.followers || 0),
                                mediaCount: Number(metaInsights.instagram.mediaCount || 0),
                                recentMediaCount: igMedia.length,
                                totalRecentLikes: igMedia.reduce((s: number, m: any) => s + (Number(m?.likes) || 0), 0),
                                totalRecentComments: igMedia.reduce((s: number, m: any) => s + (Number(m?.comments) || 0), 0),
                                topMedia: metaInsights.instagram.topMedia || null,
                                recentMedia: igMedia.slice(0, 5),
                              }
                            : connTimedOut || metaTimedOut
                              ? { status: "timeout_unavailable", note: "انتهت مهلة الاتصال بالاستوديو لحساب إنستجرام." }
                              : { connected: Boolean(connStatus?.instagram) },
                          youtube: {
                            status: ytTimedOut && ytChannelsFallback.length === 0 ? "timeout_unavailable" : "ok",
                            channelsCount: ytChannelsFallback.length,
                            channels: ytChannelsFallback.slice(0, 6),
                          },
                        },
                      });
                    }
                  }
                } catch (socialErr: any) {
                  serverResponses.push({
                    id: call.id,
                    name: call.name,
                    response: { ok: false, error: socialErr?.message || "تعذر جلب تحليلات ميتا ويوتيوب" },
                  });
                }
              } else if (call?.name === "analyze_market_technicals") {
                if (!isAdminLiveSession) {
                  serverResponses.push({
                    id: call.id,
                    name: call.name,
                    response: { ok: false, error: "أداة التداول مخصصة حصرياً للماستر تيتو" },
                  });
                } else {
                  const sym = String(call?.args?.symbol || "BTCUSDT");
                  const tf = String(call?.args?.interval || "1h");
                  const tech = await analyzeMarketSymbol(sym, tf);
                  serverResponses.push({ id: call.id, name: call.name, response: tech });
                }
              } else {
                browserCalls.push(call);
              }
            }
            if (serverResponses.length > 0 && liveSession) {
              try {
                liveSession.sendToolResponse({ functionResponses: serverResponses });
              } catch {}
            }
            if (browserCalls.length > 0) {
              ws.send(JSON.stringify({ toolCall: { ...message.toolCall, functionCalls: browserCalls } }));
            }
          }
          if (message.serverContent?.turnComplete) {
            ws.send(JSON.stringify({ turnComplete: true }));
          }
          if (message.interactionStatus) {
            ws.send(JSON.stringify({ interactionStatus: message.interactionStatus }));
          }
        },
        onerror: (err: any) => {
          console.error("[Gemini Live Session Error]:", err?.message || err);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ error: err?.message || "Gemini Live API error" }));
          }
        },
        onclose: () => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          }
        },
      };

      try {
        liveSession = await ai.live.connect({
          model: "gemini-3.8-live",
          config: liveConfig,
          callbacks: liveCallbacks,
        });
      } catch (liveErr: any) {
        console.warn(`[Gemini Live] Primary model failed (${liveErr?.message}), trying gemini-3.8-live-extended-thinking...`);
        liveSession = await ai.live.connect({
          model: "gemini-3.8-live-extended-thinking",
          config: {
            ...liveConfig,
            thinkingConfig: { thinkingLevel: "low" },
          },
          callbacks: liveCallbacks,
        });
      }

      while (pendingMessages.length > 0) {
        const queued = pendingMessages.shift();
        if (queued) handleClientPayload(queued);
      }
    } catch (err: any) {
      console.warn("[Gemini Live Standby] Activating Autonomous Resilient Voice Streamer:", err?.message || err);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ status: "connected", mode: "smart-stream" }));
      }

      let audioChunksBuffer: Buffer[] = [];
      let silenceTimer: any = null;

      const processAccumulatedAudio = async () => {
        if (audioChunksBuffer.length === 0) return;
        const combinedPcm = Buffer.concat(audioChunksBuffer);
        audioChunksBuffer = [];
        if (combinedPcm.length < 3200) return;

        try {
          const wavBuffer = pcmToWavBuffer(combinedPcm, 16000);
          const base64Wav = wavBuffer.toString("base64");
          const ai = getServerAI();

          const transcribeResp = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [
              {
                role: "user",
                parts: [
                  { inlineData: { mimeType: "audio/wav", data: base64Wav } },
                  { text: "أنت أداة تفريغ صوتي دقيقة جداً. استخرج ما قيل في التسجيل باللهجة المصرية العامية فقط دون أي إضافات أو تعليق. إذا كان الصوت غير مفهوم أو صمت، اكتب: [صمت]." },
                ],
              },
            ],
          });
          const transcription = transcribeResp.text?.trim() || "";
          if (!transcription || transcription.includes("[صمت]")) return;

          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ inputTranscript: transcription }));
          }

          const replyResp = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [
              {
                role: "user",
                parts: [{ text: `أنت جارفيس (الظل الرقمي)، المساعد الذكي لمؤسس T2 Digital (ماستر تيتو). رد باقتضاب وسرعة وذكاء باللهجة المصرية الطبيعية الودودة.\nكلام المستخدم: ${transcription}` }],
              },
            ],
          });
          const replyText = replyResp.text?.trim() || "تمام يا ماستر تيتو، معاك وسامعك تمام.";
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ outputTranscript: replyText }));
          }

          const audioBuf = await synthesizeSpeechAudio({
            text: replyText,
            voice: voiceName,
            outputFormat: "raw-24khz-16bit-mono-pcm",
          });
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ audio: audioBuf.toString("base64"), turnComplete: true }));
          }
        } catch (pipeErr: any) {
          console.error("[Voice Stream Fallback Pipeline Error]:", pipeErr?.message || pipeErr);
        }
      };

      ws.on("message", async (raw) => {
        try {
          const data = JSON.parse(raw.toString());
          if (data.interrupted) {
            audioChunksBuffer = [];
            if (silenceTimer) clearTimeout(silenceTimer);
            return;
          }
          if (data.audio) {
            const chunk = Buffer.from(data.audio, "base64");
            audioChunksBuffer.push(chunk);
            if (silenceTimer) clearTimeout(silenceTimer);
            silenceTimer = setTimeout(processAccumulatedAudio, 1100);
          } else if (data.text) {
            const text = data.text;
            const ai = getServerAI();
            const replyResp = await ai.models.generateContent({
              model: "gemini-3.5-flash-lite",
              contents: [{ role: "user", parts: [{ text: `أنت جارفيس، المساعد الذكي لماستر تيتو. رد باقتضاب وسرعة وذكاء باللهجة المصرية.\n${text}` }] }],
            });
            const replyText = replyResp.text?.trim() || "تمام يا ماستر.";
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ outputTranscript: replyText }));
              const audioBuf = await synthesizeSpeechAudio({ text: replyText, voice: voiceName, outputFormat: "raw-24khz-16bit-mono-pcm" });
              ws.send(JSON.stringify({ audio: audioBuf.toString("base64"), turnComplete: true }));
            }
          }
        } catch {}
      });
    }
  });
}
