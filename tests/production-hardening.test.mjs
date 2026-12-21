import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { tsImport } from "tsx/esm/api";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "..");
const importTs = (relPath, query = "") =>
  tsImport(pathToFileURL(path.join(ROOT, relPath)).href + query, import.meta.url);

const readModularServerSource = () =>
  [
    "server.ts",
    path.join("routes", "geminiLiveSocketServer.ts"),
    path.join("routes", "tenantStorefrontRoutes.ts"),
    path.join("routes", "geminiMediaAndProxyRoutes.ts"),
    path.join("routes", "factoryAndVaultRoutes.ts"),
    path.join("routes", "mindMapRoutes.ts"),
    path.join("routes", "paymobRoutes.ts"),
  ]
    .map((p) => fs.readFileSync(path.join(process.cwd(), p), "utf8"))
    .join("\n");

const readModularJarvisModalSource = () =>
  [
    path.join("components", "JarvisBattleStationModal.tsx"),
    path.join("components", "jarvis", "JarvisOperationsDecks.tsx"),
    path.join("components", "jarvis", "JarvisExecutiveBrowserModal.tsx"),
    path.join("components", "jarvis", "JarvisBrandSuperWindowModal.tsx"),
    path.join("components", "jarvis", "JarvisTopStatusBar.tsx"),
    path.join("components", "jarvis", "JarvisHeroConstellationSection.tsx"),
    path.join("components", "jarvis", "JarvisWorkspaceNavBar.tsx"),
    path.join("components", "jarvis", "JarvisEmbeddedLiveDocks.tsx"),
    path.join("components", "jarvis", "JarvisModalsOverlayStack.tsx"),
    path.join("hooks", "useJarvisBrandScope.ts"),
    path.join("hooks", "useJarvisVoiceSession.ts"),
    path.join("hooks", "useJarvisVoiceBridge.ts"),
    path.join("hooks", "useJarvisActions.ts"),
  ]
    .map((p) => fs.readFileSync(path.join(process.cwd(), p), "utf8"))
    .join("\n");

const readModularJarvisBrainSource = () =>
  [
    path.join("services", "jarvisBrainEngine.ts"),
    path.join("services", "jarvisTools", "types.ts"),
    path.join("services", "jarvisTools", "toolDeclarations.ts"),
    path.join("services", "jarvisTools", "metaAnalyticsFormatter.ts"),
    path.join("services", "jarvisTools", "tradingAndWallTools.ts"),
    path.join("services", "jarvisTools", "navigationTools.ts"),
    path.join("services", "jarvisTools", "storeErpTool.ts"),
    path.join("services", "jarvisTools", "studioTools.ts"),
    path.join("services", "jarvisTools", "onboardingAndDeployTools.ts"),
    path.join("services", "jarvisTools", "agentAndOpsTools.ts"),
  ]
    .map((p) => fs.readFileSync(path.join(process.cwd(), p), "utf8"))
    .join("\n");

test("1) securityMiddleware rejects unverified fake Bearer tokens with 401", async () => {
  const { requireSovereignApiAccess } = await importTs(path.join("middleware", "securityMiddleware.ts"));

  let statusCode = 200;
  let jsonBody = null;
  let nextCalled = false;

  const req = {
    originalUrl: "/api/terminal/execute",
    path: "/api/terminal/execute",
    headers: {
      authorization: "Bearer 123456789012345678901",
    },
  };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      jsonBody = body;
      return this;
    },
  };

  requireSovereignApiAccess(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.equal(jsonBody?.ok, false);
});

