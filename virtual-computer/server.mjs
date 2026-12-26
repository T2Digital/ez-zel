import express from "express";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import http from "http";
import net from "net";
import { WebSocketServer } from "ws";
import { chromium } from "playwright";
import { Configuration as CrawleeConfig, RequestQueue } from "@crawlee/core";

const PORT = Number(process.env.PORT || 4100);
const WORKER_SECRET = String(process.env.VIRTUAL_COMPUTER_SECRET || "").trim();
const PROFILE_DIR = process.env.CHROME_PROFILE_DIR || "/data/chrome-profile";
const DOWNLOADS_DIR = process.env.DOWNLOADS_DIR || "/data/downloads";
const NOVNC_DIR = fs.existsSync("/usr/share/novnc") ? "/usr/share/novnc" : path.join(process.cwd(), "novnc");

fs.mkdirSync(PROFILE_DIR, { recursive: true });
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

const DOWNLOAD_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const DOWNLOAD_MAX_FILES = 30;

function pruneOldDownloads() {
  try {
    const entries = fs
      .readdirSync(DOWNLOADS_DIR)
      .map((name) => {
        const full = path.join(DOWNLOADS_DIR, name);
        const st = fs.statSync(full);
        return { name, full, isFile: st.isFile(), mtimeMs: st.mtimeMs };
      })
      .filter((e) => e.isFile)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    const now = Date.now();
    entries.forEach((entry, idx) => {
      if (idx >= DOWNLOAD_MAX_FILES || now - entry.mtimeMs > DOWNLOAD_MAX_AGE_MS) {
        try {
          fs.unlinkSync(entry.full);
        } catch {}
      }
    });
  } catch {}
}

pruneOldDownloads();

let browserContext = null;
let primaryPage = null;
let activeJobs = 0;
let flowMutexPromise = Promise.resolve();

function runWithFlowMutex(fn) {
  const prev = flowMutexPromise;
  let release;
  flowMutexPromise = new Promise((resolve) => {
    release = resolve;
  });
  return prev.then(fn).finally(() => {
    if (release) release();
  });
}

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (!bufA.length || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireWorkerSecret(req, res, next) {
  if (!WORKER_SECRET) {
    return res.status(503).json({ ok: false, error: "VIRTUAL_COMPUTER_SECRET is not configured on worker" });
  }
  const provided = req.headers["x-worker-secret"] || req.query?.workerSecret || "";
  if (!timingSafeMatch(provided, WORKER_SECRET)) {
    return res.status(401).json({ ok: false, error: "Unauthorized worker access" });
  }
  return next();
}

function verifyVncToken(token) {
  if (!WORKER_SECRET || !token) return false;
  try {
    const parts = String(token).split(".");
    if (parts.length !== 2) return false;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", WORKER_SECRET).update(encoded).digest("base64url");
    if (!timingSafeMatch(sig, expectedSig)) return false;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return Boolean(payload && typeof payload.exp === "number" && Date.now() <= payload.exp);
  } catch {
    return false;
  }
}

async function ensureBrowserPage() {
  if (!browserContext) {
    // Auto-clear stale Chromium SingletonLock left by a previous container hostname on rolling redeploy
    try {
      const lockPath = path.join(PROFILE_DIR, "SingletonLock");
      const currentHost = os.hostname();
      const target = fs.readlinkSync(lockPath);
      if (target && !target.startsWith(`${currentHost}-`)) {
        for (const f of ["SingletonLock", "SingletonCookie", "SingletonSocket"]) {
          try { fs.unlinkSync(path.join(PROFILE_DIR, f)); } catch {}
        }
      }
    } catch {}
    browserContext = await chromium.launchPersistentContext(PROFILE_DIR, {
      headless: false,
      viewport: { width: 1366, height: 768 },
      acceptDownloads: true,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-blink-features=AutomationControlled",
      ],
    });
    browserContext.on("close", () => {
      browserContext = null;
      primaryPage = null;
    });
  }
  if (!primaryPage || primaryPage.isClosed()) {
    const pages = browserContext.pages();
    primaryPage = pages[0] || (await browserContext.newPage());
  }
  return primaryPage;
}

async function capturePageScreenshot(page) {
  try {
    const buf = await page.screenshot({ type: "jpeg", quality: 62, fullPage: false });
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

function detectHumanVerificationGate(url, bodyText) {
  const u = String(url || "").toLowerCase();
  const txt = String(bodyText || "").toLowerCase();
  if (
    u.includes("accounts.google.com/v3/signin") ||
    u.includes("accounts.google.com/signin") ||
    u.includes("servicelogin") ||
    txt.includes("sign in to continue") ||
    txt.includes("couldn't sign you in")
  ) {
    return "google_login";
  }
  if (
    txt.includes("verify you are human") ||
    txt.includes("just a moment...") ||
    txt.includes("cf-turnstile") ||
    txt.includes("recaptcha") ||
    txt.includes("hcaptcha")
  ) {
    return "captcha_gate";
  }
  return null;
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    browserOpen: Boolean(browserContext),
    activeJobs,
    profileDir: PROFILE_DIR,
    vncReady: fs.existsSync(NOVNC_DIR),
  });
});

// Authenticated VNC static serving
app.use(
  "/vnc",
  (req, res, next) => {
    const tok = String(req.query?.vncToken || "");
    const headerSecret = req.headers["x-worker-secret"] || "";
    if (!timingSafeMatch(headerSecret, WORKER_SECRET) && !verifyVncToken(tok)) {
      return res.status(401).send("Unauthorized VNC access");
    }
    return next();
  },
  express.static(NOVNC_DIR)
);

app.post("/api/navigate", requireWorkerSecret, async (req, res) => {
  try {
    const targetUrl = String(req.body?.url || "https://labs.google/fx/tools/flow").trim();
    if (!/^https?:\/\//i.test(targetUrl)) {
      return res.status(400).json({ ok: false, error: "Invalid HTTP/HTTPS URL" });
    }
    const page = await ensureBrowserPage();
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
    const screenshotDataUrl = await capturePageScreenshot(page);
    return res.json({
      ok: true,
      currentUrl: page.url(),
      title: await page.title().catch(() => ""),
      screenshotDataUrl,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "Navigation failed" });
  }
});

app.get("/api/screenshot", requireWorkerSecret, async (_req, res) => {
  try {
    const page = await ensureBrowserPage();
    const screenshotDataUrl = await capturePageScreenshot(page);
    return res.json({
      ok: true,
      currentUrl: page.url(),
      screenshotDataUrl,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "Screenshot failed" });
  }
});

async function rasterizeSvgToPng(page, svgBuf, outPngPath, logs) {
  let tmpPage = null;
  try {
    tmpPage = await page.context().newPage();
    const dataUri = `data:image/svg+xml;base64,${svgBuf.toString("base64")}`;
    await tmpPage.setViewportSize({ width: 512, height: 512 });
    await tmpPage.setContent(
      `<!doctype html><html><body style="margin:0;background:transparent;display:flex;align-items:center;justify-content:center;width:512px;height:512px;"><img id="logo" src="${dataUri}" style="max-width:480px;max-height:480px;object-fit:contain;" /></body></html>`,
      { waitUntil: "load" }
    );
    await tmpPage.waitForTimeout(250);
    await tmpPage.screenshot({ path: outPngPath, omitBackground: true });
    logs?.push(`Converted SVG logo to PNG: ${path.basename(outPngPath)}`);
    return outPngPath;
  } catch (err) {
    logs?.push(`SVG rasterize warning: ${err?.message || err}`);
    return null;
  } finally {
    if (tmpPage) await tmpPage.close().catch(() => {});
  }
}

async function downloadImageToTemp(urlOrData, prefix, page = null, logs = null) {
  const raw = String(urlOrData || "").trim();
  if (!raw) return null;
  if (raw.startsWith("data:image/")) {
    const m = raw.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!m) return null;
    const isSvg = m[1].toLowerCase().includes("svg");
    const buf = Buffer.from(m[2], "base64");
    if (isSvg && page) {
      const pngPath = path.join("/tmp", `${prefix}_${Date.now()}.png`);
      return await rasterizeSvgToPng(page, buf, pngPath, logs);
    }
    const ext = m[1].includes("png") ? "png" : m[1].includes("webp") ? "webp" : "jpg";
    const outPath = path.join("/tmp", `${prefix}_${Date.now()}.${ext}`);
    fs.writeFileSync(outPath, buf);
    return outPath;
  }
  if (!/^https?:\/\//i.test(raw)) return null;
  const resp = await fetch(raw, { signal: AbortSignal.timeout(20000) });
  if (!resp.ok) return null;
  const ctype = String(resp.headers.get("content-type") || "").toLowerCase();
  const buf = Buffer.from(await resp.arrayBuffer());
  const isSvg = ctype.includes("svg") || /\.svg(\?|$)/i.test(raw) || buf.slice(0, 200).toString("utf8").includes("<svg");
  if (isSvg && page) {
    const pngPath = path.join("/tmp", `${prefix}_${Date.now()}.png`);
    return await rasterizeSvgToPng(page, buf, pngPath, logs);
  }
  const ext = ctype.includes("png") ? "png" : ctype.includes("webp") ? "webp" : "jpg";
  const outPath = path.join("/tmp", `${prefix}_${Date.now()}.${ext}`);
  fs.writeFileSync(outPath, buf);
  return outPath;
}

