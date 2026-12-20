import type { Express, Request } from "express";
import fs from "fs";
import { getUnifiedGrowthBrands, executeRealJarvisEcosystemAction } from "../services/obsidianVaultService";
import { getClonedBrandByIdOrSlug } from "../services/appClonerCrawlerService";
import { getTitoStudioBaseUrl } from "../services/titoStudioApiClient";
import { getPersistentFilePath, savePersistentJson } from "../services/persistentStorage";
import { resolveBrandSubscriptionWindow } from "./clientPortalRoutes";

/**
 * Registers public storefront brand config, multi-template tenant SSR pages
 * (/store/:slug, /app/:slug, /app/:slug/admin, llms.txt, sitemap.xml, robots.txt),
 * storefront orders/bookings/catalog writes, and Meta OAuth login callbacks.
 */
export function registerTenantStorefrontRoutes(app: Express): void {
  app.get("/api/public/brand/:slug", async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    const slug = String(req.params.slug || "").trim();
    const slugLower = slug.toLowerCase();
    const slugNorm = slugLower.replace(/[-_]+/g, "-");
    const slugCompact = slugLower.replace(/[-_]+/g, "");
    if (slugCompact !== "atwrfkhamaalshrq" && slugNorm !== "atwr-fkhama-alshrq") {
      try {
        const { readDeletedBrandsTombstones } = await import("../services/obsidianVaultService");
        const deletedSet = readDeletedBrandsTombstones();
        if (deletedSet.has(slugCompact) || deletedSet.has(slugNorm) || deletedSet.has(slugLower)) {
          return res.status(404).json({ ok: false, error: "Brand not found (deleted)" });
        }
      } catch {}
    }
    const unified = getUnifiedGrowthBrands();
    let brand: any =
      unified.find(
        (b) => b.id === slug || String(b.slug || "").toLowerCase().replace(/[-_]+/g, "-") === slugNorm
      ) || getClonedBrandByIdOrSlug(slug);

    if (!brand) {
      try {
        const { getDeployedTenants } = await import("../services/tenantFactory");
        const t: any = getDeployedTenants().find(
          (x: any) =>
            String(x.slug || "").toLowerCase().replace(/[-_]+/g, "-") === slugNorm || String(x.id || "") === slug
        );
        if (t) {
          brand = {
            id: t.id,
            slug: t.slug,
            name: t.businessName || t.clientName,
            businessType: t.templateName || "قطع غيار وخدمات",
            phone: t.whatsappBot || "01013373634",
            logo: t.logoUrl || "",
            primaryColor: t.primaryColor || "#06b6d4",
            slogan: t.slogan || "",
            services: t.pricingNotes ? [{ name: t.businessName, price: "حسب الطلب", description: t.pricingNotes }] : [],
          };
        }
      } catch {}
    }

    if (!brand) {
      try {
        const { titoStudioApi } = await import("../services/titoStudioApiClient");
        const liveRes: any = await titoStudioApi.listBrands();
        const list = Array.isArray(liveRes?.brands) ? liveRes.brands : Array.isArray(liveRes) ? liveRes : [];
        const sb = list.find((x: any) => {
          const enSlug = String(x.englishName || "")
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, "")
            .replace(/[-_\s]+/g, "-");
          const xSlug = String(x.slug || "").toLowerCase().replace(/[-_]+/g, "-");
          return String(x.id || "") === slug || xSlug === slugNorm || enSlug === slugNorm;
        });
        if (sb) {
          brand = {
            id: sb.id,
            slug: sb.slug || slug,
            name: sb.name || sb.englishName,
            businessType: sb.customIndustry || sb.industry || "خدمات وأعمال",
            phone: sb.phone || sb.whatsappNumber || "01013373634",
            logo: sb.logo || "",
            primaryColor: sb.primaryColor || "#f97316",
            slogan: sb.slogan || "",
            services: sb.servicesDetails ? [{ name: sb.name, price: "تواصل واتساب", description: sb.servicesDetails }] : [],
          };
        }
      } catch {}
    }

    if (!brand) {
      return res.status(404).json({ ok: false, error: "Brand not found" });
    }
    const cleanPhone = String(brand.phone || "01013373634").replace(/[^0-9]/g, "");
    const wa = cleanPhone.startsWith("0") ? `2${cleanPhone}` : cleanPhone;

    const subWindow = resolveBrandSubscriptionWindow(brand);
    const subscriptionStatus = subWindow.subscriptionStatus;
    const trialEndsAt = subWindow.trialEndsAt;
    const trialDaysLeft = subWindow.trialDaysLeft;
    const paidSub = subWindow.subscriptionStatus === "active" ? subWindow.paidSub : null;
    const linkedClient = subWindow.linkedClient;

    const { resolveBrandPlanSpec, resolveBrandAppAccessMode } = await import("../services/saasPlansService");
    const { resolveBrandTemplate } = await import("../services/tenantAppRenderer");
    const { loadTenantErpState, normalizeSlugKey } = await import("../services/tenantErpStoreService");
    const effectiveBrandForPlan = {
      ...brand,
      planId: (paidSub as any)?.planId || (brand as any)?.planId || linkedClient?.plan,
      planAmount: (paidSub as any)?.amountEgp || (brand as any)?.planAmount || (linkedClient as any)?.monthlySubscriptionEgp,
    };
    const planSpec = resolveBrandPlanSpec(effectiveBrandForPlan);
    const appAccessMode = resolveBrandAppAccessMode(effectiveBrandForPlan);
    const studioBase = getTitoStudioBaseUrl().replace(/\/+$/, "");
    const studioLandingPageUrl =
      (brand as any).studioLandingPageUrl ||
      (brand as any).landingPageUrl ||
      `${studioBase}/landing/${encodeURIComponent(brand.slug || brand.id)}`;
    const resolvedTemplate = resolveBrandTemplate(brand);
    let resolvedCatalog = Array.isArray(brand.productsCatalog) ? brand.productsCatalog : [];
    if (resolvedCatalog.length === 0) {
      try {
        const erpState = await loadTenantErpState(normalizeSlugKey(brand.slug || brand.id));
        if (Array.isArray(erpState?.products) && erpState.products.length > 0) {
          resolvedCatalog = erpState.products.slice(0, 20).map((p: any) => ({
            id: p.id,
            name: p.name,
            numericPrice: p.sellingPrice || p.price || 0,
            price: p.sellingPrice ? `${p.sellingPrice} ج.م` : undefined,
            category: p.category || "",
            description: p.description || "",
          }));
        }
      } catch {}
    }
    if (resolvedCatalog.length === 0 && (brand.slug === "auto-house" || brand.id === "brand_1794892093806")) {
      resolvedCatalog = [
        { id: "ah_oil_filter", name: "فلتر زيت أصلي OEM (تويوتا / هيونداي / كيا)", price: "280 ج.م", numericPrice: 280, category: "فلاتر وصيانة دورية", description: "فلتر زيت معتمد لضمان نقاء دورة التزييت وحماية المحرك" },
        { id: "ah_brake_pads", name: "طقم تيل فرامل أمامي سيراميك أصلي", price: "1450 ج.م", numericPrice: 1450, category: "الفرامل والعفشة", description: "تيل فرامل بدون صوت أو تراب مع ضمان ضد التآكل السريع" },
        { id: "ah_spark_plugs", name: "طقم بوجيهات إيريديوم (4 قطع)", price: "920 ج.م", numericPrice: 920, category: "كهرباء وإشعال", description: "احتراق مثالي وتوفير في استهلاك البنزين" },
        { id: "ah_engine_oil", name: "زيت محرك تخليقي بالكامل 5W-30 (4 لتر)", price: "1650 ج.م", numericPrice: 1650, category: "زيوت وسوائل", description: "زيت تخليقي عالي الأداء لمسافات حتى 10,000 كم" },
        { id: "ah_air_filter", name: "فلتر هواء موتور أصلي", price: "390 ج.م", numericPrice: 390, category: "فلاتر وصيانة دورية", description: "تنقية هواء السحب وتحسين عزم المحرك" },
      ];
    }

    res.json({
      ok: true,
      brand: {
        id: brand.id,
        slug: brand.slug || brand.id,
        name: brand.name,
        slogan: brand.slogan || "",
        logoUrl: brand.logoUrl || brand.logo || "",
        primaryColor: brand.primaryColor || "#06b6d4",
        accentColor: (brand as any).accentColor || "#0f172a",
        surfaceTint: (brand as any).surfaceTint || "",
        heroSectors: Array.isArray((brand as any).heroSectors) ? (brand as any).heroSectors : undefined,
        adminEmail: (brand as any).adminEmail || "",
        phone: brand.phone || "",
        whatsapp: wa,
        address: brand.address || "",
        businessType: brand.businessType || "",
        directKnowledge: brand.directKnowledge || "",
        appTemplate: resolvedTemplate,
        productsCatalog: resolvedCatalog,
        planId: planSpec.id,
        planNameAr: planSpec.nameAr,
        appAccessMode,
        studioLandingPageUrl,
        subscriptionStatus,
        trialEndsAt,
        trialDaysLeft,
        upgradeUrl: `${process.env.PUBLIC_BASE_URL || "https://t2os.app"}/pricing?brandId=${encodeURIComponent(brand.slug || brand.id)}`,
      },
    });
  });

  app.get(["/store/:slug", "/app/:slug"], async (req, res) => {
    const slug = String(req.params.slug || "");
    const normSlug = slug.toLowerCase().trim();
    if (normSlug === "al_genedy" || normSlug === "al-genedy") {
      return res.redirect("/al-genedy/");
    }
    const unified = getUnifiedGrowthBrands();
    const brand = unified.find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
    if (!brand) {
      return res
        .status(404)
        .send("<h1 style='color:#fff;background:#050505;font-family:sans-serif;text-align:center;padding:50px;'>البراند المطلوب غير مسجل في المنظومة</h1>");
    }
    const { classifyBrandArchetype, getCanonicalAppUrl } = await import("../services/appArchetypeClassifier");
    const archetype = classifyBrandArchetype(brand);
    if (req.query.raw !== "1" && archetype !== "personal_brand") {
      const flagshipUrl = getCanonicalAppUrl(brand.slug || brand.id || slug, archetype);
      if (/^https?:\/\//i.test(flagshipUrl) && !flagshipUrl.includes(`/app/${encodeURIComponent(slug)}`)) {
        return res.redirect(302, flagshipUrl);
      }
    }
    const { renderTenantAppHtml } = await import("../services/tenantAppRenderer");
    res.send(renderTenantAppHtml(brand));
  });

  app.get(["/app/:slug/llms.txt", "/store/:slug/llms.txt"], (req, res) => {
    const slug = String(req.params.slug || "");
    const brand = getUnifiedGrowthBrands().find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
    if (!brand) return res.status(404).type("text/plain").send("Brand not found");
    const base = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
    const items = (brand.productsCatalog || [])
      .slice(0, 20)
      .map((p: any) => `- ${p.name}: ${p.numericPrice || p.sellingPrice || p.price || "حسب الطلب"} ج.م`)
      .join("\n");
    const txt = `# ${brand.name}\n> ${brand.slogan || brand.businessType || "نشاط تجاري معتمد على منصة T2OS"}\n\n- الرابط الرسمي: ${brand.appUrl || `${base}/app/${slug}`}\n- الهاتف / واتساب: ${brand.phone || "متاح عبر التطبيق"}\n- العنوان: ${brand.address || "مصر"}\n\n## المنتجات والخدمات:\n${items || "- خدمات ومنتجات متخصصة حسب الطلب"}\n`;
    res.type("text/plain; charset=utf-8").send(txt);
  });

  app.get(["/app/:slug/sitemap.xml", "/store/:slug/sitemap.xml"], (req, res) => {
    const slug = String(req.params.slug || "");
    const base = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${base}/app/${encodeURIComponent(slug)}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>`;
    res.type("application/xml; charset=utf-8").send(xml);
  });

  app.get(["/app/:slug/robots.txt", "/store/:slug/robots.txt"], (req, res) => {
    const slug = String(req.params.slug || "");
    const base = (process.env.PUBLIC_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
    res.type("text/plain").send(`User-agent: *\nAllow: /\nSitemap: ${base}/app/${encodeURIComponent(slug)}/sitemap.xml\n`);
  });

  app.get("/app/:slug/admin", async (req, res) => {
    const slug = String(req.params.slug || "");
    const unified = getUnifiedGrowthBrands();
    const brand = unified.find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
    if (!brand) {
      return res
        .status(404)
        .send("<h1 style='color:#fff;background:#050505;font-family:sans-serif;text-align:center;padding:50px;'>البراند المطلوب غير مسجل في المنظومة</h1>");
    }
    const { renderTenantAdminHtml } = await import("../services/tenantAppRenderer");
    res.send(renderTenantAdminHtml(brand));
  });

  function readTenantRecords(): Record<string, any[]> {
    const filePath = getPersistentFilePath("tenant_records.json");
    try {
      if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {}
    return {};
  }

  function saveTenantRecords(all: Record<string, any[]>): void {
    savePersistentJson("tenant_records", "tenant_records.json", all);
  }

  async function verifyTenantPin(req: Request, brand: any): Promise<boolean> {
    const provided = String(req.headers["x-tenant-auth"] || "").trim();
    if (!provided) return false;
    const adminSecret = process.env.ADMIN_API_SECRET || process.env.ADMIN_SECRET_KEY;
    if (adminSecret && provided === String(adminSecret)) return true;
    try {
      const { verifyTenantToken } = await import("./tenantErpRoutes");
      const decoded = verifyTenantToken(provided);
      const targetSlug = String(brand?.slug || brand?.id || "").toLowerCase().replace(/[-_]+/g, "-");
      const decodedSlug = String(decoded?.brandSlug || "").toLowerCase().replace(/[-_]+/g, "-");
      if (decoded && decodedSlug && targetSlug && decodedSlug === targetSlug) return true;
    } catch {}
    if (brand?.adminPin && String(brand.adminPin).length >= 12 && provided === String(brand.adminPin)) return true;
    return false;
  }

  app.post("/api/app/:slug/orders", async (req, res) => {
    try {
      const slug = String(req.params.slug || "");
      const unified = getUnifiedGrowthBrands();
      const brand = unified.find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
      if (!brand) return res.status(404).json({ ok: false, error: "Brand not found" });
      const { customerName, customerPhone, address, items = [] } = req.body || {};
      const totalEgp = Array.isArray(items)
        ? items.reduce((s: number, it: any) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0)
        : 0;
      const summary = Array.isArray(items)
        ? items.map((it: any) => `${it.name} ×${it.qty || 1}`).join("، ")
        : "طلب متجر";
      const order = {
        id: `ORD_${Date.now()}`,
        type: "order",
        brandId: brand.id,
        customerName: customerName || "عميل متجر",
        customerPhone: customerPhone || "",
        address: address || "",
        items,
        summary,
        totalEgp,
        status: "CONFIRMED",
        createdAt: new Date().toISOString(),
      };
      const all = readTenantRecords();
      all[brand.id] = [order, ...(all[brand.id] || [])].slice(0, 300);
      saveTenantRecords(all);
      await executeRealJarvisEcosystemAction({
        actionType: "CREATE_LIVE_BOOKING",
        brandId: brand.id,
        data: { customerName, customerPhone, address, service: summary, price: `${totalEgp} ج.م` },
      }).catch(() => {});
      res.json({ ok: true, order });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message });
    }
  });

  app.post("/api/app/:slug/bookings", async (req, res) => {
    try {
      const slug = String(req.params.slug || "");
      const unified = getUnifiedGrowthBrands();
      const brand = unified.find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
      if (!brand) return res.status(404).json({ ok: false, error: "Brand not found" });
      const { customerName, customerPhone, address, service, price, bookingDate, bookingTime } = req.body || {};
      const totalEgp = Number(String(price || "0").replace(/[^0-9.]/g, "")) || 0;
      const booking = {
        id: `BK_${Date.now()}`,
        type: "booking",
        brandId: brand.id,
        customerName: customerName || "عميل حجز",
        customerPhone: customerPhone || "",
        address: address || "",
        service: service || "خدمة",
        summary: service || "خدمة",
        bookingDate: bookingDate || new Date().toISOString().split("T")[0],
        bookingTime: bookingTime || "02:00 م",
        price: totalEgp,
        totalEgp,
        status: "CONFIRMED",
        createdAt: new Date().toISOString(),
      };
      const all = readTenantRecords();
      all[brand.id] = [booking, ...(all[brand.id] || [])].slice(0, 300);
      saveTenantRecords(all);
      await executeRealJarvisEcosystemAction({
        actionType: "CREATE_LIVE_BOOKING",
        brandId: brand.id,
        data: { customerName, customerPhone, address, service: `${service} (${booking.bookingDate} ${booking.bookingTime})`, price },
      }).catch(() => {});
      res.json({ ok: true, booking });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message });
    }
  });

  app.get("/api/app/:slug/admin-data", async (req, res) => {
    const slug = String(req.params.slug || "");
    const unified = getUnifiedGrowthBrands();
    const brand = unified.find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
    if (!brand) return res.status(404).json({ ok: false, error: "Brand not found" });
    if (!(await verifyTenantPin(req, brand))) {
      return res.status(403).json({ ok: false, error: "غير مصرح: يرجى استخدام رمز الجلسة الموثق SSO أو مفتاح الصلاحية الصحيح." });
    }
    const all = readTenantRecords();
    const records = all[brand.id] || [];
    const totalRevenueEgp = records.reduce((s: number, r: any) => s + (Number(r.totalEgp || r.price || 0) || 0), 0);
    res.json({ ok: true, records, totalRevenueEgp, catalog: brand.productsCatalog || [] });
  });

  app.post("/api/app/:slug/catalog", async (req, res) => {
    const slug = String(req.params.slug || "");
    const unified = getUnifiedGrowthBrands();
    const brand = unified.find((b) => b.id === slug || b.slug === slug) || getClonedBrandByIdOrSlug(slug);
    if (!brand) return res.status(404).json({ ok: false, error: "Brand not found" });
    if (!(await verifyTenantPin(req, brand))) {
      return res.status(403).json({ ok: false, error: "Unauthorized" });
    }
    const { name, price, description } = req.body || {};
    if (!name) return res.status(400).json({ ok: false, error: "Name is required" });
    const { persistBrandUpdateAcrossEcosystem } = await import("../services/obsidianVaultService");
    const current = Array.isArray(brand.productsCatalog) ? brand.productsCatalog : [];
    const updatedCatalog = [{ id: `item_${Date.now()}`, name, price: price || "500 ج.م", description: description || "" }, ...current];
    persistBrandUpdateAcrossEcosystem(brand.id, { productsCatalog: updatedCatalog });
    res.json({ ok: true, catalog: updatedCatalog });
  });

  app.get("/api/auth/meta/login", (req, res) => {
    const appId = process.env.META_APP_ID;
    const brandId = String(req.query.brandId || "clean_master");
    if (!appId) {
      return res.status(503).send("<html dir='rtl'><body style='background:#020617;color:#fff;font-family:sans-serif;padding:40px;text-align:center;'><h2>⚠️ بوابة Meta OAuth غير مفعلة بعد</h2><p>يرجى إضافة <code>META_APP_ID</code> و<code>META_APP_SECRET</code> في إعدادات السيرفر (Render).</p></body></html>");
    }
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const host = req.headers["x-forwarded-host"] || req.get("host");
    const redirectUri = `${proto}://${host}/api/auth/meta/callback`;
    const scope = "pages_show_list,pages_manage_posts,pages_read_engagement,instagram_basic,instagram_content_publish";
    const oauthUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(brandId)}&scope=${encodeURIComponent(scope)}`;
    res.redirect(oauthUrl);
  });

  app.get("/api/auth/meta/callback", async (req, res) => {
    try {
      const code = String(req.query.code || "");
      const brandId = String(req.query.state || "clean_master");
      const appId = process.env.META_APP_ID;
      const appSecret = process.env.META_APP_SECRET;
      if (!code || !appId || !appSecret) {
        return res.status(400).send("Missing Meta OAuth configuration or authorization code.");
      }
      const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
      const host = req.headers["x-forwarded-host"] || req.get("host");
      const redirectUri = `${proto}://${host}/api/auth/meta/callback`;
      const tokenResp = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}`);
      const tokenData: any = await tokenResp.json();
      if (!tokenData?.access_token) {
        return res.status(400).send(`Meta OAuth Error: ${tokenData?.error?.message || "Failed to obtain token"}`);
      }
      const pagesResp = await fetch(`https://graph.facebook.com/v19.0/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${encodeURIComponent(tokenData.access_token)}`);
      const pagesData: any = await pagesResp.json();
      const firstPage = pagesData?.data?.[0];
      if (!firstPage?.id || !firstPage?.access_token) {
        return res.status(400).send("لم يتم العثور على أي صفحة فيسبوك مرتبطة بهذا الحساب.");
      }
      const { persistBrandUpdateAcrossEcosystem } = await import("../services/obsidianVaultService");
      const igUserId = firstPage?.instagram_business_account?.id || "";
      persistBrandUpdateAcrossEcosystem(brandId, {
        metaToken: firstPage.access_token,
        metaPageId: firstPage.id,
        metaPageName: firstPage.name,
        igUserId,
        selectedMetaPage: firstPage,
      });
      res.send(`<!DOCTYPE html><html dir="rtl"><body style="background:#020617;color:#fff;font-family:sans-serif;text-align:center;padding:50px;"><h2>✅ تم ربط صفحة (${firstPage.name}) بنجاح!</h2><p>يمكنك إغلاق هذه النافذة الآن.</p><script>if(window.opener){window.opener.postMessage({type:'META_OAUTH_SUCCESS',brandId:${JSON.stringify(brandId)},pageName:${JSON.stringify(firstPage.name)},pageId:${JSON.stringify(firstPage.id)},igUserId:${JSON.stringify(igUserId)}},'*');}setTimeout(()=>window.close(),1200);</script></body></html>`);
    } catch (err: any) {
      res.status(500).send(`Meta OAuth Callback Error: ${err?.message}`);
    }
  });
}