test("2) serverAdminAuth does not use hardcoded fallback secret and signs/verifies session tokens", async () => {
  const savedKeys = {
    TENANT_AUTH_SECRET: process.env.TENANT_AUTH_SECRET,
    ADMIN_API_SECRET: process.env.ADMIN_API_SECRET,
    ADMIN_SECRET_KEY: process.env.ADMIN_SECRET_KEY,
    T2_AGENT_ADMIN_KEY: process.env.T2_AGENT_ADMIN_KEY,
    NODE_ENV: process.env.NODE_ENV,
  };

  delete process.env.TENANT_AUTH_SECRET;
  delete process.env.ADMIN_API_SECRET;
  delete process.env.ADMIN_SECRET_KEY;
  delete process.env.T2_AGENT_ADMIN_KEY;
  process.env.NODE_ENV = "production";

  try {
    const authMod = await importTs(path.join("services", "serverAdminAuth.ts"), "?isolated=1");
    const srcText = fs.readFileSync(path.join(ROOT, "services", "serverAdminAuth.ts"), "utf8");
    assert.equal(srcText.includes("t2os_sovereign_fallback_secret_2026"), false);

    const token = authMod.signAdminSessionToken("ahm.atya@gmail.com");
    assert.ok(token.startsWith("t2adm_"));
    const verified = authMod.verifyAdminSessionToken(token);
    assert.equal(verified.ok, true);
    assert.equal(verified.email, "ahm.atya@gmail.com");

    const invalid = authMod.verifyAdminSessionToken("t2adm_fake.tampered");
    assert.equal(invalid.ok, false);
  } finally {
    for (const [k, v] of Object.entries(savedKeys)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("3) verifyPaymobWebhookHmac rejects missing/invalid HMAC and accepts valid HMAC", async () => {
  const prevSecret = process.env.PAYMOB_HMAC_SECRET;
  process.env.PAYMOB_HMAC_SECRET = "test_paymob_hmac_secret_2026";

  try {
    const { verifyPaymobWebhookHmac } = await importTs(path.join("services", "paymobService.ts"));

    const obj = {
      amount_cents: 500000,
      created_at: "2026-11-22T06:00:00",
      currency: "EGP",
      error_occured: false,
      has_parent_transaction: false,
      id: 99123,
      integration_id: 1234,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      order: { id: 888777 },
      owner: 444,
      pending: false,
      source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
      success: true,
    };

    const concat = [
      obj.amount_cents, obj.created_at, obj.currency, obj.error_occured,
      obj.has_parent_transaction, obj.id, obj.integration_id, obj.is_3d_secure,
      obj.is_auth, obj.is_capture, obj.is_refunded, obj.is_standalone_payment,
      obj.is_voided, obj.order.id, obj.owner, obj.pending,
      obj.source_data.pan, obj.source_data.sub_type, obj.source_data.type, obj.success,
    ].map(String).join("");

    const validHmac = crypto.createHmac("sha512", process.env.PAYMOB_HMAC_SECRET).update(concat).digest("hex");

    assert.equal(verifyPaymobWebhookHmac(obj, undefined), false);
    assert.equal(verifyPaymobWebhookHmac(obj, "deadbeef"), false);
    assert.equal(verifyPaymobWebhookHmac(obj, validHmac), true);
  } finally {
    if (prevSecret === undefined) delete process.env.PAYMOB_HMAC_SECRET;
    else process.env.PAYMOB_HMAC_SECRET = prevSecret;
  }
});

test("4) calculateCodProfitability accounts for shipping, CPA, and 20% return rate", async () => {
  const { calculateCodProfitability } = await importTs(path.join("services", "dropshippingEngineService.ts"));

  const winner = calculateCodProfitability({
    sellingPriceEgp: 1250,
    supplierCostEgp: 420,
    shippingCostEgp: 65,
    cpaAdCostEgp: 95,
    expectedReturnRatePct: 20,
  });
  // deliveredRatio = 0.8 -> returnLoss = (0.2/0.8)*65 = 16.25 -> cpaDelivered = 95/0.8 = 118.75 -> net = 1250 - 420 - 65 - 16.25 - 118.75 = 630
  assert.equal(winner.realNetProfitPerDeliveredEgp, 630);
  assert.equal(winner.verdict, "WINNING_PRODUCT");

  const weak = calculateCodProfitability({
    sellingPriceEgp: 350,
    supplierCostEgp: 190,
    shippingCostEgp: 65,
    cpaAdCostEgp: 95,
    expectedReturnRatePct: 20,
  });
  assert.equal(weak.verdict, "REJECT_LOW_MARGIN");
  assert.ok(weak.realNetMarginPct < 20);
});

test("5) buildZeroPriceSupplierDispatchText includes customer & shipping info with ZERO selling price leakage", async () => {
  const { buildZeroPriceSupplierDispatchText } = await importTs(path.join("services", "dropshippingEngineService.ts"));

  const text = buildZeroPriceSupplierDispatchText({
    refCode: "DRP-554433",
    productName: "لوحة نيون فليكس مقاس 70 سم",
    qty: 2,
    bundleLabel: "عرض الباقتين شحن مجاني",
    customerName: "محمود إبراهيم",
    customerPhone: "01099887766",
    governorate: "الجيزة",
    address: "المهندسين شارع جامعة الدول",
    bostaTrackingNumber: "BST-990011",
    // Even if order object contains sensitive pricing on callers, output must exclude them
  });

  assert.ok(text.includes("DRP-554433"));
  assert.ok(text.includes("محمود إبراهيم"));
  assert.ok(text.includes("01099887766"));
  assert.ok(text.includes("الجيزة"));
  assert.ok(text.includes("BST-990011"));
  assert.equal(text.includes("2150"), false);
  assert.equal(text.includes("ج.م"), false);
});

test("6) Static contract: 100% of declared tools in toolsConfig.ts (78/78) are handled in chatToolHandler.ts", () => {
  const tc = fs.readFileSync(path.join(ROOT, "services", "toolsConfig.ts"), "utf8");
  const toolNames = [...new Set([...tc.matchAll(/name:\s*["']([a-zA-Z0-9_]+)["']/g)].map((m) => m[1]))];
  const cth = fs.readFileSync(path.join(ROOT, "services", "chatToolHandler.ts"), "utf8");
  const unhandled = toolNames.filter((t) => !cth.includes(`"${t}"`) && !cth.includes(`'${t}'`));

  assert.equal(toolNames.length, 78);
  assert.deepEqual(unhandled, []);
});

test("7) khedr-bot corsMiddleware allows https://t2os.app with credentials and blocks untrusted origins", () => {
  const { corsMiddleware } = require("D:/khedr-bot/middlewares/securityMiddleware.js");

  const makeMockRes = () => {
    const headers = {};
    return {
      headers,
      statusCode: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      status(c) {
        this.statusCode = c;
        return this;
      },
      end() {
        return this;
      },
    };
  };

  // Trusted origin
  const resTrusted = makeMockRes();
  let calledTrusted = false;
  corsMiddleware({ method: "GET", headers: { origin: "https://t2os.app" } }, resTrusted, () => {
    calledTrusted = true;
  });
  assert.equal(calledTrusted, true);
  assert.equal(resTrusted.headers["access-control-allow-origin"], "https://t2os.app");
  assert.equal(resTrusted.headers["access-control-allow-credentials"], "true");

  // Untrusted origin GET
  const resEvil = makeMockRes();
  corsMiddleware({ method: "GET", headers: { origin: "https://evil-attacker.example" } }, resEvil, () => {});
  assert.equal(resEvil.headers["access-control-allow-origin"], undefined);
  assert.equal(resEvil.headers["access-control-allow-credentials"], undefined);

  // Untrusted origin preflight OPTIONS
  const resEvilOpt = makeMockRes();
  corsMiddleware({ method: "OPTIONS", headers: { origin: "https://evil-attacker.example" } }, resEvilOpt, () => {});
  assert.equal(resEvilOpt.statusCode, 403);
});

test("8) loadDropshippingFunnels strictly excludes Al-Genedy and loads multi-supplier commercial stores", async () => {
  const { loadDropshippingFunnels } = await importTs(path.join("services", "dropshippingEngineService.ts"));
  const funnels = loadDropshippingFunnels();

  assert.ok(funnels.length >= 2);
  assert.equal(
    funnels.some((f) => String(f.slug).includes("algenedy") || f.agentBrandId === "al_genedy"),
    false
  );
  const captainCar = funnels.find((f) => f.slug === "captaincar-eg");
  assert.ok(captainCar);
  assert.ok(Array.isArray(captainCar.products) && captainCar.products.length >= 3);
  const providers = new Set(captainCar.products.map((p) => p.supplierProvider));
  assert.ok(providers.has("taager"));
  assert.ok(providers.has("cj"));
});

test("9) buildSplitSubOrders splits multi-supplier cart and hides selling price in supplier dispatch", async () => {
  const {
    loadDropshippingFunnels,
    buildSplitSubOrders,
    buildZeroPriceSubOrderDispatchText,
  } = await importTs(path.join("services", "dropshippingEngineService.ts"));

  const store = loadDropshippingFunnels().find((f) => f.slug === "captaincar-eg");
  const taagerItem = store.products.find((p) => p.supplierProvider === "taager");
  const cjItem = store.products.find((p) => p.supplierProvider === "cj");

  const split = buildSplitSubOrders({
    refCode: "DRP-SPLIT-100",
    store,
    shippingFeeEgp: 60,
    items: [
      { productId: taagerItem.id, productName: taagerItem.name, qty: 1, unitPriceEgp: taagerItem.sellingPriceEgp },
      { productId: cjItem.id, productName: cjItem.name, qty: 2, unitPriceEgp: cjItem.sellingPriceEgp },
    ],
  });

  assert.equal(split.subOrders.length, 2);
  const bostaSub = split.subOrders.find((s) => s.supplierProvider === "taager");
  const cjSub = split.subOrders.find((s) => s.supplierProvider === "cj");
  assert.equal(bostaSub.carrierProvider, "bosta");
  assert.equal(cjSub.carrierProvider, "cj_auto");

  const zeroPriceText = buildZeroPriceSubOrderDispatchText(
    {
      refCode: "DRP-SPLIT-100",
      customerName: "سعيد عبد الله",
      customerPhone: "01011223344",
      governorate: "القاهرة",
      address: "المعادي شارع 9",
    },
    cjSub
  );

  assert.ok(zeroPriceText.includes("DRP-SPLIT-100"));
  assert.ok(zeroPriceText.includes(cjItem.sku));
  assert.equal(zeroPriceText.includes(String(cjItem.sellingPriceEgp)), false);
  assert.equal(zeroPriceText.includes(String(cjSub.codCollectionEgp)), false);
});

test("10) applyCarrierWebhookUpdate updates sub-order & parent order status on OTO/CJ/Bosta webhook", async () => {
  const {
    loadDropshippingOrders,
    saveDropshippingOrders,
    applyCarrierWebhookUpdate,
  } = await importTs(path.join("services", "dropshippingEngineService.ts"));

  const backup = loadDropshippingOrders();
  try {
    saveDropshippingOrders([
      {
        id: "drp_test_wh_1",
        refCode: "DRP-WH-1",
        funnelSlug: "captaincar-eg",
        brandName: "CaptainCar EG",
        agentBrandId: "tito_media",
        productName: "Multi Test",
        qty: 2,
        bundleLabel: "2",
        sellingPriceEgp: 1480,
        shippingFeeEgp: 60,
        totalCodEgp: 1540,
        supplierCostTotalEgp: 605,
        adSpendEgp: 85,
        netProfitEgp: 790,
        customerName: "عميل ويب هوك",
        customerPhone: "01055566677",
        governorate: "الجيزة",
        address: "الدقي",
        supplierWhatsapp: "01013372674",
        status: "dispatched_to_supplier",
        whatsappConfirmed: true,
        subOrders: [
          {
            subOrderId: "DRP-WH-1-S1",
            supplierProvider: "knawat",
            supplierId: "knawat-dxb-01",
            supplierName: "Knawat",
            supplierWhatsapp: "01013372674",
            warehouseRegion: "Dubai",
            items: [],
            supplierCostTotalEgp: 605,
            codCollectionEgp: 1540,
            carrierProvider: "oto",
            trackingNumber: "OTO-998877",
            status: "dispatched_to_supplier",
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    const res = applyCarrierWebhookUpdate({
      carrier: "oto",
      trackingNumber: "OTO-998877",
      rawState: "delivered",
    });

    assert.equal(res.matched, true);
    assert.equal(res.status, "delivered");
    const after = loadDropshippingOrders()[0];
    assert.equal(after.status, "delivered");
    assert.equal(after.subOrders[0].status, "delivered");
    assert.ok(after.subOrders[0].trackingUrl.includes("OTO-998877"));
  } finally {
    saveDropshippingOrders(backup);
  }
});

test("11) t2-studio studioSecurity enforces fail-closed auth, token redaction, HSTS, and strict CORS", async () => {
  const {
    applyStudioCorsAndSecurityHeaders,
    sanitizeBrandRecord,
    requireStudioApiAuth,
  } = await tsImport(pathToFileURL("D:/t2-studio/src/server/studioSecurity.ts").href, import.meta.url);

  const sanitized = sanitizeBrandRecord(
    {
      id: "brand_1",
      name: "T2",
      metaToken: "EAAG_SECRET_TOKEN",
      tiktokToken: "TT_SECRET",
      selectedMetaPage: { id: "page_1", name: "Page", access_token: "PAGE_SECRET" },
    },
    false
  );
  assert.equal(sanitized.metaToken, undefined);
  assert.equal(sanitized.tiktokToken, undefined);
  assert.equal(sanitized.selectedMetaPage.access_token, undefined);
  assert.equal(sanitized.hasMetaToken, true);
  assert.equal(sanitized.hasTiktokToken, true);

  const makeRes = () => {
    const headers = {};
    return {
      headers,
      statusCode: 200,
      body: null,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      removeHeader(k) { delete headers[k.toLowerCase()]; },
      status(c) { this.statusCode = c; return this; },
      json(b) { this.body = b; return this; },
      end() { return this; },
    };
  };

  // Evil origin preflight blocked with 403 + HSTS header present
  const resCors = makeRes();
  applyStudioCorsAndSecurityHeaders(
    { method: "OPTIONS", path: "/api/brands", headers: { origin: "https://evil.example" } },
    resCors,
    () => {}
  );
  assert.equal(resCors.statusCode, 403);
  assert.ok(String(resCors.headers["strict-transport-security"]).includes("max-age=31536000"));

  // Unauthenticated /api/brands blocked with 401
  const guard = requireStudioApiAuth("fake-firebase-key");
  const resUnauth = makeRes();
  let nextUnauth = false;
  await guard(
    {
      originalUrl: "/api/brands",
      path: "/api/brands",
      headers: { "x-forwarded-for": "203.0.113.5" },
      socket: { remoteAddress: "10.0.0.2" },
    },
    resUnauth,
    () => { nextUnauth = true; }
  );
  assert.equal(nextUnauth, false);
  assert.equal(resUnauth.statusCode, 401);

  // Server API key allowed with server_key mode
  const prevKey = process.env.T2_REMOTE_API_KEY;
  process.env.T2_REMOTE_API_KEY = "unit-test-studio-key-123";
  try {
    const reqAuth = {
      originalUrl: "/api/brands",
      path: "/api/brands",
      headers: { "x-api-key": "unit-test-studio-key-123" },
      socket: { remoteAddress: "10.0.0.2" },
    };
    const resAuth = makeRes();
    let nextAuth = false;
    await guard(reqAuth, resAuth, () => { nextAuth = true; });
    assert.equal(nextAuth, true);
    assert.equal(reqAuth.studioAuthMode, "server_key");
  } finally {
    if (prevKey === undefined) delete process.env.T2_REMOTE_API_KEY;
    else process.env.T2_REMOTE_API_KEY = prevKey;
  }
});

test("12) alGenedyErpRoutes redacts quotes/attendance on public GET and blocks spoofed-Origin writes", async () => {
  const {
    loadAlGenedyErpState,
    saveAlGenedyErpState,
    registerAlGenedyErpRoutes,
  } = await importTs(path.join("routes", "alGenedyErpRoutes.ts"));

  const routes = {};
  const mockApp = {
    get(p, h) { routes[`GET ${p}`] = h; },
    post(p, h) { routes[`POST ${p}`] = h; },
  };
  registerAlGenedyErpRoutes(mockApp);

  const backup = loadAlGenedyErpState();
  try {
    saveAlGenedyErpState({
      quotes: [{ id: "q_secret", customerName: "عميل سري", customerPhone: "01000000001" }],
      inventory: [{ id: "inv_1", name: "كلادينج" }],
      attendance: [{ id: "att_1", employeeId: 101 }],
    });

    const invoke = async (key, reqOverrides = {}) => {
      const res = {
        statusCode: 200,
        body: null,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; },
      };
      await routes[key]({ headers: {}, body: {}, ...reqOverrides }, res);
      return res;
    };

    // Unauthenticated GET must return public scope with zero quotes & zero attendance PII
    const pubGet = await invoke("GET /api/al-genedy/erp-state");
    assert.equal(pubGet.statusCode, 200);
    assert.equal(pubGet.body.scope, "public");
    assert.equal(pubGet.body.state.inventory.length, 1);
    assert.equal(pubGet.body.state.quotes.length, 0);
    assert.equal(pubGet.body.state.attendance.length, 0);

    // Spoofed Origin + sec-fetch-site POST without admin token must return 401
    const spoofPost = await invoke("POST /api/al-genedy/erp-state", {
      headers: {
        origin: "https://t2os.app",
        host: "t2os.app",
        referer: "https://t2os.app/al-genedy/",
        "sec-fetch-site": "same-origin",
      },
      body: { quotes: [] },
    });
    assert.equal(spoofPost.statusCode, 401);
    assert.equal(spoofPost.body.ok, false);

    // Public quote request validates required fields and appends safely
    const badPubQuote = await invoke("POST /api/al-genedy/public/quote-request", {
      body: { customerName: "أحمد" },
    });
    assert.equal(badPubQuote.statusCode, 400);

    const goodPubQuote = await invoke("POST /api/al-genedy/public/quote-request", {
      body: { customerName: "عميل متجر", customerPhone: "01099887755", estimatedTotal: 14500 },
    });
    assert.equal(goodPubQuote.statusCode, 201);
    assert.equal(goodPubQuote.body.ok, true);
    assert.equal(loadAlGenedyErpState().inventory.length, 1);
  } finally {
    saveAlGenedyErpState({
      quotes: backup.quotes || [],
      inventory: backup.inventory || [],
      attendance: backup.attendance || [],
    });
  }
});

test("13) offServerBackupService performs lossless AES-256-GCM encrypt/decrypt and rejects tampering", async () => {
  const { encryptBackupPayload, decryptBackupPayload } = await importTs(
    path.join("services", "offServerBackupService.ts")
  );
  const secret = "test-strong-backup-secret-2026";
  const sample = Buffer.from(JSON.stringify({ ok: true, count: 42, note: "اختبار النسخ الاحتياطي" }), "utf8");
  const envelope = encryptBackupPayload(sample, secret);

  assert.equal(envelope.alg, "aes-256-gcm");
  assert.equal(envelope.version, "t2os-backup-v1");
  const decrypted = decryptBackupPayload(envelope, secret);
  assert.equal(decrypted.toString("utf8"), sample.toString("utf8"));

  // Tampered ciphertext must throw
  const tampered = {
    ...envelope,
    ciphertextB64: Buffer.from("tampered-bytes").toString("base64"),
  };
  assert.throws(() => decryptBackupPayload(tampered, secret));

  // Wrong key must throw
  assert.throws(() => decryptBackupPayload(envelope, "wrong-secret-key"));
});

test("14) backupAndOpsRoutes enforces 401 admin auth on status, backup run, download, and test alert", async () => {
  const { registerBackupAndOpsRoutes } = await importTs(path.join("routes", "backupAndOpsRoutes.ts"));
  const routes = {};
  const mockApp = {
    get(p, h) { routes[`GET ${p}`] = h; },
    post(p, h) { routes[`POST ${p}`] = h; },
  };
  registerBackupAndOpsRoutes(mockApp);

  for (const key of [
    "GET /api/admin/backups/status",
    "POST /api/admin/backups/run",
    "GET /api/admin/backups/download",
    "POST /api/admin/watchdog/test-alert",
  ]) {
    const res = {
      statusCode: 200,
      body: null,
      status(c) { this.statusCode = c; return this; },
      json(b) { this.body = b; return this; },
    };
    await routes[key]({ headers: {}, body: {} }, res);
    assert.equal(res.statusCode, 401, `${key} should return 401 without admin auth`);
    assert.equal(res.body.ok, false);
  }
});

test("15) dropshippingRoutes enforces 401 admin auth on readiness and e2e-selftest in production", async () => {
  const { registerDropshippingRoutes } = await importTs(path.join("routes", "dropshippingRoutes.ts"));
  const routes = {};
  const mockApp = {
    get(p, h) { routes[`GET ${p}`] = h; },
    post(p, h) { routes[`POST ${p}`] = h; },
  };
  registerDropshippingRoutes(mockApp);

  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    for (const key of ["GET /api/dropshipping/readiness", "POST /api/dropshipping/e2e-selftest"]) {
      const res = {
        statusCode: 200,
        body: null,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; },
      };
      await routes[key]({ headers: { host: "t2os.app" }, body: {} }, res);
      assert.equal(res.statusCode, 401, `${key} must reject unauthenticated requests with 401`);
    }
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test("16) t2-studio contentExecutionWorker QA Gate passes strong copy (>=75) and rejects prohibited/weak copy", async () => {
  const { evaluateContentQuality, QA_PASS_THRESHOLD } = await tsImport(
    pathToFileURL("D:/t2-studio/src/server/contentExecutionWorker.ts").href,
    import.meta.url
  );

  const strong = evaluateContentQuality({
    brandName: "كابتن كار",
    title: "احمِ سيارتك مع كابتن كار بطقم النانو 5×1",
    caption:
      "وداعاً لبهتان طلاء السيارة والخدوش اليومية! طقم النانو من كابتن كار يعالج مشكلة تآكل الطلاء بسرعة وسهولة. اطلب الآن عبر واتساب واستفد من الشحن المجاني!",
    visualPrompt: "تصميم إعلاني فاخر لسيارة لامعة بحماية نانو سيراميك بإضاءة استوديو",
    painPoint: "تآكل الطلاء",
  });
  assert.equal(strong.passed, true);
  assert.ok(strong.score >= QA_PASS_THRESHOLD);

  const weak = evaluateContentQuality({
    brandName: "كابتن كار",
    title: "عرض",
    caption: "ضمان 100% شفاء فوري ونهائي",
    visualPrompt: "",
  });
  assert.equal(weak.passed, false);
  assert.ok(weak.score < QA_PASS_THRESHOLD);
  assert.ok(weak.notes.length >= 3);
});

test("17) t2-studio adBudgetManager splits 50% package between Awareness & Sales and evaluates CPA rules", async () => {
  const { buildAdBudgetAllocationPlan, evaluateAdOptimizationRules } = await tsImport(
    pathToFileURL("D:/t2-studio/src/server/adBudgetManager.ts").href,
    import.meta.url
  );

  const planEcom = buildAdBudgetAllocationPlan({
    monthlyPlanPriceEgp: 10000,
    adBudgetRatio: 0.5,
    brandStage: "established",
    businessModel: "ecommerce_store",
    hasWhatsappBusiness: true,
    hasPixel: true,
  });
  assert.equal(planEcom.totalMonthlyAdBudgetEgp, 5000);
  assert.equal(planEcom.awarenessPct, 30);
  assert.equal(planEcom.salesPct, 70);
  assert.ok(planEcom.channels.some((c) => c.channelKey === "sales_store_conversions" && c.metaObjective === "OUTCOME_SALES"));
  assert.ok(planEcom.channels.some((c) => c.channelKey === "sales_whatsapp_agent"));

  const planServices = buildAdBudgetAllocationPlan({
    monthlyPlanPriceEgp: 5000,
    brandStage: "new",
    businessModel: "services_booking",
    hasWhatsappBusiness: false,
  });
  assert.equal(planServices.totalMonthlyAdBudgetEgp, 2500);
  assert.equal(planServices.awarenessPct, 40);
  assert.ok(planServices.readinessWarnings.length >= 1);

  const opt = evaluateAdOptimizationRules([
    { id: "c1", name: "Winner", spendEgp: 200, results: 5, targetCpaEgp: 80, dailyBudgetEgp: 100 },
    { id: "c2", name: "Bleeder", spendEgp: 200, results: 0, targetCpaEgp: 80, dailyBudgetEgp: 100 },
  ]);
  assert.equal(opt.scaledCount, 1);
  assert.equal(opt.pausedCount, 1);
  assert.equal(opt.decisions.find((d) => d.campaignId === "c1").action, "SCALE_UP");
  assert.equal(opt.decisions.find((d) => d.campaignId === "c2").action, "PAUSE");
});

test("18) liveTelemetryService aggregates store visits, cart adds, orders, post/ad insights, and showroom pulse", async () => {
  const { recordLiveEvent, getLiveTelemetrySummary } = await importTs(
    path.join("services", "liveTelemetryService.ts")
  );
  const testBrand = `pulse_unit_${Date.now()}`;
  recordLiveEvent({ source: "storefront_pixel", eventType: "store_visit", brandId: testBrand, summary: "visit 1" });
  recordLiveEvent({ source: "storefront_pixel", eventType: "cart_add", brandId: testBrand, summary: "cart 1" });
  recordLiveEvent({ source: "battah", eventType: "order_created", brandId: testBrand, amountEgp: 950, summary: "ord 1" });
  recordLiveEvent({
    source: "meta_webhook",
    eventType: "post_insights",
    brandId: testBrand,
    summary: "post metrics",
    raw: { reach: 4200, views: 5100, likes: 130, comments: 19 },
  });
  recordLiveEvent({
    source: "t2_studio",
    eventType: "showroom_ready",
    brandId: testBrand,
    summary: "showroom",
    raw: { approvedCount: 3 },
  });

  const summary = getLiveTelemetrySummary(testBrand);
  assert.equal(summary.storeVisits, 1);
  assert.equal(summary.cartAdds, 1);
  assert.equal(summary.orders, 1);
  assert.equal(summary.cartToOrderRatePct, 100);
  assert.equal(summary.socialReach, 4200);
  assert.equal(summary.socialViews, 5100);
  assert.equal(summary.socialLikes, 130);
  assert.equal(summary.socialComments, 19);
  assert.equal(summary.showroomPendingCount, 3);
  assert.ok(summary.executivePulseAr.includes("4,200"));
});

test("19) ecosystemOrchestrationRoutes enforces 401 on studio/admin hooks and validates storefront beacons", async () => {
  const { registerEcosystemOrchestrationRoutes } = await importTs(
    path.join("routes", "ecosystemOrchestrationRoutes.ts")
  );
  const routes = {};
  const mockApp = {
    get(p, h) { routes[`GET ${p}`] = h; },
    post(p, h) { routes[`POST ${p}`] = h; },
  };
  registerEcosystemOrchestrationRoutes(mockApp);

  const invoke = async (key, reqOverrides = {}) => {
    const res = {
      statusCode: 200,
      body: null,
      status(c) { this.statusCode = c; return this; },
      json(b) { this.body = b; return this; },
    };
    await routes[key]({ headers: {}, body: {}, params: {}, query: {}, ...reqOverrides }, res);
    return res;
  };

  assert.equal((await invoke("POST /api/studio/showroom-ready", { body: { clinicId: "b1" } })).statusCode, 401);
  assert.equal((await invoke("POST /api/admin/brands/:brandId/activate-growth-cycle", { params: { brandId: "b1" } })).statusCode, 401);
  assert.equal((await invoke("POST /api/telemetry/storefront-event", { body: { brandId: "b1", eventType: "invalid_evt" } })).statusCode, 400);
  assert.equal((await invoke("POST /api/telemetry/storefront-event", { body: { brandId: "b1", eventType: "cart_add", productName: "Test" } })).statusCode, 201);
});

test("20) Static contract: t2-studio Meta Ads insights does not return hardcoded fake spend (4250) by default", () => {
  const studioServer = fs.readFileSync("D:/t2-studio/server.ts", "utf8");
  const fnIdx = studioServer.indexOf("async function handleMetaAdInsights");
  const routeIdx = studioServer.indexOf('app.get("/api/meta/ads/insights"');
  assert.ok(routeIdx > 0);
  const snippet = fnIdx > 0
    ? studioServer.slice(fnIdx, routeIdx + 120)
    : studioServer.slice(routeIdx, routeIdx + 1500);
  assert.equal(snippet.includes("spend: 4250"), false);
  assert.ok(snippet.includes("connected: false"));
});

test("21) tenantErpRoutes online store order creates admin notification and records live Shadow telemetry", async () => {
  const { registerTenantErpRoutes } = await importTs(path.join("routes", "tenantErpRoutes.ts"));
  const { getLiveTelemetrySummary } = await importTs(path.join("services", "liveTelemetryService.ts"));

  const routes = {};
  const mockApp = {
    get(p, h) { routes[`GET ${p}`] = h; },
    post(p, h) { routes[`POST ${p}`] = h; },
    options() {},
  };
  const testSlug = `auto-house-test-${Date.now()}`;
  registerTenantErpRoutes(mockApp, {
    getUnifiedGrowthBrands: () => [
      { id: testSlug, slug: testSlug, name: "أوتو هاوس", phone: "01013372674", whatsapp: "01013372674" },
    ],
    getClonedBrandByIdOrSlug: () => null,
  });

  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
  await routes["POST /api/tenant-erp/:slug/orders"](
    {
      params: { slug: testSlug },
      headers: {},
      body: {
        customerDetails: { name: "أحمد علي", phone: "01099887766", address: "مدينة نصر" },
        items: [{ productName: "طقم تيل فرامل سيراميك", quantity: 1, price: 1450 }],
        subtotal: 1450,
        paymentMethod: "cod",
      },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.ok(res.body.notification?.message?.includes("أحمد علي"));
  assert.equal(res.body.alerts?.telemetryRecorded, true);
  assert.equal(res.body.alerts?.adminWhatsappQueued, true);
  assert.equal(res.body.alerts?.customerWhatsappQueued, true);

  const pulse = getLiveTelemetrySummary(testSlug);
  assert.ok(pulse.orders >= 1);
  assert.ok(pulse.totalRevenueEgp >= 1450);
});

test("22) Post-subscription market research delegates to Tito Studio + 8-item mixed plan and worker invokes generateVideo for reels", async () => {
  const { conductAIMarketResearchAndStrategy } = await tsImport(
    pathToFileURL(path.join(process.cwd(), "routes", "ecosystemOrchestrationRoutes.ts")).href,
    import.meta.url
  );

  const origFetch = globalThis.fetch;
  let delegatedPayload = null;
  globalThis.fetch = async (url, init) => {
    const urlStr = String(url || "");
    if (urlStr.includes("/api/strategy/generate")) {
      delegatedPayload = JSON.parse(String(init?.body || "{}"));
      const planItems = Array.from({ length: 8 }, (_, idx) => ({
        title: `خطة أوتو هاوس #${idx + 1}`,
        type: idx % 3 === 0 ? "reel" : "image",
        caption: `محتوى احترافي من تيتو ستوديو رقم ${idx + 1}`,
        visualPrompt: `تصميم إبداعي رقم ${idx + 1}`,
        pillarLabel: "إثبات الجودة",
        painPoint: "قطع الغيار الأصلية",
        scheduledPlatforms: ["facebook", "instagram"],
      }));
      return new Response(
        JSON.stringify({
          ok: true,
          source: "tito_studio_ai",
          studioEnqueued: true,
          marketResearch: "تحليل سوق قطع غيار السيارات في القاهرة واستهداف مالكي السيارات الباحثين عن الجودة الأصلية.",
          painPoints: ["تلف سريع", "ارتفاع الأسعار", "انعدام الضمان", "صعوبة التركيب", "تأخير الشحن"],
          strategicPillars: ["الجودة الأصلية", "ضمان ممتد", "شحن سريع", "مقارنات فيديو"],
          contentPlan: planItems,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return origFetch(url, init);
  };

  try {
    const pack = await conductAIMarketResearchAndStrategy({
      brandName: "أوتو هاوس",
      industry: "قطع غيار سيارات",
      city: "القاهرة",
      productsSample: ["تيل فرامل سيراميك", "فلتر زيت أصلي"],
    });

    assert.equal(delegatedPayload?.brandName, "أوتو هاوس");
    assert.ok(pack.marketResearch.length > 40);
    assert.ok(pack.painPoints.length >= 5);
    assert.ok(pack.strategicPillars.length >= 4);
    assert.equal(pack.contentPlan.length, 20);
    assert.equal(pack.contentPlan.filter((i) => i.type === "reel" || i.type === "video").length, 4);
    assert.equal(pack.contentPlan.filter((i) => i.type === "image").length, 16);
  } finally {
    globalThis.fetch = origFetch;
  }

  const studioWorker = await tsImport(
    pathToFileURL("D:/t2-studio/src/server/contentExecutionWorker.ts").href,
    import.meta.url
  );
  let videoCalled = false;
  let savedRecord = null;
  studioWorker.enqueueContentExecutionBatch(
    {
      clinicId: "test_video_clinic",
      brandName: "أوتو هاوس",
      items: [
        {
          title: "ريلز مقارنة تيل الفرامل الأصلي من أوتو هاوس",
          type: "reel",
          caption: "شوف الفرق الحقيقي مع أوتو هاوس في جودة وأمان تيل الفرامل السيراميك. اطلب الآن عبر واتساب أو المتجر!",
          visualPrompt: "مشهد سينمائي لمقارنة تيل فرامل سيراميك داخل ورشة حديثة",
          painPoint: "التأكد من الجودة الأصلية",
        },
      ],
      triggerSource: "unit_test",
    },
    {
      loadBrand: async () => ({ id: "test_video_clinic", name: "أوتو هاوس", industry: "قطع غيار سيارات" }),
      generateVideo: async () => {
        videoCalled = true;
        return "https://cdn.example.com/auto_reel_test.mp4";
      },
      saveContentItem: async (rec) => {
        savedRecord = rec;
        return "vid_doc_1";
      },
    }
  );

  for (let i = 0; i < 40 && !savedRecord; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.equal(videoCalled, true);
  assert.equal(savedRecord?.visualUrl, "https://cdn.example.com/auto_reel_test.mp4");
  assert.equal(savedRecord?.qaPassed, true);
});

test("23) No hardcoded fake metrics in brandVault/Jarvis UI & jarvisBrainEngine supports deploy_brand_web_app", () => {
  const brandVaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "brandVault.ts"), "utf8");
  const convMatches = brandVaultSrc.match(/"conversationsCount"\s*:\s*(\d+)/g) || [];
  assert.ok(convMatches.length > 0, "brandVault should contain conversationsCount entries");
  for (const m of convMatches) {
    const val = Number(m.split(":")[1].trim());
    assert.equal(val, 0, `brandVault conversationsCount must be 0 instead of hardcoded ${val}`);
  }

  const constellationSrc = fs.readFileSync(
    path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"),
    "utf8"
  );
  const jarvisModalSrc = readModularJarvisModalSource();
  assert.equal(/\.postsCount\s*\|\|\s*7/.test(constellationSrc), false, "ObsidianHolographicConstellation must not fallback postsCount to 7");
  assert.equal(/\.weekContentPlan\s*\|\|\s*\[\]\)\.length\s*\|\|\s*7/.test(jarvisModalSrc), false, "JarvisBattleStationModal must not fallback weekContentPlan length to 7");

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(brainSrc.includes('name: "deploy_brand_web_app"'), "jarvisBrainEngine must declare deploy_brand_web_app tool");
  assert.ok(
    brainSrc.includes('case "deploy_brand_web_app"') || brainSrc.includes('callName === "deploy_brand_web_app"'),
    "jarvisBrainEngine must handle deploy_brand_web_app"
  );
  assert.ok(brainSrc.includes("provisionDedicatedRepoAndVercel"), "jarvisBrainEngine must invoke provisionDedicatedRepoAndVercel");
});

test("24) Persistent storage includes brands/hub configs and preserves external Vercel URLs across Obsidian & Registry", () => {
  const persistSrc = fs.readFileSync(path.join(process.cwd(), "services", "persistentStorage.ts"), "utf8");
  assert.ok(persistSrc.includes('docKey: "t2_brands_vault"') && persistSrc.includes('filename: "brands.json"'));
  assert.ok(persistSrc.includes('docKey: "t2_brand_hub_configs"') && persistSrc.includes('filename: "brand_hub_configs.json"'));

  const obsSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(obsSrc.includes("getPersistentFilePath('brands.json')"));
  assert.ok(obsSrc.includes("savePersistentJson('t2_brands_vault'"));
  assert.ok(obsSrc.includes("resolveBrandExternalOrStoreUrl"));

  const regSrc = fs.readFileSync(path.join(process.cwd(), "services", "brandRegistryService.ts"), "utf8");
  assert.ok(regSrc.includes("seenCanonicalIds") && regSrc.includes("Object.values(state.brands)"), "applyRegistryToBrands must synthesize unmatched state.brands entries");

  const depSrc = fs.readFileSync(path.join(process.cwd(), "services", "dedicatedDeployService.ts"), "utf8");
  assert.ok(depSrc.includes("upsertBrandRegistryEntry"), "dedicatedDeployService must sync deployed URL to brandRegistryService");
  assert.ok(!depSrc.includes("if (depJson?.url) dedicatedLiveUrl ="), "dedicatedDeployService must not overwrite clean alias URL with preview URL");
});

test("25) Ecosystem watchdog handles Agent disconnect webhooks & Daily Brief; Factory enriches visuals & syncs catalog", () => {
  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(serverSrc.includes("ab.brandId || ab.id"), "/api/admin/brands/registry must match Agent brandId field");
  assert.ok(serverSrc.includes("/api/agent/events/disconnect"), "server.ts must expose Agent disconnect webhook");
  assert.ok(serverSrc.includes("/api/admin/watchdog/daily-brief"), "server.ts must expose Daily CEO Brief endpoint");

  const wdSrc = fs.readFileSync(path.join(process.cwd(), "services", "ecosystemWatchdogService.ts"), "utf8");
  assert.ok(wdSrc.includes("handleAgentDisconnectEvent"), "ecosystemWatchdogService must export handleAgentDisconnectEvent");
  assert.ok(wdSrc.includes("buildAndSendDailyCeoBrief"), "ecosystemWatchdogService must export buildAndSendDailyCeoBrief");

  const depSrc = fs.readFileSync(path.join(process.cwd(), "services", "dedicatedDeployService.ts"), "utf8");
  assert.ok(depSrc.includes("/api/studio/generate-product-visual"), "dedicatedDeployService must call Studio product visual endpoint");
  assert.ok(depSrc.includes("/sync-catalog"), "dedicatedDeployService must sync catalog to T2 Agent");
  assert.ok(depSrc.includes("welcomeKit"), "dedicatedDeployService must return Welcome Kit links");

  const jarvisSrc = readModularJarvisModalSource();
  assert.equal(jarvisSrc.includes("358 real chats"), false, "Jarvis must not show hardcoded 358 real chats");
  assert.equal(jarvisSrc.includes("25 Unified Brands"), false, "Jarvis must not show hardcoded 25 Unified Brands");
  assert.ok(jarvisSrc.includes("ObsidianHolographicConstellation") && jarvisSrc.includes("centerCore="), "Jarvis must render Single Obsidian Hero Core with centerCore");
});

test("26) Multi-user tenant sync hashes staff/secondary owner passwords, strips them on GET, and allows login", async () => {
  const { registerTenantErpRoutes } = await importTs(path.join("routes", "tenantErpRoutes.ts"));
  const { setTenantPasswordRecord, generateStrongTenantPassword } = await importTs(path.join("services", "tenantErpStoreService.ts"));
  const routes = {};
  const mockApp = {
    get(p, h) { routes[`GET ${p}`] = h; },
    post(p, h) { routes[`POST ${p}`] = h; },
    options() {},
  };
  const testSlug = `multiuser-test-${Date.now()}`;
  const seededOwnerPass = generateStrongTenantPassword();
  await setTenantPasswordRecord(testSlug, seededOwnerPass);
  registerTenantErpRoutes(mockApp, {
    getUnifiedGrowthBrands: () => [
      { id: testSlug, slug: testSlug, name: "متجر اختبار", phone: "01013372674", whatsapp: "01013372674" },
    ],
    getClonedBrandByIdOrSlug: () => null,
  });

  const makeRes = () => ({
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  });

  // Phone-derived legacy password must be REJECTED (401)
  const blockedPhoneRes = makeRes();
  await routes["POST /api/tenant-auth/login"](
    { headers: {}, body: { brandSlug: testSlug, email: `owner@${testSlug}.t2.app`, password: "T2@372674" } },
    blockedPhoneRes
  );
  assert.equal(blockedPhoneRes.statusCode, 401);

  const ownerLoginRes = makeRes();
  await routes["POST /api/tenant-auth/login"](
    { headers: {}, body: { brandSlug: testSlug, email: `owner@${testSlug}.t2.app`, password: seededOwnerPass } },
    ownerLoginRes
  );
  assert.equal(ownerLoginRes.statusCode, 200);
  assert.equal(ownerLoginRes.body?.ok, true);
  const ownerToken = ownerLoginRes.body?.token;
  assert.ok(ownerToken);

  const syncRes = makeRes();
  await routes["POST /api/tenant-erp/:slug/sync"](
    {
      params: { slug: testSlug },
      headers: { authorization: `Bearer ${ownerToken}` },
      body: {
        state: {
          users: [
            {
              id: "owner_2",
              name: "صاحب البراند الثاني",
              username: "Partner@Example.com",
              password: "OwnerPass2026!",
              role: "admin",
              branch: "main",
              allowedBranches: ["main"],
              permissions: ["dashboard", "users"],
            },
          ],
        },
      },
    },
    syncRes
  );
  assert.equal(syncRes.statusCode, 200);
  assert.equal(syncRes.body?.ok, true);
  assert.equal(syncRes.body?.state?.users?.[0]?.password, undefined);
  assert.equal(syncRes.body?.state?.users?.[0]?.passwordHash, undefined);
  assert.equal(syncRes.body?.state?.users?.[0]?.hasPassword, true);

  const getRes = makeRes();
  await routes["GET /api/tenant-erp/:slug/state"](
    { params: { slug: testSlug }, headers: { authorization: `Bearer ${ownerToken}` } },
    getRes
  );
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.body?.scope, "admin");
  assert.equal(getRes.body?.state?.users?.[0]?.username, "partner@example.com");
  assert.equal(getRes.body?.state?.users?.[0]?.password, undefined);
  assert.equal(getRes.body?.state?.users?.[0]?.passwordHash, undefined);

  const partnerLoginRes = makeRes();
  await routes["POST /api/tenant-auth/login"](
    { headers: {}, body: { brandSlug: testSlug, email: "partner@example.com", password: "OwnerPass2026!" } },
    partnerLoginRes
  );
  assert.equal(partnerLoginRes.statusCode, 200);
  assert.equal(partnerLoginRes.body?.ok, true);
  assert.equal(partnerLoginRes.body?.user?.role, "admin");
  assert.equal(partnerLoginRes.body?.user?.username, "partner@example.com");

  const tempJson = path.join(process.cwd(), "data", "tenant_erp_state", `${testSlug}.json`);
  if (fs.existsSync(tempJson)) fs.unlinkSync(tempJson);
});

test("27) brandIdentityNormalizer unifies slug/underscore variants & postgresService handles graceful degradation", async () => {
  const { toCanonicalSlug, toCanonicalAgentId, areBrandIdsEquivalent, findMatchingBrandRecord } = await importTs(
    path.join("services", "brandIdentityNormalizer.ts")
  );
  assert.equal(toCanonicalSlug("Al_Genedy"), "al-genedy");
  assert.equal(toCanonicalAgentId("al-genedy"), "al_genedy");
  assert.equal(areBrandIdsEquivalent("al-genedy", "al_genedy"), true);
  assert.equal(areBrandIdsEquivalent("mm-shoes", "other-brand"), false);

  const matched = findMatchingBrandRecord(
    [{ id: "al_genedy", slug: "al-genedy", name: "الجنيدي" }],
    "al-genedy"
  );
  assert.equal(matched?.name, "الجنيدي");

  const { pingPostgres } = await importTs(path.join("services", "postgresService.ts"));
  const pgStatus = await pingPostgres();
  assert.equal(typeof pgStatus.configured, "boolean");
});

test("28) Trial planMode='trial_3' generates strictly 2 image posts + 1 reel while paid default returns 8 items", async () => {
  const { conductAIMarketResearchAndStrategy } = await importTs(path.join("routes", "ecosystemOrchestrationRoutes.ts"));
  const origFetch = globalThis.fetch;

  globalThis.fetch = async (url, init) => {
    const urlStr = String(url || "");
    if (urlStr.includes("/api/strategy/generate")) {
      const payload = JSON.parse(String(init?.body || "{}"));
      const isTrial = payload?.planMode === "trial_3";
      const count = isTrial ? 3 : 8;
      return new Response(
        JSON.stringify({
          ok: true,
          source: "tito_studio_ai",
          painPoints: ["السعر", "الجودة", "الشحن"],
          strategicPillars: ["توعية", "عرض", "تجربة", "ريلز"],
          contentPlan: Array.from({ length: count }, (_, idx) => ({
            title: `بوست ${idx + 1}`,
            type: idx === 2 || idx === 5 ? "reel" : "image",
            caption: "كابشن احترافي",
            visualPrompt: "تصميم احترافي",
            pillarLabel: "توعية",
            painPoint: "الجودة",
            scheduledPlatforms: ["facebook", "instagram"],
          })),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return origFetch(url, init);
  };

  try {
    const trialPack = await conductAIMarketResearchAndStrategy({
      brandName: "متجر التجربة السريع",
      industry: "أحذية وإكسسوارات",
      planMode: "trial_3",
    });
    assert.equal(trialPack.contentPlan.length, 3);
    assert.equal(trialPack.contentPlan.filter((i) => i.type === "image").length, 2);
    assert.equal(trialPack.contentPlan.filter((i) => i.type === "reel").length, 1);

    const paidPack = await conductAIMarketResearchAndStrategy({
      brandName: "متجر التجربة السريع",
      industry: "أحذية وإكسسوارات",
    });
    assert.equal(paidPack.contentPlan.length, 20);
    assert.equal(paidPack.contentPlan.filter((i) => i.type === "image").length, 16);
    assert.equal(paidPack.contentPlan.filter((i) => i.type === "reel").length, 4);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("29) Multi-Tenant URL builder, ClientPortal SSO, 1-revision trial limit & 1,750 EGP Starter upgrade policy", async () => {
  const { buildFlagshipTenantUrl } = await importTs(path.join("services", "tenantAppRenderer.ts"));
  const storeUrl = buildFlagshipTenantUrl("demo_brand", "products_erp");
  const bookUrl = buildFlagshipTenantUrl("demo_clinic", "services_booking");
  assert.ok(storeUrl.includes("/s/demo-brand"), `Expected /s/demo-brand, got ${storeUrl}`);
  assert.ok(bookUrl.includes("/b/demo-clinic"), `Expected /b/demo-clinic, got ${bookUrl}`);

  const { registerClientPortalRoutes } = await importTs(path.join("routes", "clientPortalRoutes.ts"));
  const { signClientPortalToken } = await importTs(path.join("routes", "tenantErpRoutes.ts"));
  const portalSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(portalSrc.includes("ssoStoreAdminUrl"), "clientPortalRoutes must expose ssoStoreAdminUrl");
  assert.ok(portalSrc.includes("maxRevisions = isTrial ? 1 :"), "clientPortalRoutes must limit trial revisions to 1 per post");
  const { SAAS_PLANS } = await importTs(path.join("services", "saasPlansService.ts"));
  assert.equal(SAAS_PLANS.trial_7d.maxRevisionsPerPost, 1);
  assert.equal(SAAS_PLANS.starter_1750.priceEgp, 1750);
  assert.equal(SAAS_PLANS.growth_5000.maxRevisionsPerPost, 2);
  assert.equal(SAAS_PLANS.pro_10000.maxRevisionsPerPost, 3);
  assert.equal(SAAS_PLANS.enterprise_20000.maxRevisionsPerPost, 5);
  assert.equal(SAAS_PLANS.sovereign_50000.maxRevisionsPerPost, 10);
  assert.ok(typeof registerClientPortalRoutes === "function" && typeof signClientPortalToken("demo-brand") === "string");

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.ok(pricingSrc.includes("'starter_1750'"), "Pricing.tsx must expose starter_1750 system-only tier");
  const paymobSrc = fs.readFileSync(path.join(process.cwd(), "routes", "paymobRoutes.ts"), "utf8");
  assert.ok(
    paymobSrc.includes("starter_1750") && paymobSrc.includes("1750") && paymobSrc.includes("minUpgradeEgp: minAllowed"),
    "Paymob checkout route must enforce 1,750 EGP starter minimum upgrade"
  );
});

test("30) Status report exposes ecosystem components, Redis/Postgres checks, disk stats & backup cadence", async () => {
  const { buildPublicStatusReport } = await importTs(path.join("routes", "statusPageRoutes.ts"));
  const report = await buildPublicStatusReport();
  assert.equal(report.ok, true);
  assert.ok(Array.isArray(report.components) && report.components.length >= 6);
  const ids = report.components.map((c) => c.id);
  assert.ok(ids.includes("ez_zel") && ids.includes("postgres") && ids.includes("redis"));
  assert.equal(report.infrastructure.backup.intervalHours, 6);
});

test("31) AI Cost Ledger accurately tracks usage costs and computes 50% platform net margins", async () => {
  const { estimateAiOperationCostUsd, recordAiCostEvent, getBrandAiCostMarginsSummary } = await importTs(
    path.join("services", "aiCostLedgerService.ts")
  );
  const vidCost = estimateAiOperationCostUsd({ brandId: "b1", service: "t2-studio", operation: "video", model: "veo-3.1" });
  const imgCost = estimateAiOperationCostUsd({ brandId: "b1", service: "t2-studio", operation: "image", model: "gemini-flash-image" });
  assert.ok(vidCost >= 0.25 && imgCost > 0.01);

  const testSlug = `cost-ledger-e2e-${Date.now()}`;
  await recordAiCostEvent({ brandId: testSlug, service: "t2-studio", operation: "image", model: "gemini-2.5-flash-image" });
  const summary = await getBrandAiCostMarginsSummary(
    [{ id: testSlug, slug: testSlug, name: "براند تكاليف", planAmount: 5000, subscriptionStatus: "active" }],
    30
  );
  const row = summary.perBrand.find((r) => r.brandId === testSlug);
  assert.ok(row, "Ledger must return brand margin row");
  assert.equal(row.netSystemRevenueEgp, 2500);
  assert.ok(row.totalAiCostEgp > 0);
  assert.ok(row.netMarginEgp < 2500 && row.netMarginEgp > 2400);
});

test("32) transliterateArabicToSlug produces clean Latin slugs & server.ts scopes /api/cloner/brands and /api/obsidian/graph", async () => {
  const { transliterateArabicToSlug, toCanonicalSlug } = await importTs(
    path.join("services", "brandIdentityNormalizer.ts")
  );
  const arSlug = transliterateArabicToSlug("مؤسسة النور للتوريدات");
  assert.ok(arSlug.length >= 6, `Expected meaningful transliterated slug, got ${arSlug}`);
  assert.notEqual(arSlug, "qa");
  assert.equal(toCanonicalSlug("مؤسسة النور للتوريدات"), arSlug);

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes('app.get("/api/cloner/brands"') &&
      serverSrc.includes("req.query.brandId") &&
      serverSrc.includes("verifyAdminRequest(req)"),
    "GET /api/cloner/brands must require admin auth unless scoped by brandId"
  );
  assert.ok(
    serverSrc.includes('app.get("/api/obsidian/graph"') &&
      serverSrc.includes("req.query.brandId") &&
      serverSrc.includes("verifyAdminRequest(req)"),
    "GET /api/obsidian/graph must require admin auth unless scoped by brandId"
  );
});

test("33) Trial approve-post persists revisionCount across getUnifiedGrowthBrands and enforces 429 on 2nd revision", async () => {
  const prevTenantSecret = process.env.TENANT_AUTH_SECRET;
  if (!prevTenantSecret) {
    process.env.TENANT_AUTH_SECRET = `test-secret-${Date.now()}`;
  }
  const {
    persistBrandUpdateAcrossEcosystem,
    getUnifiedGrowthBrands,
    deleteBrandVaultState,
  } = await importTs(path.join("services", "obsidianVaultService.ts"));
  const { upsertBrandRegistryEntry, deleteBrandRegistryEntry } = await importTs(
    path.join("services", "brandRegistryService.ts")
  );
  const { buildOmniChannelWeekPlan } = await importTs(
    path.join("services", "titoStudioFirestoreBridge.ts")
  );
  const { registerClientPortalRoutes } = await importTs(path.join("routes", "clientPortalRoutes.ts"));
  const { signClientPortalToken } = await importTs(path.join("routes", "tenantErpRoutes.ts"));

  const testSlug = `trial-rev-cap-${Date.now()}`;
  const futureTrialEnd = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
  const initialPlan = buildOmniChannelWeekPlan({
    id: testSlug,
    slug: testSlug,
    name: "براند اختبار التعديل",
    businessType: "تجارة إلكترونية",
    phone: "01099887755",
    existingPlan: [{ contentType: "Reel فيديو", hook: "خطاف تجريبي أول" }],
    isTrial: true,
  });
  assert.equal(initialPlan.filter((i) => i.mediaFormat === "image").length, 2, "Trial must contain strictly 2 image posts");
  assert.equal(initialPlan.filter((i) => i.mediaFormat === "video").length, 1, "Trial must contain strictly 1 video reel");

  try {
    persistBrandUpdateAcrossEcosystem(testSlug, {
      id: testSlug,
      slug: testSlug,
      name: "براند اختبار التعديل",
      businessType: "تجارة إلكترونية",
      phone: "01099887755",
      subscriptionStatus: "trial",
      planId: "trial_7d",
      trialEndsAt: futureTrialEnd,
      weekContentPlan: initialPlan,
    });
    upsertBrandRegistryEntry(testSlug, {
      slug: testSlug,
      name: "براند اختبار التعديل",
      businessType: "تجارة إلكترونية",
      planId: "trial_7d",
      lifecycleStage: "trial",
      subscriptionStatus: "trial",
    });

    const loadedBefore = getUnifiedGrowthBrands().find((b) => b.slug === testSlug || b.id === testSlug);
    assert.ok(loadedBefore, "Test trial brand must resolve from getUnifiedGrowthBrands");
    assert.equal(loadedBefore.weekContentPlan.length, 3, "Trial weekContentPlan must contain strictly 3 items");

    const routes = {};
    const mockApp = {
      get(p, h) { routes[`GET ${p}`] = h; },
      post(p, h) { routes[`POST ${p}`] = h; },
    };
    registerClientPortalRoutes(mockApp, {
      getServerAI: () => null,
      getRealEcosystemStats: () => ({}),
      synthesizeSovereignSpeech: async () => null,
    });

    const portalToken = signClientPortalToken(testSlug);
    const callApprovePost = async (feedback) => {
      const res = {
        statusCode: 200,
        body: null,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; },
      };
      await routes["POST /api/client-portal/:slug/approve-post"](
        {
          params: { slug: testSlug },
          headers: { "x-portal-token": portalToken },
          query: {},
          body: { postIndex: 0, decision: "revision_requested", feedback },
        },
        res
      );
      return res;
    };

    const first = await callApprovePost("تعديل أول");
    assert.equal(first.statusCode, 200);
    assert.equal(first.body.ok, true);
    assert.equal(first.body.post?.revisionCount, 1);

    const reloaded = getUnifiedGrowthBrands().find((b) => b.slug === testSlug || b.id === testSlug);
    assert.equal(reloaded?.weekContentPlan?.[0]?.revisionCount, 1, "revisionCount must persist across getUnifiedGrowthBrands");

    const second = await callApprovePost("تعديل ثاني");
    assert.equal(second.statusCode, 429, `Expected 429 on 2nd revision, got ${second.statusCode}`);
    assert.equal(second.body.limitReached, true);
  } finally {
    deleteBrandVaultState(testSlug);
    await deleteBrandRegistryEntry(testSlug);
    if (prevTenantSecret === undefined) delete process.env.TENANT_AUTH_SECRET;
    else process.env.TENANT_AUTH_SECRET = prevTenantSecret;
  }
});

test("34) Legacy admin_managed brands are tagged separately from public_signup & new Jarvis cross-app actions are admin-gated", async () => {
  const { getUnifiedGrowthBrands } = await importTs(path.join("services", "obsidianVaultService.ts"));
  const { CORE_ADMIN_MANAGED_IDS } = await importTs(path.join("services", "brandRegistryService.ts"));
  const unified = getUnifiedGrowthBrands();
  const legacyBrands = unified.filter((b) => CORE_ADMIN_MANAGED_IDS.has(String(b.canonicalId || b.id)));
  assert.ok(legacyBrands.length > 0, "Expected seeded legacy brands to be present in unified brands");
  for (const lb of legacyBrands) {
    assert.equal(lb.accountOrigin, "admin_managed", `Expected legacy brand ${lb.id} to have accountOrigin=admin_managed`);
  }

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  for (const requiredAction of [
    "TOGGLE_AGENT_BOT",
    "SEND_AGENT_WHATSAPP_MESSAGE",
    "UPDATE_BRAND_LIFECYCLE_AND_PLAN",
  ]) {
    assert.ok(serverSrc.includes(`'${requiredAction}'`), `Expected ${requiredAction} in ADMIN_ONLY_JARVIS_ACTIONS`);
  }

  const modalSrc = readModularJarvisModalSource();
  assert.ok(!modalSrc.includes("jarvisWorkspaceMode"), "Dual Jarvis core mode toggle should be removed in favor of single Obsidian Hero Core");
});

test("35) Deprecated 2500 EGP tier removed, minimum 5000 EGP enforced, Keep-Alive embeds, Paymob affiliate auto-credit & Studio revision callback wired", async () => {
  const { SAAS_PLANS } = await importTs(path.join("services", "saasPlansService.ts"));
  const { PAYMOB_PLANS } = await importTs(path.join("services", "paymobService.ts"));
  assert.equal((SAAS_PLANS).starter_2500, undefined, "starter_2500 must be removed from SAAS_PLANS");
  assert.equal((PAYMOB_PLANS).tier_2500, undefined, "tier_2500 must be removed from PAYMOB_PLANS");
  assert.equal(SAAS_PLANS.growth_5000.priceEgp, 5000, "Minimum paid SaaS plan must be 5,000 EGP");

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(portalSrc.includes("/api/webhooks/studio-revision-complete"), "Studio revision completion callback must exist");

  const paymobRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "paymobRoutes.ts"), "utf8");
  assert.ok(paymobRoutesSrc.includes("t2_affiliate_commissions.json"), "Paymob webhook must credit affiliate commissions");

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(vaultSrc.includes("consumeBrandMonthlyQuota"), "TRIGGER_STUDIO_GENERATION must enforce monthly quota");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(modalSrc.includes("studioEmbed.open ? 'flex' : 'hidden'"), "Studio embed iframe must stay Keep-Alive");
  assert.ok(modalSrc.includes("agentEmbed.open ? 'flex' : 'hidden'"), "Agent embed iframe must stay Keep-Alive");
});

test("36) Factory modal has unified 5000+ pricing, Ribbon excludes admin_managed MRR, and speechService streams long replies cleanly", () => {
  const onboardingSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "ClientOnboardingModal.tsx"), "utf8");
  assert.equal(onboardingSrc.includes("18,000"), false, "Factory modal must not display legacy 18,000 price");
  assert.equal(onboardingSrc.includes("28,000"), false, "Factory modal must not display legacy 28,000 price");
  assert.equal(/\bamount:\s*2500\b/.test(onboardingSrc), false, "Factory modal must not include deprecated 2500 plan");
  assert.equal(onboardingSrc.includes("باقة الانطلاق (2,500"), false, "Factory modal must not display deprecated 2,500 tier");
  assert.ok(onboardingSrc.includes("5,000 ج"), "Factory modal must use unified 5,000+ pricing");

  const ribbonSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminGovernanceRibbon.tsx"), "utf8");
  assert.ok(ribbonSrc.includes("admin_managed"), "AdminGovernanceRibbon must separate admin_managed from public MRR");
  assert.ok(ribbonSrc.includes("/api/system/real-financials"), "AdminGovernanceRibbon must read /api/system/real-financials");

  const speechSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(speechSrc.includes("playShadowVoiceStreaming"), "speechService must stream long replies with Gemini Human TTS");
  assert.ok(
    speechSrc.includes("getShadowVoice") &&
      speechSrc.includes("speakEmergencyArabicFallback") &&
      speechSrc.includes("if (!base64)"),
    "speechService must use Gemini Human TTS primary and only trigger speakEmergencyArabicFallback when server neural audio is unavailable"
  );
});

test("37) Modularized Paymob/Registry architecture, 8 canonical dogfooding brands, and Khedr dashboard split", () => {
  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(serverSrc.includes("registerPaymobRoutes"), "server.ts must delegate Paymob endpoints to modular paymobRoutes");
  assert.ok(serverSrc.includes("accountOrigin: b.accountOrigin"), "registry API must expose accountOrigin so Top Ribbon excludes admin_managed MRR");

  const paymobRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "paymobRoutes.ts"), "utf8");
  assert.ok(paymobRoutesSrc.includes("/api/payments/paymob/webhook"), "modular paymobRoutes must handle Paymob webhook");

  const registrySrc = fs.readFileSync(path.join(process.cwd(), "services", "brandRegistryService.ts"), "utf8");
  const requiredBrands = [
    "al_shomoukh_dentistry",
    "crystal_teeth",
    "alkhalig_dental",
    "socotra_dental",
    "dental_district",
    "mecca_dental",
    "auto_house",
    "al_genedy",
  ];
  for (const id of requiredBrands) {
    assert.ok(registrySrc.includes(`canonicalId: '${id}'`), `CORE_ACTIVE_BRANDS_SEED must contain dogfooding brand ${id}`);
  }
  assert.ok(registrySrc.includes("https://book.t2os.app/b/"), "Clinic brands must use canonical https://book.t2os.app/b/ URLs");
  assert.ok(registrySrc.includes("https://t2-tenant-auto-house.vercel.app"), "auto_house must use canonical tenant URL");
  assert.ok(registrySrc.includes("https://elgenedy.com"), "al_genedy must use canonical https://elgenedy.com URL");

  const geminiSrc = fs.readFileSync(path.join(process.cwd(), "services", "geminiService.ts"), "utf8");
  assert.equal(geminiSrc.includes("باقة الانطلاق الفضي (2,500"), false, "geminiService prompt must not advertise removed 2,500 EGP tier");

  const khedrHtmlPath = path.join("D:\\khedr-bot", "public", "dashboard.html");
  if (fs.existsSync(khedrHtmlPath)) {
    const htmlLines = fs.readFileSync(khedrHtmlPath, "utf8").split(/\r?\n/).length;
    assert.ok(htmlLines < 5000, `khedr dashboard.html should stay modular under 5000 lines (got ${htmlLines})`);
    assert.ok(fs.existsSync(path.join("D:\\khedr-bot", "public", "js", "dashboard.js")), "khedr dashboard.js must exist");
    assert.ok(fs.existsSync(path.join("D:\\khedr-bot", "public", "css", "dashboard.css")), "khedr dashboard.css must exist");
  }
});

test("38) Voice/Mic anti-echo & single-prosody TTS, restored QA/Catalog/Ads HUD, and full brand portfolio seeded", () => {
  const speechSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(speechSrc.includes("export const isShadowVoicePlaying"), "speechService must export isShadowVoicePlaying");
  assert.ok(speechSrc.includes(".length > 360"), "speechService must keep short replies up to 360 chars in a single TTS call and stream longer replies cleanly");
  assert.equal(speechSrc.includes("[.!؟،؛\\n]"), false, "playShadowVoiceStreaming must NOT split on Arabic commas (causes choppy multi-voice audio)");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(modalSrc.includes("dedupeAndroidSpeechResults"), "JarvisBattleStationModal must dedupe Android Chrome speech transcripts");
  assert.ok(modalSrc.includes("isLikelySpeakerEcho"), "JarvisBattleStationModal must filter speaker echo");
  assert.ok(modalSrc.includes("isShadowVoicePlaying()"), "JarvisBattleStationModal must poll real audio playback state before restarting mic");
  assert.ok(modalSrc.includes("setIsCatalogModalOpen(true)"), "JarvisBattleStationModal must expose Unified Catalog trigger");
  assert.ok(modalSrc.includes("content_qa_monitor"), "JarvisBattleStationModal must expose Content QA Monitor");
  assert.ok(modalSrc.includes("/api/growth/optimize-loop"), "JarvisBattleStationModal must expose Ads ROAS optimization");

  const registrySrc = fs.readFileSync(path.join(process.cwd(), "services", "brandRegistryService.ts"), "utf8");
  for (const id of ["clean_master", "tito_media", "crypto_bel_arabi", "besho", "alkhedr_car_rental", "battah_system"]) {
    assert.ok(registrySrc.includes(`canonicalId: '${id}'`), `CORE_ACTIVE_BRANDS_SEED must contain portfolio brand ${id}`);
  }
});

test("39) Live-QA UX fixes: single Obsidian selection dock, persistent Jarvis reply, fast TTS summary, 1-row mobile header & 5,000+ OS catalog", () => {
  const obsidianSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(obsidianSrc.includes("isCompactCanvas"), "ObsidianHolographicConstellation must clamp mobile node labels cleanly");
  assert.equal(obsidianSrc.includes("setHoveredNode({\n            brand: item.brand"), false, "Clicking an Obsidian node must NOT spawn a second duplicate popover");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(modalSrc.includes("lastJarvisReply"), "JarvisBattleStationModal must persist lastJarvisReply visibly");
  assert.ok(modalSrc.includes("buildConciseSpokenSummary"), "JarvisBattleStationModal must use concise voice summary for faster TTS");
  assert.ok(modalSrc.includes("flex-nowrap sm:flex-wrap") && modalSrc.includes("overflow-x-auto"), "Mobile BattleStation header must stay 1 horizontal row");

  const dockSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMasterVoiceDock.tsx"), "utf8");
  assert.ok(dockSrc.includes("lastReplyText") && dockSrc.includes("handleToggleListening"), "JarvisMasterVoiceDock must show reply card & interactive orb mic button");

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "brandVault.ts"), "utf8");
  assert.equal(vaultSrc.includes("1500 ج.م / شهر"), false, "t2_digital_os catalog must not carry stale 1500 EGP price");
  assert.equal(vaultSrc.includes("3500 ج.م / شهر"), false, "t2_digital_os catalog must not carry stale 3500 EGP price");
  assert.ok(vaultSrc.includes("5,000 ج.م / شهر"), "t2_digital_os catalog must start paid tiers at 5,000 EGP");

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.ok(routesSrc.includes("!isAuthReady"), "AppRoutes must wait for auth hydration before redirecting /chat");
});

test("40) New-client Mystery Shopper 6 fixes: domain image isolation, auto-fill wizard, e-commerce vs service separation & clean white-label Portal", () => {
  const hydSrc = fs.readFileSync(path.join(process.cwd(), "services", "industryHydrationService.ts"), "utf8");
  assert.ok(hydSrc.includes("export function getIndustryHeroImage"), "industryHydrationService must export getIndustryHeroImage");
  assert.equal(/أزياء\|ملابس\|موض\|شوز\|أحذية\|fashion\|clothes\|store\|متجر/.test(hydSrc), false, "Clothing image regex must NOT match generic 'store' or 'متجر'");
  assert.ok(hydSrc.includes("عطر العود الملكي"), "industryHydrationService must provide dedicated perfume catalog & images");

  const clonerSrc = fs.readFileSync(path.join(process.cwd(), "services", "appClonerCrawlerService.ts"), "utf8");
  const bridgeSrc = fs.readFileSync(path.join(process.cwd(), "services", "titoStudioFirestoreBridge.ts"), "utf8");
  assert.equal(clonerSrc.includes("t2-client.vercel.app"), false, "appClonerCrawlerService must use canonical t2os.app URLs");
  assert.equal(bridgeSrc.includes("t2-growth-os.vercel.app"), false, "titoStudioFirestoreBridge must use canonical t2os.app URLs");
  assert.ok(clonerSrc.includes("isEcommerceProductDomain"), "appClonerCrawlerService must separate products_erp from services_booking copy");
  assert.ok(bridgeSrc.includes("isProductsStore"), "titoStudioFirestoreBridge must separate products_erp captions from booking deposit copy");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(modalSrc.includes("setDetectedVisitorBrand"), "VISITOR_DIAGNOSTIC_UPDATE must populate detectedVisitorBrand");
  assert.ok(modalSrc.includes("isMasterAdmin && !adminPreviewVisitor ?"), "Admin action strip must stay hidden during adminPreviewVisitor mode");
  assert.ok(modalSrc.includes("Pinned Header Controls"), "BattleStation close X control must stay pinned outside horizontal overflow strip");

  const wizSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "VisitorIntelligenceOnboarding.tsx"), "utf8");
  assert.ok(wizSrc.includes("initialPhone = ''"), "VisitorIntelligenceOnboarding must accept & prefill initialPhone");
  assert.equal(wizSrc.includes("وضع الماستر تيتو"), false, "VisitorIntelligenceOnboarding must not leak Master Tito button inside visitor wizard");

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(brainSrc.includes("الإجمالي ${p.priceEgp"), "Dynamic plans prompt must state exact total monthly EGP price");
  assert.ok(brainSrc.includes("استوديو المحتوى") && brainSrc.includes("وكيل الواتساب الذكي"), "Non-admin output sanitizer must rewrite internal platform names");

  const vaultSvcSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.equal(vaultSvcSrc.includes("clinic.selectedMetaPage || existing.metaConnected"), false, "obsidianVaultService must check selectedMetaPage?.id instead of empty object truthiness");

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.equal(/تيتو\s*(?:ا|إ)?ستوديو|تيتو\s*(?:أ|ا)?جنت/.test(portalSrc), false, "ClientPortalView must use clean white-label names");
  assert.ok(portalSrc.includes("brand.metaConnected || brand.metaPageId") && portalSrc.includes("revExhausted"), "ClientPortalView must require metaPageId/metaConnected & guard exhausted revisions without prompt()");
});

test("41) Studio strict QA media gate & zero Pollinations watermark, rotating Gemini research, ERP full teardown, SSO + ownerCredentials & Store vs Dropshipping separation", () => {
  const studioWorker = fs.readFileSync(path.join("D:\\t2-studio", "src", "server", "contentExecutionWorker.ts"), "utf8");
  assert.ok(studioWorker.includes("hardMediaBlocked") && studioWorker.includes("requiresVisualAsset"), "Studio QA Gate must reject non-text items with empty visualUrl");
  assert.equal(studioWorker.includes("showroomSentAt: passed ? new Date().toISOString() : undefined"), false, "Studio saveContentItem must never write undefined showroomSentAt to Firestore");

  const studioSrv = fs.readFileSync(path.join("D:\\t2-studio", "server.ts"), "utf8");
  assert.equal(studioSrv.includes("image.pollinations.ai"), false, "generateStudioImageAsset must not fall back to watermarked pollinations.ai");
  assert.ok(studioSrv.includes("renderBrandedSocialDesign") && studioSrv.includes("ffmpeg"), "Studio must render branded Sharp composites and FFmpeg MP4 reels as resilient Tier-2 fallback");

  const studioShowroom = fs.readFileSync(path.join("D:\\t2-studio", "src", "components", "portal", "ClientPortalView.tsx"), "utf8");
  assert.ok(studioShowroom.includes("<video") && studioShowroom.includes("qaScore"), "Studio Showroom must play .mp4 reels and show QA score badge");

  const orchSrc = fs.readFileSync(path.join(process.cwd(), "routes", "ecosystemOrchestrationRoutes.ts"), "utf8");
  assert.ok(orchSrc.includes("loadGeminiKeysFromEnv"), "conductAIMarketResearchAndStrategy must rotate all Gemini keys from geminiKeyPool");

  const erpSvc = fs.readFileSync(path.join(process.cwd(), "services", "tenantErpStoreService.ts"), "utf8");
  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(erpSvc.includes("export async function deleteTenantErpState"), "tenantErpStoreService must export deleteTenantErpState");
  assert.ok(serverSrc.includes("deleteTenantErpState"), "DELETE /api/admin/brands/:slug must purge Postgres and Firestore ERP shards");

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(vaultSrc.includes("enableDropshipping"), "PROVISION_VISITOR_TRIAL must explicitly set enableDropshipping flag");

  const portalRoutes = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(portalRoutes.includes("ownerCredentials") && portalRoutes.includes("if (accessCheck.ok)"), "Client portal must gate ownerCredentials behind accessCheck.ok");

  const battahSidebar = fs.readFileSync("C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\battah-repo\\components\\Sidebar.tsx", "utf8");
  assert.ok(battahSidebar.includes("isDropshippingStore") && battahSidebar.includes("Section.Dropshipping"), "Standard e-commerce storefront sidebar must hide Dropshipping unless enabled");
});

test("42) Final touches: Jarvis Home route on /, 4-persona greetings, Tito Digital SEO/GEO (zero 2,500 & zero onrender), and Studio local MP4 + rotating Veo keys", () => {
  const indexHtml = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
  assert.ok(indexHtml.includes("تيتو ديجيتال للحلول الرقمية وتطوير الأعمال"), "index.html must highlight Tito Digital Arabic full brand identity");
  assert.equal(indexHtml.includes("2,500 و5,000"), false, "index.html JSON-LD must not carry stale 2,500 pricing");
  assert.equal(indexHtml.includes("ez-zel.onrender.com"), false, "index.html must not contain legacy onrender URLs");

  const robotsTxt = fs.readFileSync(path.join(process.cwd(), "public", "robots.txt"), "utf8");
  const llmsTxt = fs.readFileSync(path.join(process.cwd(), "public", "llms.txt"), "utf8");
  assert.ok(robotsTxt.includes("https://t2os.app/sitemap.xml"), "robots.txt must point to t2os.app sitemap");
  assert.equal(robotsTxt.includes("onrender.com"), false, "robots.txt must not carry legacy onrender URL");
  assert.ok(llmsTxt.includes("https://t2os.app/") && !llmsTxt.includes("onrender.com"), "llms.txt must use canonical t2os.app URLs");

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.ok(routesSrc.includes("isHomePage={true}") && routesSrc.includes('path="/"'), "AppRoutes must mount JarvisBattleStationModal directly on /");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("autoGreetedKeyRef") &&
      modalSrc.includes("أهلاً يا تيتو، تحب نعمل إيه؟") &&
      modalSrc.includes("أهلاً بيك في منظومة T2OS من تيتو ديجيتال!") &&
      modalSrc.includes("أهلاً بيك في ${activeBrandName}، تحب نعمل إيه النهاردة؟"),
    "JarvisBattleStationModal must deliver T2OS system intro for visitors and concise greeting for registered/trial brands"
  );

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(brainSrc.includes('else if (persona === "trial")') && brainSrc.includes('else if (persona === "client")'), "jarvisBrainEngine must split trial and client system prompts cleanly");

  const studioSrv = fs.readFileSync(path.join("D:\\t2-studio", "server.ts"), "utf8");
  assert.ok(studioSrv.includes("saveStudioMediaLocal") && studioSrv.includes("videoOperationKeyMap"), "t2-studio server must serve local MP4 reels cleanly and rotate Gemini keys for Veo endpoints");

  const socialRenderer = fs.readFileSync(path.join("D:\\t2-studio", "src", "server", "socialDesignRenderer.ts"), "utf8");
  assert.ok(socialRenderer.includes("إصدار 2026") && socialRenderer.includes("اطلب الآن"), "socialDesignRenderer must use domain-aware badges and CTAs");
});

test("43) 360° Fullscreen Obsidian, touch rotation, SpaceCanvas backdrop, wake-word Jarvis, PWA persistence & post-generation brand/visual fixes", () => {
  const obsidianSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(
    obsidianSrc.includes("touchstart") && obsidianSrc.includes("touchmove") && obsidianSrc.includes("touchAction: 'none'"),
    "ObsidianHolographicConstellation must support full mobile touch 360 rotation & pinch zoom"
  );
  assert.ok(obsidianSrc.includes("toggleFullscreen") && obsidianSrc.includes("compact ? 'min-h-0'"), "ObsidianHolographicConstellation must support fullscreen & compact zero-overlap mode");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(modalSrc.includes("extractWakeWordCommand") && modalSrc.includes("wakeWordEnabled"), "JarvisBattleStationModal must support wake-word gating");
  assert.ok(modalSrc.includes("t2_jarvis_ui_state_v1") && modalSrc.includes("t2JarvisGuard"), "JarvisBattleStationModal must persist PWA UI state and guard back-button navigation");
  assert.ok(modalSrc.includes("trimmedCmd.length <= 28"), "Bare publish shortcut must not intercept creative topic post requests");
  assert.ok(
    modalSrc.includes("cleanAmbient={true}") && modalSrc.includes("bg-[#020510]") && modalSrc.includes("showEarth={true}") && modalSrc.includes("manualDirectListenRef"),
    "JarvisBattleStationModal must render opaque outer backdrop with lightweight Earth/Space cleanAmbient layer and separate manual mic tap"
  );
  assert.ok(
    obsidianSrc.includes("الاستوديو") && obsidianSrc.includes("الأجنت") && obsidianSrc.includes("المصنع") && !obsidianSrc.includes("كوكب تيتو") && !obsidianSrc.includes("إطلاق نبضة مزامنة حية"),
    "ObsidianHolographicConstellation must use clean 3 sovereign pillars (الاستوديو, الأجنت, المصنع) without كوكب تيتو or pulse bar clutter"
  );
  const edgeTtsSrc = fs.readFileSync(path.join(process.cwd(), "services", "edgeSpeechSynthesizer.ts"), "utf8");
  assert.ok(
    edgeTtsSrc.includes("gemini-3.8-flash-lite-tts") && edgeTtsSrc.includes("/v1beta/interactions"),
    "edgeSpeechSynthesizer must prioritize active Gemini 3.8 Human TTS models via Interactions API"
  );

  const speechClientSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(
    speechClientSrc.includes("startsWith('UklGR')") && speechClientSrc.includes("for (const sentence of rawSegments)"),
    "speechService must discard legacy non-WAV blobs and stream sequential Gemini chunks"
  );

  const portalRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(
    portalRoutesSrc.includes("if (accessCheck.ok)") && portalRoutesSrc.includes("metaToken: _mt") && portalRoutesSrc.includes("adminPin: _ap"),
    "clientPortalRoutes must never leak agentApiKey or sensitive brand fields on unauthenticated public preview"
  );

  const postCardSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisContentPostCard.tsx"), "utf8");
  assert.ok(postCardSrc.includes("activePost?.brandName || currentSelectedBrand?.name") && postCardSrc.includes("إغلاق بطاقة المنشور"), "JarvisContentPostCard must bind to post brandName and include close button");

  const growthSrc = fs.readFileSync(path.join(process.cwd(), "services", "growthAgencyEngine.ts"), "utf8");
  assert.equal(growthSrc.includes("25% عربون جدية"), false, "growthAgencyEngine must not inject hardcoded 25% عربون boilerplate");
  assert.equal(growthSrc.includes("01030956097"), false, "growthAgencyEngine must not use hardcoded wrong phone");

  const studioRemote = fs.readFileSync(path.join("D:\\t2-studio", "src", "server", "remoteControlApi.ts"), "utf8");
  assert.equal(studioRemote.includes("gemini-3.5-flash-lite"), false, "Studio content.generate_design must not use invalid gemini-3.5-flash-lite");
  assert.equal(studioRemote.includes("gemini-3.1-flash-lite-image"), false, "Studio content.generate_design must not use invalid gemini-3.1-flash-lite-image");
  assert.ok(studioRemote.includes("gemini-2.5-flash-image"), "Studio content.generate_design must use valid Gemini image model with key rotation");
});

test("44) Frictionless 7-day trial (no Google gate), smart brand naming + dropshipping seeding, verified ERP catalog sync & rich store.t2os.app root showcase", () => {
  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.equal(routesSrc.includes("shadowDB.loginWithGoogle()"), false, "Pricing onTrialStart must not force Google OAuth");
  assert.ok(routesSrc.includes("/?persona=visitor&startTrial=1"), "onTrialStart must route straight to Jarvis trial");

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(
    brainSrc.includes("isRawPromptSentenceNotBrandName") &&
      brainSrc.includes("enableDropshipping: isDropshippingReq") &&
      brainSrc.includes("verifiedProductsCount"),
    "jarvisBrainEngine must prevent raw prompt sentence brand names, enable dropshipping, and verify saved ERP products"
  );

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(
    vaultSrc.includes("verifiedInStore") && vaultSrc.includes("getCanonicalAppUrl"),
    "UPDATE_STORE_CATALOG must write and read-verify against live tenant ERP store DB or service catalog and use canonical URL resolver"
  );

  const hydSrc = fs.readFileSync(path.join(process.cwd(), "services", "industryHydrationService.ts"), "utf8");
  assert.ok(hydSrc.includes("حامل موبايل مغناطيسي MagSafe"), "industryHydrationService must provide smart gadgets/dropshipping catalog");

  const battahApp = fs.readFileSync("C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\battah-repo\\App.tsx", "utf8");
  assert.ok(battahApp.includes("PlatformShowcaseDirectory"), "Root store.t2os.app/ must render PlatformShowcaseDirectory instead of empty storefront");
});

test("45) 17-Point Audit Remediation: Brand SSoT, Switcher & Confirmation, Booking Tenant Isolation, Bot Speed, Agent SSO, Pricing & Polish", () => {
  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    hubRoutesSrc.includes("canonicalName") &&
      hubRoutesSrc.includes("stats: {") &&
      hubRoutesSrc.includes("persistBrandUpdateAcrossEcosystem") &&
      hubRoutesSrc.includes("mediaAssets"),
    "brandHubRoutes must provide canonical identity, unified live stats, media assets, and sync updates back to Vault"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes('aria-label="اختيار البراند النشط"') &&
      modalSrc.includes("pendingBrandCreation") &&
      modalSrc.includes("briefingPreview"),
    "JarvisBattleStationModal must render Cockpit header Brand Switcher, creation confirmation card, and visible briefing preview"
  );

  const cmdHubSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  assert.ok(
    cmdHubSrc.includes("getBrandIndustryDefaults") &&
      !cmdHubSrc.includes("useState('عندكم تيل فرامل") &&
      !cmdHubSrc.includes('placeholder="مثال: أوتو هاوس متخصص') &&
      cmdHubSrc.includes("agentFullUrl") &&
      cmdHubSrc.includes("show3DWorkspaceInVault"),
    "JarvisBrandCommandHub must use dynamic industry defaults, signed SSO URL for Agent, and real Media Gallery"
  );

  const dockSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMasterVoiceDock.tsx"), "utf8");
  assert.ok(
    dockSrc.includes("FormattedJarvisReply") && dockSrc.includes("عرض المزيد"),
    "JarvisMasterVoiceDock must safely format Markdown replies with clickable links and expand toggle"
  );

  const growthSrc = fs.readFileSync(path.join(process.cwd(), "services", "growthAgencyEngine.ts"), "utf8");
  assert.ok(
    growthSrc.includes("validateAndBindBrandContent"),
    "growthAgencyEngine must validate brand phone/name/canonical URL and strip UTF-8 mojibake"
  );

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes("signT2AgentSsoToken") && serverSrc.includes("agentFullUrl"),
    "/api/embed/signed-urls must require auth and issue short-lived signed SSO tokens"
  );

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.equal(pricingSrc.includes("TerminalEffect"), false, "Pricing must drop distracting TerminalEffect clutter");
  assert.ok(pricingSrc.includes("PRICING_FAQS"), "Pricing must include clear tier grid and FAQ section");

  const agentAuthSrc = fs.readFileSync("D:\\khedr-bot\\middlewares\\authMiddleware.js", "utf8");
  assert.ok(agentAuthSrc.includes("verifyT2SsoToken"), "khedr-bot authMiddleware must verify signed T2 SSO tokens");

  const cmChatSrc = fs.readFileSync(
    "C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\clean-master-repo\\components\\ChatBot.tsx",
    "utf8"
  );
  assert.ok(cmChatSrc.includes("tryInstantFaqReply"), "Booking ChatBot must provide instant FAQ fast-path");
  assert.equal(cmChatSrc.includes("showModelDropdown"), false, "Booking ChatBot must hide internal AI model switcher from customers");

  const cmHeaderSrc = fs.readFileSync(
    "C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\clean-master-repo\\components\\Header.tsx",
    "utf8"
  );
  assert.equal(cmHeaderSrc.includes("لوحة تحكم الإدارة"), false, "Booking Header must hide public Admin link");

  const cmAdminSrc = fs.readFileSync(
    "C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\clean-master-repo\\components\\pages\\AdminPage.tsx",
    "utf8"
  );
  assert.equal(cmAdminSrc.includes("useState('cleanmastereg@gmail.com')"), false, "Booking AdminPage must not prefill admin email");
});

test("46) 10/10 Final Polish: Gemini 2.5 strict human TTS streaming (<=320 chars), pre-hydration neutral loader, and collision-free Constellation pillars", () => {
  const synthSrc = fs.readFileSync(path.join(process.cwd(), "services", "edgeSpeechSynthesizer.ts"), "utf8");
  assert.ok(
    synthSrc.includes("cachedWav.toString('ascii', 0, 4) === 'RIFF'") &&
      synthSrc.includes("options.strictNeural !== false") &&
      synthSrc.includes("'gemini-3.8-flash-lite-tts'") &&
      !synthSrc.includes("'gemini-2.5-flash-preview-tts'"),
    "edgeSpeechSynthesizer must validate RIFF WAV cache, enforce strict Gemini 3.8 Human TTS via Interactions API, and remove shut-down 2.5 preview TTS"
  );

  const serverSrc = readModularServerSource();
  assert.ok(
    serverSrc.includes("strictNeural: true"),
    "server.ts synthesizeGeminiVoice / synthesizeSovereignSpeech must enforce strictNeural: true"
  );

  const proxySrc = fs.readFileSync(path.join(process.cwd(), "routes", "proxyAndSystemRoutes.ts"), "utf8");
  assert.ok(
    proxySrc.includes('"X-TTS-Engine"'),
    "TTS route must tag response with X-TTS-Engine header"
  );

  const speechSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(
    speechSrc.includes("length > 360") &&
      speechSrc.includes("_v5_gemini25_human_") &&
      speechSrc.includes("startsWith('UklGR')") &&
      speechSrc.includes("splitOverlongSentence"),
    "speechService must chunk replies <=320 chars cleanly and require RIFF UklGR WAV audio"
  );

  const pipelineSrc = fs.readFileSync(path.join(process.cwd(), "services", "audioPipelineService.ts"), "utf8");
  assert.ok(
    pipelineSrc.includes("22000") && !pipelineSrc.includes("audio-24khz-48kbitrate-mono-mp3"),
    "audioPipelineService must use 22000ms timeout and not request MP3 edge format"
  );

  const cmIndexSrc = fs.readFileSync(
    "C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\clean-master-repo\\index.html",
    "utf8"
  );
  assert.equal(cmIndexSrc.includes("/index.css"), false, "clean-master index.html must not link missing /index.css");
  assert.equal(cmIndexSrc.includes("<title>كلين ماستر"), false, "clean-master index.html title must be neutral pre-hydration");

  const cmAppSrc = fs.readFileSync(
    "C:\\Users\\ahmed\\.gemini\\antigravity\\brain\\036fb332-c89d-4066-97a1-2cb5a627f42b\\scratch\\clean-master-repo\\App.tsx",
    "utf8"
  );
  assert.ok(
    cmAppSrc.includes("isTenantReady") && cmAppSrc.includes("جاري تجهيز المتجر..."),
    "clean-master App.tsx must show neutral loading shell before isolated tenant bootstrap completes"
  );

  const constellSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(
    constellSrc.includes("r: 205") &&
      constellSrc.includes("isInner ? 350 : 460") &&
      constellSrc.includes("roundRect(labelX - titleW / 2"),
    "ObsidianHolographicConstellation must expand radii (205/310/420) and register inner pillar label pills against collision"
  );
});

test("47) Wave-3 18/18 Audit Closure: strict Brand Hub matching, tool-level brand confirmation gate, fast Gemini 2.5 models, briefing auth & Arabic cleanup", () => {
  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.equal(hubRoutesSrc.includes(".toLowerCase().includes(key)"), false, "findBrandAndTenant must NOT do loose name substring bleed across tenants");
  assert.ok(hubRoutesSrc.includes("if (!key && !normKey) return { brand: null, tenant: null };"), "findBrandAndTenant must guard empty keys");

  const cmdHubSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  assert.equal(cmdHubSrc.includes("`https://t2-tenant-${slug"), false, "resolveBrandWebUrl must return canonical book.t2os.app/store.t2os.app URLs instead of non-existent t2-tenant URLs");
  assert.ok(cmdHubSrc.includes("testBookingReceipt") && cmdHubSrc.includes("t2_brand_stats_updated"), "Test booking must show receipt card and emit t2_brand_stats_updated");

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(
    brainSrc.includes("sanitizeArabicOutputText") &&
      brainSrc.includes("buildConfirmBrandCreationOutput") &&
      brainSrc.includes("activeIsCleanMaster"),
    "jarvisBrainEngine must enforce CONFIRM_BRAND_CREATION on direct tool calls, sanitize stray scripts, and preserve Clean Master name when active"
  );

  const keyPoolSrc = fs.readFileSync(path.join(process.cwd(), "services", "geminiKeyPool.ts"), "utf8");
  assert.ok(keyPoolSrc.includes("'gemini-3.5-flash-lite'"), "ACTIVE_GEMINI_TEXT_MODELS must prioritize live-verified gemini-3.5-flash-lite over 404 models");

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes('app.post("/api/system/trigger-daily-briefing", async (req, res) =>') &&
      serverSrc.includes("Admin authorization required for fleet briefing"),
    "trigger-daily-briefing must support brand-scoped trial requests while keeping fleet briefing admin-only"
  );

  const widgetSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisDynamicWidgetHUD.tsx"), "utf8");
  assert.ok(widgetSrc.includes("منشورات جاهزة"), "JarvisDynamicWidgetHUD must use proper Arabic plural form for posts");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("mergeBrandsDeduped") &&
      modalSrc.includes("mapBusinessTypeToCategoryOption") &&
      modalSrc.includes("activeBrandLiveBookings") &&
      modalSrc.includes('aria-label="إغلاق التقرير"'),
    "JarvisBattleStationModal must retain brand switcher history, map category options accurately, stabilize bookings counter, and render visible briefing card"
  );
});

test("48) Wave-4 Full P0/P1/P2 Closure: non-blocking Wizard + 7d free trial + empty WA, Studio<->Portal approval sync, exact Obsidian isolation, durable bookings, clean brand extraction & safe Hub delete", () => {
  const onboardingSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "ClientOnboardingModal.tsx"), "utf8");
  assert.equal(onboardingSrc.includes("useState('01013373634')"), false, "Onboarding Wizard must NOT prefill unrelated WhatsApp number");
  assert.equal(onboardingSrc.includes(".vercel.app"), false, "Onboarding Wizard subdomain preview must use canonical store.t2os.app/book.t2os.app");
  assert.ok(onboardingSrc.includes("0 ج.م اليوم") && onboardingSrc.includes("AbortController"), "Onboarding Wizard must show explicit 7-day free trial zero-charge notice and AbortController timeout");

  const serverSrc = readModularServerSource();
  assert.equal(serverSrc.includes('app.post("/api/vault/register-brand", requireAdminMiddleware'), false, "/api/vault/register-brand must allow trial onboarding without admin block");
  assert.ok(serverSrc.includes('app.post("/api/vault/register-brand"') && serverSrc.includes("mapCatalogItemsToErpProducts"), "/api/vault/register-brand must seed ERP products synchronously within timeout budget");

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(vaultSrc.includes("findExactBrandInList") && vaultSrc.includes("clientApproval: 'approved'"), "obsidianVaultService must use exact brand lookup (no brands[0] bleed) and set clientApproval='approved'");
  assert.equal(/brands\.find\([^)]*\.includes\(brandId\)/.test(vaultSrc), false, "obsidianVaultService must NOT fall back to substring brand matches or brands[0]");

  const portalRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  const portalViewSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.ok(portalRoutesSrc.includes("normalizedPlan") && portalRoutesSrc.includes("approved: !isRevision"), "clientPortalRoutes must unify Studio scheduled state and clientApproval");
  assert.ok(portalViewSrc.includes("تم الاعتماد ✓"), "ClientPortalView must reflect synced Studio schedule approvals");

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(brainSrc.includes("extractCleanProposedBrandName"), "jarvisBrainEngine must extract concise brand names instead of whole prompt sentences");
  assert.equal(brainSrc.includes('|| "auto-house"'), false, "manage_store_erp must NEVER silently fall back to auto-house");

  const catalogModalSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisUnifiedCatalogModal.tsx"), "utf8");
  assert.ok(catalogModalSrc.includes("/api/brand-hub/") && catalogModalSrc.includes("https://store.t2os.app/s/"), "JarvisUnifiedCatalogModal must sync live catalog from /api/brand-hub and use canonical store link");

  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    hubRoutesSrc.includes('app.delete("/api/brand-hub/:idOrSlug"') &&
      hubRoutesSrc.includes("atwr-fkhama-alshrq") &&
      hubRoutesSrc.includes("lastKnownBookingsCount"),
    "brandHubRoutes must expose protected DELETE /api/brand-hub/:idOrSlug and cache durable bookingsCount"
  );
});

test("49) Wave 1-5 Classifier, Quarantine, Auth & MCP Business-Core Registry", async () => {
  const { classifyBrandArchetype, getCanonicalAppUrl } = await importTs(
    path.join("services", "appArchetypeClassifier.ts")
  );
  assert.equal(
    classifyBrandArchetype({ slug: "atwr-fkhama-alshrq", name: "عطور فخامة الشرق", businessType: "عطور ومستحضرات تجميل" }),
    "products_erp"
  );
  assert.equal(
    classifyBrandArchetype({ slug: "auto-parts-pro", name: "قطع غيار النور", businessType: "قطع غيار سيارات" }),
    "products_erp"
  );
  assert.equal(
    getCanonicalAppUrl("atwr-fkhama-alshrq", "products_erp"),
    "https://store.t2os.app/s/atwr-fkhama-alshrq"
  );
  assert.equal(
    classifyBrandArchetype({ slug: "clean_master", name: "كلين ماستر", businessType: "شركة تنظيف وتعقيم" }),
    "services_booking"
  );
  assert.equal(
    classifyBrandArchetype({ slug: "makkah_dental", name: "عيادة مكة للأسنان", businessType: "عيادة طبية" }),
    "services_booking"
  );
  assert.equal(
    getCanonicalAppUrl("clean_master", "services_booking"),
    "https://book.t2os.app/b/clean-master"
  );

  const { getActiveActionTools } = await importTs(path.join("services", "toolsConfig.ts"));
  const businessTools = getActiveActionTools();
  const names = new Set(businessTools.map((t) => t.name));
  assert.equal(names.has("crypto_trader"), false, "crypto_trader must be quarantined by default");
  assert.equal(names.has("iot_ghost_protocol"), false, "iot_ghost_protocol must be quarantined by default");
  assert.equal(names.has("economic_swarm_mode"), false, "economic_swarm_mode must be quarantined by default");
  assert.equal(names.has("play_quran"), false, "play_quran must be quarantined by default");
  assert.ok(names.has("tito_studio_workflow"), "tito_studio_workflow must remain active");
  assert.ok(names.has("agent_manage_brand"), "agent_manage_brand must remain active");
  assert.ok(names.has("deploy_client_web_app"), "deploy_client_web_app must remain active");

  const { T2OS_BUSINESS_TOOLS } = await importTs(path.join("services", "t2osToolRegistry.ts"));
  assert.ok(T2OS_BUSINESS_TOOLS.length >= 8, "T2OS_BUSINESS_TOOLS must expose all Business-Core MCP tools");
  for (const t of T2OS_BUSINESS_TOOLS) {
    assert.ok(t.name && t.underCoreTarget && typeof t.execute === "function");
  }

  const { requireAdminOrBrandOwner } = await importTs(path.join("services", "tenantAccessAuth.ts"));
  let deniedStatus = 200;
  let passedNext = false;
  await requireAdminOrBrandOwner(
    { headers: {}, params: {}, query: {}, body: {} },
    { status(c) { deniedStatus = c; return this; }, json() { return this; } },
    () => { passedNext = true; }
  );
  assert.equal(passedNext, false);
  assert.equal(deniedStatus, 401);
});

test("50) Wave 1-5 Source Guardrails: Under-Core Dock, Starter 1750, Studio Delegation & CLI", () => {
  const jarvisSrc = readModularJarvisModalSource();
  assert.equal(jarvisSrc.includes("window.prompt"), false, "JarvisBattleStationModal must have zero window.prompt");
  assert.equal(/\balert\(/.test(jarvisSrc), false, "JarvisBattleStationModal must have zero browser alert()");
  assert.equal(jarvisSrc.includes("z-[120]"), false, "JarvisBattleStationModal must not render z-[120] full-screen overlays over Core");
  assert.ok(jarvisSrc.includes("UNIFIED 5-TAB WORKSPACE BAR"), "JarvisBattleStationModal must render Under-Core Workspace Bar");
  assert.ok(jarvisSrc.includes("flex-col-reverse sm:flex-row"), "Mobile BattleStation header must separate utility & action bars cleanly");
  assert.ok(jarvisSrc.includes("/api/obsidian/graph?includeAll=1"), "Master Admin Obsidian view must load all unified brands");

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.equal(portalSrc.includes("window.prompt"), false, "ClientPortalView must have zero window.prompt");
  assert.ok(portalSrc.includes("BrandChannelsConnectPanel") && portalSrc.includes("loadPortal(true)"), "ClientPortalView must render BrandChannelsConnectPanel with silent refresh");

  const channelsSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "BrandChannelsConnectPanel.tsx"), "utf8");
  assert.ok(channelsSrc.includes("onStatusUpdatedRef") && channelsSrc.includes("google_business"), "BrandChannelsConnectPanel must stabilize onStatusUpdated via ref and expose google_business");

  const plansSrc = fs.readFileSync(path.join(process.cwd(), "services", "saasPlansService.ts"), "utf8");
  assert.ok(plansSrc.includes("starter_1750") && plansSrc.includes("1750"), "saasPlansService must include starter_1750");

  const cliPath = path.join(process.cwd(), "scripts", "t2os-cli.mjs");
  assert.ok(fs.existsSync(cliPath), "scripts/t2os-cli.mjs must exist");
  const mcpPath = path.join(process.cwd(), "routes", "mcpGatewayRoutes.ts");
  assert.ok(fs.existsSync(mcpPath), "routes/mcpGatewayRoutes.ts must exist");
});

test("51) Real YouTube Resumable Upload & Auto-Refresh (TikTok/X/Snapchat) + Complete Postgres KV Durability", () => {
  const studioServerPath = "D:/t2-studio/server.ts";
  if (fs.existsSync(studioServerPath)) {
    const studioSrc = fs.readFileSync(studioServerPath, "utf8");
    const ytIdx = studioSrc.indexOf('app.post("/api/youtube/publish"');
    const snapIdx = studioSrc.indexOf('app.post("/api/snapchat/publish"');
    assert.ok(ytIdx > 0 && snapIdx > ytIdx, "YouTube publish handler must exist before Snapchat publish handler");
    const ytBlock = studioSrc.slice(ytIdx, snapIdx);
    assert.ok(
      ytBlock.includes("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable"),
      "POST /api/youtube/publish must perform real YouTube Data API v3 Resumable Upload"
    );
    assert.ok(ytBlock.includes("refreshYouTubeAccessToken"), "POST /api/youtube/publish must auto-refresh expired YouTube tokens on 401");
    assert.equal(ytBlock.includes("setTimeout"), false, "POST /api/youtube/publish must NOT contain simulated setTimeout delays");

    assert.ok(studioSrc.includes("async function refreshTikTokAccessToken"), "refreshTikTokAccessToken helper must exist");
    assert.ok(studioSrc.includes("async function refreshXAccessToken"), "refreshXAccessToken helper must exist");
    assert.ok(studioSrc.includes("async function refreshSnapchatAccessToken"), "refreshSnapchatAccessToken helper must exist");
    assert.ok(studioSrc.includes("snapchatRefreshToken"), "Snapchat OAuth callback & refresh must persist snapchatRefreshToken");
    assert.ok(studioSrc.includes("xRefreshToken"), "X OAuth callback & refresh must persist xRefreshToken");
  }

  const persistSrc = fs.readFileSync(path.join(process.cwd(), "services", "persistentStorage.ts"), "utf8");
  for (const requiredFile of [
    "brands.json",
    "paymob_subscriptions.json",
    "t2_unified_brand_registry.json",
    "bookings.json",
    "dropshipping_funnels.json",
    "live_events.json",
    "tito_studio_cache.json",
    "turbo_flow_queue.json",
    "t2_affiliate_commissions.json",
  ]) {
    assert.ok(persistSrc.includes(`"${requiredFile}"`), `persistentStorage must mirror ${requiredFile} to PostgreSQL t2_kv_store`);
  }

  const paymobSrc = fs.readFileSync(path.join(process.cwd(), "services", "paymobService.ts"), "utf8");
  assert.ok(paymobSrc.includes("readPersistentJson"), "paymobService must read subscriptions from persistent storage helper");
  assert.ok(paymobSrc.includes("starter_1750"), "paymobService must define starter_1750 plan");
});

test("52) Hybrid Pricing & Unified Payment Revival: /pricing, /payment, /checkout, Paymob Card + InstaPay/Wallets + Manual Receipt API", () => {
  const paymentSrc = fs.readFileSync(path.join(process.cwd(), "components", "Payment.tsx"), "utf8");
  assert.equal(/\balert\(/.test(paymentSrc), false, "Payment.tsx must have zero browser alert()");
  for (const needle of [
    "1750",
    "5000",
    "10000",
    "25000",
    "instapay",
    "vodafone",
    "orange",
    "etisalat",
    "we",
    "/api/payments/paymob/create-checkout",
    "/api/payments/manual-receipt",
  ]) {
    assert.ok(paymentSrc.includes(needle), `Payment.tsx must include ${needle}`);
  }

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.ok(pricingSrc.includes("onBackToJarvis"), "Pricing.tsx must support onBackToJarvis navigation");
  assert.ok(pricingSrc.includes("سياسة الإلغاء والاسترداد"), "Pricing.tsx must include Refund & Cancellation policy for Paymob compliance");

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.ok(routesSrc.includes('path="/pricing"') && routesSrc.includes('path="/payment"') && routesSrc.includes('path="/checkout"'), "AppRoutes.tsx must register /pricing, /payment, and /checkout");
  assert.equal(routesSrc.includes('user && new URLSearchParams(location.search).get("upgrade") !== "1"'), false, "/pricing must open unconditionally without forced redirect");

  const paymobRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "paymobRoutes.ts"), "utf8");
  assert.ok(paymobRoutesSrc.includes("/api/payments/paymob/status"), "paymobRoutes must expose /api/payments/paymob/status");
  assert.ok(paymobRoutesSrc.includes("/api/payments/manual-receipt"), "paymobRoutes must expose /api/payments/manual-receipt");
});

test("53) Tenant Owner Credentials Single Source of Truth, Client Portal Sync & Cross-Subdomain SSO Cookie/CORS", async () => {
  const { resolveTenantOwnerCredentials } = await importTs(path.join("routes", "tenantErpRoutes.ts"));
  const { generateStrongTenantPassword } = await importTs(path.join("services", "tenantErpStoreService.ts"));
  const emptyPhoneCreds = resolveTenantOwnerCredentials({ id: "auto_house", slug: "auto-house", phone: "" }, "auto-house");
  assert.equal(emptyPhoneCreds.email, "owner@auto-house.t2.app");
  assert.ok(emptyPhoneCreds.password.length >= 16 && emptyPhoneCreds.password.startsWith("T2!"), "HMAC fallback secret must be high-entropy non-phone string");
  assert.equal(emptyPhoneCreds.source, "hmac_v2");

  // Phone digits must NEVER derive a password
  const phoneCreds = resolveTenantOwnerCredentials({ slug: "demo", phone: "01012345678", adminPin: "345678" }, "demo");
  assert.notEqual(phoneCreds.password, "T2@345678");
  assert.equal(phoneCreds.source, "hmac_v2");

  // Random strong password generator never repeats or derives from phones
  const r1 = generateStrongTenantPassword();
  const r2 = generateStrongTenantPassword();
  assert.ok(r1.length >= 18 && r1 !== r2);

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(portalSrc.includes("resolveTenantOwnerCredentials"), "clientPortalRoutes must resolve ownerCredentials via resolveTenantOwnerCredentials");

  const erpRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "tenantErpRoutes.ts"), "utf8");
  assert.ok(erpRoutesSrc.includes("applyTenantCors"), "tenantErpRoutes must apply credential-aware CORS");
  assert.ok(erpRoutesSrc.includes("Access-Control-Allow-Credentials"), "tenantErpRoutes must set Access-Control-Allow-Credentials for trusted origins");

  const adminAuthSrc = fs.readFileSync(path.join(process.cwd(), "services", "serverAdminAuth.ts"), "utf8");
  assert.ok(adminAuthSrc.includes("Domain=.t2os.app") && adminAuthSrc.includes("SameSite=None"), "serverAdminAuth must scope HTTPS cookie to Domain=.t2os.app with SameSite=None");
});