async function enterGoogleFlowSharedTool(page, logs) {
  // Handle Google Flow optional cookie/info/walkthrough banner ("حسنًا" / "Got it" / "تخطّي" / "Skip")
  for (const dismissSel of [
    'button:has-text("تخطّي")',
    'button:has-text("تخطي")',
    'button:has-text("Skip")',
    'button:has-text("حسنًا")',
    'button:has-text("Got it")',
    'button:has-text("OK")',
  ]) {
    try {
      const btn = page.locator(dismissSel).first();
      if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
        await btn.click({ timeout: 3000 });
        logs.push(`Dismissed banner: ${dismissSel}`);
        await page.waitForTimeout(500);
      }
    } catch {}
  }

  // Handle Google Flow shared-tool interstitial ("التجربة في مشروع" / "Try in a project")
  const entrySelectors = [
    'button:has-text("التجربة في مشروع")',
    'a:has-text("التجربة في مشروع")',
    'button:has-text("Try in a project")',
    'a:has-text("Try in a project")',
    'button:has-text("Open in a project")',
    'button:has-text("تجربة الأداة")',
    'button:has-text("فتح في مشروع")',
  ];
  for (const sel of entrySelectors) {
    try {
      const btn = page.locator(sel).first();
      if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
        await btn.click({ timeout: 6000 });
        logs.push(`Clicked shared-tool entry button: ${sel}`);
        await page.waitForTimeout(2000);
        break;
      }
    } catch {}
  }

  // Handle Google Flow project picker dialog: select a project card then click "فتح" / "Open"
  const openBtn = page.locator('button:has-text("فتح"), button:has-text("Open")').last();
  if ((await openBtn.count().catch(() => 0)) > 0 && (await openBtn.isVisible().catch(() => false))) {
    // Prefer latest/known project ("ديسمبر 21 - 04:23") or first project button inside dialog
    let picked = false;
    const dialogRoot = page.locator('[role="dialog"]').first();
    const hasDialog = (await dialogRoot.count().catch(() => 0)) > 0;
    const pickerScope = hasDialog ? dialogRoot : page;
    const preferredOrder = [
      'button:has-text("مشروع جديد")',
      'button:has-text("إنشاء مشروع")',
      'button:has-text("New project")',
      'button:has-text("Create project")',
      'button:has-text("ديسمبر 21 - 04:23")',
      'button:has-text("ديسمبر")',
      'button:has-text("نوفمبر")',
      'button:has-text("أكتوبر")',
      'button:has-text("سبتمبر")',
    ];
    for (const psel of preferredOrder) {
      try {
        const pbtn = pickerScope.locator(psel).first();
        if ((await pbtn.count()) > 0 && (await pbtn.isVisible().catch(() => false))) {
          await pbtn.click({ timeout: 4000 });
          logs.push(`Selected Flow project: ${psel}`);
          picked = true;
          await page.waitForTimeout(600);
          break;
        }
      } catch {}
    }
    if (!picked) {
      // Fallback: pick first visible button inside dialog that is not close/cancel/open
      try {
        const dlgBtns = pickerScope.locator("button");
        const cnt = Math.min(await dlgBtns.count(), 30);
        for (let i = 0; i < cnt; i++) {
          const b = dlgBtns.nth(i);
          const t = ((await b.innerText().catch(() => "")) || "").trim();
          if (!t || /^(close|إلغاء|cancel|فتح|open|حسنًا|got it|التجربة في مشروع|الرجوع إلى google flow)$/i.test(t)) continue;
          if (await b.isVisible().catch(() => false)) {
            await b.click({ timeout: 4000 });
            logs.push(`Selected fallback Flow project button: ${t.slice(0, 40)}`);
            picked = true;
            await page.waitForTimeout(600);
            break;
          }
        }
      } catch {}
    }

    if (picked) {
      try {
        const isDisabled = await openBtn.isDisabled().catch(() => false);
        if (!isDisabled) {
          await openBtn.click({ timeout: 6000 });
          logs.push("Clicked 'فتح' / 'Open' to launch tool inside project");
          await page.waitForTimeout(3000);
        }
      } catch (openErr) {
        logs.push(`Open button click warning: ${openErr?.message || openErr}`);
      }
    }
  } else {
    // Handle optional "New project" / "مشروع جديد" confirmation modal
    const modalSelectors = [
      'button:has-text("مشروع جديد")',
      'button:has-text("New project")',
      'button:has-text("Create project")',
      'button:has-text("متابعة")',
      'button:has-text("Continue")',
    ];
    for (const sel of modalSelectors) {
      try {
        const btn = page.locator(sel).first();
        if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
          await btn.click({ timeout: 4000 });
          logs.push(`Clicked Flow confirmation button: ${sel}`);
          await page.waitForTimeout(2500);
          break;
        }
      } catch {}
    }
  }

  // Wait up to 35s for the cross-origin flow-applet-runner iframe to attach after opening project
  const deadline = Date.now() + 35_000;
  while (Date.now() < deadline) {
    const hasIframe =
      (await page.locator('iframe[src*="flow-applet-runner"], iframe[src*="scf.usercontent.goog"]').count().catch(() => 0)) > 0;
    if (hasIframe) {
      logs.push(`Flow applet iframe attached at URL: ${page.url()}`);
      await page.waitForTimeout(2500);
      break;
    }
    await page.waitForTimeout(1500);
  }
}

async function resolveFlowScope(page, logs) {
  const deadline = Date.now() + 25_000;
  let bestFrame = null;
  let bestScore = 0;

  while (Date.now() < deadline) {
    const main = page.mainFrame();
    const allFrames = page.frames().filter((f) => f !== main);
    let roundBest = null;
    let roundScore = 0;
    let roundStats = null;

    for (const f of allFrames) {
      const fUrl = String(f.url() || "");
      // Skip non-applet Google chrome/auth/recaptcha iframes
      if (/accounts\.google\.com|ogs\.google\.com|recaptcha/i.test(fUrl)) continue;
      try {
        const stats = await f
          .evaluate(() => ({
            buttons: document.querySelectorAll("button").length,
            inputs: document.querySelectorAll("input").length,
            textareas: document.querySelectorAll("textarea").length,
            fileInputs: document.querySelectorAll('input[type="file"]').length,
            textLen: (document.body?.innerText || "").trim().length,
          }))
          .catch(() => null);
        if (!stats) continue;
        // Require real interactive controls (skip esbuild compiler blob frames with 0 buttons/inputs)
        const hasInteractiveUi = stats.buttons >= 2 || stats.textareas > 0 || stats.fileInputs > 0;
        if (!hasInteractiveUi) continue;
        const isAppletOrigin = /scf\.usercontent\.goog|flow-applet-runner/i.test(fUrl);
        const score = (isAppletOrigin ? 1000 : 0) + stats.buttons * 2 + stats.inputs * 3 + stats.textareas * 5 + stats.fileInputs * 10;
        if (score > roundScore) {
          roundScore = score;
          roundBest = f;
          roundStats = stats;
        }
        if (score > bestScore) {
          bestScore = score;
          bestFrame = f;
        }
      } catch {}
    }

    if (roundBest && roundStats) {
      let depth = 0;
      let cur = roundBest;
      while (cur.parentFrame()) {
        depth++;
        cur = cur.parentFrame();
      }
      logs.push(
        `Targeting live Flow applet UI frame (depth=${depth}, buttons=${roundStats.buttons}, inputs=${roundStats.inputs}, textareas=${roundStats.textareas}, files=${roundStats.fileInputs}, textLen=${roundStats.textLen}): ${String(roundBest.url() || "").slice(0, 120)}`
      );
      return roundBest;
    }
    await page.waitForTimeout(1200);
  }

  if (bestFrame) {
    logs.push(`Targeting best available Flow child frame (score=${bestScore}): ${String(bestFrame.url() || "").slice(0, 120)}`);
    return bestFrame;
  }

  for (const sel of ['iframe[src*="flow-applet-runner"]', 'iframe[src*="scf.usercontent.goog"]']) {
    try {
      const count = await page.locator(sel).count();
      if (count > 0) {
        logs.push(`Fallback targeting Flow cross-origin iframe: ${sel}`);
        return page.frameLocator(sel).first();
      }
    } catch {}
  }
  logs.push("Using outer page scope (no Flow iframe detected)");
  return page;
}

async function preloadFileIntoProjectMediaLibrary(page, filePath, logs) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  try {
    // Only click an explicit upload-media button — NEVER a generic nearby "+" button that creates a new Collection!
    const sidebarCandidates = [
      'button[aria-label*="تحميل وسائط"]',
      'button[aria-label*="Upload media"]',
      'button[aria-label*="إضافة وسائط"]',
    ];
    for (const sel of sidebarCandidates) {
      try {
        const plusBtn = page.locator(sel).first();
        if ((await plusBtn.count().catch(() => 0)) === 0 || !(await plusBtn.isVisible().catch(() => false))) continue;
        if ((await page.locator('[role="dialog"]').count().catch(() => 0)) > 0) break;

        const [directFc] = await Promise.all([
          page.waitForEvent("filechooser", { timeout: 2500 }).catch(() => null),
          plusBtn.click({ timeout: 3500 }).catch(() => null),
        ]);
        if (directFc) {
          await directFc.setFiles(filePath);
          logs.push(`Pre-loaded "${path.basename(filePath)}" into Flow project Media Library at project start`);
          await page.waitForTimeout(4500);
          return true;
        }
        break;
      } catch {}
    }
  } catch {}
  return false;
}

