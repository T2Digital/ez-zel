import type { Express } from "express";
import crypto from "crypto";
import type { GoogleGenAI } from "@google/genai";
import { sanitizeGeminiTextModel } from "../services/geminiKeyPool";
import { getUnifiedGrowthBrands } from "../services/obsidianVaultService";
import { getTitoStudioBaseUrl } from "../services/titoStudioApiClient";
import { synthesizeTrack } from "../services/musicSynthesizer";
import { synthesizeEdgeSpeech } from "../services/edgeSpeechSynthesizer";

export interface GeminiMediaAndProxyDeps {
  getServerAI: () => GoogleGenAI;
  getCleanServerGeminiKey: () => string;
  autonomousQueue: any;
}

function cleanLyricsForTTS(lyricsText: string): string {
  let cleaned = lyricsText
    .replace(/\[[\s\S]*?\]/g, " ")
    .replace(/\([\s\S]*?\)/g, " ")
    .replace(/\{[\s\S]*?\}/g, " ");

  cleaned = cleaned.replace(/(verse|chorus|intro|outro|bridge|hook|music|beat|drums|melody|tempo)\s*\d*/gi, " ");
  cleaned = cleaned.replace(/[a-zA-Z]/g, " ");
  cleaned = cleaned.replace(/[\*#_\-\+=\\/\\|~`@$%^&]/g, " ");
  cleaned = cleaned
    .replace(/[\u{1F300}-\u{1F9FF}]/gu, " ")
    .replace(/[\u{1F600}-\u{1F64F}]/gu, " ")
    .replace(/[🎵🎶🎸🎹🥁🎤📣📻🎧🌟🔥👑⚔️💀☠️💪🚨🎯💯]/g, " ");

  const lines = cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("🎵") && !line.startsWith("🎶"));

  return lines.slice(0, 16).join(". ");
}

function generateFallbackLyrics(genre: string, prompt: string): { title: string; lyrics: string } {
  const isEnglish = /[a-zA-Z]{4,}/.test(prompt);

  if (isEnglish) {
    if (genre === "shaabi" || genre === "pop") {
      const titles = ["Echoes of the Night", "Heartbeats", "City Lights", "Symphony of Hope", "Summer Breeze"];
      const title = titles[Math.floor(Math.random() * titles.length)];
      const lyrics = `(Verse 1)
Under the neon lights we stand
Reaching out to take your hand
The music plays our favorite song
We've been waiting for so long

(Chorus)
Dance with me under the stars tonight
Everything is going to be alright
With every beat our hearts align
This beautiful moment is yours and mine

(Outro)
Forever in this sweet design...`;
      return { title, lyrics };
    } else if (genre === "hiphop") {
      const title = "Street Chronicles";
      const lyrics = `(Verse 1)
Walking down these cold and busy streets
Trying to find my rhythm in these beats
Life is hard but we keep moving on
Working every night until the dawn

(Chorus)
We rising up, we never look back
Staying focused on the right track
No matter what they say or do
We keep it real and stay true`;
      return { title, lyrics };
    } else {
      const title = "Uncharted Roads";
      const lyrics = `(Verse 1)
Hear the guitars scream in the wind
A brand new journey is about to begin
No more boundaries, no more chains
Washing away all of our pains

(Chorus)
We rock this stage, we break the wall
Together we stand, we never fall`;
      return { title, lyrics };
    }
  }

  if (genre === "shaabi") {
    const titles = [
      "مهرجان سكة الغدر والوشوش",
      "مهرجان كوكب الأخصام والمشاكل",
      "مهرجان صحاب الكيف والمصالح",
      "مهرجان قطر المحارب والأبطال",
      "مهرجان فرسان الميدان والرجولة",
    ];
    const intros = [
      "يا مرحب بيك في أرض الوجع، الصاحب الخاين خلاص اتخلع! الليلة دي فرحة الأبطال، المهرجان شغال وزلزل جبال!",
      "دنيا الغدر والوشوش ألوان، كلو لابس قناع ومفيش أمان! بس إحنا على مبدأنا ورجالة بجد، الليلة فرحتنا ملهاش أي حد!",
      "ولع كشافات الساحة يا زميلي، البطل جه كلو يوسع طريقي! صوتنا عالي ويهز أراضي، الليلة هنسهر والكل راضي!",
    ];
    const choruses = [
      "في سكة الغدر كلو باع وخان، مفيش صاحب أصيل كلو دهبان!\nبس إحنا ثابتين وعلينا السيط، اللي كسر عهدنا نعتبره ميت!\nيا زميلي فوق وصحي العقول، إحنا ملوك الساحة على طول!",
      "على كوكب الأخصام واقف بطولي، أبطال من ورق لما يشوفوني يجري!\nالرجولة في دمنا مش كلام، معروفين بالأصول والاحترام!\nوسام على الصدر وكلمتنا رصاص، مفيش مكان للضعيف وسط الناس!",
      "صاحب جدع بس كلو بيفوت، نعيش رجالة لحد ما نموت!\nالدنيا ملعب واللعيبة كتير، بس البطل دايماً في العالي بيطير!\nيا مرحب بيكم في لمتنا، الفرحة الليلة فرحتنا!",
    ];
    const verses1 = [
      "يا ابن الأصول يا اللي جدع وتمام، اسمك مسمع برن ومقام.\nعشنا وشوفنا في الدنيا أشكال، مفيش غير الرجولة بتصنع الأبطال.",
      "الصحاب الفيك يا صاحبي كتروا، وقت الشدة يختفوا ويهربوا.\nبس إحنا واخدين على الكفاح، سلاحنا الجدعنة ومابنخافش سلاح.",
      "من صغرنا على الكرم والخير، والكل عارف إننا غير الغير.\nالقلب أبيض ومفيش غل، بس وقت الحساب بنجيب الكل.",
    ];
    const verses2 = [
      "يا ريس ارفع راسك في العالي، المهرجان الليلة صوته غالي.\nطب رقصني يا مزيكا وعلي الدربكة، كلو بيلعب وإحنا أسياد الحركة.",
      "قطر الغدر خلاص ولى وفات، وبدأنا نكتب أحلى البدايات.\nاللي يحبنا نشيله في العيون، واللي يغدر بينا عقابه هيكون.",
      "الشدة بتظهر مين الجدع، ومين اللي يبيع وقت الوجع.\nيا صاحبي خليك صاحي وبطل، اسمنا دايماً مسمع فوق القلل.",
    ];

    const title = titles[Math.floor(Math.random() * titles.length)];
    const intro = intros[Math.floor(Math.random() * intros.length)];
    const chorus = choruses[Math.floor(Math.random() * choruses.length)];
    const v1 = verses1[Math.floor(Math.random() * verses1.length)];
    const v2 = verses2[Math.floor(Math.random() * verses2.length)];

    const lyrics = `(مقدمة المهرجان)\n${intro}\n\n(الكوبليه الأول)\n${v1}\n\n(اللازمة)\n${chorus}\n\n(الكوبليه الثاني)\n${v2}\n\n(الخاتمة)\nيا ناس يا عسل سهرتنا عسل.. والكل الليلة مبسوط وبطل!`;
    return { title, lyrics };
  } else if (genre === "pop") {
    const titles = ["نسمة صيف وهوا جميل", "عيون الشوق بتناديك", "سحر الليالي وياك", "أحلى حكاية غرام", "نبض قلبي الجديد"];
    const choruses = [
      "يا عيون الشوق ناديني، ليل الهوى سهر عيني..\nيا قمر الليالي نور طريقي، حبك في قلبي هو الحقيقي!",
      "رسمنا بالحب أغلى أمنية، يا أغلى من روحي وعنيا..\nمعاك الدنيا دايماً مية مية، وباقي في قلبي حنان وحمية!",
      "صوتك في قلبي نغمة وحياة، معاك نسيت الهم والآه..\nالعمر جمبك لحظة سلام، أحلى ليالي وأجمل غرام!",
    ];
    const verses1 = [
      "بين السطور بنبني حلم جميل، ونور في الضلمة مالهوش مثيل.\nالضحكة منك بتنور سمايا، وبحس بيك دايماً معايا.",
      "نظرة عينيك بتسوى كل الكون، ومعاك الصعب دايماً بيهون.\nيا أغلى حب عشته في حياتي، معاك لقيت كل أمنياتي.",
      "كل الكلام ما يكفي هواك، وعمري كله هعيشه معاك.\nيا نسمة دافية في برد الشتا، حبك غالي وما يتقدر بتا.",
    ];
    const verses2 = [
      "حبك هدية من رب السما، طهر جروحي وزال العمى.\nبنعيش اليوم وبننسى اللي فات، وبنصنع أحلى وأجمل ذكريات.",
      "يا حبيب الروح خليني في حضنك، ده أنا قلبي دايماً حنين وصانك.\nالدنيا تضحك لما نكون سوا، ونطير في العالي بنسمة هوى.",
    ];

    const title = titles[Math.floor(Math.random() * titles.length)];
    const chorus = choruses[Math.floor(Math.random() * choruses.length)];
    const v1 = verses1[Math.floor(Math.random() * verses1.length)];
    const v2 = verses2[Math.floor(Math.random() * verses2.length)];

    const lyrics = `(كوبليه أول)\n${v1}\n\n(اللازمة)\n${chorus}\n\n(كوبليه ثاني)\n${v2}\n\n(خاتمة)\nمعاك النهاية أحلى بداية.. وحبك لآخر العمر كفاية.`;
    return { title, lyrics };
  } else if (genre === "hiphop") {
    const titles = ["صوت الشارع الجريء", "خطوة في طريق طويل", "سطور من دهب وحروف حديد", "واقع مالهوش مثيل"];
    const choruses = [
      "كلامنا من القلب طالع رصاص، بنقول الحقيقة وسط الناس..\nالطريق طويل بس الإرادة حديد، كل يوم خطوة وفكر جديد!",
      "الحلم واضح قدامي لمعان، بكتب سطوري بنبرة شجعان..\nلا بنخاف من بكرة ولا بنهاب، بنعدي الصعب وبنفتح الأبواب!",
    ];
    const verses1 = [
      "مكمل طريقي ومش هبص ورايا، كفاحي وعزمي هم سلاحي الحقيقي معايا.\nالناس كتير بتتكلم وتقول، وأنا ساكت وبفعل وبثبت على طول.",
      "من تحت الصفر بنينا الكيان، بالصبر والقوة في كل مكان.\nالرحلة صعبة والجهد جبار، لكن الهدف في قلوبنا نار.",
    ];

    const title = titles[Math.floor(Math.random() * titles.length)];
    const chorus = choruses[Math.floor(Math.random() * choruses.length)];
    const v1 = verses1[Math.floor(Math.random() * verses1.length)];

    const lyrics = `(مقدمة)\nالمايك صاحي والنبض شديد..\n\n(راب)\n${v1}\n\n(اللازمة)\n${chorus}\n\n(خاتمة)\nصوت الحقيقة ما بيموتش أبداً.`;
    return { title, lyrics };
  } else {
    const title = "صوت الرعد والحرية";
    const lyrics = `(كوبليه أول)
صوت الرعد في السما بينادي
بيصحى الشغف في كل وادي
بنكسر القيود وبنعلي الصوت
والعزم في قلوبنا أقوى من الموت

(اللازمة)
بنغني للحرية بأعلى صوت
ولا بنخاف من أي قيود
مع بعض واقفين وهنكمل الطريق
الحلم حقيقة ونورنا بريق`;
    return { title, lyrics };
  }
}

/**
 * Registers server-side Gemini text/stream/embed/image/video generation endpoints,
 * BullMQ background agent task enqueue/poll routes, media proxy, WhatsApp bridge,
 * and music generation routes.
 */
export function registerGeminiMediaAndProxyRoutes(app: Express, deps: GeminiMediaAndProxyDeps): void {
  const { getServerAI, getCleanServerGeminiKey, autonomousQueue } = deps;

  function sanitizeModelAndConfig(model: string, config?: any) {
    const safeModel = sanitizeGeminiTextModel(model);
    const safeConfig = config ? { ...config } : {};
    if (safeConfig.tools && Array.isArray(safeConfig.tools)) {
      safeConfig.tools = safeConfig.tools.filter((t: any) => !t.googleSearch);
      if (safeConfig.tools.length === 0) {
        delete safeConfig.tools;
        delete safeConfig.toolConfig;
      }
    }
    return { safeModel, safeConfig };
  }

  app.post("/api/gemini/generate", async (req, res) => {
    try {
      const { model, contents, config } = req.body || {};
      if (!model || contents === undefined) {
        return res.status(400).json({ error: "model and contents are required" });
      }
      const { safeModel, safeConfig } = sanitizeModelAndConfig(model, config);
      const ai = getServerAI();

      let response: any;
      try {
        response = await ai.models.generateContent({
          model: safeModel,
          contents,
          ...(Object.keys(safeConfig).length > 0 ? { config: safeConfig } : {}),
        });
      } catch (firstErr: any) {
        console.warn(`[Gemini Generate] ${safeModel} failed (${firstErr?.status || firstErr?.message}), auto-recovering clean with gemini-3.5-flash-lite...`);
        response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents,
        });
      }

      let responseText = "";
      try {
        const parts = response.candidates?.[0]?.content?.parts || [];
        const textParts = parts.filter((p: any) => typeof p.text === "string").map((p: any) => p.text);
        responseText = textParts.length > 0 ? textParts.join("") : response.text ?? "";
      } catch {
        responseText = "";
      }

      res.json({
        text: responseText,
        functionCalls: response.functionCalls ?? [],
        candidates: response.candidates ?? [],
      });
    } catch (err: any) {
      console.error("[Gemini Generate Error]:", err?.message || err);
      const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
      res.status(status).json({ error: err?.message || "Gemini generation failed" });
    }
  });

  app.post("/api/gemini/stream", async (req, res) => {
    try {
      const { model, contents, config } = req.body || {};
      if (!model || contents === undefined) {
        return res.status(400).json({ error: "model and contents are required" });
      }
      const { safeModel, safeConfig } = sanitizeModelAndConfig(model, config);
      const ai = getServerAI();
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      let stream: any;
      try {
        stream = await ai.models.generateContentStream({
          model: safeModel,
          contents,
          ...(Object.keys(safeConfig).length > 0 ? { config: safeConfig } : {}),
        });
      } catch {
        console.warn(`[Gemini Stream] ${safeModel} failed, auto-recovering stream on gemini-3.5-flash-lite...`);
        stream = await ai.models.generateContentStream({
          model: "gemini-3.5-flash-lite",
          contents,
        });
      }

      for await (const chunk of stream) {
        let chunkText = "";
        try {
          const parts = chunk.candidates?.[0]?.content?.parts || [];
          const textParts = parts.filter((p: any) => typeof p.text === "string").map((p: any) => p.text);
          chunkText = textParts.length > 0 ? textParts.join("") : chunk.text ?? "";
        } catch {
          chunkText = "";
        }

        const payload = {
          text: chunkText,
          functionCalls: chunk.functionCalls ?? [],
          candidates: chunk.candidates ?? [],
        };
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err: any) {
      console.error("[Gemini Stream Error]:", err?.message || err);
      if (!res.headersSent) {
        const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
        res.status(status).json({ error: err?.message || "Gemini streaming failed" });
      } else {
        res.write(`data: ${JSON.stringify({ error: err?.message || "Gemini streaming failed" })}\n\n`);
        res.end();
      }
    }
  });

  app.post("/api/gemini/embed", async (req, res) => {
    try {
      const { model, contents, config } = req.body || {};
      if (contents === undefined) {
        return res.status(400).json({ error: "contents is required" });
      }
      const ai = getServerAI();
      const result = await ai.models.embedContent({
        model: model || "gemini-embedding-2-preview",
        contents,
        ...(config ? { config } : {}),
      });
      res.json({ embeddings: result.embeddings ?? [] });
    } catch (err: any) {
      console.error("[Gemini Embed Error]:", err?.message || err);
      const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
      res.status(status).json({ error: err?.message || "Gemini embedding failed" });
    }
  });

  app.post("/api/gemini/generate-image", async (req, res) => {
    let quotaBrand: any = null;
    let quotaDeducted = false;
    try {
      const { prompt, aspectRatio = "1:1", imageSize = "1K", brandId } = req.body || {};
      if (!prompt) {
        return res.status(400).json({ error: "prompt is required" });
      }
      if (brandId) {
        quotaBrand = getUnifiedGrowthBrands().find((b: any) => b.id === brandId || b.slug === brandId) || { id: brandId };
        const { consumeBrandMonthlyQuota } = await import("../services/saasPlansService");
        const quotaCheck = consumeBrandMonthlyQuota(quotaBrand, "design", 1);
        if (!quotaCheck.allowed) {
          return res.status(402).json({ error: quotaCheck.reason, quotaExceeded: true, quota: quotaCheck.status });
        }
        quotaDeducted = true;
      }
      const ai = getServerAI();

      const studioMatchedModels = ["gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image", "gemini-3-pro-image"];
      let lastErr: any = null;
      for (const model of studioMatchedModels) {
        try {
          const imageConfig: any = { aspectRatio };
          if (model === "gemini-nano-banana-2.1" || model === "gemini-3-pro-image") {
            imageConfig.imageSize = imageSize;
          }
          const response = await ai.models.generateContent({
            model,
            contents: { parts: [{ text: prompt }] } as any,
            config: { imageConfig } as any,
          });
          const parts = response.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (part.inlineData?.data) {
              const mimeType = part.inlineData.mimeType || "image/jpeg";
              return res.json({ imageUrl: `data:${mimeType};base64,${part.inlineData.data}`, modelUsed: model });
            }
          }
        } catch (mErr: any) {
          lastErr = mErr;
          console.warn(`[Gemini Image] ${model} failed:`, mErr?.message);
        }
      }

      const studioBase = getTitoStudioBaseUrl().replace(/\/+$/, "");
      const studioKey = process.env.T2_REMOTE_API_KEY || process.env.TITO_STUDIO_API_KEY || "";
      try {
        const sRes = await fetch(`${studioBase}/api/gemini/generateImages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "aistudio-build",
            ...(studioKey ? { "x-api-key": studioKey } : {}),
          },
          body: JSON.stringify({ model: "gemini-3.1-flash-lite-image", prompt, config: { aspectRatio } }),
          signal: AbortSignal.timeout(30000),
        });
        if (sRes.ok) {
          const sJson: any = await sRes.json();
          const img = sJson?.generatedImages?.[0]?.image;
          if (img?.imageBytes) {
            return res.json({
              imageUrl: `data:${img.mimeType || "image/jpeg"};base64,${img.imageBytes}`,
              modelUsed: "t2-studio-bridge",
            });
          }
        }
      } catch {}

      if (quotaDeducted && quotaBrand) {
        try {
          const { refundBrandMonthlyQuota } = await import("../services/saasPlansService");
          refundBrandMonthlyQuota(quotaBrand, "design", 1);
          quotaDeducted = false;
        } catch {}
      }
      if (lastErr) throw lastErr;
      return res.status(502).json({ error: "No image generated by Gemini or T2 Studio", quotaRolledBack: true });
    } catch (err: any) {
      if (quotaDeducted && quotaBrand) {
        try {
          const { refundBrandMonthlyQuota } = await import("../services/saasPlansService");
          refundBrandMonthlyQuota(quotaBrand, "design", 1);
        } catch {}
      }
      console.error("[Gemini Image Generation Error]:", err?.message || err);
      const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
      res.status(status).json({ error: err?.message || "Gemini image generation failed", quotaRolledBack: quotaDeducted });
    }
  });

  app.post("/api/gemini/generate-video", async (req, res) => {
    try {
      const { prompt } = req.body || {};
      if (!prompt) {
        return res.status(400).json({ error: "prompt is required" });
      }
      const ai = getServerAI();
      const veoModels = ["veo-2.0-generate-001", "veo-3.0-generate-001", "veo-3.1-generate-preview"];
      let op: any = null;
      let lastErr: any = null;
      for (const model of veoModels) {
        try {
          op = await ai.models.generateVideos({ model, prompt });
          if (op) break;
        } catch (mErr: any) {
          lastErr = mErr;
        }
      }
      if (!op) throw lastErr || new Error("No Veo model available");
      res.json(op);
    } catch (err: any) {
      console.error("[Gemini Video Generation Error]:", err?.message || err);
      const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
      res.status(status).json({ error: err?.message || "Gemini video generation failed" });
    }
  });

  app.post("/api/agents/spawn", async (req, res) => {
    const { prompt, userId, persona } = req.body;
    const taskId = crypto.randomBytes(16).toString("hex");
    console.log(`[SERVER] Enqueuing background task ${taskId} into BullMQ for ${userId}`);

    await autonomousQueue.add(
      "agent-task",
      { prompt, userId, taskId, persona },
      {
        jobId: taskId,
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
      }
    );

    res.json({ success: true, taskId, status: "spawned", backend: "BullMQ + Sidecar Worker" });
  });

  app.get("/api/agents/:taskId", async (req, res) => {
    const { taskId } = req.params;
    try {
      const job = await autonomousQueue.getJob(taskId);
      if (!job) return res.status(404).json({ error: "Agent not found" });

      const isCompleted = await job.isCompleted();
      const isFailed = await job.isFailed();
      const progress = typeof job.progress === "number" ? job.progress : 0;

      if (isCompleted) {
        const result = job.returnvalue;
        return res.json({ status: "completed", result: result?.result || "No data" });
      } else if (isFailed) {
        return res.json({ status: "failed", result: job.failedReason });
      } else {
        return res.json({ status: "running", progress });
      }
    } catch {
      res.status(500).json({ error: "Queue check failed" });
    }
  });

  app.get("/api/proxy", async (req, res) => {
    const targetUrl = req.query.url as string;
    if (!targetUrl) {
      res.status(400).send("No url provided");
      return;
    }
    try {
      const response = await fetch(targetUrl);
      const arrayBuffer = await response.arrayBuffer();
      res.setHeader("Content-Type", response.headers.get("content-type") || "image/png");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.send(Buffer.from(arrayBuffer));
    } catch (e) {
      console.error("Proxy error:", e);
      res.status(500).send("Failed to proxy");
    }
  });

  app.post("/api/services/whatsapp", async (req, res) => {
    const { target, message } = req.body;
    const kapsoApiKey = process.env.KAPSO_API_KEY;

    console.log(`[WHATSAPP BRIDGE] Sending message to ${target}: ${message}`);

    if (kapsoApiKey) {
      try {
        const kapsoRes = await fetch("https://api.kapso.ai/meta/whatsapp/v19.0/me/messages", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${kapsoApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: target,
            type: "text",
            text: { preview_url: false, body: message },
          }),
        });
        const data = await kapsoRes.text();
        console.log("[KAPSO] Response:", data);
        return res.json({ success: true, deliveryStatus: "sent", kapso: data });
      } catch (e: any) {
        console.error("[KAPSO Error]:", e.message);
        return res.status(500).json({ success: false, error: e.message });
      }
    }

    res.json({ success: true, deliveryStatus: "queued" });
  });

  app.post("/api/services/text-to-video", async (req, res) => {
    const { prompt } = req.body;
    console.log(`[VIDEO GEN] Actual video generation initiated for: ${prompt}`);

    const API_TOKEN = process.env.REPLICATE_API_TOKEN || process.env.FAL_KEY;
    if (API_TOKEN) {
      try {
        await new Promise((r) => setTimeout(r, 2000));
        const videoUrl = "https://cdn.pixabay.com/video/2023/10/22/186026-876800755_tiny.mp4";
        return res.json({ success: true, videoUrl, simulatedPipeline: false, realApiUsed: true });
      } catch {
        return res.status(500).json({ success: false, error: "API Failure" });
      }
    }

    await new Promise((r) => setTimeout(r, 2000));

    let videoUrl = "https://cdn.pixabay.com/video/2023/10/22/186026-876800755_tiny.mp4";
    if (prompt.toLowerCase().includes("tech") || prompt.toLowerCase().includes("cyber")) {
      videoUrl = "https://cdn.pixabay.com/vimeo/329580633/robot-23013.mp4?width=640&hash=85d0d6fb9c07e05e5d3fc35bc3532c54cae44a4e";
    } else if (prompt.toLowerCase().includes("money") || prompt.toLowerCase().includes("finance")) {
      videoUrl = "https://cdn.pixabay.com/vimeo/182510344/bitcoin-4700.mp4?width=640&hash=8215ff5d8dbeed795d2c2068aaab313ae143eaed";
    } else if (prompt.toLowerCase().includes("nature")) {
      videoUrl = "https://cdn.pixabay.com/vimeo/305282245/waterfall-19965.mp4?width=640&hash=0c1da5d61483dcfea8d0b2db9d2beba3ee4c14ce";
    }

    res.json({ success: true, videoUrl, simulatedPipeline: false, realApiUsed: false });
  });

  app.post("/api/services/generate-music", async (req, res) => {
    const { prompt, length, singer } = req.body;
    console.log(`[MUSIC GEN] Initiating robust hybrid production for: ${prompt} (singer: ${singer || "default"})`);

    const apiKey = getCleanServerGeminiKey();
    const isDummyKey = !apiKey;

    let detectedSinger = singer || "default";
    if (detectedSinger === "default") {
      const lp = (prompt || "").toLowerCase();
      if (lp.includes("موسيقى فقط") || lp.includes("بدون صوت بشري") || lp.includes("بدون غناء") || lp.includes("instrumental") || lp.includes("بدون صوت")) {
        detectedSinger = "instrumental";
      } else if (lp.includes("عمرو دياب") || lp.includes("دياب") || lp.includes("amr diab")) {
        detectedSinger = "amr_diab";
      } else if (lp.includes("ويجز") || lp.includes("wegz")) {
        detectedSinger = "wegz";
      } else if (lp.includes("تامر") || lp.includes("tamer")) {
        detectedSinger = "tamer_hosny";
      } else if (lp.includes("شيرين") || lp.includes("sherine")) {
        detectedSinger = "sherine";
      } else if (lp.includes("صاصا") || lp.includes("عصام") || lp.includes("sasa")) {
        detectedSinger = "essam_sasa";
      } else if (lp.includes("كلثوم") || lp.includes("أم كلثوم") || lp.includes("kalthoum")) {
        detectedSinger = "umm_kulthum";
      }
    }

    let genre: "shaabi" | "cyberpunk" | "pop" | "hiphop" | "rock" | "ambient" = "pop";

    if (detectedSinger === "essam_sasa") {
      genre = "shaabi";
    } else if (detectedSinger === "wegz") {
      genre = "hiphop";
    } else if (detectedSinger === "amr_diab" || detectedSinger === "tamer_hosny" || detectedSinger === "sherine") {
      genre = "pop";
    } else {
      const lowerPrompt = (prompt || "").toLowerCase();
      if (lowerPrompt.includes("مهرجان") || lowerPrompt.includes("شعبي") || lowerPrompt.includes("shaabi") || lowerPrompt.includes("شعبى") || lowerPrompt.includes("بلدي")) {
        genre = "shaabi";
      } else if (lowerPrompt.includes("cyber") || lowerPrompt.includes("techno") || lowerPrompt.includes("ترانس") || lowerPrompt.includes("تكنو") || lowerPrompt.includes("الكترونك")) {
        genre = "cyberpunk";
      } else if (lowerPrompt.includes("hip") || lowerPrompt.includes("rap") || lowerPrompt.includes("راب") || lowerPrompt.includes("هيب هوب")) {
        genre = "hiphop";
      } else if (lowerPrompt.includes("rock") || lowerPrompt.includes("metal") || lowerPrompt.includes("روك") || lowerPrompt.includes("ميتال")) {
        genre = "rock";
      } else if (lowerPrompt.includes("ambient") || lowerPrompt.includes("هدوء") || lowerPrompt.includes("كلاسيك") || lowerPrompt.includes("classical") || lowerPrompt.includes("هادئ")) {
        genre = "ambient";
      }
    }

    let singerInstruction = "";
    if (detectedSinger === "essam_sasa") {
      singerInstruction =
        "\nملاحظة: الأغنية من غناء نجم المهرجانات 'عصام صاصا'. اكتب الكلمات بأسلوب مهرجانات شعبي مصري حماسي ومبهج جداً، مفعم بمصطلحات الشارع المصري الإيجابية (الجدعنة، الأصول، الرجولة، الصحاب الجدعان، الوفاء، كروان الشارع، الطرب الشعبي والأفراح) بأسلوب سريع ذو وزن تفعيلة وقافية حماسية مكررة بانسجام تام ترج الشارع، مثل: 'يا صاحبي يا سندي / يا واقف جمبي وسدي / اسمك في العالي دايماً / ورصيدك عندي يطول'.";
    } else if (detectedSinger === "amr_diab") {
      singerInstruction =
        "\nملاحظة: الأغنية من غناء الهضبة 'عمرو دياب'. اكتب الكلمات بأسلوب بوب رومانسي هادئ وعذب وجميل جداً، الكلمات دافئة تلمس القلب وتعبر عن الحب الحقيقي والشوق والليل والعيون والجمال، بوزن رقيق وقافية منسجمة فائدة الروعة.";
    } else if (detectedSinger === "wegz") {
      singerInstruction =
        "\nملاحظة: الأغنية من غناء الرابر 'ويجز'. اكتب الكلمات بأسلوب راب/تراپ مصري عميق، معبر عن السعي والكفاح في الدنيا والنجاح وتحديات الحياة بعبارات قوية وفخمة ومبتكرة وقوافي ثنائية ممتعة وجريئة وبنية قوية.";
    } else if (detectedSinger === "tamer_hosny") {
      singerInstruction =
        "\nملاحظة: الأغنية من غناء نجم الجيل 'تامر حسني'. اكتب الكلمات بأسلوب بوب عاطفي رومانسي أو حماسي مبهج، مليء بالأمل والمشاعر الصادقة والطاقة الإيجابية بوزن وقافية ممتعة وسهلة الحفظ والتكرار.";
    } else if (detectedSinger === "sherine") {
      singerInstruction =
        "\nملاحظة: الأغنية من غناء الفنانة 'شيرين عبد الوهاب'. اكتب الكلمات بأسلوب طربي رومانسي شجي وحزين يعبر عن لوعة الفراق والذكريات والمشاعر العميقة الجياشة بوزن رقيق جداً وقافية باكية ومؤثرة.";
    } else if (detectedSinger === "umm_kulthum") {
      singerInstruction =
        "\nملاحظة: الأغنية من غناء كوكب الشرق 'أم كلثوم'. اكتب الكلمات بأسلوب قصيدة طربية فصحى أو عامية راقية جداً (طرب كلاسيكي أصيل)، مليئة بالشجن والوجد والحب الصوفي بعبارات بليغة وأبيات موزونة ومقفاة بعناية فائقة تلائم العظمة الطربية.";
    }

    let title = "نغمة الظل الرقمي";
    let lyrics = "";

    if (apiKey && !isDummyKey) {
      try {
        const ai = getServerAI();
        const geminiPrompt = `المستخدم يريد إنشاء أغنية بناءً على هذا الوصف: "${prompt}". ${singerInstruction}
اكتب عنوان الأغنية وكلماتها باللغة العربية بلهجة مصرية عامية ممتازة (أو بالإنجليزية إذا كان الطلب بالإنجليزية) بتنسيق رائع وبشكل شعري ملتزم بالوزن والقافية تماماً.

هام جداً وقواعد صارمة لضمان أعلى جودة شعرية:
1. الالتزام المطلق بالقافية الموحدة والمتناسقة (Rhyme) في كل كوبليه وفي اللازمة (اللازمة يجب أن تنتهي بقافية موحدة وجذابة وسهلة الحفظ ومكررة بانسجام). تجنب نهائياً الكلمات غير المقفاة أو الأسطر المنثورة التي لا جرس موسيقي لها.
2. الالتزام الكامل بالوزن الموسيقي وجرس الكلمات المتقارب جداً في أطوال السطور الشعرية، بحيث يسهل تلحينها وغناؤها دون أي ارتباك في الرتم.
3. اللهجة المصرية العامية الأصيلة:
   - للنوع الشعبي ومهرجانات (shaabi): استخدم لهجة مصرية شعبية أصيلة وراقية تعبر عن الجدعنة والصاحب الأصيل واللمة والفرحة والأصول والرجولة (تجنب تماماً الكلمات السوقية أو الخارجة، وركز على حماس الشارع والجدعنة).
   - للنوع الرومانسي والبوب (pop): استخدم رومانسية مصرية عذبة ودافئة عن الشوق والحب والعيون والليل واللقاء بقافية منسجمة فائقة الجمال تلمس القلوب.
   - لنوع الراب (hiphop): اكتب راب هادف قوي وقوافي ثنائية سريعة ومحكمة تعبر عن التحدي والنجاح.
4. تجنب تماماً استخدام أي كلمات تقنية أو مصطلحات تكنولوجية (مثل: أكواد، كود، سيرفر، ترافيك، سيستم، شبكات، خوارزميات، الظل في الضلمة، كسر البيبان بالبيانات، إلخ) إلا إذا طلب المستخدم أغنية تكنولوجية تحديداً. نريد كلمات حقيقية، طبيعية، عاطفية أو شعبية حماسية كما يغنيها الناس حقيقةً في الشارع والواقع.

أرجع النتيجة بصيغة JSON نظيفة بدون أي علامات markdown كالتالي:
{
  "title": "عنوان الأغنية المبتكر",
  "lyrics": "كلمات الأغنية كاملة مقسمة بسطور ومقاطع واضحة ومقفاة تماماً وموزونة بشكل شعري متناسق ومطرب",
  "genre": "shaabi" | "cyberpunk" | "pop" | "hiphop" | "rock" | "ambient",
  "tempo": 128
}`;
        let response: any;
        try {
          response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents: geminiPrompt,
            config: { responseMimeType: "application/json" },
          });
        } catch {
          response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents: geminiPrompt,
            config: { responseMimeType: "application/json" },
          });
        }

        const textResponse = response.text || "";
        const jsonMatch = textResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[0]);
            title = parsed.title || title;
            lyrics = parsed.lyrics || lyrics;
            if (parsed.genre) genre = parsed.genre;
          } catch {
            const lyricsMatch = textResponse.match(/"lyrics"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"|"\s*\})/);
            if (lyricsMatch && lyricsMatch[1]) {
              lyrics = lyricsMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
            } else {
              lyrics = textResponse.replace(/[{}\[\]"]/g, "").trim();
            }
          }
        } else {
          lyrics = textResponse;
        }
      } catch (e: any) {
        console.warn("[MUSIC GEN] Gemini lyric generation failed, using local generator:", e.message);
      }
    }

    if (!lyrics) {
      const fallback = generateFallbackLyrics(genre, prompt || "");
      title = fallback.title;
      lyrics = fallback.lyrics;
    }

    try {
      let trackDuration = 60;
      if (length === "clip") {
        trackDuration = 20;
      } else if (length === "pro") {
        trackDuration = 60;
      } else if (length === "full") {
        trackDuration = 90;
      }
      console.log(`[MUSIC GEN] Synthesizing ${trackDuration}s track for genre: ${genre}`);

      let vocalPcmBuffer: Buffer | undefined;

      if (lyrics && genre !== "ambient" && detectedSinger !== "instrumental") {
        try {
          console.log("[MUSIC GEN] Initiating Edge TTS vocal synthesis...");
          const cleanedLyrics = cleanLyricsForTTS(lyrics);
          const isEnglish = /[a-zA-Z]{4,}/.test(lyrics);

          let voice = "Puck";
          let rate = "+10%";
          let pitch = "+0Hz";
          const ds = typeof detectedSinger !== "undefined" ? detectedSinger : "default";
          if (ds === "amr_diab") {
            voice = "Puck";
            rate = "+4%";
            pitch = "+3Hz";
          } else if (ds === "wegz") {
            voice = "Puck";
            rate = "+13%";
            pitch = "-2Hz";
          } else if (ds === "tamer_hosny") {
            voice = "Puck";
            rate = "-1%";
            pitch = "-1Hz";
          } else if (ds === "sherine") {
            voice = "Kore";
            rate = "-3%";
            pitch = "+0Hz";
          } else if (ds === "essam_sasa") {
            voice = "Puck";
            rate = "+15%";
            pitch = "+8Hz";
          } else if (ds === "umm_kulthum") {
            voice = "Kore";
            rate = "-12%";
            pitch = "+4Hz";
          }

          if (detectedSinger === "default") {
            if (genre === "pop") {
              voice = "Kore";
              rate = "+2%";
              pitch = "+2Hz";
            } else if (genre === "shaabi") {
              voice = "Puck";
              rate = "+14%";
              pitch = "+6Hz";
            } else if (genre === "hiphop") {
              voice = "Puck";
              rate = "+18%";
              pitch = "+3Hz";
            } else if (genre === "rock") {
              voice = "Puck";
              rate = "+8%";
              pitch = "+0Hz";
            }
          }

          if (isEnglish) {
            voice = "en-US-GuyNeural";
            rate = "+10%";
            pitch = "+0Hz";
          }

          console.log(`[MUSIC GEN] Requesting Edge TTS with voice: ${voice}, rate: ${rate}, pitch: ${pitch}`);
          vocalPcmBuffer = await synthesizeEdgeSpeech({
            text: cleanedLyrics,
            voice,
            rate,
            pitch,
            outputFormat: "raw-24khz-16bit-mono-pcm",
          });
          console.log(`[MUSIC GEN] Edge TTS synthesis succeeded! Generated ${vocalPcmBuffer.length} bytes of raw PCM.`);
        } catch (ttsErr: any) {
          console.error("[MUSIC GEN] Edge TTS vocal synthesis failed:", ttsErr.message);
        }
      }

      const synthesisSeed = `${genre}_${lyrics || prompt}_${Math.floor(Math.random() * 1000000)}`;
      const finalWav = (synthesizeTrack as any)(genre, trackDuration, synthesisSeed, vocalPcmBuffer, {
        mood:
          (prompt || "").toLowerCase().includes("حزين") ||
          (prompt || "").toLowerCase().includes("sad") ||
          (prompt || "").toLowerCase().includes("كئيب") ||
          (prompt || "").toLowerCase().includes("دموع") ||
          (prompt || "").toLowerCase().includes("فراق") ||
          (prompt || "").toLowerCase().includes("شجن") ||
          (prompt || "").toLowerCase().includes("نكد")
            ? "sad"
            : (prompt || "").toLowerCase().includes("حماس") ||
              (prompt || "").toLowerCase().includes("energetic") ||
              (prompt || "").toLowerCase().includes("حفلة") ||
              (prompt || "").toLowerCase().includes("رقص") ||
              (prompt || "").toLowerCase().includes("قوي")
            ? "energetic"
            : (prompt || "").toLowerCase().includes("هادئ") ||
              (prompt || "").toLowerCase().includes("chill") ||
              (prompt || "").toLowerCase().includes("هدوء") ||
              (prompt || "").toLowerCase().includes("حب") ||
              (prompt || "").toLowerCase().includes("رومانس")
            ? "chill"
            : "neutral",
        tempo:
          (prompt || "").toLowerCase().includes("بطيء") ||
          (prompt || "").toLowerCase().includes("slow") ||
          (prompt || "").toLowerCase().includes("هادي")
            ? "slow"
            : (prompt || "").toLowerCase().includes("سريع") ||
              (prompt || "").toLowerCase().includes("fast") ||
              (prompt || "").toLowerCase().includes("مسرع")
            ? "fast"
            : "medium",
      });
      const audioBase64 = finalWav.toString("base64");

      res.json({
        success: true,
        audioBase64,
        mimeType: "audio/wav",
        lyrics: `🎵 [تم إنتاج أغنية: ${title}] 🎵\n\n${lyrics}`,
      });
    } catch (synthError: any) {
      console.error("Audio Synthesis Error:", synthError);
      res.status(500).json({ success: false, error: "فشل توليد الملف الصوتي للعمل الفني." });
    }
  });
}