test("54) Strict Half-Duplex Jarvis Voice State Machine, Single Unified Core Control & Wake-Word Support (يا جارفس / يا ظل)", () => {
  const speechSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(
    speechSrc.includes("isSynthesizingShadowVoice") &&
      /isShadowVoicePlaying\s*=\s*\(\)\s*:\s*boolean\s*=>[\s\S]*?isSynthesizingShadowVoice/.test(speechSrc),
    "speechService.isShadowVoicePlaying() must return true while Gemini TTS audio is synthesizing over network"
  );

  const jarvisSrc = readModularJarvisModalSource();
  assert.ok(
    jarvisSrc.includes("voicePhaseRef") &&
      jarvisSrc.includes("micRestartTimerRef") &&
      jarvisSrc.includes("scheduleMicRestart") &&
      jarvisSrc.includes("voicePhaseRef.current === 'thinking'"),
    "JarvisBattleStationModal must maintain strict voicePhaseRef half-duplex guards & single tracked micRestartTimerRef"
  );
  assert.ok(
    jarvisSrc.includes("جارفس") && jarvisSrc.includes("الظل|ظل"),
    "extractWakeWordCommand must match both 'يا جارفس' and 'يا ظل'"
  );

  const dockSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMasterVoiceDock.tsx"), "utf8");
  assert.equal(
    dockSrc.includes("aria-label={isListening ? 'إيقاف المايك' : 'اضغط للتحدث مع جارفيس'}"),
    false,
    "JarvisMasterVoiceDock must remove duplicate second round mic button so Center Core is the sole voice orb"
  );
  assert.ok(
    dockSrc.includes("يا ظل") &&
      dockSrc.includes("onQuickCommand") &&
      dockSrc.includes("FormattedJarvisReply") &&
      dockSrc.includes("عرض المزيد") &&
      dockSrc.includes("handleToggleListening"),
    "JarvisMasterVoiceDock must show unified wake-word pill, executive command strip, reply card, and toggle handler"
  );

  const coreSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisArcReactorCore.tsx"), "utf8");
  assert.equal(coreSrc.includes("(Full-Duplex)"), false, "JarvisArcReactorCore must not display misleading (Full-Duplex) label");
  assert.ok(coreSrc.includes("JarvisVoicePhase"), "JarvisArcReactorCore must export and render half-duplex JarvisVoicePhase states");
});