async function selectExactUploadedItemInDialog(page, filePath, beforeImgSrcs, logs) {
  const baseName = path.basename(filePath);
  const stem = baseName.replace(/\.[a-z0-9]+$/i, "");

  // 1) Try matching by exact unique filename/stem in aria-label, title, alt, or text inside [role="dialog"]
  const byName = await page
    .evaluate(
      ({ bName, bStem }) => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return false;
        const candidates = Array.from(
          dlg.querySelectorAll('[role="option"], [role="listitem"], button, li, [tabindex="0"]')
        );
        for (const el of candidates) {
          const blob = [
            el.getAttribute("aria-label") || "",
            el.getAttribute("title") || "",
            el.textContent || "",
            el.querySelector("img")?.getAttribute("alt") || "",
          ].join(" ");
          if ((bName && blob.includes(bName)) || (bStem && bStem.length > 6 && blob.includes(bStem))) {
            const isSelected =
              el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-checked") === "true";
            if (!isSelected) el.click();
            return true;
          }
        }
        return false;
      },
      { bName: baseName, bStem: stem }
    )
    .catch(() => false);

  if (byName) {
    logs.push(`Selected exact project asset "${baseName}" by filename in Media Picker`);
    return true;
  }

  // 2) Diff img[src] against beforeImgSrcs so we ONLY select the newly uploaded image — NEVER an old random project frame!
  const beforeArr = Array.from(beforeImgSrcs || []);
  const diffDeadline = Date.now() + 12_000;
  while (Date.now() < diffDeadline) {
    const pickedNewImg = await page
      .evaluate((oldSrcs) => {
        const oldSet = new Set(oldSrcs);
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const imgs = Array.from(dlg.querySelectorAll("img"));
        for (const img of imgs) {
          const src = img.currentSrc || img.getAttribute("src") || "";
          if (!src || oldSet.has(src)) continue;
          const clickable =
            img.closest('[role="option"]') ||
            img.closest("button") ||
            img.closest('[role="listitem"]') ||
            img.closest("li") ||
            img;
          const alreadySelected =
            clickable.getAttribute?.("aria-selected") === "true" ||
            clickable.getAttribute?.("aria-checked") === "true";
          if (!alreadySelected) {
            clickable.click();
          }
          return src.slice(0, 90);
        }
        return null;
      }, beforeArr)
      .catch(() => null);

    if (pickedNewImg) {
      logs.push(`Selected newly uploaded brand asset by image-diff (${pickedNewImg})`);
      return true;
    }
    await page.waitForTimeout(900);
  }
  return false;
}

async function uploadToSlotByLabel(page, scope, slotLabel, filePath, logs) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  try {
    // Step 0: Upload the brand logo/asset into Google Flow's Project Media Library ("كل الوسائط") at project start
    const preloadedInProject = await preloadFileIntoProjectMediaLibrary(page, filePath, logs);

    // If replacing an already-populated location thumbnail inside "مواقع التصوير (1)", remove old item first
    if (slotLabel === "إضافة موقع") {
      try {
        const hasExistingLoc =
          (await scope.locator('text=/مواقع التصوير\\s*\\([1-9]/').count().catch(() => 0)) > 0;
        if (hasExistingLoc) {
          const removeLocBtns = scope.locator(
            'div:has(> :text-matches("مواقع التصوير")) button:has-text("close"), div:has(> :text-matches("مواقع التصوير")) button:has-text("delete"), div:has(> :text-matches("مواقع التصوير")) button[aria-label*="delete"], div:has(> :text-matches("مواقع التصوير")) button[aria-label*="remove"]'
          );
          const rmCnt = await removeLocBtns.count().catch(() => 0);
          for (let ri = rmCnt - 1; ri >= 0; ri--) {
            await removeLocBtns.nth(ri).click({ timeout: 2500 }).catch(() => {});
            await page.waitForTimeout(300);
          }
          if (rmCnt > 0) logs.push(`Cleared ${rmCnt} previous location thumbnail(s) before attaching new HQ`);
        }
      } catch {}
    }

    let btn = scope.locator(`button:has-text("${slotLabel}"), label:has-text("${slotLabel}")`).first();
    // When actor or logo is already populated in Logo Fusion Engine v3, replace buttons show Material icon text "sync"
    if ((await btn.count().catch(() => 0)) === 0) {
      const syncBtns = scope.locator('button:has-text("sync")');
      const syncCnt = await syncBtns.count().catch(() => 0);
      if (slotLabel === "الممثل الثابت" && syncCnt > 0) {
        btn = syncBtns.first();
        logs.push(`Using first "sync" replace button for slot "${slotLabel}" (syncCount=${syncCnt})`);
      } else if ((slotLabel === "اللوجو" || slotLabel === "شعار") && syncCnt > 0) {
        btn = syncCnt >= 2 ? syncBtns.nth(1) : syncBtns.first();
        logs.push(`Using "sync" replace-logo button for slot "${slotLabel}" (syncCount=${syncCnt})`);
      }
    }
    if ((await btn.count().catch(() => 0)) > 0) {
      // 1) Click slot button inside applet: either opens native filechooser OR opens Google Flow's outer Media Picker modal
      const [directChooser] = await Promise.all([
        page.waitForEvent("filechooser", { timeout: 2500 }).catch(() => null),
        btn.click({ timeout: 5000 }).catch(() => null),
      ]);
      if (directChooser) {
        await directChooser.setFiles(filePath);
        logs.push(`Uploaded file to slot "${slotLabel}" via direct filechooser`);
        await page.waitForTimeout(800);
        return true;
      }

      // 2) Handle Google Flow outer Media Picker modal
      await page.waitForTimeout(1000);
      const addMediaBtn = page
        .locator('button:has-text("إضافة وسائط"), button:has-text("Add media"), [role="button"]:has-text("إضافة وسائط")')
        .first();

      // Deselect any previously selected tiles inside [role="dialog"] so an old logo/image NEVER contaminates this slot!
      await page
        .evaluate(() => {
          const dlg = document.querySelector('[role="dialog"]');
          if (!dlg) return;
          const selected = dlg.querySelectorAll('[aria-selected="true"], [aria-checked="true"]');
          selected.forEach((el) => {
            try { el.click(); } catch {}
          });
        })
        .catch(() => {});
      await page.waitForTimeout(300);

      // Snapshot all existing images in [role="dialog"] BEFORE uploading so we never pick an old random project frame!
      const beforeDialogImgs = new Set(
        await page
          .evaluate(() => {
            const dlg = document.querySelector('[role="dialog"]');
            if (!dlg) return [];
            return Array.from(dlg.querySelectorAll("img"))
              .map((i) => i.currentSrc || i.getAttribute("src") || "")
              .filter(Boolean);
          })
          .catch(() => [])
      );

      // If preloaded at project start, try selecting it by exact filename right away!
      let selectedExact = false;
      if (preloadedInProject) {
        selectedExact = await selectExactUploadedItemInDialog(page, filePath, new Set(), logs);
      }

      if (!selectedExact) {
        const uploadMediaBtn = page
          .locator('button:has-text("تحميل وسائط"), button:has-text("Upload media"), [role="button"]:has-text("تحميل وسائط")')
          .first();
        if ((await uploadMediaBtn.count().catch(() => 0)) > 0 && (await uploadMediaBtn.isVisible().catch(() => false))) {
          const [modalChooser] = await Promise.all([
            page.waitForEvent("filechooser", { timeout: 8000 }).catch(() => null),
            uploadMediaBtn.click({ timeout: 5000 }).catch(() => null),
          ]);
          if (modalChooser) {
            await modalChooser.setFiles(filePath);
            logs.push(`Uploaded "${path.basename(filePath)}" into Google Flow Media Picker for slot "${slotLabel}"`);
            await page.waitForTimeout(2500);
            // Select ONLY the brand-new uploaded image (by filename or before/after img[src] diff — NEVER random .first()!)
            await selectExactUploadedItemInDialog(page, filePath, beforeDialogImgs, logs);
          }
        }
      }

      const addDeadline = Date.now() + 15_000;
      let attached = false;
      while (Date.now() < addDeadline) {
        if ((await addMediaBtn.count().catch(() => 0)) > 0 && (await addMediaBtn.isVisible().catch(() => false))) {
          const dis = await addMediaBtn.isDisabled().catch(() => false);
          if (!dis) {
            await addMediaBtn.click({ timeout: 4000 });
            logs.push(`Confirmed 'إضافة وسائط' with exact brand asset for slot "${slotLabel}"`);
            attached = true;
            await page.locator('[role="dialog"]').waitFor({ state: "hidden", timeout: 7000 }).catch(() => {});
            await page.waitForTimeout(900);
            break;
          }
        }
        await page.waitForTimeout(1000);
      }
      if (attached) return true;
    }

    // 3) Fallback: direct hidden/inline image input[type="file"] scoped tightly to slotLabel
    const containerFileInput = scope
      .locator(`label:has-text("${slotLabel}") input[type="file"][accept*="image"], div:has-text("${slotLabel}") input[type="file"][accept*="image"]`)
      .last();
    if ((await containerFileInput.count().catch(() => 0)) > 0) {
      await containerFileInput.setInputFiles(filePath);
      logs.push(`Uploaded file to slot "${slotLabel}" via image input[type=file]`);
      await page.waitForTimeout(700);
      return true;
    }
  } catch (e) {
    logs.push(`Slot "${slotLabel}" upload warning: ${e?.message || e}`);
  } finally {
    // Safety guard: ensure outer Flow Media Picker modal never stays open blocking the applet textarea
    try {
      const stillModal = page.locator('button:has-text("تحميل وسائط"), button:has-text("Upload media")').first();
      if ((await stillModal.count().catch(() => 0)) > 0 && (await stillModal.isVisible().catch(() => false))) {
        await page.keyboard.press("Escape").catch(() => {});
        await page.waitForTimeout(600);
      }
    } catch {}
  }
  return false;
}