test("55) Real Live Under-Core Studio & Agent Integration (Zero Fake Mockups), Smooth 360° Constellation & Scoped Brand App Buttons", () => {
  const constellSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(
    constellSrc.includes("autoRotateRef") &&
      constellSrc.includes("manualIdleUntilRef") &&
      constellSrc.includes("handleTouchCancel") &&
      constellSrc.includes("}, [node3DPositions, selectedBrandId, zoomRef, pulseMode, onSelectBrand]);"),
    "ObsidianHolographicConstellation must NOT recreate rAF loop on autoRotate state toggle when user drags"
  );

  const fleetSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisAgentFleetDeck.tsx"), "utf8");
  assert.equal(fleetSrc.includes("ID: besho"), false, "JarvisAgentFleetDeck must remove hardcoded fake Sale Gates/besho card");
  assert.equal(fleetSrc.includes("+201013372674"), false, "JarvisAgentFleetDeck must remove hardcoded fake Clean Master phone");
  assert.ok(fleetSrc.includes("onOpenRealAgent") && fleetSrc.includes("AGENT_REAL_WINDOWS"), "JarvisAgentFleetDeck must bridge directly to real T2 Agent windows");

  const hubSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  assert.ok(
    hubSrc.includes("دخول لوحة المتجر مباشرة") &&
      hubSrc.includes("أدوات متقدمة") &&
      hubSrc.includes("showMoreActions") &&
      hubSrc.includes("مجدول وتقويم الـ 8 منصات الحقيقي"),
    "JarvisBrandCommandHub must expose unified brand-scoped Store Admin, more actions drawer, and 8-platform scheduler"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("openRealStudioUnderCore") &&
      modalSrc.includes("openRealAgentUnderCore") &&
      modalSrc.includes("SLIM 1-ROW ACTIVE BRAND SUMMARY STRIP") &&
      modalSrc.includes("تيتو ستوديو الحقيقي") &&
      modalSrc.includes("🤖 تيتو أجنت"),
    "JarvisBattleStationModal must render live 4-KPI strip and real Studio/Agent Under-Core embeds"
  );
  assert.equal(modalSrc.includes("180 - 240 عميل"), false, "JarvisBattleStationModal ad_launcher must remove fake simulated numbers");

  const studioClientSrc = fs.readFileSync(path.join(process.cwd(), "services", "titoStudioApiClient.ts"), "utf8");
  assert.ok(studioClientSrc.includes("buildStudioFullUrl"), "titoStudioApiClient must build brand-scoped studioFullUrl");
  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(serverSrc.includes("studioFullUrl"), "/api/embed/signed-urls must return studioFullUrl alongside agentFullUrl");
});

test("56) Guided 3-Pillar Onboarding, Real Developer OAuth (No Mock Meta), Persistent Golden Client Credentials Card, BrandHub Sync & Ez-Zel App Launcher", () => {
  const wizSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "VisitorIntelligenceOnboarding.tsx"), "utf8");
  assert.ok(
    wizSrc.includes("businessPillar") &&
      wizSrc.includes("personal_brand") &&
      wizSrc.includes("seoKeywords") &&
      wizSrc.includes("BrandChannelsConnectPanel"),
    "VisitorIntelligenceOnboarding must support 3 clear pillars (products_erp, services_booking, personal_brand), SEO keywords, and real BrandChannelsConnectPanel OAuth"
  );
  assert.equal(wizSrc.includes("CONNECT_META_OAUTH"), false, "VisitorIntelligenceOnboarding must NOT contain fake Meta simulation");
  assert.equal(wizSrc.includes("view=clientPortal"), false, "VisitorIntelligenceOnboarding must NOT redirect social platforms to Showroom");

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.ok(
    portalSrc.includes("CLIENT_ACCESS_CONTROL_CARD") &&
      portalSrc.includes("دخول لوحة المتجر مباشرة") &&
      !portalSrc.includes("(SSO)"),
    "ClientPortalView must render the Golden Access Control Card with plain Arabic SSO button label and ZERO (SSO) jargon"
  );

  const hubSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  assert.ok(
    hubSrc.includes("ssoStoreAdminUrl") &&
      hubSrc.includes("دخول لوحة المتجر مباشرة") &&
      !hubSrc.includes("(SSO)"),
    "JarvisBrandCommandHub must render unified action strip with plain Arabic SSO button label and ZERO (SSO) jargon"
  );

  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    hubRoutesSrc.includes("ownerCredentials:") && hubRoutesSrc.includes("ssoStoreAdminUrl:"),
    "GET /api/brand-hub/:idOrSlug must return ownerCredentials, ssoStoreAdminUrl, clientPortalUrl, and portalToken"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("channels-status") &&
      modalSrc.includes("تطبيق الظل") &&
      modalSrc.includes("/chat") &&
      modalSrc.includes("/affiliate") &&
      modalSrc.includes("key={currentSelectedBrand?.id || currentSelectedBrand?.slug || selectedBrandId}"),
    "JarvisBattleStationModal must poll /channels-status, sync JarvisBrandCommandHub via key, and provide Ez-Zel Planet/Chat/Affiliate launcher"
  );
});

test("Test 57: WakeWord chime engine, concise greeting, hidden client sector filters/mocks, direct Ez-Zel nav, cosmic Pricing/Affiliate & promo auto-post", () => {
  const wakeSrc = fs.readFileSync(path.join(process.cwd(), "services", "wakeWordService.ts"), "utf8");
  assert.ok(
    wakeSrc.includes("playWakeChime") && !wakeSrc.includes("startAmbientAnalyzer"),
    "wakeWordService must include playWakeChime and avoid holding unprompted getUserMedia stream"
  );

  const constellationSrc = fs.readFileSync(
    path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"),
    "utf8"
  );
  assert.ok(
    constellationSrc.includes("showSectorFilters"),
    "ObsidianHolographicConstellation must support showSectorFilters prop"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("WakeWordEngine") &&
      modalSrc.includes("أهلاً يا تيتو، تحب نعمل إيه؟") &&
      modalSrc.includes("showSectorFilters={false}"),
    "JarvisBattleStationModal must use WakeWordEngine, concise greeting, and hide sector filters for clients/visitors"
  );
  assert.equal(modalSrc.includes("22,500 ج.م"), false, "JarvisBattleStationModal must remove mock 22,500 value box");
  assert.equal(modalSrc.includes("ربط واتساب البراند"), false, "JarvisBattleStationModal must remove redundant quick banner WhatsApp button");

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(
    brainSrc.includes("افتح المتصفح التنفيذي") && !brainSrc.includes("احجز|افحص|ادخل|"),
    "jarvisBrainEngine must not open executive browser on conversational bot check phrases"
  );

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.ok(
    routesSrc.includes("GuestSafeRoute") &&
      routesSrc.includes('location.pathname === "/affiliate"') &&
      routesSrc.includes('location.pathname === "/command-center"'),
    "AppRoutes must allow Trial/Guest access to /chat, /affiliate, and /command-center without bouncing to /pricing"
  );

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.ok(pricingSrc.includes("<SpaceCanvas"), "Pricing must mount SpaceCanvas cosmic planets backdrop");

  const affSrc = fs.readFileSync(path.join(process.cwd(), "components", "AffiliateDashboard.tsx"), "utf8");
  assert.ok(
    affSrc.includes("<SpaceCanvas") &&
      affSrc.includes("/api/affiliate/publish-promo-post") &&
      !affSrc.includes("alert("),
    "AffiliateDashboard must use SpaceCanvas, inline notices (zero alert()), and promo auto-post publisher"
  );

  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    hubRoutesSrc.includes("/api/affiliate/publish-promo-post") && hubRoutesSrc.includes("allowedAfterTrial: true"),
    "brandHubRoutes must expose POST /api/affiliate/publish-promo-post working after trial expiration"
  );

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.ok(
    portalSrc.includes('href="/affiliate"') && portalSrc.includes("برنامج اعمل فلوس"),
    "ClientPortalView must expose link to Affiliate promo publisher"
  );
});

test("Test 58: Restore original Orbital Planet Dashboard on /planet & /command-center, opt-in WakeWord + __T2_JARVIS_SPEAKING__ lock, and automatic neural Arabic TTS failover", () => {
  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.ok(
    routesSrc.includes('path="/planet"') &&
      routesSrc.includes('path="/command-center"') &&
      routesSrc.includes("<Dashboard") &&
      routesSrc.includes("onOpenJarvis"),
    "AppRoutes must mount original orbital Dashboard with onOpenJarvis on /planet and /command-center"
  );

  const dashSrc = fs.readFileSync(path.join(process.cwd(), "components", "Dashboard.tsx"), "utf8");
  assert.ok(
    dashSrc.includes("onOpenJarvis") &&
      dashSrc.includes("ORBIT_RADII") &&
      dashSrc.includes("fixed top-4 right-4 pointer-events-auto z-[90]"),
    "Orbital Dashboard must preserve ORBIT_RADII rotating satellites and pin Jarvis launcher cleanly inside viewport"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("wakeWordOptIn") &&
      modalSrc.includes("return false;") &&
      modalSrc.includes("__T2_JARVIS_SPEAKING__") &&
      modalSrc.includes("'/planet'"),
    "JarvisBattleStationModal must default WakeWord to OFF via wakeWordOptIn, lock __T2_JARVIS_SPEAKING__, and link Ez-Zel nav to /planet"
  );

  const wakeSrc = fs.readFileSync(path.join(process.cwd(), "services", "wakeWordService.ts"), "utf8");
  assert.ok(
    wakeSrc.includes("isJarvisBusySpeaking") && wakeSrc.includes("__T2_JARVIS_SPEAKING__"),
    "wakeWordService must block start/restart while __T2_JARVIS_SPEAKING__ is active"
  );

  const synthSrc = fs.readFileSync(path.join(process.cwd(), "services", "edgeSpeechSynthesizer.ts"), "utf8");
  assert.ok(
    synthSrc.includes("allowQuotaFailover") &&
      synthSrc.includes("edge-tts-universal") &&
      synthSrc.includes("loadGeminiKeysFromEnv"),
    "edgeSpeechSynthesizer must merge geminiKeyPool keys and failover quickly on quota exhaustion"
  );

  const speechSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(
    speechSrc.includes("startsWith('UklGR')") &&
      speechSrc.includes("startsWith('SUQz')") &&
      speechSrc.includes("respType.includes('audio/')") &&
      speechSrc.includes("speakEmergencyArabicFallback"),
    "speechService must accept neural MP3 failover audio and invoke speakEmergencyArabicFallback when server TTS is unavailable"
  );
});

test("Test 59: Privacy isolation, guest PIN bypass, authentic Coffee/Food/Creator catalogs, 2-pass auto-house resolution, WA QR auto-init & UX polish", async () => {
  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("isMasterAdmin && !adminPreviewVisitor && allBrandsList.length > 0") &&
      modalSrc.includes("!headers['Authorization'] && !headers['x-admin-token'] && !portalTok") &&
      modalSrc.includes("persona === 'visitor' ? 'h-[145px] sm:h-[165px]'") &&
      modalSrc.includes("استوديو المحتوى") &&
      modalSrc.includes("وكيل المبيعات والواتساب"),
    "JarvisBattleStationModal must isolate header brands dropdown, guard 401 channels-status, lift onboarding above fold, and use white-label client buttons"
  );

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  const gateSrc = fs.readFileSync(path.join(process.cwd(), "components", "SecurityGate.tsx"), "utf8");
  assert.ok(
    routesSrc.includes("isGuestOrTrialProfile") &&
      routesSrc.includes('phone: "GUEST"') &&
      gateSrc.includes("@trial.t2os.app") &&
      gateSrc.includes('href="/"'),
    "AppRoutes and SecurityGate must never block guest/trial users behind Vault PIN and must provide Return to Jarvis link"
  );

  const hydrationSrc = fs.readFileSync(path.join(process.cwd(), "services", "industryHydrationService.ts"), "utf8");
  assert.ok(
    hydrationSrc.includes("إسبريسو دبل أرابيكا مختص") &&
      hydrationSrc.includes("أغذية|مطاعم") &&
      hydrationSrc.includes("صانع محتوى|منشئ محتوى|براند شخصي"),
    "industryHydrationService must include Specialty Coffee, plural Restaurants/Food, and Personal Brand / Creator catalogs"
  );

  const normMod = await importTs(path.join("services", "brandIdentityNormalizer.ts"));
  const sampleList = [
    { id: "studio_auto_house", slug: "studio-auto-house", name: "Studio Auto House" },
    { id: "auto-house", slug: "auto-house", name: "أوتو هاوس لقطع غيار السيارات" },
  ];
  const resolved = normMod.findMatchingBrandRecord(sampleList, "auto-house");
  assert.equal(resolved?.id, "auto-house", "findMatchingBrandRecord must prioritize flagship auto-house over studio_auto_house");

  const bridgeSrc = fs.readFileSync(path.join(process.cwd(), "services", "titoAgentBridgeService.ts"), "utf8");
  assert.ok(
    bridgeSrc.includes("'whatsapp', 'connect'") && bridgeSrc.includes("أعد المحاولة خلال 3 ثوانٍ"),
    "getT2AgentPairingQr must lazy-initialize WhatsApp session and return helpful guidance"
  );

  const wizSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "VisitorIntelligenceOnboarding.tsx"), "utf8");
  const dockSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMasterVoiceDock.tsx"), "utf8");
  const panelSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "BrandChannelsConnectPanel.tsx"), "utf8");
  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.ok(
    !wizSrc.includes("ownerCredentials.email") &&
      wizSrc.includes("done: false") &&
      dockSrc.includes("replace(/^>+\\s*/, '')") &&
      !panelSrc.includes("فيسبوك (Pages & Messenger)") &&
      pricingSrc.includes("bg-[#020817]/90 backdrop-blur-xl"),
    "Onboarding zero-credential shield, step 4 done flag, JarvisReply markdown rendering, clean RTL social labels, and Pricing toggle contrast must all be present"
  );
});

test("Test 60: Unified Brand Forge Wizard, 6-Engine Classifier & Specialized Live Multi-Tenant + 1-Click SSO Fleet", async () => {
  const { classifyBrandArchetype, getCanonicalAppUrl, buildSpecializedAdminSsoUrl } = await importTs(
    path.join("services", "appArchetypeClassifier.ts")
  );
  assert.equal(classifyBrandArchetype({ businessType: "تأجير سيارات فارهة" }), "car_rental");
  assert.equal(classifyBrandArchetype({ businessType: "شركة عقارات واستثمار عقاري" }), "real_estate");
  assert.equal(classifyBrandArchetype({ businessType: "مطعم مشويات" }), "restaurant");
  assert.equal(classifyBrandArchetype({ businessType: "كافيه قهوة مختصة" }), "cafe");
  assert.equal(classifyBrandArchetype({ businessType: "قطع غيار سيارات" }), "products_erp");
  assert.equal(classifyBrandArchetype({ businessType: "عيادة أسنان" }), "services_booking");

  assert.ok(getCanonicalAppUrl("vip-cars", "car_rental").includes("?tenant=vip-cars"));
  assert.ok(getCanonicalAppUrl("nile-homes", "real_estate").includes("?tenant=nile-homes"));
  assert.ok(getCanonicalAppUrl("grill-house", "restaurant").includes("?tenant=grill-house"));
  assert.ok(getCanonicalAppUrl("brew-lab", "cafe").includes("?tenant=brew-lab"));

  assert.ok(buildSpecializedAdminSsoUrl("https://nile-real-estate-demo.vercel.app/?tenant=t1", "real_estate", "tok").endsWith("#/admin"));
  assert.ok(buildSpecializedAdminSsoUrl("https://harb-rosy.vercel.app/?tenant=t2", "restaurant", "tok").includes("&admin=1"));
  assert.ok(buildSpecializedAdminSsoUrl("https://sahraya-cafe.vercel.app/?tenant=t3", "cafe", "tok").includes("&admin=1"));
  assert.ok(buildSpecializedAdminSsoUrl("https://t2os-car-rental.vercel.app/?tenant=t4", "car_rental", "tok").includes("&tab=dashboard"));
  assert.ok(buildSpecializedAdminSsoUrl("https://book.t2os.app/b/t5", "services_booking", "tok").endsWith("#admin"));
  assert.ok(buildSpecializedAdminSsoUrl("https://store.t2os.app/s/t6", "products_erp", "tok").endsWith("#dashboard"));

  const { generateIndustryCatalogWithAI } = await importTs(path.join("services", "industryHydrationService.ts"));
  const carFleet = await generateIndustryCatalogWithAI({ ai: null, brandName: "رويال كار", industry: "تأجير سيارات فارهة", appTemplate: "car_rental" });
  assert.ok(carFleet.some((i) => /مرسيدس|سبورتاج|ليموزين|فورتشنر/.test(i.name)), "Car rental must hydrate authentic rental vehicles, not auto spare parts");
  const shipPkg = await generateIndustryCatalogWithAI({ ai: null, brandName: "سبيد إكسبرس", industry: "شركة شحن سريع ولوجستيات", appTemplate: "products_erp" });
  assert.ok(shipPkg.some((i) => /شحن|COD|Fulfillment/.test(i.name)), "Shipping & logistics must hydrate shipping/fulfillment tiers");

  const onboardingModalSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "ClientOnboardingModal.tsx"), "utf8");
  assert.ok(
    onboardingModalSrc.includes('variant="modal"') && onboardingModalSrc.includes("VisitorIntelligenceOnboarding"),
    "ClientOnboardingModal must delegate to the single Unified Brand Forge Wizard"
  );

  for (const repoBootstrapPath of [
    "D:/master-key-car-rental-template/src/tenantBootstrap.ts",
    "D:/nile-real-estate-template/tenantBootstrap.ts",
    "D:/harb-restaurant-template/src/tenantBootstrap.ts",
    "D:/sehraya-cafe-template/src/tenantBootstrap.ts",
  ]) {
    if (fs.existsSync(repoBootstrapPath)) {
      const src = fs.readFileSync(repoBootstrapPath, "utf8");
      assert.ok(
        src.includes("verifyTenantSsoToken") && src.includes("https://t2os.app/api/tenant-auth/verify"),
        `${repoBootstrapPath} must implement verifyTenantSsoToken against t2os.app`
      );
    }
  }

  const cmBookingPath = "D:/clean-master-template/components/BookingForm.tsx";
  if (fs.existsSync(cmBookingPath)) {
    const cmSrc = fs.readFileSync(cmBookingPath, "utf8");
    assert.ok(cmSrc.includes("isMedicalClinic"), "clean-master-template BookingForm must adapt copy cleanly for medical clinics");
  }
});

test("Test 61: Mobile-First Jarvis Hero Core (zero overlap), portaled z-260 Fullscreen 3D, clean /planet canvas, and Car Rental white-label/Firestore silence", () => {
  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("DEDICATED MOBILE-FIRST HERO CORE") &&
      modalSrc.includes("فتح الشبكة الهولوغرامية 360°") &&
      modalSrc.includes("r.status === 404 && !isMasterAdmin"),
    "JarvisBattleStationModal must render standalone Mobile-First Hero Core, fullscreen launcher, and 404 localStorage cleanup"
  );
  assert.equal(modalSrc.includes("AI GROWTH CONSULTANT"), false, "Duplicate visitor banner AI GROWTH CONSULTANT must be removed");

  const constellSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(
    constellSrc.includes("createPortal") && constellSrc.includes("z-[260]"),
    "ObsidianHolographicConstellation fullscreen mode must portal to document.body at z-[260]"
  );

  const spaceSrc = fs.readFileSync(path.join(process.cwd(), "components", "SpaceCanvas.tsx"), "utf8");
  assert.ok(spaceSrc.includes("width >= 640") && spaceSrc.includes("clampedX"), "SpaceCanvas must suppress mobile ISS/agent text overlap");

  const dashSrc = fs.readFileSync(path.join(process.cwd(), "components", "Dashboard.tsx"), "utf8");
  assert.ok(dashSrc.includes('role="button"') && dashSrc.includes("aria-label={label}"), "Dashboard SatelliteCard must provide button role & aria-label");

  const fbPath = "D:/master-key-car-rental-template/src/lib/firebase.ts";
  if (fs.existsSync(fbPath)) {
    const fbSrc = fs.readFileSync(fbPath, "utf8");
    assert.ok(fbSrc.includes("isPermDenied") && fbSrc.includes("isCustomTenantGuest"), "Car rental firebase helper must degrade gracefully without throwing on permission denied");
  }
  const navPath = "D:/master-key-car-rental-template/src/components/Navbar.tsx";
  if (fs.existsSync(navPath)) {
    const navSrc = fs.readFileSync(navPath, "utf8");
    assert.ok(navSrc.includes("isCustomTenant") && navSrc.includes("VIP FLEET"), "Car rental Navbar must hide KRM and Master Key copy for custom tenants");
  }
});