app.post("/api/flow/run", requireWorkerSecret, async (req, res) => {
  const jobId = String(req.body?.jobId || `flow_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "");
  const toolUrl = String(req.body?.toolUrl || "").trim();
  const prompt = String(req.body?.prompt || "").trim();
  const inputSelector = String(req.body?.inputSelector || "").trim();
  const submitSelector = String(req.body?.submitSelector || "").trim();
  const downloadSelector = String(req.body?.downloadSelector || "").trim();
  const timeoutMs = Math.max(30000, Math.min(600000, Number(req.body?.timeoutSec || 360) * 1000));
  const logoUrl = String(req.body?.logoUrl || "").trim();
  const actorImageUrl = String(req.body?.actorImageUrl || "").trim();
  const locationImageUrl = String(req.body?.locationImageUrl || "").trim();
  const productImageUrl = String(req.body?.productImageUrl || "").trim();
  const dialect = String(req.body?.dialect || "مصري").trim();
  const duration = String(req.body?.duration || "8 ثوانٍ").trim();
  const aspectRatio = String(req.body?.aspectRatio || "9:16").trim();
  const resolution = String(req.body?.resolution || "720p").trim();
  const engine = String(req.body?.engine || "Omni 1.2 Flash").trim();
  const logoMode = String(req.body?.logoMode || "دمج ذكي (خام)").trim();
  const autoProduce = req.body?.autoProduce !== false;

  if (!/^https?:\/\//i.test(toolUrl) || !prompt) {
    return res.status(400).json({ ok: false, error: "toolUrl and prompt are required" });
  }

  activeJobs++;
  const logs = [];
  const tempFiles = [];
  const runSerialized = async () => {
  try {
    const page = await ensureBrowserPage();
    logs.push(`Opening tool URL: ${toolUrl}`);
    await page.goto(toolUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(3500);

    const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 4000) || "").catch(() => "");
    const gate = detectHumanVerificationGate(page.url(), bodyText);
    if (gate) {
      const screenshotDataUrl = await capturePageScreenshot(page);
      return res.json({
        ok: false,
        status: "awaiting_human_login",
        gateType: gate,
        currentUrl: page.url(),
        screenshotDataUrl,
        logs,
        message: "يرجى تسجيل الدخول في حساب Google أو إتمام التحقق يدوياً من شاشة الحاسوب الافتراضي الحية ثم إعادة التشغيل.",
      });
    }

    // Enter shared tool project if interstitial is displayed, then target cross-origin iframe
    await enterGoogleFlowSharedTool(page, logs);
    const scope = await resolveFlowScope(page, logs);
    await page.waitForTimeout(1500);

    // Reset previous finished project ("بدء مشروع جديد") or ensure Stage 1 ("1. الإعداد") setup panel is active
    try {
      const newProjBtn = scope.locator('button:has-text("بدء مشروع جديد")').first();
      if ((await newProjBtn.count().catch(() => 0)) > 0 && (await newProjBtn.isVisible().catch(() => false))) {
        await newProjBtn.click({ timeout: 3000 }).catch(() => {});
        logs.push('Clicked "بدء مشروع جديد" to reset applet to clean Stage 1');
        await page.waitForTimeout(1000);
      }
      const stage1Btn = scope.locator('button:has-text("1. الإعداد")').first();
      if ((await stage1Btn.count().catch(() => 0)) > 0 && (await stage1Btn.isVisible().catch(() => false))) {
        await stage1Btn.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(500);
      }
    } catch {}

    // Snapshot MD5 hashes of all pre-existing MP4 downloads + pre-existing <video> URLs so we NEVER return a stale video from a previous brand
    const preExistingMd5s = new Set();
    try {
      for (const f of fs.readdirSync(DOWNLOADS_DIR)) {
        if (!f.endsWith(".mp4")) continue;
        const fp = path.join(DOWNLOADS_DIR, f);
        if (fs.statSync(fp).size > 5000) {
          const hash = crypto.createHash("md5").update(fs.readFileSync(fp)).digest("hex");
          preExistingMd5s.add(hash);
        }
      }
    } catch {}
    const preExistingVideoUrls = new Set();
    try {
      const oldVids = scope.locator("video");
      const oldCnt = await oldVids.count().catch(() => 0);
      for (let i = 0; i < oldCnt; i++) {
        const u = await oldVids.nth(i).evaluate((v) => v.currentSrc || v.src || "").catch(() => "");
        if (u) preExistingVideoUrls.add(u);
      }
    } catch {}

    // Best-effort option selection matching Studio Media | Logo Fusion Engine v3
    const clickOption = async (label) => {
      if (!label) return;
      try {
        const opt = scope.locator(`button:has-text("${label}")`).first();
        if ((await opt.count()) > 0 && (await opt.isVisible())) {
          await opt.click({ timeout: 3000 });
          logs.push(`Selected option: ${label}`);
        }
      } catch {}
    };

    await clickOption(engine);
    await clickOption(aspectRatio);
    await clickOption(resolution);
    await clickOption(duration);
    await clickOption(dialect);
    await clickOption(logoMode);

    // Enable Auto-Production toggle ("إنتاج تلقائي") via React label click + checkbox check
    if (autoProduce) {
      try {
        const autoCheckbox = scope.locator('input[type="checkbox"]').first();
        if ((await autoCheckbox.count().catch(() => 0)) > 0) {
          const checked = await autoCheckbox.isChecked().catch(() => false);
          if (!checked) {
            const autoLbl = scope.locator('label:has-text("إنتاج تلقائي"), div:has(> input[type="checkbox"])').first();
            if ((await autoLbl.count().catch(() => 0)) > 0) {
              await autoLbl.click({ timeout: 3000 }).catch(() => {});
            }
            if (!(await autoCheckbox.isChecked().catch(() => false))) {
              await autoCheckbox.click({ force: true, timeout: 3000 }).catch(() => {});
            }
            logs.push("Enabled auto-production toggle (إنتاج تلقائي)");
          } else {
            logs.push("Auto-production toggle already enabled (إنتاج تلقائي)");
          }
        }
      } catch {}
    }

    // Download & upload real brand assets into exact Arabic slots
    const isDental6Tool =
      String(toolUrl || "").includes("953ba867-edb7-4326-a609-3580ed36277d") ||
      (await scope.locator('button:has-text("أوتوميشن كامل للـ 6 عيادات")').count()) > 0;

    if (isDental6Tool) {
      logs.push("Detected Flow Tool #2 (6 Dental Clinics Studio) — running exact 4-step workflow");
      // Step 1: Auto-upload real clinic logos pulled from Tito Studio (single or all 6)
      const clinicLogosArr = Array.isArray(req.body?.clinicLogos) ? req.body.clinicLogos : [];
      const logoTargets =
        clinicLogosArr.length > 0
          ? clinicLogosArr
          : logoUrl
            ? [{ id: "main", name: "logo", logoUrl }]
            : [];
      if (logoTargets.length > 0) {
        for (const item of logoTargets) {
          if (!item?.logoUrl) continue;
          try {
            const tmpLogo = await downloadImageToTemp(item.logoUrl, `${jobId}_logo_${String(item.id || "c").replace(/[^a-z0-9_]/gi, "")}`, page, logs);
            if (tmpLogo) {
              tempFiles.push(tmpLogo);
              await uploadToSlotByLabel(page, scope, "شعارات العيادات", tmpLogo, logs);
            }
          } catch (dlErr) {
            logs.push(`Clinic logo skipped (${item.id || "clinic"}): ${dlErr?.message || dlErr}`);
          }
        }
      }
      // Step 2: Fill offer/focus text if provided
      if (prompt && prompt.trim()) {
        for (const sel of ['input[placeholder*="خصم"]', 'input[type="text"]', 'textarea']) {
          try {
            const el = scope.locator(sel).first();
            if ((await el.count()) > 0 && (await el.isVisible())) {
              await el.click({ timeout: 5000 });
              await el.fill(prompt.trim());
              logs.push(`Dental6 Step 2: Filled offer/focus text via ${sel}`);
              break;
            }
          } catch {}
        }
      }
      // Step 3: Regenerate fresh ideas and wait intelligently (up to 90s) until ready
      try {
        const genIdeasBtn = scope.locator('button:has-text("توليد أفكار جديدة بالعرض")').first();
        if ((await genIdeasBtn.count()) > 0 && (await genIdeasBtn.isVisible())) {
          await genIdeasBtn.click({ timeout: 5000 });
          logs.push("Dental6 Step 3: Clicked 'توليد أفكار جديدة بالعرض' — waiting up to 90s for generation...");
          const deadline = Date.now() + 90_000;
          await page.waitForTimeout(3000);
          while (Date.now() < deadline) {
            const busy = await genIdeasBtn.isDisabled().catch(() => false);
            const autoBtn = scope.locator('button:has-text("أوتوميشن كامل للـ 6 عيادات")').first();
            const autoReady = (await autoBtn.count()) > 0 && !(await autoBtn.isDisabled().catch(() => true));
            if (!busy && autoReady) {
              logs.push("Dental6 Step 3: Fresh ideas ready — automation button enabled");
              break;
            }
            await page.waitForTimeout(2500);
          }
        }
      } catch (ideaErr) {
        logs.push(`Dental6 Step 3 skipped: ${ideaErr?.message || ideaErr}`);
      }
    } else {
      const slotMap = [
        { label: "اللوجو", url: logoUrl, prefix: "logo" },
        { label: "الممثل الثابت", url: actorImageUrl, prefix: "actor" },
        { label: "إضافة موقع", url: locationImageUrl, prefix: "location" },
        { label: "إضافة منتج", url: productImageUrl, prefix: "product" },
      ];
      // Prevent stale actor leakage (e.g. T2OS Jarvis robot) when switching to a client brand with no actorImageUrl
      if (!actorImageUrl) {
        try {
          const clearedActor = await scope
            .evaluate(() => {
              const allLabels = Array.from(document.querySelectorAll("div, section, label, span"));
              const actorHeader = allLabels.find(
                (el) => /الممثل الثابت/.test(el.textContent || "") && el.children.length <= 4
              );
              const card = actorHeader?.closest("div")?.parentElement || actorHeader?.parentElement;
              if (!card) return 0;
              const btns = Array.from(card.querySelectorAll("button"));
              let clicked = 0;
              for (const b of btns) {
                const txt = (b.textContent || "").toLowerCase();
                const aria = (b.getAttribute("aria-label") || "").toLowerCase();
                if (
                  /close|delete|clear|remove|حذف|مسح|إزالة/.test(txt + " " + aria) &&
                  !/لوجو|شعار|logo/.test(txt + " " + aria)
                ) {
                  b.click();
                  clicked++;
                }
              }
              return clicked;
            })
            .catch(() => 0);
          if (clearedActor > 0) {
            logs.push(`Cleared previous actor thumbnail because actorImageUrl is empty (count=${clearedActor})`);
            await page.waitForTimeout(400);
          }
        } catch {}
      }
      for (const slot of slotMap) {
        if (!slot.url) continue;
        try {
          const tmp = await downloadImageToTemp(slot.url, `${jobId}_${slot.prefix}`, page, logs);
          if (tmp) {
            tempFiles.push(tmp);
            await uploadToSlotByLabel(page, scope, slot.label, tmp, logs);
          }
        } catch (dlErr) {
          logs.push(`Asset download skipped (${slot.label}): ${dlErr?.message || dlErr}`);
        }
      }
    }

    const splitSel = (raw) =>
      String(raw || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const inputCandidates = [
      'textarea[placeholder*="اوصف فكرة الإعلان"]',
      ...splitSel(inputSelector),
      'input[placeholder*="خصم"]',
      'textarea[placeholder]',
      'textarea',
      '[contenteditable="true"]',
      'input[type="text"]',
    ].filter(Boolean);

    let filled = isDental6Tool;
    if (!isDental6Tool) {
      for (const sel of inputCandidates) {
        try {
          const el = scope.locator(sel).first();
          if ((await el.count()) > 0 && (await el.isVisible())) {
            await el.click({ timeout: 5000 });
            await el.fill("");
            await el.fill(prompt);
            filled = true;
            logs.push(`Filled prompt using selector: ${sel}`);
            break;
          }
        } catch {}
      }
    }

    if (!filled) {
      const screenshotDataUrl = await capturePageScreenshot(page);
      return res.json({
        ok: false,
        status: "selector_not_found",
        screenshotDataUrl,
        logs,
        message: "تعذر العثور على حقل إدخال الأمر داخل أداة Google Flow (تأكد من تسجيل الدخول وفتح أداة ستوديو ميديا).",
      });
    }

    const submitCandidates = [
      'button:has-text("توليد الإعلان المدمج")',
      'button:has-text("أوتوميشن كامل للـ 6 عيادات")',
      'button:has-text("إنتاج فيديو العيادة بالكامل")',
      ...splitSel(submitSelector),
      'button[type="submit"]',
      'button:has-text("Generate")',
      'button:has-text("Create")',
      'button:has-text("Run")',
      'button:has-text("Start")',
    ].filter(Boolean);

    let clicked = false;
    let capturedDownload = null;
    page.on("download", (dl) => {
      if (!capturedDownload) capturedDownload = dl;
    });

    for (const sel of submitCandidates) {
      try {
        const btn = scope.locator(sel).first();
        if ((await btn.count()) > 0 && (await btn.isVisible())) {
          await btn.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
          await btn.click({ timeout: 5000 }).catch(async () => {
            await btn.evaluate((el) => el.click());
          });
          await page.waitForTimeout(2500);
          // Double-verify React click registered if still idle on Stage 1
          const stillIdle = await scope
            .locator('text="الدمج السياقي للعلامة التجارية"')
            .isVisible()
            .catch(() => false);
          if (stillIdle) {
            await btn.evaluate((el) => el.click()).catch(() => {});
          }
          clicked = true;
          logs.push(`Clicked trigger selector: ${sel}`);
          break;
        }
      } catch {}
    }

    if (!clicked) {
      await page.keyboard.press("Control+Enter").catch(() => {});
      logs.push("Attempted Control+Enter fallback");
    }

    const outPath = path.join(DOWNLOADS_DIR, `${jobId}.mp4`);
    let savedFile = false;
    const dlCandidates = [
      'button:has-text("تحميل الفيديو النهائي")',
      'button:has-text("دمج وتصدير الفيديو")',
      'button:has-text("تحميل الفيديو")',
      'button:has-text("تحميل")',
      ...splitSel(downloadSelector),
      'button:has-text("Download")',
      'a[download]',
    ].filter(Boolean);

    const pollStartMs = Date.now();
    const pollDeadline = pollStartMs + timeoutMs;
    // Give the applet 12s after clicking Generate to reset any prior state and enter scenario/scene shooting
    await page.waitForTimeout(12000);

    const isFreshMp4Buffer = (buf) => {
      if (!buf || buf.length < 8000) return false;
      const hash = crypto.createHash("md5").update(buf).digest("hex");
      if (preExistingMd5s.has(hash)) {
        return false;
      }
      return true;
    };

    const clickedStageButtons = new Set();
    let loggedSceneProgress = "";
    let mergeClickedAtMs = 0;
    while (!savedFile && Date.now() < pollDeadline) {
      const elapsedSec = Math.round((Date.now() - pollStartMs) / 1000);

      // 0b) Auto-approve Google Flow credit/project confirmation dialog ("الموافقة دائمًا في المشروع" / "موافقة" / "Always approve")
      const approvalSelectors = [
        'button:has-text("الموافقة دائمًا في المشروع")',
        'button:has-text("Always approve")',
        'button:has-text("موافقة")',
        'button:has-text("Approve")',
        '[role="button"]:has-text("الموافقة دائمًا في المشروع")',
        '[role="button"]:has-text("موافقة")',
      ];
      for (const targetCtx of [page, scope]) {
        let approved = false;
        for (const aSel of approvalSelectors) {
          try {
            const aBtn = targetCtx.locator(aSel).first();
            if ((await aBtn.count().catch(() => 0)) > 0 && (await aBtn.isVisible().catch(() => false))) {
              await aBtn.click({ timeout: 4000 });
              logs.push(`Auto-approved Google Flow credit confirmation: ${aSel}`);
              approved = true;
              await page.waitForTimeout(2000);
              break;
            }
          } catch {}
        }
        if (approved) break;
      }

      // 0a) Advance Stage 2 -> Stage 3 buttons (EXCEPT "دمج وإخراج الفيديو", which requires ALL scenes ready!)
      const preMergeAdvanceSelectors = [
        'button:has-text("بدء تصوير المشاهد")',
        'button:has-text("تصوير المشاهد")',
        'button:has-text("الانتقال للتصوير")',
      ];
      let advancedThisTick = false;
      for (const stSel of preMergeAdvanceSelectors) {
        if (clickedStageButtons.has(stSel)) continue;
        try {
          const stBtn = scope.locator(stSel).first();
          if ((await stBtn.count().catch(() => 0)) > 0 && (await stBtn.isVisible().catch(() => false))) {
            const dis = await stBtn.isDisabled().catch(() => false);
            if (!dis) {
              await stBtn.click({ timeout: 5000 });
              clickedStageButtons.add(stSel);
              advancedThisTick = true;
              logs.push(`Auto-advanced Flow stage: ${stSel}`);
              await page.waitForTimeout(3500);
              break;
            }
          }
        } catch {}
      }
      if (advancedThisTick) continue;

      // 0c) Smart Stage 3 ("دمج وإخراج الفيديو (X/Y)") handler: wait until X === Y (all scenes shot!) and no "جاري تصوير المشهد"
      const mergeBtn = scope.locator('button:has-text("دمج وإخراج الفيديو"), button:has-text("دمج المشاهد")').first();
      const hasMergeBtn =
        (await mergeBtn.count().catch(() => 0)) > 0 && (await mergeBtn.isVisible().catch(() => false));
      const scopeText = ((await scope.locator("body").innerText().catch(() => "")) || "");
      const stillGeneratingText = /جاري توليد|جاري كتابة|جاري تصوير المشهد|جاري دمج|جاري الدمج النهائي|دمج النهائي|نقوم بتحليل العناصر|جاري الإخراج/i.test(scopeText);

      if (hasMergeBtn && !clickedStageButtons.has("merge_final")) {
        const mergeLabel = ((await mergeBtn.innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
        const ratioMatch = mergeLabel.match(/\((\d+)\s*\/\s*(\d+)\)/);
        const readyScenes = ratioMatch ? Number(ratioMatch[1]) : 0;
        const totalScenes = ratioMatch ? Number(ratioMatch[2]) : 0;
        if (mergeLabel && mergeLabel !== loggedSceneProgress) {
          loggedSceneProgress = mergeLabel;
          logs.push(`Stage 3 progress (${elapsedSec}s): ${mergeLabel}`);
        }
        const allScenesComplete =
          ratioMatch
            ? totalScenes > 0 && readyScenes >= totalScenes && !stillGeneratingText
            : !stillGeneratingText && elapsedSec >= 35;
        const partialFallbackReady =
          ratioMatch && readyScenes >= 1 && !stillGeneratingText && elapsedSec >= 190;

        if (allScenesComplete || partialFallbackReady) {
          const dis = await mergeBtn.isDisabled().catch(() => false);
          if (!dis) {
            await mergeBtn.click({ timeout: 5000 });
            clickedStageButtons.add("merge_final");
            mergeClickedAtMs = Date.now();
            logs.push(`Clicked final merge button (${mergeLabel}) at ${elapsedSec}s — waiting for Stage 4 export...`);
            await page.waitForTimeout(8000);
            continue;
          }
        }
        // Still shooting Stage 3 scenes — wait and DO NOT extract partial/old <video> elements yet!
        await page.waitForTimeout(4500);
        continue;
      }

      // Also wait if scenario/merge is actively generating before Stage 4 is ready
      if (stillGeneratingText && elapsedSec < 240) {
        await page.waitForTimeout(4500);
        continue;
      }

      // 1) Browser download event fired automatically
      if (capturedDownload) {
        try {
          await capturedDownload.saveAs(outPath);
          if (fs.existsSync(outPath)) {
            const dlBuf = fs.readFileSync(outPath);
            if (isFreshMp4Buffer(dlBuf)) {
              savedFile = true;
              logs.push(`Saved fresh automatic browser download (${Math.round(dlBuf.length / 1024)} KB)`);
              break;
            } else {
              fs.unlinkSync(outPath);
              capturedDownload = null;
            }
          }
        } catch {}
      }

      // 2) Visible & enabled download/export button in Stage 4 ("4. النهائي") — prefer real export button first!
      for (const dSel of dlCandidates) {
        try {
          const dlBtn = scope.locator(dSel).first();
          if ((await dlBtn.count().catch(() => 0)) > 0 && (await dlBtn.isVisible().catch(() => false))) {
            const disabled = await dlBtn.isDisabled().catch(() => false);
            if (!disabled) {
              const [dl] = await Promise.all([
                page.waitForEvent("download", { timeout: 25000 }).catch(() => null),
                dlBtn.click({ timeout: 5000 }).catch(() => null),
              ]);
              if (dl) {
                await dl.saveAs(outPath);
                if (fs.existsSync(outPath)) {
                  const dlBuf = fs.readFileSync(outPath);
                  if (isFreshMp4Buffer(dlBuf)) {
                    savedFile = true;
                    logs.push(`Saved fresh MP4 download via button (${dSel}, ${Math.round(dlBuf.length / 1024)} KB)`);
                    break;
                  } else {
                    fs.unlinkSync(outPath);
                  }
                }
              }
            }
          }
        } catch {}
      }
      if (savedFile) break;

      // 3) Ready <video> element inside Stage 4 (strictly ignoring pre-existing URLs & pre-existing MD5s!)
      // After clicking merge_final, wait up to 45s for the Stage-4 final download button before falling back to <video> extraction.
      if (clickedStageButtons.has("merge_final")) {
        const finalDlVisible = await scope
          .locator('button:has-text("تحميل الفيديو النهائي")')
          .first()
          .isVisible()
          .catch(() => false);
        if (!finalDlVisible && Date.now() - mergeClickedAtMs < 45_000) {
          await page.waitForTimeout(3000);
          continue;
        }
      }
      try {
        const vidLoc = scope.locator("video");
        const vCount = await vidLoc.count().catch(() => 0);
        for (let vi = vCount - 1; vi >= 0; vi--) {
          const vEl = vidLoc.nth(vi);
          const vInfo = await vEl
            .evaluate(async (v) => {
              const src = v.currentSrc || v.src || "";
              if (!src) return null;
              if (src.startsWith("blob:")) {
                try {
                  const r = await fetch(src);
                  const ab = await r.arrayBuffer();
                  if (ab.byteLength < 8000) return null;
                  const bytes = new Uint8Array(ab);
                  let bin = "";
                  const chunk = 0x8000;
                  for (let i = 0; i < bytes.length; i += chunk) {
                    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
                  }
                  return { kind: "blob_b64", src, b64: btoa(bin), size: ab.byteLength };
                } catch {
                  return null;
                }
              }
              return { kind: "url", src, url: src, readyState: v.readyState };
            })
            .catch(() => null);

          if (!vInfo || (vInfo.src && preExistingVideoUrls.has(vInfo.src))) continue;

          if (vInfo.kind === "blob_b64" && vInfo.b64) {
            const buf = Buffer.from(vInfo.b64, "base64");
            if (isFreshMp4Buffer(buf)) {
              fs.writeFileSync(outPath, buf);
              savedFile = true;
              logs.push(`Extracted fresh generated blob: video (${Math.round(buf.length / 1024)} KB)`);
              break;
            }
          }
          if (vInfo.kind === "url" && /^https?:\/\//i.test(vInfo.url)) {
            const resp = await fetch(vInfo.url).catch(() => null);
            if (resp && resp.ok) {
              const buf = Buffer.from(await resp.arrayBuffer());
              if (isFreshMp4Buffer(buf)) {
                fs.writeFileSync(outPath, buf);
                savedFile = true;
                logs.push(`Fetched fresh generated HTTPS video URL (${Math.round(buf.length / 1024)} KB)`);
                break;
              }
            }
          }
        }
        if (savedFile) break;
      } catch {}

      await page.waitForTimeout(4500);
    }

    const screenshotDataUrl = await capturePageScreenshot(page);
    if (!savedFile) {
      return res.json({
        ok: false,
        status: "timeout_or_no_video",
        screenshotDataUrl,
        logs,
        message: "انتهى وقت الانتظار دون التقاط ملف MP4 جاهز. تفقد شاشة الحاسوب الافتراضي أو محدّد التحميل.",
      });
    }

    return res.json({
      ok: true,
      status: "completed",
      downloadUrl: `/api/downloads/${encodeURIComponent(`${jobId}.mp4`)}`,
      screenshotDataUrl,
      logs,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, status: "error", error: err?.message || "Flow job failed", logs });
  } finally {
    for (const f of tempFiles) {
      try {
        if (f && fs.existsSync(f)) fs.unlinkSync(f);
      } catch {}
    }
    activeJobs = Math.max(0, activeJobs - 1);
    pruneOldDownloads();
  }
  };
  await runWithFlowMutex(runSerialized);
});

app.get("/api/downloads/:filename", requireWorkerSecret, (req, res) => {
  const safeName = path.basename(String(req.params.filename || ""));
  if (!safeName || !safeName.endsWith(".mp4")) {
    return res.status(400).json({ ok: false, error: "Invalid filename" });
  }
  const fullPath = path.join(DOWNLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ ok: false, error: "File not found" });
  }
  return res.sendFile(fullPath);
});

// Read-only live DOM inspection inside a logged-in Google Flow tool (never clicks Generate)
app.post("/api/flow/inspect-tool", requireWorkerSecret, async (req, res) => {
  const toolUrl = String(req.body?.toolUrl || "").trim();
  if (!/^https?:\/\//i.test(toolUrl)) {
    return res.status(400).json({ ok: false, error: "Valid toolUrl required" });
  }
  const logs = [];
  let tmpPage = null;
  try {
    const basePage = await ensureBrowserPage();
    tmpPage = await basePage.context().newPage();
    await tmpPage.goto(toolUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
    await tmpPage.waitForTimeout(3000);

    const outerText = await tmpPage.evaluate(() => document.body?.innerText?.slice(0, 3000) || "").catch(() => "");
    const gate = detectHumanVerificationGate(tmpPage.url(), outerText);
    if (gate) {
      return res.json({
        ok: false,
        status: "awaiting_human_login",
        gateType: gate,
        currentUrl: tmpPage.url(),
        logs,
        textSample: outerText.slice(0, 600),
      });
    }

    await enterGoogleFlowSharedTool(tmpPage, logs);
    const hasIframe =
      (await tmpPage.locator('iframe[src*="flow-applet-runner"], iframe[src*="scf.usercontent.goog"]').count().catch(() => 0)) > 0;
    let iframeSrc = "";
    if (hasIframe) {
      iframeSrc = await tmpPage
        .locator('iframe[src*="flow-applet-runner"], iframe[src*="scf.usercontent.goog"]')
        .first()
        .getAttribute("src")
        .catch(() => "");
    }

    const inspectScope = async (target) => {
      const buttons = [];
      const btnLoc = target.locator("button");
      const btnCount = Math.min(await btnLoc.count().catch(() => 0), 80);
      for (let i = 0; i < btnCount; i++) {
        const txt = ((await btnLoc.nth(i).innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
        if (txt) buttons.push(txt.slice(0, 80));
      }

      const inputs = [];
      const inpLoc = target.locator("input");
      const inpCount = Math.min(await inpLoc.count().catch(() => 0), 40);
      for (let i = 0; i < inpCount; i++) {
        const el = inpLoc.nth(i);
        const type = (await el.getAttribute("type").catch(() => "text")) || "text";
        const placeholder = (await el.getAttribute("placeholder").catch(() => "")) || "";
        inputs.push({ type, placeholder: placeholder.slice(0, 80) });
      }

      const textareas = [];
      const taLoc = target.locator("textarea");
      const taCount = Math.min(await taLoc.count().catch(() => 0), 20);
      for (let i = 0; i < taCount; i++) {
        const placeholder = (await taLoc.nth(i).getAttribute("placeholder").catch(() => "")) || "";
        textareas.push({ placeholder: placeholder.slice(0, 80) });
      }

      const fileInputsCount = await target.locator('input[type="file"]').count().catch(() => 0);

      const labels = [];
      const lblLoc = target.locator("label");
      const lblCount = Math.min(await lblLoc.count().catch(() => 0), 40);
      for (let i = 0; i < lblCount; i++) {
        const txt = ((await lblLoc.nth(i).innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
        if (txt) labels.push(txt.slice(0, 80));
      }

      const textSample = ((await target.locator("body").innerText().catch(() => "")) || "").slice(0, 1800);
      return {
        buttons: [...new Set(buttons)],
        inputs,
        textareas,
        fileInputsCount,
        labels: [...new Set(labels)],
        textSample,
      };
    };

    const scope = await resolveFlowScope(tmpPage, logs);
    const framesSummary = [];
    const mainFrame = tmpPage.mainFrame();
    for (const f of tmpPage.frames()) {
      const stats = await f
        .evaluate(() => ({
          buttons: document.querySelectorAll("button").length,
          inputs: document.querySelectorAll("input").length,
          textareas: document.querySelectorAll("textarea").length,
          fileInputs: document.querySelectorAll('input[type="file"]').length,
          textLen: (document.body?.innerText || "").trim().length,
        }))
        .catch(() => null);
      framesSummary.push({
        url: String(f.url() || "").slice(0, 160),
        isMain: f === mainFrame,
        ...(stats || { buttons: -1, inputs: -1, textareas: -1, fileInputs: -1, textLen: -1 }),
      });
    }
    const dom = await inspectScope(scope);
    const screenshotDataUrl = await capturePageScreenshot(tmpPage);

    return res.json({
      ok: true,
      currentUrl: tmpPage.url(),
      hasIframe,
      iframeSrc: String(iframeSrc || "").slice(0, 160),
      framesSummary,
      logs,
      ...dom,
      screenshotLength: screenshotDataUrl.length,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "Flow tool inspect failed", logs });
  } finally {
    if (tmpPage) await tmpPage.close().catch(() => {});
  }
});

app.post("/api/ux/inspect", requireWorkerSecret, async (req, res) => {
  const url = String(req.body?.url || "").trim();
  if (!/^https?:\/\//i.test(url)) {
    return res.status(400).json({ ok: false, error: "Valid URL required" });
  }
  let ctx = null;
  try {
    ctx = await ensureBrowserPage().then((p) => p.context());
    const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1800);
    const loadMs = Date.now() - t0;

    const inspectData = await page.evaluate(() => {
      const title = document.title || "";
      const bodyText = (document.body?.innerText || "").slice(0, 12000);
      const links = Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") || "");
      const whatsappLinks = links.filter((l) => /wa\.me|whatsapp\.com/i.test(l));
      const socialLinks = links.filter((l) => /facebook\.com|instagram\.com|tiktok\.com|youtube\.com|m\.me/i.test(l));
      const hasCartOrCheckout = Boolean(
        document.querySelector('[class*="cart" i], [id*="cart" i], [href*="checkout" i], button[name*="add" i]') ||
          /أضف للسلة|أضف إلى السلة|إتمام الطلب|add to cart|checkout|book now|احجز/i.test(bodyText)
      );
      const headings = Array.from(document.querySelectorAll("h1, h2"))
        .slice(0, 8)
        .map((h) => (h.textContent || "").trim())
        .filter(Boolean);
      const horizontalOverflow = document.documentElement.scrollWidth > window.innerWidth + 12;
      return {
        title,
        headings,
        whatsappLinks: [...new Set(whatsappLinks)].slice(0, 5),
        socialLinks: [...new Set(socialLinks)].slice(0, 8),
        hasCartOrCheckout,
        horizontalOverflow,
        textSample: bodyText,
      };
    });

    const gate = detectHumanVerificationGate(page.url(), inspectData.textSample);
    const screenshotDataUrl = await capturePageScreenshot(page);
    await page.close().catch(() => {});

    if (gate) {
      return res.json({
        ok: false,
        status: "awaiting_human_login",
        gateType: gate,
        loadMs,
        screenshotDataUrl,
        message: "الموقع محمي ببوابة تسجيل دخول أو تحقق بشري ولا يتم تجاوزها.",
      });
    }

    return res.json({
      ok: true,
      url: page.url(),
      loadMs,
      ...inspectData,
      screenshotDataUrl,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "UX inspection failed" });
  }
});

// Zero-Ban Open-Source Social Scout (Crawlee RequestQueue + Real Persistent Chromium Google Social & Account Discovery)
function extractSocialAccountMeta(rawUrl, title, breadcrumb, snippet) {
  const u = String(rawUrl || "").trim();
  const combined = `${title || ""} ${breadcrumb || ""} ${snippet || ""}`;
  const phoneMatches = combined.match(/(?:\+?20|0)1[0125]\d{8}|(?:\+?966|0)5\d{8}|(?:\+?971|0)5\d{8}/g) || [];
  const cleanPhones = [...new Set(phoneMatches.map((p) => p.replace(/[^\d+]/g, "")))];
  const emailMatches = combined.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const cleanEmails = [...new Set(emailMatches)];

  let accountHandle = "";
  let directDmUrl = "";

  try {
    const parsed = new URL(u);
    const host = parsed.hostname.toLowerCase();
    const segs = parsed.pathname.split("/").filter(Boolean);

    if (host.includes("facebook.com") || host.includes("fb.com")) {
      const reserved = new Set([
        "groups", "watch", "reel", "reels", "permalink.php", "story.php",
        "photo", "photo.php", "events", "marketplace", "share", "sharer",
        "pages", "public", "hashtag", "gaming", "login", "help"
      ]);
      if (segs[0] === "profile.php" && parsed.searchParams.get("id")) {
        const pid = parsed.searchParams.get("id");
        accountHandle = `fb:${pid}`;
        directDmUrl = `https://www.facebook.com/messages/t/${encodeURIComponent(pid)}`;
      } else if (segs[0] === "people" && segs[1]) {
        accountHandle = decodeURIComponent(segs[1]).replace(/[-_]+/g, " ");
        if (segs[2] && /^\d+$/.test(segs[2])) {
          directDmUrl = `https://www.facebook.com/messages/t/${segs[2]}`;
        }
      } else if (segs[0] && !reserved.has(segs[0].toLowerCase())) {
        accountHandle = segs[0];
        directDmUrl = `https://m.me/${encodeURIComponent(segs[0])}`;
      }
    } else if (host.includes("instagram.com")) {
      const reservedIg = new Set(["p", "reel", "reels", "explore", "stories", "tv", "accounts"]);
      if (segs[0] && !reservedIg.has(segs[0].toLowerCase())) {
        accountHandle = `@${segs[0]}`;
        directDmUrl = `https://ig.me/m/${encodeURIComponent(segs[0])}`;
      } else {
        const atMatch = combined.match(/@([a-zA-Z0-9._]{3,30})/);
        if (atMatch?.[1]) {
          accountHandle = `@${atMatch[1]}`;
          directDmUrl = `https://ig.me/m/${encodeURIComponent(atMatch[1])}`;
        }
      }
    } else if (host.includes("tiktok.com")) {
      const tkSeg = segs.find((s) => s.startsWith("@"));
      if (tkSeg) {
        accountHandle = tkSeg;
        directDmUrl = `https://www.tiktok.com/${tkSeg}`;
      }
    } else if (host.includes("linkedin.com")) {
      if (segs[0] === "in" && segs[1]) {
        accountHandle = segs[1];
        directDmUrl = `https://www.linkedin.com/in/${encodeURIComponent(segs[1])}/`;
      } else if (segs[0] === "posts" && segs[1]) {
        const liUser = segs[1].split("_")[0];
        if (liUser) {
          accountHandle = liUser;
          directDmUrl = `https://www.linkedin.com/in/${encodeURIComponent(liUser)}/`;
        }
      }
    } else if (host.includes("x.com") || host.includes("twitter.com")) {
      if (segs[0] && !["search", "explore", "home", "i", "hashtag"].includes(segs[0].toLowerCase())) {
        accountHandle = `@${segs[0]}`;
        directDmUrl = `https://x.com/${encodeURIComponent(segs[0])}`;
      }
    }
  } catch {}

  return {
    accountHandle,
    directDmUrl,
    detectedPhone: cleanPhones[0] || "",
    detectedEmail: cleanEmails[0] || "",
  };
}