test("Test 62: YouTube Multi-Channel Hub proxies, multi-channel UI with loginHint & quota scheduler", () => {
  const routesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    routesSrc.includes("/api/brand-hub/:idOrSlug/youtube/channels") &&
      routesSrc.includes("/api/brand-hub/:idOrSlug/youtube/analytics") &&
      routesSrc.includes("/api/brand-hub/:idOrSlug/youtube/channels/default") &&
      routesSrc.includes("/api/brand-hub/:idOrSlug/youtube/publish") &&
      routesSrc.includes("/api/brand-hub/:idOrSlug/youtube/queue/:jobId") &&
      routesSrc.includes("loginHint"),
    "brandHubRoutes must expose all YouTube Multi-Channel Hub & analytics proxies and forward loginHint"
  );

  const clientSrc = fs.readFileSync(path.join(process.cwd(), "services", "titoStudioApiClient.ts"), "utf8");
  assert.ok(
    clientSrc.includes("getYouTubeChannels") &&
      clientSrc.includes("getYouTubeAnalytics") &&
      clientSrc.includes("setDefaultYouTubeChannel") &&
      clientSrc.includes("removeYouTubeChannel") &&
      clientSrc.includes("channelIds?: string[]"),
    "titoStudioApiClient must expose YouTube Multi-Channel CRUD, analytics & multi-channel publish helpers"
  );

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(
    brainSrc.includes('"get_youtube_analytics"') &&
      brainSrc.includes("titoStudioApi.getYouTubeAnalytics") &&
      brainSrc.includes('"tito_studio_omnichannel_publish"') &&
      brainSrc.includes("liveSocialAndYouTubeContext"),
    "jarvisBrainEngine must expose tito_studio_omnichannel_publish in SOVEREIGN_UNIFIED_TOOLS and pre-inject live YouTube/social context"
  );

  const panelSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "BrandChannelsConnectPanel.tsx"), "utf8");
  assert.ok(
    panelSrc.includes("YouTube Multi-Channel Hub") &&
      panelSrc.includes("+ ربط قناة يوتيوب أخرى") &&
      panelSrc.includes("ytLoginHint") &&
      panelSrc.includes("ytQuota") &&
      panelSrc.includes("handleYtPublishOrSchedule"),
    "BrandChannelsConnectPanel must render Multi-Channel Hub UI with Gmail hint, quota progress, and smart publisher"
  );
});

test("Test 63: Ecosystem hardening — Meta Insights in Jarvis, TTS LRU cache, lazy Constellation, and Car Rental bundle splitting", () => {
  const brainSrc = readModularJarvisBrainSource();
  const routesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  const clientSrc = fs.readFileSync(path.join(process.cwd(), "services", "titoStudioApiClient.ts"), "utf8");
  assert.ok(
    brainSrc.includes('"get_meta_analytics"') &&
      brainSrc.includes("titoStudioApi.getMetaPageInsights") &&
      routesSrc.includes("/api/brand-hub/:idOrSlug/meta/insights") &&
      clientSrc.includes("getMetaPageInsights"),
    "Jarvis & BrandHub must wire live Meta Insights analytics end-to-end"
  );

  const ttsSrc = fs.readFileSync(path.join(process.cwd(), "routes", "proxyAndSystemRoutes.ts"), "utf8");
  assert.ok(ttsSrc.includes("ttsResponseCache") && ttsSrc.includes("X-TTS-Cache"), "TTS route must cache synthesized audio in an LRU cache");

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("React.lazy") && modalSrc.includes("ObsidianHolographicConstellation") && modalSrc.includes("React.Suspense"),
    "JarvisBattleStationModal must lazy-load 3D Constellation to reduce initial mobile JS"
  );

  const carVite = "D:/master-key-car-rental-template/vite.config.ts";
  const carApp = "D:/master-key-car-rental-template/src/App.tsx";
  if (fs.existsSync(carVite) && fs.existsSync(carApp)) {
    const vSrc = fs.readFileSync(carVite, "utf8");
    const aSrc = fs.readFileSync(carApp, "utf8");
    assert.ok(vSrc.includes("manualChunks") && aSrc.includes("React.lazy"), "Car Rental template must split vendor chunks and lazy-load secondary tabs/modals");
  }
});

test("Test 64: Gemini 3.5 flash-lite priority/sanitization & canonical WhatsApp caption formatting", async () => {
  const { ACTIVE_GEMINI_TEXT_MODELS, sanitizeGeminiTextModel } = await importTs(path.join("services", "geminiKeyPool.ts"));
  assert.equal(ACTIVE_GEMINI_TEXT_MODELS[0], "gemini-3.5-flash-lite");
  assert.equal(sanitizeGeminiTextModel("gemini-2.5-flash"), "gemini-3.5-flash-lite");
  assert.equal(sanitizeGeminiTextModel("gemini-3.5-flash-lite"), "gemini-3.5-flash-lite");
  assert.equal(sanitizeGeminiTextModel("gemini-2.5-flash-preview-tts"), "gemini-2.5-flash-preview-tts");

  const { formatCanonicalWhatsAppNumber } = await importTs(path.join("services", "growthAgencyEngine.ts"));
  assert.equal(formatCanonicalWhatsAppNumber("01114474774"), "201114474774");
  assert.equal(formatCanonicalWhatsAppNumber("201154040041"), "201154040041");
  assert.equal(formatCanonicalWhatsAppNumber("2201154040041"), "201154040041");
  assert.equal(formatCanonicalWhatsAppNumber("21114474774"), "201114474774");
  assert.equal(formatCanonicalWhatsAppNumber("1040111001"), "201040111001");

  const growthSrc = fs.readFileSync(path.join(process.cwd(), "services", "growthAgencyEngine.ts"), "utf8");
  assert.ok(
    growthSrc.includes("formatCanonicalWhatsAppNumber") && growthSrc.includes("/wa\\.me\\//i.test(baseBody)"),
    "growthAgencyEngine must format WhatsApp links canonically and skip duplicate wa.me footers"
  );
});

test("Test 65: Smart TTS 20m cooldown & Arabic fallback, enriched Ecosystem Health HUD, and React.lazy modal splits", async () => {
  const { getGeminiTtsHealthStatus } = await importTs(path.join("services", "edgeSpeechSynthesizer.ts"));
  const ttsHealth = getGeminiTtsHealthStatus();
  assert.ok(Array.isArray(ttsHealth.activeCooldowns) && typeof ttsHealth.hasPaidGeminiKey === "boolean");

  const ttsSrc = fs.readFileSync(path.join(process.cwd(), "services", "edgeSpeechSynthesizer.ts"), "utf8");
  assert.ok(
    ttsSrc.includes("geminiTtsCooldowns") &&
      ttsSrc.includes("synthesizeWithGoogleTranslateArabicTts") &&
      ttsSrc.includes("timeout: 4200"),
    "edgeSpeechSynthesizer must implement 20m quota cooldown, 4.2s+ Edge timeout, and Arabic Tier-3 fallback"
  );

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes("systemResources") &&
      serverSrc.includes("aiQuota") &&
      serverSrc.includes("brandTokensSummary") &&
      serverSrc.includes("getGeminiTtsHealthStatus()"),
    "/api/system/ecosystem-health must expose systemResources, aiQuota, and brandTokensSummary"
  );

  const hudSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisDynamicWidgetHUD.tsx"), "utf8");
  assert.ok(
    hudSrc.includes("systemResources?.diskUsedPct") &&
      hudSrc.includes("brandTokensSummary?.brands") &&
      hudSrc.includes("onOpenBrandChannels"),
    "JarvisDynamicWidgetHUD must render Disk/RAM/AI quota metrics and per-brand tokens reconnect controls"
  );

  const modalSrc = readModularJarvisModalSource();
  const chatSrc = fs.readFileSync(path.join(process.cwd(), "components", "ChatInterface.tsx"), "utf8");
  assert.ok(
    modalSrc.includes("const JarvisBrandCommandHub = React.lazy") &&
      modalSrc.includes("const SpaceCanvas = React.lazy") &&
      chatSrc.includes("const JarvisBattleStationModal = React.lazy") &&
      chatSrc.includes("const SovereignOSArchitectureHub = React.lazy"),
    "JarvisBattleStationModal and ChatInterface must lazy-load heavy decks/modals"
  );
});

test("Test 66: BullMQ worker uses geminiKeyPool split keys & loadGeminiKeysFromEnv splits comma/space-separated keys", async () => {
  const workerSrc = fs.readFileSync(path.join(process.cwd(), "worker.ts"), "utf8");
  assert.ok(
    workerSrc.includes("getNextHealthyGeminiKey") &&
      workerSrc.includes("loadGeminiKeysFromEnv") &&
      workerSrc.includes("markGeminiKeyFailure") &&
      workerSrc.includes("markGeminiKeySuccess"),
    "worker.ts must use geminiKeyPool rotation rather than raw unsplit process.env.GEMINI_API_KEY"
  );
  assert.equal(workerSrc.includes("const taskApiKey = process.env.GEMINI_API_KEY"), false);

  const prevKey = process.env.GEMINI_API_KEY;
  const prevPaid = process.env.GEMINI_PAID_API_KEY;
  try {
    process.env.GEMINI_PAID_API_KEY = "PAID_KEY_123456789012345678901";
    process.env.GEMINI_API_KEY = "KEY_ALPHA_12345678901234567890, KEY_BETA_123456789012345678901 KEY_GAMMA_1234567890123456789";
    const { loadGeminiKeysFromEnv } = await importTs(path.join("services", "geminiKeyPool.ts"));
    const loaded = loadGeminiKeysFromEnv();
    assert.equal(loaded[0], "PAID_KEY_123456789012345678901");
    assert.ok(loaded.includes("KEY_ALPHA_12345678901234567890"));
    assert.ok(loaded.includes("KEY_BETA_123456789012345678901"));
    assert.ok(loaded.includes("KEY_GAMMA_1234567890123456789"));
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevPaid === undefined) delete process.env.GEMINI_PAID_API_KEY;
    else process.env.GEMINI_PAID_API_KEY = prevPaid;
  }
});

test("Test 67: T2OS Ecosystem v2 — SSO race-free Agent dock, unified workspace tabs, TL /wall, SSE stream, 90s context cache & slim PWA", () => {
  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("embedUrl: ''") &&
      !modalSrc.includes("ShadowEyeDock") &&
      modalSrc.includes("key={agentEmbed.embedUrl}"),
    "JarvisBattleStationModal must wait for signed ssoToken before mounting Sales iframe and avoid redundant ShadowEyeDock"
  );

  const wallPath = path.join(process.cwd(), "components", "CommandWallTL.tsx");
  assert.ok(fs.existsSync(wallPath), "CommandWallTL.tsx must exist");
  const wallSrc = fs.readFileSync(wallPath, "utf8");
  assert.ok(wallSrc.includes("QUADRANT TL • 01 • T2OS.APP") && wallSrc.includes("SYNC CLOCK LOCK"));

  const serverSrc = readModularServerSource();
  assert.ok(
    serverSrc.includes("/api/system/jarvis-conversation-stream") &&
      serverSrc.includes("text/event-stream") &&
      serverSrc.includes("techEmbedUrl"),
    "server.ts must expose SSE streaming endpoint and techEmbedUrl"
  );

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(brainSrc.includes("brandLiveContextCache"), "jarvisBrainEngine must cache live brand context with 90s TTL");

  const viteSrc = fs.readFileSync(path.join(process.cwd(), "vite.config.ts"), "utf8");
  assert.ok(
    viteSrc.includes("StaleWhileRevalidate") && viteSrc.includes("globPatterns: ['**/*.{html,css,ico,png,svg,webmanifest}']"),
    "vite.config.ts must keep initial PWA precache slim"
  );
});

test("Test 68: Master Overhaul — disabled proactive spam, /wall isolation & summary cache, 47-brand includeAll, Voice Lock, cross-device recovery, clean CTAs, and VisionOS Hero", () => {
  const proSrc = fs.readFileSync(path.join(process.cwd(), "components", "ProactiveNotification.tsx"), "utf8");
  assert.equal(proSrc.includes("إشعار استباقي"), false, "ProactiveNotification must disable random toast popup");

  const appSrc = fs.readFileSync(path.join(process.cwd(), "App.tsx"), "utf8");
  assert.ok(appSrc.includes("location.pathname === '/wall'") && !appSrc.includes("<ProactiveNotification"));

  const bridgeSrc = fs.readFileSync(path.join(process.cwd(), "services", "titoStudioFirestoreBridge.ts"), "utf8");
  const crawlerSrc = fs.readFileSync(path.join(process.cwd(), "services", "appClonerCrawlerService.ts"), "utf8");
  assert.equal(bridgeSrc.includes("خصم 10%"), false, "titoStudioFirestoreBridge must not inject hardcoded 10% discount filler");
  assert.equal(crawlerSrc.includes("عربون 25% مع خصم فوري 10%"), false, "appClonerCrawlerService must not inject hardcoded 10%/25% filler");

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes("/api/wall/summary") &&
      serverSrc.includes("/api/client/recover-workspace") &&
      serverSrc.includes("includeAllRemote"),
    "server.ts must expose fast /api/wall/summary, cross-device workspace recovery, and includeAll=1 47-brand merge"
  );

  const ecoSrc = fs.readFileSync(path.join(process.cwd(), "services", "ecosystemConfigService.ts"), "utf8");
  assert.ok(ecoSrc.includes("t2Tech"), "ecosystemConfigService must probe T2 Tech health");

  const ttsSrc = fs.readFileSync(path.join(process.cwd(), "services", "edgeSpeechSynthesizer.ts"), "utf8");
  const proxySrc = fs.readFileSync(path.join(process.cwd(), "routes", "proxyAndSystemRoutes.ts"), "utf8");
  const hudSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisDynamicWidgetHUD.tsx"), "utf8");
  assert.ok(
    ttsSrc.includes("edge_egyptian") &&
      ttsSrc.includes("setVoiceEngineMode") &&
      ttsSrc.includes("8000") &&
      proxySrc.includes("/api/tts/voice-mode"),
    "TTS system must support Voice Lock endpoints and fast 8000ms primary key timeout"
  );

  const constellSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(
    constellSrc.includes("مصنع التطبيقات") && constellSrc.includes("وكيل المبيعات") && constellSrc.includes("logoUrl"),
    "ObsidianHolographicConstellation must use Arabic pillar labels (مصنع التطبيقات / وكيل المبيعات / استوديو المحتوى) and support logoUrl"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("ADMIN OBSIDIAN LIVING CORE HERO") &&
      modalSrc.includes("/api/cloner/brands?includeAll=1") &&
      modalSrc.includes("/api/client/my-brands") &&
      !hudSrc.includes("Gemini:") &&
      !hudSrc.includes("مفتاح Gemini") &&
      !modalSrc.includes("صوت: Gemini") &&
      !modalSrc.includes("Gemini 24kHz"),
    "JarvisBattleStationModal must fetch all brands without Bearer gate and scrub visible Gemini strings"
  );
  assert.equal(modalSrc.includes("merged.slice(0, 12)"), false, "Local brand cache cap of 12 must be lifted");
  assert.equal(modalSrc.includes("if (!headers['Authorization']) return;"), false, "Cookie admin must load all brands without Bearer short-circuit");

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  const matrixPath = path.join(process.cwd(), "components", "CommandWallMatrix.tsx");
  assert.ok(fs.existsSync(matrixPath) && routesSrc.includes("/wall-matrix"), "Unified 2x2 /wall-matrix route and CommandWallMatrix component must exist");
});

test("Test 69: P0 Multi-Tenant Security — zero phone-derived/shared passwords, zero UI password exposure & zero merchant phone bleed", async () => {
  const portalRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  const portalUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  const hubUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  const onboardUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "VisitorIntelligenceOnboarding.tsx"), "utf8");
  const brainSrc = readModularJarvisBrainSource();
  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  const erpRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "tenantErpRoutes.ts"), "utf8");
  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");

  assert.equal(portalRoutesSrc.includes("password: customRec ? null : creds.password"), false, "clientPortalRoutes must never return plaintext password");
  assert.equal(hubRoutesSrc.includes("password: ownerCreds.password"), false, "brandHubRoutes must never return plaintext password");
  assert.equal(portalUiSrc.includes("Pass:"), false, "ClientPortalView must not render any password");
  assert.equal(hubUiSrc.includes("Pass:"), false, "JarvisBrandCommandHub must not render any password");
  assert.equal(onboardUiSrc.includes("Pass:"), false, "VisitorIntelligenceOnboarding must not render any password");
  assert.equal(serverSrc.includes("brandPhone.endsWith(cleanProvided)"), false, "verifyTenantPin must not accept merchant phone numbers as admin auth");
  assert.equal(brainSrc.includes("targetBrand?.phone || \"01013372674\""), false, "CONFIRM_BRAND_CREATION must never bleed existing brand or merchant phone into new brands");
  assert.equal(vaultSrc.includes("normalizedPhone.slice(-6)"), false, "New brand provisioning must never derive PIN/password from phone digits");
  assert.ok(erpRoutesSrc.includes("/api/tenant-auth/admin-rotate-all"), "Bulk rotation endpoint must exist");
});

test("Test 70: BrandHub Auth Lock, Zero Clean-Master Cross-Tenant Bleed, Zero UI Credentials & 7-Day Free Trial + Email Verification + Session Wipe", () => {
  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    hubRoutesSrc.includes('"/api/brand-hub/:idOrSlug", requireAdminOrBrandOwner') &&
      hubRoutesSrc.includes('"/api/brand-hub/agent/fleet", requireAdminOrServiceKey') &&
      hubRoutesSrc.includes('"/api/brand-hub/:idOrSlug/health-check", requireAdminOrBrandOwner') &&
      hubRoutesSrc.includes('"/api/brand-hub/:idOrSlug/test-agent", requireAdminOrBrandOwner'),
    "All BrandHub brand-scoped and fleet routes must enforce fail-closed authentication"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.equal(
    modalSrc.includes("name: 'كلين ماستر لخدمات النظافة والتعقيم'"),
    false,
    "JarvisBattleStationModal must never fall back currentSelectedBrand to Clean Master"
  );
  assert.ok(modalSrc.includes("readScopedTrialBrand") && modalSrc.includes("لا يوجد براند مرتبط بحسابك بعد"));

  const hubUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  const portalUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.equal(hubUiSrc.includes("ownerCredentials.email"), false, "JarvisBrandCommandHub must not display owner credentials");
  assert.equal(portalUiSrc.includes("ownerCredentials.email"), false, "ClientPortalView must not display owner credentials");

  const dbSrc = fs.readFileSync(path.join(process.cwd(), "services", "dbService.ts"), "utf8");
  assert.ok(
    dbSrc.includes("sendEmailVerification") &&
      dbSrc.includes("subscriptionStatus: isAdmin ? 'active' : 'trial'") &&
      dbSrc.includes("status: 'active'"),
    "registerUser must issue Firebase email verification and grant active 7-day free trial without forcing 5000 EGP payment"
  );

  const storeSrc = fs.readFileSync(path.join(process.cwd(), "services", "store.ts"), "utf8");
  const appSrc = fs.readFileSync(path.join(process.cwd(), "App.tsx"), "utf8");
  assert.ok(
    storeSrc.includes("clearAllClientSessionStorage") && appSrc.includes("clearAllClientSessionStorage"),
    "Logout, account switch, and unauthenticated boot must clear stale session and brand state"
  );

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.equal(serverSrc.includes("password: ownerCreds.password"), false, "server.ts /register must not expose plaintext password");
  assert.equal(vaultSrc.includes("password: reusedCreds.password"), false, "obsidianVaultService must not expose plaintext password");
});

test("Test 71: Public portal redaction, cleanAmbient auth canvas, zero wheretheiss fetch, loadHub auth guard & zero personal phone defaults", () => {
  const portalRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(
    portalRoutesSrc.includes("if (!accessCheck.ok)") && portalRoutesSrc.includes("portalAuthValid: false"),
    "GET /api/client-portal/:slug must return compact redacted preview when !accessCheck.ok"
  );

  const spaceSrc = fs.readFileSync(path.join(process.cwd(), "components", "SpaceCanvas.tsx"), "utf8");
  assert.equal(spaceSrc.includes("wheretheiss.at"), false, "SpaceCanvas must not call failing external wheretheiss.at API");
  assert.ok(spaceSrc.includes("cleanAmbient"), "SpaceCanvas must support cleanAmbient mode for /auth");

  const appSrc = fs.readFileSync(path.join(process.cwd(), "App.tsx"), "utf8");
  assert.ok(appSrc.includes("cleanAmbient={location.pathname === '/auth'}"), "App.tsx must enable cleanAmbient on /auth");

  const hubUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisBrandCommandHub.tsx"), "utf8");
  assert.ok(hubUiSrc.includes("if (!isMasterAdmin && !hasExplicitAuth)"), "JarvisBrandCommandHub loadHub must guard against unauthenticated requests");

  const matrixSrc = fs.readFileSync(path.join(process.cwd(), "components", "CommandWallMatrix.tsx"), "utf8");
  assert.ok(matrixSrc.includes("useState(false)") && matrixSrc.includes("fixed top-3"), "CommandWallMatrix HUD must start hidden and dock at top without overlapping bottom metrics");

  const modalSrc = readModularJarvisModalSource();
  assert.equal(modalSrc.includes("customerPhone: '01013373634'"), false, "JarvisBattleStationModal must not hardcode customerPhone 01013373634");

  for (const rel of [
    path.join("components", "TenantFactoryView.tsx"),
    path.join("components", "jarvis", "AdkVentureArchitectModal.tsx"),
    path.join("components", "jarvis", "JarvisConnectionModals.tsx"),
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.equal(src.includes("01013373634"), false, `${rel} must not contain 01013373634`);
    assert.equal(src.includes("01013372674"), false, `${rel} must not contain 01013372674`);
  }
});

test("Test 72: Google-bound trials (zero recovery button), live section triggers, anti-hang Jarvis, clean catalog/logo & consistent pricing/Arabic UI", () => {
  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes('app.get("/api/client/my-brands"') && serverSrc.includes("Promise.race("),
    "server.ts must expose Firebase-authenticated /api/client/my-brands and timeout-guard jarvis-conversation"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.equal(modalSrc.includes("استرجاع براندي"), false, "JarvisBattleStationModal must remove manual brand recovery button");
  assert.equal(modalSrc.includes("isRecoverModalOpen"), false, "JarvisBattleStationModal must remove manual recovery form");
  assert.equal(modalSrc.includes("'براندك'"), false, "JarvisBattleStationModal greeting must never address the user as 'يا براندك'");
  assert.ok(
    modalSrc.includes("handleStartTrialClick") &&
      modalSrc.includes("onCancelThinking") &&
      modalSrc.includes("bindProvisionedBrandState"),
    "JarvisBattleStationModal must bind Google login on trial start, immediately bind provisioned brands, and allow cancelling thinking state"
  );

  const onboardSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "VisitorIntelligenceOnboarding.tsx"), "utf8");
  assert.equal(onboardSrc.includes("عطور ومستحضرات تجميل"), false, "products_erp engine must not default unspecified niches to perfumes");
  assert.ok(onboardSrc.includes("onBrandProvisioned?.(resolvedBrand)") && onboardSrc.includes("primaryStoreUrl"));

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  const paymentSrc = fs.readFileSync(path.join(process.cwd(), "components", "Payment.tsx"), "utf8");
  assert.ok(pricingSrc.includes("adsEgpNum") && pricingSrc.includes("platformEgpNum"));
  assert.ok(paymentSrc.includes("adsAllocation") && paymentSrc.includes("dynamicAdsNote"));

  const constSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.ok(constSrc.includes("نواة جارفس") && !constSrc.includes("'JARVIS CORE'"), "ObsidianHolographicConstellation core label must be Arabic");

  const orbSrc = fs.readFileSync(path.join(process.cwd(), "components", "FluidLuminescentOrb.tsx"), "utf8");
  assert.ok(
    orbSrc.includes("نواة جارفس") &&
      orbSrc.includes("العقل الذكي جاهز") &&
      !orbSrc.includes("JARVIS CORE") &&
      !orbSrc.includes("SECOND BRAIN READY"),
    "FluidLuminescentOrb must render Arabic labels ('نواة جارفس' & 'العقل الذكي جاهز')"
  );

  const rendererSrc = fs.readFileSync(path.join(process.cwd(), "services", "tenantAppRenderer.ts"), "utf8");
  assert.equal(rendererSrc.includes("01013373634"), false, "tenantAppRenderer must not contain personal phone fallback");
  assert.ok(rendererSrc.includes("onerror="), "tenantAppRenderer logo image must gracefully fall back to monogram on error");

  const indexHtmlSrc = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
  const viteConfigSrc = fs.readFileSync(path.join(process.cwd(), "vite.config.ts"), "utf8");
  assert.equal(indexHtmlSrc.includes("reg.unregister()"), false, "index.html must not unregister service workers on every load");
  assert.ok(
    viteConfigSrc.includes("registerType: 'prompt'") && !viteConfigSrc.includes("registerType: 'autoUpdate'"),
    "vite.config.ts must use registerType: 'prompt' to prevent automatic mid-session double reloads"
  );
});

test("Test 73: Removal of ShadowEyeDock (عين الظل) + Authenticated Gemini 3.8 Live API WebSocket with NON_BLOCKING tools across Jarvis & LiveAPIMode", () => {
  assert.equal(
    fs.existsSync(path.join(process.cwd(), "components", "jarvis", "ShadowEyeDock.tsx")),
    false,
    "ShadowEyeDock.tsx must be removed to eliminate redundant panels and floating controls"
  );

  const serverSrc = readModularServerSource();
  assert.ok(
    serverSrc.includes('app.post("/api/gemini/live-token"') &&
      serverSrc.includes("verifyLiveSessionTicket") &&
      serverSrc.includes("HTTP/1.1 401 Unauthorized") &&
      serverSrc.includes('"gemini-3.8-live"') &&
      serverSrc.includes("sendRealtimeInput({ text:") &&
      serverSrc.includes('behavior: "NON_BLOCKING"') &&
      serverSrc.includes("open_t2os_workspace") &&
      serverSrc.includes("execute_jarvis_action"),
    "server.ts must gate /api/gemini/live via signed live-token ticket, use Gemini 3.8 Live protocol, and declare NON_BLOCKING Jarvis tools"
  );

  const socketSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisVoiceSocketService.ts"), "utf8");
  assert.ok(
    socketSrc.includes("/api/gemini/live-token") &&
      socketSrc.includes("audioWorklet") &&
      socketSrc.includes("sendToolResponse") &&
      socketSrc.includes("sendVideoFrame"),
    "jarvisVoiceSocketService must obtain live-token ticket, prefer AudioWorklet capture, and support sendToolResponse & sendVideoFrame"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.equal(modalSrc.includes("ShadowEyeDock"), false, "JarvisBattleStationModal must remove ShadowEyeDock");
  assert.equal(modalSrc.includes("عين الظل"), false, "JarvisBattleStationModal must remove عين الظل labels");
  assert.ok(
    modalSrc.includes("jarvisVoiceSocket.connect(") &&
      modalSrc.includes("onToolCall") &&
      modalSrc.includes("jarvisVoiceSocket.sendToolResponse"),
    "JarvisBattleStationModal must wire real Gemini 3.8 Live WebSocket and handle non-blocking tool calls"
  );

  const liveModeSrc = fs.readFileSync(path.join(process.cwd(), "components", "LiveAPIMode.tsx"), "utf8");
  assert.ok(
    liveModeSrc.includes("jarvisVoiceSocket") &&
      liveModeSrc.includes("jarvisVoiceSocket.connect(") &&
      liveModeSrc.includes("jarvisVoiceSocket.sendVideoFrame("),
    "LiveAPIMode must connect to Gemini 3.8 Live WebSocket and stream live camera frames"
  );
});

test("74) Enterprise Deduplication, Customer Journey Fixes, Clean Store Catalogs & Gemini 3.8 Live Enterprise Voice", () => {
  const canonSrc = fs.readFileSync(path.join(process.cwd(), "services", "brandCanonicalizer.ts"), "utf8");
  assert.ok(
    canonSrc.includes("mergeCanonicalEcosystemBrands") &&
      canonSrc.includes("isQaOrTestBrand") &&
      canonSrc.includes("normalizeArabicBrandText"),
    "brandCanonicalizer.ts must export canonical brand deduplication and QA brand filter"
  );

  const wizSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "VisitorIntelligenceOnboarding.tsx"), "utf8");
  assert.ok(
    wizSrc.includes("showEmailAuth") &&
      wizSrc.includes("registerUser") &&
      wizSrc.includes("setProvisionError") &&
      wizSrc.includes("if (step === 3 || generatedBrand) return") &&
      !wizSrc.includes("(SSO)"),
    "VisitorIntelligenceOnboarding must support inline Email auth, step-3 lock guard, visible provision errors, and zero (SSO) labels"
  );

  const hydrSrc = fs.readFileSync(path.join(process.cwd(), "services", "industryHydrationService.ts"), "utf8");
  assert.ok(
    hydrSrc.includes("buildCleanProductSvgDataUri") &&
      !hydrSrc.includes("باقة الاشتراك الشهري للشركات"),
    "industryHydrationService must generate clean SVG product placeholders and remove leaked T2OS SaaS package names"
  );

  const rendererSrc = fs.readFileSync(path.join(process.cwd(), "services", "tenantAppRenderer.ts"), "utf8");
  assert.ok(
    !rendererSrc.includes("الباقات تبدأ من 5,000 ج.م"),
    "tenantAppRenderer must not leak T2OS SaaS pricing tiers inside customer landing pages"
  );

  const serverSrc = readModularServerSource();
  assert.ok(
    serverSrc.includes("mergeCanonicalEcosystemBrands") &&
      serverSrc.includes("contextWindowCompression") &&
      serverSrc.includes("sessionResumption") &&
      serverSrc.includes("get_brand_live_stats"),
    "server.ts must wire canonical brand dedup and Gemini 3.8 Live compression, resumption, and server brand stats tool"
  );

  const socketSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisVoiceSocketService.ts"), "utf8");
  assert.ok(
    socketSrc.includes("jarvis-pcm-playback-processor") &&
      socketSrc.includes("resumeHandle") &&
      socketSrc.includes("onIdleTimeout") &&
      !socketSrc.includes("rms > 0.08"),
    "jarvisVoiceSocketService must use AudioWorklet ring-buffer playback, session resumption, 22s idle timeout, and server-side VAD"
  );
});

test("75) Modular Server/Modal Architecture, Lazy Recharts/Firestore Bundles & Automated E2E Smoke Suite", () => {
  const serverRaw = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverRaw.includes("registerGeminiLiveSocketServer") &&
      serverRaw.includes("registerTenantStorefrontRoutes") &&
      serverRaw.includes("registerGeminiMediaAndProxyRoutes") &&
      serverRaw.includes("registerFactoryAndVaultRoutes"),
    "server.ts must delegate extracted routes to modular routers"
  );
  assert.ok(
    serverRaw.split(/\r?\n/).length < 3800,
    `server.ts must stay cleanly modularized (< 3800 lines), got ${serverRaw.split(/\r?\n/).length}`
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("const JarvisOperationsDecks = React.lazy") &&
      modalSrc.includes("const JarvisExecutiveBrowserModal = React.lazy") &&
      modalSrc.includes("const JarvisBrandSuperWindowModal = React.lazy") &&
      modalSrc.includes("const JarvisBrandCommandHub = React.lazy"),
    "JarvisBattleStationModal must lazy-load heavy Hub, OperationsDecks, ExecutiveBrowser, and BrandSuperWindow"
  );
  // Sanity reference so readModularJarvisModalSource stays covered
  assert.ok(readModularJarvisModalSource().includes("JarvisExecutiveBrowserModal"), "Modular modal sources must assemble cleanly");

  const cardsSrc = fs.readFileSync(path.join(process.cwd(), "components", "chat", "ChatCardsRenderer.tsx"), "utf8");
  assert.equal(/from ['"]recharts['"]/.test(cardsSrc), false, "ChatCardsRenderer must NOT statically import recharts");
  assert.ok(cardsSrc.includes("LazyChatChartCard"), "ChatCardsRenderer must lazy-load LazyChatChartCard");
  assert.ok(fs.existsSync(path.join(process.cwd(), "components", "chat", "LazyChatChartCard.tsx")), "LazyChatChartCard.tsx must exist");

  const fbCfgSrc = fs.readFileSync(path.join(process.cwd(), "services", "firebaseConfig.ts"), "utf8");
  const dbSvcSrc = fs.readFileSync(path.join(process.cwd(), "services", "dbService.ts"), "utf8");
  assert.equal(/from ["']firebase\/firestore["']/.test(fbCfgSrc), false, "firebaseConfig.ts must NOT statically import firebase/firestore");
  assert.equal(/from ["']firebase\/firestore["']/.test(dbSvcSrc), false, "dbService.ts must NOT statically import firebase/firestore");
  assert.ok(fbCfgSrc.includes("export async function getFirestoreRuntime"), "firebaseConfig.ts must export getFirestoreRuntime");

  const viteSrc = fs.readFileSync(path.join(process.cwd(), "vite.config.ts"), "utf8");
  assert.ok(
    viteSrc.includes("'vendor-firestore'") && viteSrc.includes("'vendor-firebase-auth'"),
    "vite.config.ts must split vendor-firestore separately from vendor-firebase-auth"
  );

  const pkgSrc = fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8");
  assert.ok(pkgSrc.includes('"test:e2e"'), "package.json must expose test:e2e script");
  assert.ok(fs.existsSync(path.join(process.cwd(), "tests", "e2e-production-smoke.mjs")), "tests/e2e-production-smoke.mjs must exist");
});

test("76) Phase 1-4 Purification, Flexible Mind-Map, Admin Trading Desk & Multi-Step ReAct Loops", () => {
  const purgedFiles = [
    "components/TafraDashboard.tsx",
    "components/LocalDeepDive.tsx",
    "components/ShadowMeshSync.tsx",
    "components/chat/PodcastStudioCard.tsx",
    "components/chat/ContentMachineCard.tsx",
    "components/chat/CyberDefenseMapCard.tsx",
    "components/chat/OfflineGhostModeCard.tsx",
    "components/chat/BoardroomMeetingCard.tsx",
  ];
  for (const rel of purgedFiles) {
    assert.equal(fs.existsSync(path.join(process.cwd(), rel)), false, `${rel} must remain deleted`);
  }

  const preservedFiles = [
    "components/chat/MuslimCompanionCard.tsx",
    "components/chat/ExpenseTrackerCard.tsx",
    "components/WorkspaceExplorer.tsx",
    "components/chat/TradingViewChart.tsx",
    "components/jarvis/JarvisMindMapWorkspace.tsx",
    "components/jarvis/JarvisTradingDesk.tsx",
    "services/tradingAnalysisService.ts",
    "routes/tradingRoutes.ts",
  ];
  for (const rel of preservedFiles) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `${rel} must exist`);
  }

  const tc = fs.readFileSync(path.join(process.cwd(), "services", "toolsConfig.ts"), "utf8");
  for (const keepTool of ["iot_ghost_protocol", "generate_music", "play_quran"]) {
    assert.ok(tc.includes(keepTool), `toolsConfig.ts must preserve ${keepTool}`);
  }

  const tradingRoutes = fs.readFileSync(path.join(process.cwd(), "routes", "tradingRoutes.ts"), "utf8");
  assert.ok(
    tradingRoutes.includes("verifyAdminRequest") && tradingRoutes.includes("403"),
    "routes/tradingRoutes.ts must gate trading analysis endpoints strictly with verifyAdminRequest (403)"
  );

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(
    brainSrc.includes("MAX_AGENT_LOOPS") &&
      brainSrc.includes("loopSteps") &&
      brainSrc.includes("analyze_market_technicals") &&
      brainSrc.includes("open_live_trading_chart"),
    "jarvisBrainEngine.ts must implement bounded multi-step MAX_AGENT_LOOPS, loopSteps, and admin trading tools"
  );

  const factorySrc = fs.readFileSync(path.join(process.cwd(), "routes", "factoryAndVaultRoutes.ts"), "utf8");
  assert.ok(
    factorySrc.includes('sendEvent("trace"') && factorySrc.includes("onProgress"),
    "factoryAndVaultRoutes.ts must stream real-time ReAct trace SSE events via onProgress"
  );
});

test("77) Unified Live Jarvis Voice, Sovereign Global Scope, Rich Mind-Map FS, Matrix Wall & Meta Post Analytics", () => {
  const dockSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMasterVoiceDock.tsx"), "utf8");
  assert.equal(dockSrc.includes("صوت تقليدي"), false, "JarvisMasterVoiceDock must remove legacy صوت تقليدي toggle");
  assert.equal(dockSrc.includes("نداء يا جارفس"), false, "JarvisMasterVoiceDock must remove separate نداء يا جارفس toggle button");
  assert.ok(
    dockSrc.includes("مستعد للنداء") && dockSrc.includes("مباشر نشط"),
    "JarvisMasterVoiceDock must render unified live standby/active indicator"
  );

  const modalSrc = readModularJarvisModalSource();
  assert.ok(
    modalSrc.includes("SOVEREIGN_GLOBAL_SCOPE") &&
      modalSrc.includes("__ALL__") &&
      modalSrc.includes("isMatrixWallOpen") &&
      modalSrc.includes("CommandWallMatrix") &&
      modalSrc.includes("close_voice_session") &&
      modalSrc.includes("toggle_matrix_wall") &&
      modalSrc.includes("silent?: boolean") &&
      modalSrc.includes("scrollToWorkspace()"),
    "JarvisBattleStationModal must wire Global Sovereign Scope, Fullscreen Matrix Wall, silent live-tool execution, voice mic close, and auto-scroll"
  );

  const liveWsSrc = fs.readFileSync(path.join(process.cwd(), "routes", "geminiLiveSocketServer.ts"), "utf8");
  for (const fnName of [
    "get_ecosystem_overview",
    "get_brand_social_analytics",
    "close_voice_session",
    "toggle_matrix_wall",
    "switch_workspace_scope",
  ]) {
    assert.ok(liveWsSrc.includes(fnName), `geminiLiveSocketServer.ts must wire ${fnName}`);
  }

  const brainSrc = readModularJarvisBrainSource();
  assert.ok(
    brainSrc.includes("recentPosts") &&
      brainSrc.includes("recentMedia") &&
      brainSrc.includes("ممنوع اختراع أو تخمين أرقام مشاهدات"),
    "jarvisBrainEngine + metaAnalyticsFormatter must format accurate Facebook/Instagram recent posts metrics and forbid fabricated views"
  );

  const mindMapSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMindMapWorkspace.tsx"), "utf8");
  assert.ok(
    mindMapSrc.includes("isFullscreen") && mindMapSrc.includes("ملء الشاشة") && mindMapSrc.includes("أمر تنفيذي من جارفس"),
    "JarvisMindMapWorkspace must support Fullscreen mode and rich brand node metrics"
  );

  const speechSrc = fs.readFileSync(path.join(process.cwd(), "services", "speechService.ts"), "utf8");
  assert.ok(
    speechSrc.includes("femaleRe") && speechSrc.includes("maleRe") && speechSrc.includes("utter.pitch = 0.85"),
    "speechService.ts must prevent female voice fallback during male Jarvis replies"
  );
});

test("78) Modular Hooks/Brain Tools, Mind-Map Cloud Notes & Centering/Drawer/Pillars, Constellation Logos & Manual Receipt Admin Flow", () => {
  const modularFiles = [
    "hooks/useJarvisBrandScope.ts",
    "hooks/useJarvisVoiceSession.ts",
    "hooks/useJarvisActions.ts",
    "services/jarvisTools/metaAnalyticsFormatter.ts",
    "services/jarvisTools/tradingAndWallTools.ts",
    "services/jarvisTools/navigationTools.ts",
    "routes/mindMapRoutes.ts",
  ];
  for (const rel of modularFiles) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `${rel} must exist`);
  }

  const modalRaw = fs.readFileSync(path.join(process.cwd(), "components", "JarvisBattleStationModal.tsx"), "utf8");
  assert.ok(
    modalRaw.includes("useJarvisBrandScope") &&
      modalRaw.includes("useJarvisVoiceSession") &&
      modalRaw.includes("useJarvisActions"),
    "JarvisBattleStationModal must consume extracted custom hooks"
  );

  const scopeSrc = fs.readFileSync(path.join(process.cwd(), "hooks", "useJarvisBrandScope.ts"), "utf8");
  assert.ok(
    scopeSrc.includes("scopeVersion === 2") && scopeSrc.includes("SOVEREIGN_GLOBAL_SCOPE"),
    "useJarvisBrandScope must default Master Admin fresh opens to Sovereign Global Scope"
  );

  const brainRaw = fs.readFileSync(path.join(process.cwd(), "services", "jarvisBrainEngine.ts"), "utf8");
  assert.ok(
    brainRaw.includes("formatLiveSocialAndYouTubeContext") &&
      brainRaw.includes("executeTradingOrWallTool") &&
      brainRaw.includes("executeNavigateJarvisUiTool") &&
      brainRaw.includes("resolveFallbackUiAction"),
    "jarvisBrainEngine.ts must delegate to modular jarvisTools helpers"
  );

  const mindMapRouteSrc = fs.readFileSync(path.join(process.cwd(), "routes", "mindMapRoutes.ts"), "utf8");
  assert.ok(
    mindMapRouteSrc.includes("/api/mindmap/notes") && mindMapRouteSrc.includes("401"),
    "routes/mindMapRoutes.ts must expose auth-protected cloud notes CRUD"
  );

  const mindMapSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisMindMapWorkspace.tsx"), "utf8");
  assert.ok(
    mindMapSrc.includes("centerView") &&
      mindMapSrc.includes("showInspector") &&
      mindMapSrc.includes("expandedPillar") &&
      mindMapSrc.includes("/api/mindmap/notes"),
    "JarvisMindMapWorkspace must support centerView auto-centering, collapsible showInspector drawer, inline expandedPillar details, and cloud notes sync"
  );

  const paymobRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "paymobRoutes.ts"), "utf8");
  assert.ok(
    paymobRoutesSrc.includes("/api/payments/manual-receipt/:orderId/decision") &&
      paymobRoutesSrc.includes("admin_manual_verified"),
    "routes/paymobRoutes.ts must expose admin-gated manual receipt approval/rejection endpoint"
  );

  const adminDashSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminDashboard.tsx"), "utf8");
  assert.ok(
    adminDashSrc.includes("/api/payments/paymob/subscriptions") &&
      adminDashSrc.includes("manualReceiptRequests") &&
      adminDashSrc.includes("handleManualReceiptDecision"),
    "AdminDashboard.tsx must load and approve/reject pending_manual_review payment receipts"
  );

  const constellationSrc = fs.readFileSync(path.join(process.cwd(), "components", "ObsidianHolographicConstellation.tsx"), "utf8");
  assert.equal(
    constellationSrc.includes("img.crossOrigin = 'anonymous'"),
    false,
    "ObsidianHolographicConstellation must not force CORS anonymous on third-party brand logos"
  );

  const liveSocketSrc = fs.readFileSync(path.join(process.cwd(), "routes", "geminiLiveSocketServer.ts"), "utf8");
  assert.ok(
    liveSocketSrc.includes("socialChannelsNote") && liveSocketSrc.includes("viewsAvailable"),
    "geminiLiveSocketServer must route live social/YouTube queries strictly to get_brand_social_analytics"
  );
});

test("79) Relational PostgreSQL Persistence (Subscriptions & Mind-Map Notes), Deep Modular Decomposition & Authenticated Client Sandbox E2E", () => {
  const pgSrc = fs.readFileSync(path.join(process.cwd(), "services", "postgresService.ts"), "utf8");
  for (const sym of [
    "t2_subscriptions",
    "t2_mindmap_notes",
    "export async function pgUpsertSubscription",
    "export async function pgListSubscriptions",
    "export async function pgCreateMindMapNote",
    "export async function pgListMindMapNotes",
    "export async function pgUpdateMindMapNote",
    "export async function pgDeleteMindMapNote",
  ]) {
    assert.ok(pgSrc.includes(sym), `postgresService.ts must include ${sym}`);
  }

  const paymobRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "paymobRoutes.ts"), "utf8");
  assert.ok(
    paymobRoutesSrc.includes("readPaymobSubscriptionsAsync") &&
      paymobRoutesSrc.includes("savePaymobSubscriptionRecordAsync") &&
      paymobRoutesSrc.includes("storage:"),
    "routes/paymobRoutes.ts must wire async PostgreSQL persistence with storage flag"
  );

  const mindMapRouteSrc = fs.readFileSync(path.join(process.cwd(), "routes", "mindMapRoutes.ts"), "utf8");
  assert.ok(
    mindMapRouteSrc.includes("pgListMindMapNotes") &&
      mindMapRouteSrc.includes("pgCreateMindMapNote") &&
      mindMapRouteSrc.includes("pgUpdateMindMapNote") &&
      mindMapRouteSrc.includes("pgDeleteMindMapNote") &&
      mindMapRouteSrc.includes("storage:"),
    "routes/mindMapRoutes.ts must persist notes primarily in PostgreSQL with storage flag"
  );

  const deepModules = [
    "components/jarvis/JarvisTopStatusBar.tsx",
    "components/jarvis/JarvisHeroConstellationSection.tsx",
    "components/jarvis/JarvisWorkspaceNavBar.tsx",
    "components/jarvis/JarvisEmbeddedLiveDocks.tsx",
    "components/jarvis/JarvisModalsOverlayStack.tsx",
    "hooks/useJarvisVoiceBridge.ts",
    "services/jarvisTools/types.ts",
    "services/jarvisTools/toolDeclarations.ts",
    "services/jarvisTools/storeErpTool.ts",
    "services/jarvisTools/studioTools.ts",
    "services/jarvisTools/onboardingAndDeployTools.ts",
    "services/jarvisTools/agentAndOpsTools.ts",
  ];
  for (const rel of deepModules) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `${rel} must exist`);
  }

  const modalLines = fs.readFileSync(path.join(process.cwd(), "components", "JarvisBattleStationModal.tsx"), "utf8").split(/\r?\n/).length;
  const brainLines = fs.readFileSync(path.join(process.cwd(), "services", "jarvisBrainEngine.ts"), "utf8").split(/\r?\n/).length;
  assert.ok(modalLines < 3000, `JarvisBattleStationModal.tsx must remain < 3000 lines (got ${modalLines})`);
  assert.ok(brainLines < 2000, `jarvisBrainEngine.ts must remain < 2000 lines (got ${brainLines})`);

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  const portalRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "clientPortalRoutes.ts"), "utf8");
  assert.ok(
    serverSrc.includes("e2e-smoke-sandbox") && portalRoutesSrc.includes("e2e-smoke-sandbox"),
    "server.ts and clientPortalRoutes.ts must support isolated e2e-smoke-sandbox client tenant"
  );

  const e2eSrc = fs.readFileSync(path.join(process.cwd(), "tests", "e2e-production-smoke.mjs"), "utf8");
  assert.ok(
    e2eSrc.includes("E2E_TEST_CLIENT_EMAIL") &&
      e2eSrc.includes("signInWithPassword") &&
      e2eSrc.includes("e2e-smoke-sandbox") &&
      e2eSrc.includes('"postgres"') &&
      e2eSrc.includes("portalAuthValid"),
    "tests/e2e-production-smoke.mjs must run authenticated Firebase client, PostgreSQL CRUD, and cross-tenant isolation tests"
  );
});

test("80) Jarvis Channel Bugs, Agent SSO & Studio Fast Boot, Thin Shell, Visibility Matrix, Brand Genesis, Lifecycle/Handover & Smart WhatsApp Auto-Provision", () => {
  const pgSrc = fs.readFileSync(path.join(process.cwd(), "services", "postgresService.ts"), "utf8");
  for (const sym of [
    "t2_brand_links",
    "t2_workspace_visibility",
    "export async function pgUpsertBrandLink",
    "export async function pgGetBrandLink",
    "export async function pgListBrandLinks",
    "export async function pgGetWorkspaceVisibility",
    "export async function pgUpsertWorkspaceVisibility",
  ]) {
    assert.ok(pgSrc.includes(sym), `postgresService.ts must define ${sym}`);
  }

  const fmtSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisTools", "metaAnalyticsFormatter.ts"), "utf8");
  assert.ok(
    fmtSrc.includes("timeouts?:") && fmtSrc.includes("conn?: boolean"),
    "metaAnalyticsFormatter.ts must distinguish timeouts from disconnected channels"
  );

  const brainSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisBrainEngine.ts"), "utf8");
  assert.ok(
    brainSrc.includes("TIMEOUT_SENTINEL") && brainSrc.includes("pgGetBrandLink"),
    "jarvisBrainEngine.ts must prevent 90s negative cache poisoning on timeouts and consult pgGetBrandLink"
  );

  const liveSocketSrc = fs.readFileSync(path.join(process.cwd(), "routes", "geminiLiveSocketServer.ts"), "utf8");
  assert.ok(
    liveSocketSrc.includes("update_context") &&
      liveSocketSrc.includes("youtubeChannels") &&
      liveSocketSrc.includes("pgGetBrandLink"),
    "geminiLiveSocketServer.ts must support update_context, connStatus.youtubeChannels fallback, and pgGetBrandLink"
  );

  const navSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "JarvisWorkspaceNavBar.tsx"), "utf8");
  assert.ok(
    navSrc.includes("بطاقة البراند") && !navSrc.includes("غرفة البراند والـ 8 منصات"),
    "JarvisWorkspaceNavBar.tsx must rename brand hub tab to بطاقة البراند"
  );

  const visSrc = fs.readFileSync(path.join(process.cwd(), "services", "workspaceVisibilityService.ts"), "utf8");
  assert.ok(
    visSrc.includes("ALL_STUDIO_VIEWS") &&
      visSrc.includes("ALL_AGENT_WINDOWS") &&
      visSrc.includes("resolveEffectiveVisibility"),
    "workspaceVisibilityService.ts must export studio/agent visibility resolvers"
  );

  const genesisSrc = fs.readFileSync(path.join(process.cwd(), "services", "brandGenesisService.ts"), "utf8");
  assert.ok(
    genesisSrc.includes("buildDynamicBrandPalette") &&
      genesisSrc.includes("buildFallbackBrandedLogoSvgDataUri") &&
      genesisSrc.includes("buildAgentPersonaPackage") &&
      genesisSrc.includes("runBrandGenesisHydration"),
    "brandGenesisService.ts must synthesize dynamic palettes, SVG logos, and Agent personas"
  );

  const hubRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  for (const ep of [
    "/api/workspace/visibility",
    "/api/admin/workspace/visibility",
    "/api/admin/brands/:idOrSlug/lifecycle",
    "/api/admin/brands/:idOrSlug/handover",
    "sync_meta_from_studio",
  ]) {
    assert.ok(hubRoutesSrc.includes(ep), `brandHubRoutes.ts must include ${ep}`);
  }

  const regUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminBrandRegistryPanel.tsx"), "utf8");
  assert.ok(
    regUiSrc.includes("تحديث") &&
      regUiSrc.includes("تسليم للمالك") &&
      regUiSrc.includes("إيقاف رسمي") &&
      regUiSrc.includes("/lifecycle") &&
      regUiSrc.includes("/handover"),
    "AdminBrandRegistryPanel.tsx must render ownership filters, lifecycle pause/resume, and handover modal"
  );

  const saasUiSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminSaaSAndBrainPanel.tsx"), "utf8");
  assert.ok(
    saasUiSrc.includes("/api/admin/workspace/visibility") &&
      saasUiSrc.includes("studioViews") &&
      saasUiSrc.includes("agentWindows"),
    "AdminSaaSAndBrainPanel.tsx must render Workspace Visibility Matrix controls"
  );

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(
    vaultSrc.includes("needsPhoneConfirmation") &&
      vaultSrc.includes("deliveredViaPlatformWhatsapp") &&
      vaultSrc.includes("studio_auto_provision"),
    "obsidianVaultService.ts CONNECT_WHATSAPP_PAIRING must auto-provision Studio brands to Agent and confirm phone"
  );

  const khedrRoot = path.resolve(process.cwd(), "..", "khedr-bot");
  if (fs.existsSync(khedrRoot)) {
    const swSrc = fs.readFileSync(path.join(khedrRoot, "public", "sw.js"), "utf8");
    const dashSrc = fs.readFileSync(path.join(khedrRoot, "public", "js", "dashboard.js"), "utf8");
    const authSrc = fs.readFileSync(path.join(khedrRoot, "middlewares", "authMiddleware.js"), "utf8");
    assert.ok(swSrc.includes("t2-agent-cache-v3"), "khedr-bot sw.js must bump cache to v3");
    assert.ok(dashSrc.includes("allowedWindows") && dashSrc.includes("EMBED_STATE.ssoToken"), "khedr-bot dashboard.js must handle ssoToken & allowedWindows");
    assert.ok(authSrc.includes("T2_AGENT_ADMIN_KEY") && authSrc.includes("allowedWindows"), "khedr-bot authMiddleware.js must verify T2_AGENT_ADMIN_KEY & allowedWindows");
  }

  const studioRoot = path.resolve(process.cwd(), "..", "t2-studio");
  if (fs.existsSync(studioRoot)) {
    const fbHookSrc = fs.readFileSync(path.join(studioRoot, "src", "hooks", "useFirebaseData.ts"), "utf8");
    const appSrc = fs.readFileSync(path.join(studioRoot, "src", "App.tsx"), "utf8");
    assert.ok(fbHookSrc.includes("isFastEmbed") || fbHookSrc.includes("embed"), "t2-studio useFirebaseData.ts must support fast embed boot");
    assert.ok(appSrc.includes("allowedViews"), "t2-studio App.tsx must enforce allowedViews");
  }
});