app.post("/api/social-scout/scan", requireWorkerSecret, async (req, res) => {
  const queries = Array.isArray(req.body?.queries)
    ? req.body.queries
        .map((q) => (typeof q === "string" ? { query: q.trim(), recency: "y" } : { query: String(q?.query || "").trim(), recency: String(q?.recency || "y") }))
        .filter((q) => q.query.length > 0)
        .slice(0, 6)
    : [];
  const maxPerQuery = Math.min(Math.max(Number(req.body?.maxPerQuery || 5), 2), 8);
  const deepInspectPhones = req.body?.deepInspect !== false;

  if (queries.length === 0) {
    return res.status(400).json({ ok: false, error: "At least one search query is required" });
  }

  const discovered = [];
  const seenBaseUrls = new Set();

  try {
    const crawleeCfg = new CrawleeConfig({ persistStorage: false });
    const queueId = `scout_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const requestQueue = await RequestQueue.open(queueId, { config: crawleeCfg });

    for (let i = 0; i < queries.length; i++) {
      const { query: qStr, recency } = queries[i];
      const dfParam = recency === "m" ? "&df=m" : recency === "w" ? "&df=w" : recency === "y" ? "&df=y" : "";
      await requestQueue.addRequest({
        url: `https://duckduckgo.com/?q=${encodeURIComponent(qStr)}&kl=eg-ar&ia=web${dfParam}`,
        uniqueKey: `ddg_${i}_${qStr}`,
        userData: { query: qStr, recency, engineType: "ddg" },
      });
    }

    const basePage = await ensureBrowserPage();
    const ctx = basePage.context();
    const scoutPage = await ctx.newPage();

    const extractOrganicResultsFromDom = async (pageObj) => {
      return await pageObj.evaluate(() => {
        const results = [];
        const host = location.hostname.toLowerCase();

        if (host.includes("duckduckgo.com")) {
          const anchors = Array.from(
            document.querySelectorAll(
              'article[data-testid="result"] h2 a[href^="http"], li[data-layout="organic"] h2 a[href^="http"], a[data-testid="result-title-a"]'
            )
          );
          for (const a of anchors) {
            const href = a.getAttribute("href") || a.href || "";
            if (!/^https?:\/\//i.test(href) || /duckduckgo\.com/i.test(href)) continue;
            const card = a.closest("article") || a.closest("li") || a.parentElement?.parentElement;
            const titleText = (a.textContent || "").replace(/\s+/g, " ").trim();
            const snippetEl =
              card?.querySelector('[data-result="snippet"]') ||
              card?.querySelector('[data-testid="result-extras-url-link"]');
            const fullCardText = (card?.innerText || "").replace(/\s+/g, " ").trim();
            const snippetText = (snippetEl?.textContent || fullCardText.replace(titleText, ""))
              .replace(/\s+/g, " ")
              .trim();
            results.push({
              url: href,
              title: titleText,
              breadcrumb: "",
              snippet: snippetText.slice(0, 460),
            });
          }
          return results;
        }

        // Google organic fallback
        const root = document.querySelector("#rso") || document.querySelector("#search") || document.body;
        const h3List = Array.from(root.querySelectorAll("a h3"));
        for (const h3 of h3List) {
          const a = h3.closest("a");
          if (!a) continue;
          let href = a.getAttribute("href") || a.href || "";
          if (href.startsWith("/url?")) {
            try {
              const u = new URL(href, "https://www.google.com");
              href = u.searchParams.get("q") || u.searchParams.get("url") || href;
            } catch {}
          }
          if (!/^https?:\/\//i.test(href)) continue;
          let card = a.parentElement;
          for (let depth = 0; depth < 6 && card && card.parentElement; depth++) {
            if ((card.innerText || "").length > 140) break;
            card = card.parentElement;
          }
          const citeEl = card?.querySelector("cite");
          const breadcrumb = (citeEl?.textContent || "").replace(/\s+/g, " ").trim();
          const fullCardText = (card?.innerText || "").replace(/\s+/g, " ").trim();
          const titleText = (h3.textContent || "").replace(/\s+/g, " ").trim();
          const snippetText = fullCardText.replace(titleText, "").replace(breadcrumb, "").trim();
          results.push({
            url: href,
            title: titleText,
            breadcrumb,
            snippet: snippetText.slice(0, 460),
          });
        }
        return results;
      });
    };

    try {
      let nextReq;
      while ((nextReq = await requestQueue.fetchNextRequest()) && discovered.length < queries.length * maxPerQuery) {
        const { query: matchedQuery, recency } = nextReq.userData || {};
        try {
          await scoutPage.goto(nextReq.url, { waitUntil: "domcontentloaded", timeout: 16000 });
          await scoutPage
            .waitForSelector('article[data-testid="result"] h2 a, li[data-layout="organic"] h2 a, a h3', {
              timeout: 4500,
            })
            .catch(() => {});
          await scoutPage.waitForTimeout(450);

          const bodySample = await scoutPage
            .evaluate(() => (document.body?.innerText || "").slice(0, 3000))
            .catch(() => "");

          let rawCards = [];
          if (!detectHumanVerificationGate(scoutPage.url(), bodySample)) {
            rawCards = await extractOrganicResultsFromDom(scoutPage);
          }

          // Retry without date filter on DuckDuckGo if 1-year/1-month filter had 0 matches
          if (rawCards.length === 0 && nextReq.url.includes("&df=")) {
            const broadDdgUrl = `https://duckduckgo.com/?q=${encodeURIComponent(matchedQuery)}&kl=eg-ar&ia=web`;
            await scoutPage.goto(broadDdgUrl, { waitUntil: "domcontentloaded", timeout: 14000 });
            await scoutPage
              .waitForSelector('article[data-testid="result"] h2 a, li[data-layout="organic"] h2 a', { timeout: 4000 })
              .catch(() => {});
            const sample2 = await scoutPage.evaluate(() => (document.body?.innerText || "").slice(0, 2500)).catch(() => "");
            if (!detectHumanVerificationGate(scoutPage.url(), sample2)) {
              rawCards = await extractOrganicResultsFromDom(scoutPage);
            }
          }

          // Secondary fallback to Google if DuckDuckGo still returned 0
          if (rawCards.length === 0) {
            const tbsParam = recency === "m" ? "&tbs=qdr:m" : recency === "y" ? "&tbs=qdr:y" : "";
            await scoutPage.goto(
              `https://www.google.com/search?q=${encodeURIComponent(matchedQuery)}&hl=ar&num=10${tbsParam}`,
              { waitUntil: "domcontentloaded", timeout: 14000 }
            );
            await scoutPage.waitForTimeout(700);
            const gSample = await scoutPage.evaluate(() => (document.body?.innerText || "").slice(0, 2500)).catch(() => "");
            if (!detectHumanVerificationGate(scoutPage.url(), gSample)) {
              rawCards = await extractOrganicResultsFromDom(scoutPage);
            }
          }

          let addedForReq = 0;
          for (const it of rawCards) {
            if (addedForReq >= maxPerQuery) break;
            const cleanUrl = String(it?.url || "").trim();
            if (!/^https?:\/\//i.test(cleanUrl)) continue;
            if (
              /google\.|gstatic\.|googleapis\.|duckduckgo\.|bing\.com|youtube\.com\/results|\/search\?|\/search\/|\/login|\/signup|accounts\.google/i.test(
                cleanUrl
              )
            ) {
              continue;
            }
            const dedupeKey = cleanUrl.replace(/#.*$/, "").toLowerCase();
            if (seenBaseUrls.has(dedupeKey)) continue;
            seenBaseUrls.add(dedupeKey);

            const meta = extractSocialAccountMeta(cleanUrl, it.title, it.breadcrumb, it.snippet);
            discovered.push({
              url: cleanUrl,
              title: String(it.title || "").slice(0, 200),
              breadcrumb: String(it.breadcrumb || "").slice(0, 140),
              snippet: String(it.snippet || "").slice(0, 440),
              accountHandle: meta.accountHandle,
              directDmUrl: meta.directDmUrl,
              detectedPhone: meta.detectedPhone,
              detectedEmail: meta.detectedEmail,
              matchedQuery,
              sourceEngine: "real_chrome_crawlee",
            });
            addedForReq++;
          }
        } catch {}
        await requestQueue.markRequestHandled(nextReq).catch(() => {});
      }

      // Deep inspect up to 2 public pages missing phone numbers to extract live wa.me / tel: / 010... contacts
      if (deepInspectPhones && discovered.length > 0) {
        let inspectedCount = 0;
        for (const item of discovered) {
          if (inspectedCount >= 2) break;
          if (item.detectedPhone) continue;
          if (/facebook\.com\/groups\//i.test(item.url)) continue;
          try {
            inspectedCount++;
            await scoutPage.goto(item.url, { waitUntil: "domcontentloaded", timeout: 9000 });
            await scoutPage.waitForTimeout(700);
            const pageText = await scoutPage
              .evaluate(() => {
                const bodyTxt = (document.body?.innerText || "").slice(0, 6000);
                const hrefs = Array.from(document.querySelectorAll('a[href*="wa.me"], a[href*="whatsapp"], a[href^="tel:"], a[href^="mailto:"]'))
                  .map((a) => a.getAttribute("href") || "")
                  .join(" ");
                return `${bodyTxt} ${hrefs}`;
              })
              .catch(() => "");
            if (pageText && !detectHumanVerificationGate(scoutPage.url(), pageText)) {
              const extra = extractSocialAccountMeta(item.url, item.title, item.breadcrumb, pageText);
              if (extra.detectedPhone) item.detectedPhone = extra.detectedPhone;
              if (extra.detectedEmail && !item.detectedEmail) item.detectedEmail = extra.detectedEmail;
            }
          } catch {}
        }
      }
    } finally {
      await scoutPage.close().catch(() => {});
      await requestQueue.drop().catch(() => {});
    }

    return res.json({
      ok: true,
      engine: "google_real_chrome_crawlee",
      count: discovered.length,
      posts: discovered,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "Social scout worker error" });
  }
});

// Open a real discovered post/account directly on the visible Virtual Computer desktop
app.post("/api/social-scout/open-in-vc", requireWorkerSecret, async (req, res) => {
  const targetUrl = String(req.body?.url || "").trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    return res.status(400).json({ ok: false, error: "Valid URL required" });
  }
  try {
    const page = await ensureBrowserPage();
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 22000 });
    await page.waitForTimeout(1000);
    const screenshotDataUrl = await capturePageScreenshot(page);
    return res.json({
      ok: true,
      url: page.url(),
      title: await page.title().catch(() => ""),
      screenshotDataUrl,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || "Failed opening URL in Virtual Computer" });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (request, socket, head) => {
  try {
    const reqUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    if (reqUrl.pathname === "/websockify") {
      const tok = reqUrl.searchParams.get("vncToken") || "";
      const headerSecret = request.headers["x-worker-secret"] || "";
      if (!timingSafeMatch(headerSecret, WORKER_SECRET) && !verifyVncToken(tok)) {
        socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        const tcp = net.connect(5900, "127.0.0.1");
        tcp.on("data", (chunk) => {
          if (ws.readyState === 1) ws.send(chunk);
        });
        tcp.on("error", () => ws.close());
        tcp.on("close", () => ws.close());
        ws.on("message", (msg) => {
          if (tcp.writable) tcp.write(Buffer.isBuffer(msg) ? msg : Buffer.from(msg));
        });
        ws.on("close", () => tcp.destroy());
        ws.on("error", () => tcp.destroy());
      });
    } else {
      socket.destroy();
    }
  } catch {
    socket.destroy();
  }
});

server.listen(PORT, () => {
  console.log(`[VirtualComputer] Listening on port ${PORT} (noVNC + Playwright + Flow Worker)`);
});