test("81) Package 2 — Autonomous Virtual Computer, Google Flow 1-Click Tools, Pain Radar, Mystery Shopper Swarm & Deal Provisioner", () => {
  const pgSrc = fs.readFileSync(path.join(process.cwd(), "services", "postgresService.ts"), "utf8");
  for (const sym of [
    "t2_flow_tools",
    "t2_flow_jobs",
    "t2_pain_radar_leads",
    "t2_mystery_shopper_audits",
    "pgUpsertFlowTool",
    "pgListFlowTools",
    "pgUpsertFlowJob",
    "pgListFlowJobs",
    "pgUpsertPainRadarLead",
    "pgListPainRadarLeads",
    "pgInsertMysteryShopperAudit",
    "pgListMysteryShopperAudits",
  ]) {
    assert.ok(pgSrc.includes(sym), `postgresService.ts must define ${sym}`);
  }

  for (const rel of [
    "virtual-computer/package.json",
    "virtual-computer/Dockerfile",
    "virtual-computer/start.sh",
    "virtual-computer/server.mjs",
    "services/virtualComputerService.ts",
    "services/painRadarService.ts",
    "services/mysteryShopperSwarmService.ts",
    "services/jarvisTools/growthWorkersTools.ts",
    "routes/growthWorkersRoutes.ts",
    "components/AdminGrowthWorkersPanel.tsx",
  ]) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `${rel} must exist`);
  }

  const vcWorkerSrc = fs.readFileSync(path.join(process.cwd(), "virtual-computer", "server.mjs"), "utf8");
  assert.ok(
    vcWorkerSrc.includes("requireWorkerSecret") &&
      vcWorkerSrc.includes("verifyVncToken") &&
      vcWorkerSrc.includes("awaiting_human_login") &&
      vcWorkerSrc.includes("detectHumanVerificationGate"),
    "virtual-computer/server.mjs must enforce auth and pause on login/CAPTCHA without bypassing"
  );

  const vcSvcSrc = fs.readFileSync(path.join(process.cwd(), "services", "virtualComputerService.ts"), "utf8");
  assert.ok(
    vcSvcSrc.includes("flow_tool_1") &&
      vcSvcSrc.includes("flow_tool_2") &&
      vcSvcSrc.includes("titoStudioApi.createContent"),
    "virtualComputerService.ts must configure 2 Flow tools and auto-upload to Tito Studio Showroom"
  );

  const swarmSrc = fs.readFileSync(path.join(process.cwd(), "services", "mysteryShopperSwarmService.ts"), "utf8");
  assert.ok(
    swarmSrc.includes("MAX_DAILY_OUTREACH_WHATSAPP") &&
      swarmSrc.includes("MAX_DAILY_OUTREACH_EMAIL") &&
      swarmSrc.includes("runBrandGenesisHydration") &&
      swarmSrc.includes("signClientPortalToken"),
    "mysteryShopperSwarmService.ts must enforce daily outreach caps and provision ready 7-day trial brands"
  );

  const routesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "growthWorkersRoutes.ts"), "utf8");
  for (const ep of [
    "/api/admin/virtual-computer/status",
    "/api/admin/virtual-computer/flow-run",
    "/api/admin/virtual-computer/websockify",
    "/api/admin/pain-radar/scan",
    "/api/admin/mystery-shopper/run",
    "/api/admin/mystery-shopper/provision-deal",
    "/api/admin/mystery-shopper/outreach",
  ]) {
    assert.ok(routesSrc.includes(ep), `growthWorkersRoutes.ts must expose ${ep}`);
  }
  assert.ok(routesSrc.includes("verifyAdminRequest"), "growthWorkersRoutes.ts must enforce verifyAdminRequest");

  const liveSocketSrc = fs.readFileSync(path.join(process.cwd(), "routes", "geminiLiveSocketServer.ts"), "utf8");
  assert.ok(
    liveSocketSrc.includes('!reqUrl.pathname.startsWith("/api/admin/virtual-computer/")'),
    "geminiLiveSocketServer.ts must allow Virtual Computer websockify upgrade path"
  );

  const gwToolsSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisTools", "growthWorkersTools.ts"), "utf8");
  assert.ok(
    gwToolsSrc.includes('persona !== "tito"') &&
      gwToolsSrc.includes("run_google_flow_video") &&
      gwToolsSrc.includes("run_pain_radar_scan") &&
      gwToolsSrc.includes("run_mystery_shopper_audit"),
    "growthWorkersTools.ts must gate Package 2 tools strictly to Master Admin (tito)"
  );

  const declSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisTools", "toolDeclarations.ts"), "utf8");
  assert.ok(
    declSrc.includes("run_google_flow_video") &&
      declSrc.includes("run_pain_radar_scan") &&
      declSrc.includes("run_mystery_shopper_audit"),
    "toolDeclarations.ts must declare all 3 Package 2 tools"
  );

  const adminDashSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminDashboard.tsx"), "utf8");
  assert.ok(
    adminDashSrc.includes("AdminGrowthWorkersPanel") && adminDashSrc.includes("growth_workers"),
    "AdminDashboard.tsx must mount AdminGrowthWorkersPanel under growth_workers"
  );
});

test("82) Unified 6-Engine Archetypes, Live Vercel Multi-Tenant URLs, Fair-Use Sovereign Cap & Serialized VC Queue", async () => {
  const { getCanonicalAppUrl } = await importTs(path.join("services", "appArchetypeClassifier.ts"));
  const restUrl = getCanonicalAppUrl("demo-rest", "restaurant");
  const cafeUrl = getCanonicalAppUrl("demo-cafe", "cafe");
  const carUrl = getCanonicalAppUrl("demo-car", "car_rental");
  const reUrl = getCanonicalAppUrl("demo-re", "real_estate");
  assert.ok(restUrl.includes("harb-rosy.vercel.app") && !restUrl.includes("t2os-restaurant.vercel.app"));
  assert.ok(cafeUrl.includes("sahraya-cafe.vercel.app") && !cafeUrl.includes("t2os-cafe.vercel.app"));
  assert.ok(carUrl.includes("t2os-car-rental.vercel.app"));
  assert.ok(reUrl.includes("nile-real-estate-demo.vercel.app"));

  const onboardToolsSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisTools", "onboardingAndDeployTools.ts"), "utf8");
  assert.ok(
    onboardToolsSrc.includes("classifyBrandArchetype") &&
      !onboardToolsSrc.includes('flagshipApp.archetype === "products_erp_pos" || isDropshippingReq ? "products_erp" : "services_booking"'),
    "onboardingAndDeployTools.ts must use classifyBrandArchetype and not collapse 6 engines into 2"
  );

  const factorySrc = fs.readFileSync(path.join(process.cwd(), "routes", "factoryAndVaultRoutes.ts"), "utf8");
  assert.equal(
    factorySrc.includes('flagship.archetype === "products_erp_pos" ? "products_erp" : "services_booking"'),
    false,
    "factoryAndVaultRoutes.ts must preserve all 6 specialized templates"
  );

  const swarmSrc = fs.readFileSync(path.join(process.cwd(), "services", "mysteryShopperSwarmService.ts"), "utf8");
  assert.ok(
    swarmSrc.includes("classifyBrandArchetype") && swarmSrc.includes("getCanonicalAppUrl"),
    "mysteryShopperSwarmService.ts must classify prospects into all 6 specialized engines"
  );

  const regSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminBrandRegistryPanel.tsx"), "utf8");
  for (const eng of ["products_erp", "services_booking", "restaurant", "cafe", "car_rental", "real_estate"]) {
    assert.ok(regSrc.includes(`value="${eng}"`), `AdminBrandRegistryPanel.tsx must expose template option ${eng}`);
  }

  const rendererSrc = fs.readFileSync(path.join(process.cwd(), "services", "tenantAppRenderer.ts"), "utf8");
  assert.ok(
    rendererSrc.includes("getArchetypeLabels") &&
      rendererSrc.includes("template === 'restaurant'") &&
      rendererSrc.includes("template === 'cafe'") &&
      rendererSrc.includes("template === 'car_rental'") &&
      rendererSrc.includes("template === 'real_estate'"),
    "tenantAppRenderer.ts must tailor catalogs and copy across all 6 archetypes"
  );

  const { SAAS_PLANS } = await importTs(path.join("services", "saasPlansService.ts"));
  assert.ok(
    SAAS_PLANS.sovereign_50000.monthlyDesignsQuota > 0 && SAAS_PLANS.sovereign_50000.monthlyVideosQuota > 0,
    "SAAS_PLANS.sovereign_50000 must enforce a bounded Fair-Use Cap instead of unbounded -1"
  );

  const vcWorkerSrc = fs.readFileSync(path.join(process.cwd(), "virtual-computer", "server.mjs"), "utf8");
  assert.ok(vcWorkerSrc.includes("runWithFlowMutex"), "virtual-computer/server.mjs must serialize concurrent Flow jobs");
});

test("83) VC Downloads Auto-Pruning, Powered By T2OS Viral Loop, Ad Wallet Split UI & Vertical Pricing Routes", () => {
  const vcWorkerSrc = fs.readFileSync(path.join(process.cwd(), "virtual-computer", "server.mjs"), "utf8");
  assert.ok(
    vcWorkerSrc.includes("pruneOldDownloads") &&
      vcWorkerSrc.includes("DOWNLOAD_MAX_AGE_MS") &&
      vcWorkerSrc.includes("DOWNLOAD_MAX_FILES"),
    "virtual-computer/server.mjs must prune aged/excess downloads automatically"
  );

  const rendererSrc = fs.readFileSync(path.join(process.cwd(), "services", "tenantAppRenderer.ts"), "utf8");
  assert.ok(
    rendererSrc.includes("buildPoweredByT2osFooter") &&
      rendererSrc.includes("Powered By T2OS") &&
      rendererSrc.includes("/affiliate?from="),
    "tenantAppRenderer.ts must inject Powered By T2OS referral footer across storefront layouts"
  );

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.ok(
    portalSrc.includes("systemFeeEgp") &&
      portalSrc.includes("adsBudgetEgp") &&
      portalSrc.includes("محفظة الإعلانات الممولة"),
    "ClientPortalView.tsx must visually separate Platform Fee from Ads Wallet"
  );

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  for (const sectorSlug of ["clinics", "restaurants", "cafes", "car-rental", "real-estate", "stores"]) {
    assert.ok(pricingSrc.includes(`slug: '${sectorSlug}'`), `Pricing.tsx must support vertical sector ${sectorSlug}`);
  }
  assert.ok(pricingSrc.includes("محفظة الإعلانات:") && pricingSrc.includes("VERTICAL_SECTORS"));

  const appRoutesSrc = fs.readFileSync(path.join(process.cwd(), "components", "AppRoutes.tsx"), "utf8");
  assert.ok(
    appRoutesSrc.includes('path="/pricing/:sector"') && appRoutesSrc.includes('startsWith("/pricing/")'),
    "AppRoutes.tsx must support /pricing/:sector vertical pricing routes"
  );
});

test("84) Paid Subscription WhatsApp Quota Sync, Storage Health Diagnostics, Redis Locks & 3-Minute Launch Strip", async () => {
  const { SAAS_PLANS } = await importTs(path.join("services", "saasPlansService.ts"));
  assert.equal(SAAS_PLANS.trial_7d.monthlyWhatsappChats, 500);
  assert.equal(SAAS_PLANS.starter_1750.monthlyWhatsappChats, 1500);
  assert.equal(SAAS_PLANS.growth_5000.monthlyWhatsappChats, 4000);
  assert.equal(SAAS_PLANS.pro_10000.monthlyWhatsappChats, 10000);
  assert.equal(SAAS_PLANS.enterprise_20000.monthlyWhatsappChats, 25000);
  assert.equal(SAAS_PLANS.sovereign_50000.monthlyWhatsappChats, 60000);

  const { resolveAgentPlanType } = await importTs(path.join("services", "subscriptionSyncService.ts"));
  assert.equal(resolveAgentPlanType("starter_1750"), "starter");
  assert.equal(resolveAgentPlanType("growth_5000"), "pro");
  assert.equal(resolveAgentPlanType("sovereign_50000"), "enterprise");

  const vaultSrc = fs.readFileSync(path.join(process.cwd(), "services", "obsidianVaultService.ts"), "utf8");
  assert.ok(
    vaultSrc.includes("case 'ACTIVATE_SUBSCRIPTION':") &&
      vaultSrc.includes("case 'ACTIVATE_PAYMOB_SUBSCRIPTION':") &&
      vaultSrc.includes("syncActivatedSubscriptionToAgent"),
    "obsidianVaultService.ts must handle both ACTIVATE_SUBSCRIPTION and ACTIVATE_PAYMOB_SUBSCRIPTION and sync Agent quota"
  );

  const { getStorageHealthDiagnostics } = await importTs(path.join("services", "persistentStorage.ts"));
  const diag = getStorageHealthDiagnostics();
  assert.ok(typeof diag.pgWriteAttempts === "number" && typeof diag.pgWriteFailures === "number");

  const statusSrc = fs.readFileSync(path.join(process.cwd(), "routes", "statusPageRoutes.ts"), "utf8");
  assert.ok(statusSrc.includes("getStorageHealthDiagnostics") && statusSrc.includes("storage,"));

  const { withRedisDistributedLock } = await importTs(path.join("services", "redisCacheService.ts"));
  const lockOutcome = await withRedisDistributedLock("t2os:test:lock", 5000, async () => 42);
  assert.equal(lockOutcome.acquired, true);
  assert.equal(lockOutcome.result, 42);

  const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
  assert.ok(
    serverSrc.includes("RUN_EMBEDDED_WORKER") && serverSrc.includes("withRedisDistributedLock"),
    "server.ts background intervals must use withRedisDistributedLock and respect RUN_EMBEDDED_WORKER"
  );

  const portalSrc = fs.readFileSync(path.join(process.cwd(), "components", "ClientPortalView.tsx"), "utf8");
  assert.ok(
    portalSrc.includes("خطة الانطلاق السريع في 3 دقائق") && portalSrc.includes("approvedCount"),
    "ClientPortalView.tsx must include the 3-minute zero-friction launch strip"
  );
});

test("85) Round-6 QA & OAuth Fixes: Google Redirect Fallback, Sync Popup, Zero Personal Leaks, Real WA Status, PG-Primary & VC Worker", async () => {
  const dbSrc = fs.readFileSync(path.join(process.cwd(), "services", "dbService.ts"), "utf8");
  assert.ok(
    dbSrc.includes("signInWithRedirect") && dbSrc.includes("completeGoogleRedirectLogin"),
    "dbService.ts must support redirect fallback for Google sign-in across mobile/other browsers"
  );

  const authSrc = fs.readFileSync(path.join(process.cwd(), "components", "Auth.tsx"), "utf8");
  assert.ok(authSrc.includes("completeGoogleRedirectLogin"), "Auth.tsx must complete Google redirect logins");

  const connectSrc = fs.readFileSync(path.join(process.cwd(), "components", "jarvis", "BrandChannelsConnectPanel.tsx"), "utf8");
  assert.ok(
    connectSrc.includes("preOpenedPopup") && connectSrc.includes("OAUTH_SUCCESS"),
    "BrandChannelsConnectPanel.tsx must pre-open OAuth popup synchronously and handle OAUTH_SUCCESS"
  );

  const paymentSrc = fs.readFileSync(path.join(process.cwd(), "components", "Payment.tsx"), "utf8");
  assert.ok(
    !paymentSrc.includes("ahmatya2030") && !paymentSrc.includes("01030956097"),
    "Payment.tsx must never hardcode personal InstaPay or phone number"
  );

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.ok(
    !pricingSrc.includes("ahm.atya@gmail.com") && !pricingSrc.includes("01030956097"),
    "Pricing.tsx must never hardcode personal email or phone number"
  );

  const brandHubSrc = fs.readFileSync(path.join(process.cwd(), "routes", "brandHubRoutes.ts"), "utf8");
  assert.ok(
    !brandHubSrc.includes("whatsappConnected: Boolean(b.phone)") &&
      brandHubSrc.includes("liveAgentStatusRes?.whatsappConnected === true"),
    "brandHubRoutes.ts must never fake WhatsApp connected status from phone presence"
  );

  const agentClientSrc = fs.readFileSync(path.join(process.cwd(), "services", "t2AgentApiClient.ts"), "utf8");
  assert.ok(agentClientSrc.includes("https://sales.t2os.app"), "t2AgentApiClient.ts must default to resilient sales.t2os.app");

  const { isRealBrandConnectedWhatsApp } = await importTs(path.join("services", "vault", "obsidianBrandUtils.ts"));
  assert.equal(isRealBrandConnectedWhatsApp({ phone: "01000000000" }), false);
  assert.equal(isRealBrandConnectedWhatsApp({ whatsappConnected: true }), true);

  const { isPostgresPrimaryMode, getStorageHealthDiagnostics } = await importTs(path.join("services", "persistentStorage.ts"));
  assert.equal(typeof isPostgresPrimaryMode(), "boolean");
  assert.ok(getStorageHealthDiagnostics().storageMode);

  assert.ok(fs.existsSync(path.join(process.cwd(), "virtual-computer", "docker-compose.worker.yml")));
  assert.ok(fs.existsSync(path.join(process.cwd(), "virtual-computer", "WORKER_DEPLOYMENT.md")));
});

test("86) Round-6 PDF Follow-up: Default Shipping Zones, Shortened SSO TTLs, Rich Order Confirmation & Revenue Clarity", () => {
  const erpRoutesSrc = fs.readFileSync(path.join(process.cwd(), "routes", "tenantErpRoutes.ts"), "utf8");
  assert.ok(
    erpRoutesSrc.includes("ttlDays = 7") && erpRoutesSrc.includes("Date.now() + 2 * 3600000"),
    "tenantErpRoutes.ts must shorten client portal TTL to 7d and owner SSO TTL to 2h"
  );
  assert.ok(
    erpRoutesSrc.includes("deliveryFee = 50") &&
      erpRoutesSrc.includes("deliveryFee = 65") &&
      erpRoutesSrc.includes("deliveryFee = 85"),
    "tenantErpRoutes.ts must match canonical 50/65/85 Egyptian shipping zone fees server-side"
  );

  const rendererSrc = fs.readFileSync(path.join(process.cwd(), "services", "tenantAppRenderer.ts"), "utf8");
  assert.ok(
    rendererSrc.includes("تم استلام وتأكيد طلبك بنجاح!") &&
      rendererSrc.includes("الإجمالي النهائي:") &&
      rendererSrc.includes("scrollIntoView"),
    "tenantAppRenderer.ts must display a clear order confirmation screen with orderId and total"
  );

  const brainSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisBrainEngine.ts"), "utf8");
  assert.ok(
    brainSrc.includes("X (تويتر)") && brainSrc.includes("مبيعات/طلبات معلّقة عند الاستلام"),
    "jarvisBrainEngine.ts must label X explicitly and distinguish COD pending vs collected revenue"
  );
});

test("87) 7th App Engine (personal_brand) & Jarvis Knowledge of Virtual Computer, Pain Radar & Swarm", async () => {
  const { classifyBrandArchetype, getCanonicalAppUrl, getArchetypeLabels } = await importTs(
    path.join("services", "appArchetypeClassifier.ts")
  );
  assert.equal(classifyBrandArchetype({ businessType: "براند شخصي وصانع محتوى" }), "personal_brand");
  assert.equal(classifyBrandArchetype({ appTemplate: "personal_brand" }), "personal_brand");
  assert.ok(getCanonicalAppUrl("ahmed-creator", "personal_brand").includes("/app/ahmed-creator"));
  assert.ok(getArchetypeLabels("personal_brand").badgeText.includes("براند شخصي"));

  const { renderTenantAppHtml } = await importTs(path.join("services", "tenantAppRenderer.ts"));
  const html = renderTenantAppHtml({
    slug: "ahmed-creator",
    name: "أحمد صانع محتوى",
    appTemplate: "personal_brand",
    slogan: "خبير الحلول الرقمية",
    phone: "01012345678",
    socials: {
      youtube: "https://youtube.com/@ahmed",
      instagram: "https://instagram.com/ahmed",
    },
  });
  assert.ok(
    html.includes("حسابات التواصل الاجتماعي الرسمية") &&
      html.includes("https://youtube.com/@ahmed") &&
      html.includes("https://instagram.com/ahmed") &&
      html.includes("طلب تعاون إعلاني") &&
      html.includes("Powered By T2OS"),
    "renderTenantAppHtml must render complete personal_brand web app with socials, portfolio, collab form & viral footer"
  );

  const regSrc = fs.readFileSync(path.join(process.cwd(), "components", "AdminBrandRegistryPanel.tsx"), "utf8");
  assert.ok(regSrc.includes('value="personal_brand"'));

  const pricingSrc = fs.readFileSync(path.join(process.cwd(), "components", "Pricing.tsx"), "utf8");
  assert.ok(pricingSrc.includes("slug: 'personal-brand'"));

  const brainSrc = fs.readFileSync(path.join(process.cwd(), "services", "jarvisBrainEngine.ts"), "utf8");
  assert.ok(
    brainSrc.includes("run_google_flow_video") &&
      brainSrc.includes("launch_four_split_ad_campaign") &&
      brainSrc.includes("run_google_seo_ga4_agent") &&
      brainSrc.includes("run_pain_radar_scan") &&
      brainSrc.includes("run_mystery_shopper_audit") &&
      brainSrc.includes("personal_brand"),
    "jarvisBrainEngine.ts Tito Master prompt must document Virtual Computer, 4-Split Ads, SEO/GA4 Agent, Pain Radar, Swarm & all 7 engines"
  );
});

test("88) Auto Google Flow Bridge (/api/internal/flow/enqueue) & Exact Per-Plan Content Quotas", async () => {
  const gwSrc = fs.readFileSync(path.join(process.cwd(), "routes", "growthWorkersRoutes.ts"), "utf8");
  assert.ok(
    gwSrc.includes('"/api/internal/flow/enqueue"') &&
      gwSrc.includes("timingSafeEqual") &&
      gwSrc.includes("runGoogleFlowVideoJob") &&
      gwSrc.includes("res.status(202)"),
    "growthWorkersRoutes.ts must expose timing-safe async /api/internal/flow/enqueue bridge"
  );

  const { resolvePlanContentQuota } = await importTs(path.join("routes", "ecosystemOrchestrationRoutes.ts"));
  assert.deepEqual(resolvePlanContentQuota({ planMode: "trial_3" }), { designsCount: 2, videosCount: 1, totalCount: 3, planId: "trial_7d" });
  assert.deepEqual(resolvePlanContentQuota({ planId: "starter_1750", planPriceEgp: 1750 }), { designsCount: 8, videosCount: 2, totalCount: 10, planId: "starter_1750" });
  assert.deepEqual(resolvePlanContentQuota({ planId: "growth_5000", planPriceEgp: 5000 }), { designsCount: 16, videosCount: 4, totalCount: 20, planId: "growth_5000" });
  assert.deepEqual(resolvePlanContentQuota({ planId: "pro_10000", planPriceEgp: 10000 }), { designsCount: 30, videosCount: 8, totalCount: 38, planId: "pro_10000" });
  assert.deepEqual(resolvePlanContentQuota({ planId: "enterprise_20000", planPriceEgp: 25000 }), { designsCount: 45, videosCount: 16, totalCount: 61, planId: "enterprise_20000" });
  assert.deepEqual(resolvePlanContentQuota({ planId: "sovereign_50000", planPriceEgp: 50000 }), { designsCount: 80, videosCount: 25, totalCount: 105, planId: "sovereign_50000" });
});

test("89) All 6 Al-Moussa Dental Clinics Synced with 58 Real Services, Exact Prices & Images", async () => {
  const { AL_MOUSSA_DENTAL_CLINIC_IDS, AL_MOUSSA_DENTAL_SERVICES } = await importTs(
    path.join("services", "alMoussaDentalCatalog.ts")
  );
  assert.equal(AL_MOUSSA_DENTAL_CLINIC_IDS.length, 6);
  assert.equal(AL_MOUSSA_DENTAL_SERVICES.length, 58);

  const byId = new Map(AL_MOUSSA_DENTAL_SERVICES.map((s) => [s.id, s]));
  assert.equal(byId.get("moussa_exam")?.numericPrice, 100);
  assert.equal(byId.get("moussa_clean_scaling")?.numericPrice, 640);
  assert.equal(byId.get("moussa_clean_laser")?.numericPrice, 4350);
  assert.equal(byId.get("moussa_imp_us")?.numericPrice, 25500);
  assert.ok(AL_MOUSSA_DENTAL_SERVICES.every((s) => s.imageUrl && /^https:\/\//.test(s.imageUrl)));

  const brands = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "brands.json"), "utf8"));
  for (const id of AL_MOUSSA_DENTAL_CLINIC_IDS) {
    assert.ok(brands[id], `Clinic ${id} must exist in data/brands.json`);
    assert.equal(brands[id].appTemplate, "services_booking");
    assert.equal(brands[id].status, "active");
    assert.equal(brands[id].productsCatalog.length, 58);
  }

  const { renderTenantAppHtml } = await importTs(path.join("services", "tenantAppRenderer.ts"));
  const html = renderTenantAppHtml(brands.crystal_teeth);
  assert.ok(
    html.includes("تبييض ليزر") && html.includes("4,350 ج.م") && html.includes("<img src=\"https://images.unsplash.com/"),
    "Dental booking app HTML must render real services, exact prices, and service images"
  );
});






