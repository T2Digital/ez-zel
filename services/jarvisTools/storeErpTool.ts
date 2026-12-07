import {
  executeRealJarvisEcosystemAction,
  persistBrandUpdateAcrossEcosystem,
} from "../obsidianVaultService";
import { syncBrandToAllEcosystems } from "../universalBrandSync";
import { saveBrandedClientToVault, generateBrandingAndSocialKit } from "../brandingForgeService";
import { transliterateArabicToSlug } from "../brandIdentityNormalizer";
import { loadTenantErpState, saveTenantErpState, normalizeSlugKey } from "../tenantErpStoreService";
import { getIndustryHeroImage } from "../industryHydrationService";
import { customizeAppLiveConfig, inspectTenantRepo, editTenantRepoCode, rollbackLastRepoEdit } from "../aiCodeSurgeonService";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeStoreErpTool(ctx: JarvisToolExecutionContext): Promise<JarvisToolDispatchResult> {
  const {
    callName,
    args,
    persona,
    brandId,
    targetBrand,
    setTargetBrand,
    message,
    unifiedBrands,
    ai,
    resolveBrandDynamically,
    isRawPromptSentenceNotBrandName,
  } = ctx;

  if (callName === "update_store_catalog") {
    const serviceName = String(args.serviceName || "منتج جديد").trim();
    const servicePrice = String(args.servicePrice || "500 ج.م").trim();
    const numericPrice = Math.max(1, Number(String(servicePrice).replace(/[^\d.]/g, "")) || 500);
    const requestedBrandQuery = String(args.brandNameOrId || "").trim();

    let resolvedBrand = resolveBrandDynamically(requestedBrandQuery, message, unifiedBrands) || targetBrand;
    const explicitBrandNotMatched =
      requestedBrandQuery &&
      !isRawPromptSentenceNotBrandName(requestedBrandQuery) &&
      !String(resolvedBrand?.name || "").toLowerCase().includes(requestedBrandQuery.toLowerCase()) &&
      !String(resolvedBrand?.slug || "").toLowerCase().includes(requestedBrandQuery.toLowerCase());

    if (explicitBrandNotMatched) {
      const cleanSlug = transliterateArabicToSlug(requestedBrandQuery) || `brand-${Date.now().toString(36)}`;
      const newKit = await generateBrandingAndSocialKit({
        brandName: requestedBrandQuery,
        category: "متجر إلكتروني ومنتجات ذكية",
        phone: "",
        isNewBusiness: true,
      });
      newKit.brandId = cleanSlug;
      newKit.brandName = requestedBrandQuery;
      const created = saveBrandedClientToVault(newKit, { phone: "" });
      created.slug = cleanSlug;
      await syncBrandToAllEcosystems({
        id: created.id,
        slug: cleanSlug,
        name: requestedBrandQuery,
        businessType: "متجر إلكتروني ومنتجات ذكية",
        appTemplate: "products_erp",
        enableDropshipping: /دروب\s*شيب|dropship/i.test(message),
        source: "Jarvis_AutoCreate_CatalogBrand",
      });
      resolvedBrand = created;
      setTargetBrand(created);
    } else if (resolvedBrand) {
      setTargetBrand(resolvedBrand);
    }

    const effectiveBrandId = resolvedBrand?.id || brandId;
    const backendExecutionResult = await executeRealJarvisEcosystemAction({
      actionType: "UPDATE_STORE_CATALOG",
      brandId: effectiveBrandId,
      data: {
        addService: {
          name: serviceName,
          price: servicePrice,
          numericPrice,
          description: "تمت الإضافة والتسعير عبر جارفيس وحفظه في المتجر السحابي مباشرة",
        },
      },
    });
    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "CATALOG_MUTATED",
        tab: "app_cloner",
        brandId: effectiveBrandId,
        liveStoreUrl: (backendExecutionResult as any)?.liveStoreUrl,
        result: backendExecutionResult,
      },
    };
  }

  if (callName === "manage_store_erp") {
    const erpAction = String(args.action || "get_summary").trim();
    const hasExplicitSlugArg = Boolean(String(args.brandSlugOrId || "").trim());
    const resolvedSlug = String(
      args.brandSlugOrId || targetBrand?.slug || targetBrand?.id || brandId || ""
    ).trim();
    if (!resolvedSlug) {
      return {
        handled: true,
        backendExecutionResult: { success: false, error: "يرجى تحديد اسم البراند أولاً" },
      };
    }

    let backendExecutionResult: any = null;
    try {
      const slugKey = normalizeSlugKey(resolvedSlug);
      let matchedBrand: any =
        unifiedBrands.find(
          (b: any) =>
            normalizeSlugKey(String(b.slug || b.id || "")) === slugKey ||
            String(b.id || "").toLowerCase() === resolvedSlug.toLowerCase() ||
            String(b.englishName || "").trim().toLowerCase() === resolvedSlug.toLowerCase() ||
            String(b.name || "").trim().toLowerCase() === resolvedSlug.toLowerCase()
        ) || (!hasExplicitSlugArg ? targetBrand : null);

      const erpState = await loadTenantErpState(slugKey);
      let products: any[] = Array.isArray(erpState.products) && erpState.products.length > 0
        ? [...erpState.products]
        : (Array.isArray(matchedBrand?.productsCatalog)
            ? matchedBrand.productsCatalog.map((p: any, idx: number) => ({
                id: idx + 1,
                name: p.name || `منتج ${idx + 1}`,
                sku: p.sku || `SKU-${idx + 101}`,
                category: p.category || "عام",
                description: p.description || "",
                sellingPrice: Number(p.numericPrice || String(p.price || "").replace(/[^\d.]/g, "")) || 500,
                purchasePrice: Math.round((Number(p.numericPrice || 500) || 500) * 0.7),
                stock: { main: 25, branch1: 10, branch2: 10, branch3: 10 },
              }))
            : []);
      const sales: any[] = Array.isArray(erpState.dailySales) ? [...erpState.dailySales] : [];
      const expenses: any[] = Array.isArray(erpState.expenses) ? [...erpState.expenses] : [];
      const orders: any[] = Array.isArray(erpState.orders) ? [...erpState.orders] : [];
      let executedAction: any = null;

      if (erpAction === "get_summary") {
        const totalSalesEgp = sales.reduce((s, x) => s + (Number(x.total || x.amount || 0) || 0), 0);
        const totalExpensesEgp = expenses.reduce((s, x) => s + (Number(x.amount || 0) || 0), 0);
        const totalOrdersEgp = orders.reduce((s, x) => s + (Number(x.total || x.totalAmount || 0) || 0), 0);
        backendExecutionResult = {
          success: true,
          brandSlug: slugKey,
          productsCount: products.length,
          products: products.slice(0, 25).map((p: any) => ({
            id: p.id,
            name: p.name,
            sku: p.sku,
            category: p.category,
            priceEgp: p.sellingPrice || p.price,
            mainStock: p.stock?.main ?? p.stock ?? 0,
          })),
          salesCount: sales.length,
          totalSalesEgp,
          expensesCount: expenses.length,
          totalExpensesEgp,
          netProfitEgp: totalSalesEgp - totalExpensesEgp,
          ordersCount: orders.length,
          totalOrdersEgp,
        };
      } else if (erpAction === "add_product") {
        const prodName = String(args.productName || "منتج جديد").trim();
        const newPrice = Number(args.price || 500) || 500;
        const newStock = Number(args.stock ?? 20);
        const liveStoreUrl =
          matchedBrand?.appTemplate === "services_booking"
            ? `https://book.t2os.app/b/${slugKey}`
            : `https://store.t2os.app/s/${slugKey}`;

        const msgBrandMatch = String(message || "").match(
          /(?:لـ\s*براند|لبراند|لمتجر|في\s+براند|في\s+متجر)\s+["«']?([^"»'\n]+?)["»']?(?=\s+(?:منتج|صنف|خدمة|سلعة|بسعر|سعره|\d)|$)/i
        );
        const displayBrandName = String(
          matchedBrand?.name || msgBrandMatch?.[1]?.trim() || resolvedSlug
        ).trim();

        const domainImg = getIndustryHeroImage(
          `${matchedBrand?.businessType || ""} ${prodName}`,
          displayBrandName
        );
        const newProd = {
          id: Date.now(),
          name: prodName,
          sku: String(args.sku || `SKU-${Date.now().toString().slice(-5)}`),
          category: String(args.category || matchedBrand?.businessType || "عام"),
          mainCategory: String(args.category || matchedBrand?.businessType || "عام"),
          description: String(args.description || "متاح للطلب الفوري عبر المتجر الإلكتروني"),
          purchasePrice: Math.round(newPrice * 0.65),
          sellingPrice: newPrice,
          stock: { main: newStock, branch1: 5, branch2: 5, branch3: 5 },
          imageUrl: domainImg,
          images: domainImg ? [domainImg] : [],
        };
        const normProdName = prodName.toLowerCase();
        products = [
          newProd,
          ...products.filter((p: any) => String(p?.name || "").trim().toLowerCase() !== normProdName),
        ];

        const wasAutoCreated = !matchedBrand;
        if (wasAutoCreated) {
          await syncBrandToAllEcosystems({
            id: slugKey.replace(/-/g, "_"),
            slug: slugKey,
            name: displayBrandName,
            englishName: slugKey,
            businessType: "متجر إلكتروني ومنتجات ذكية",
            appTemplate: "products_erp",
            enableDropshipping: /دروب\s*شيب|dropship/i.test(message),
            vercelUrl: liveStoreUrl,
            productsCatalog: [
              {
                name: newProd.name,
                sku: newProd.sku,
                category: newProd.category,
                price: `${newPrice} ج.م`,
                numericPrice: newPrice,
                description: newProd.description,
                image: domainImg,
                imageUrl: domainImg,
              },
            ],
            source: "Jarvis_ManageStoreErp_AutoCreate",
          });
          matchedBrand = {
            id: slugKey.replace(/-/g, "_"),
            slug: slugKey,
            name: displayBrandName,
            businessType: "متجر إلكتروني ومنتجات ذكية",
          };
        }
        setTargetBrand(matchedBrand);

        await saveTenantErpState(slugKey, {
          products,
          ...(wasAutoCreated ? { storefrontSettings: { companyName: displayBrandName } } : {}),
        });
        const verifiedState = await loadTenantErpState(slugKey);
        const verifiedProds = Array.isArray(verifiedState?.products) ? verifiedState.products : [];
        const actuallySaved = verifiedProds.some(
          (p: any) => String(p?.name || "").trim().toLowerCase() === normProdName && Number(p?.sellingPrice) === newPrice
        );

        if (!wasAutoCreated && matchedBrand?.id && actuallySaved) {
          const existingCatalog = Array.isArray(matchedBrand.productsCatalog) ? matchedBrand.productsCatalog : [];
          const nextCatalog = [
            {
              name: newProd.name,
              sku: newProd.sku,
              category: newProd.category,
              price: `${newPrice} ج.م`,
              numericPrice: newPrice,
              description: newProd.description,
              image: domainImg,
              imageUrl: domainImg,
            },
            ...existingCatalog.filter((p: any) => String(p?.name || "").trim().toLowerCase() !== normProdName),
          ];
          persistBrandUpdateAcrossEcosystem(matchedBrand.id, { productsCatalog: nextCatalog });
        }
        backendExecutionResult = actuallySaved
          ? {
              success: true,
              product: newProd,
              brandName: matchedBrand?.name || displayBrandName,
              brandSlug: slugKey,
              liveStoreUrl,
              verifiedInStore: true,
              verifiedErpProductsCount: verifiedProds.length,
              verifiedProductsCount: verifiedProds.length,
              message: `تمت إضافة "${newProd.name}" لبراند "${displayBrandName}" بسعر ${newPrice} ج.م وتأكيد حفظه في المتجر الحي (${liveStoreUrl}) — إجمالي المنتجات الآن: ${verifiedProds.length}.`,
            }
          : {
              success: false,
              brandName: matchedBrand?.name || displayBrandName,
              brandSlug: slugKey,
              liveStoreUrl,
              verifiedInStore: false,
              error: `فشل تأكيد حفظ "${newProd.name}" في قاعدة بيانات المتجر (${liveStoreUrl}).`,
            };
      } else if (erpAction === "update_price") {
        const needle = String(args.productName || args.sku || "").trim().toLowerCase();
        const newPrice = Number(args.price || 0);
        const idx = products.findIndex((p: any) =>
          (needle && String(p.name || "").toLowerCase().includes(needle)) ||
          (needle && String(p.sku || "").toLowerCase() === needle)
        );
        if (idx === -1 || !newPrice) {
          backendExecutionResult = { success: false, error: `لم يتم العثور على المنتج "${needle}" أو السعر غير صالح` };
        } else {
          const oldPrice = products[idx].sellingPrice;
          products[idx] = { ...products[idx], sellingPrice: newPrice };
          await saveTenantErpState(slugKey, { products });
          backendExecutionResult = {
            success: true,
            productName: products[idx].name,
            oldPrice,
            newPrice,
            message: `تم تحديث سعر "${products[idx].name}" من ${oldPrice} ج.م إلى ${newPrice} ج.م في المتجر السحابي فوراً!`,
          };
        }
      } else if (erpAction === "add_expense") {
        const amt = Number(args.amount || 0);
        const exp = {
          id: Date.now(),
          date: new Date().toISOString().split("T")[0],
          category: String(args.category || "مصروفات تشغيل"),
          description: String(args.description || args.productName || "مصروف مسجل عبر جارفيس"),
          amount: amt,
          branch: "main",
        };
        await saveTenantErpState(slugKey, { expenses: [exp, ...expenses] });
        backendExecutionResult = { success: true, expense: exp, message: `تم تسجيل مصروف "${exp.description}" بقيمة ${amt} ج.م.` };
      } else if (erpAction === "record_sale") {
        const qty = Math.max(1, Number(args.quantity || args.stock || 1) || 1);
        const needle = String(args.productName || args.sku || "").trim().toLowerCase();
        const branchKey = String(args.branch || "branch1").trim();
        const matchedIdx = needle
          ? products.findIndex((p: any) =>
              String(p.name || "").toLowerCase().includes(needle) ||
              String(p.sku || "").toLowerCase() === needle
            )
          : -1;
        const matchedProduct = matchedIdx >= 0 ? products[matchedIdx] : null;
        const unitPrice = Number(args.price || args.amount || matchedProduct?.sellingPrice || 0) || 0;
        const subtotal = matchedProduct && !args.amount ? unitPrice * qty : (Number(args.amount) || unitPrice * qty);
        const discountVal = Math.max(0, Number(args.discount || 0) || 0);
        const afterDiscount = Math.max(0, subtotal - discountVal);
        const isTax = Boolean(args.isTaxable);
        const taxAmount = isTax ? Math.round(afterDiscount * 0.14) : 0;
        const total = afterDiscount + taxAmount;

        const todayCompact = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        const todaySeq = sales.filter((s: any) => String(s.invoiceNumber || "").startsWith(todayCompact)).length + 1;
        const invoiceNumber = `${todayCompact}${String(todaySeq).padStart(3, "0")}`;
        const saleId = Date.now();
        const payMethod = String(args.paymentMethod || "نقدى");

        if (matchedIdx >= 0 && products[matchedIdx]) {
          const curStock = typeof products[matchedIdx].stock === "object"
            ? { ...products[matchedIdx].stock }
            : { main: Number(products[matchedIdx].stock || 0), branch1: Number(products[matchedIdx].stock || 0) };
          curStock[branchKey] = Math.max(0, Number(curStock[branchKey] ?? 0) - qty);
          products[matchedIdx] = { ...products[matchedIdx], stock: curStock };
        }

        const sale = {
          id: saleId,
          invoiceNumber,
          date: new Date().toISOString().split("T")[0],
          direction: "بيع",
          invoiceType: "retail",
          branchSoldFrom: branchKey,
          cashierLocation: "تحت",
          customerName: String(args.customerName || "عميل نقدي"),
          items: [
            {
              productId: matchedProduct?.id || 0,
              productName: matchedProduct?.name || String(args.productName || "مبيعات عامة"),
              name: matchedProduct?.name || String(args.productName || "مبيعات عامة"),
              quantity: qty,
              unitPrice,
              price: unitPrice,
              total: subtotal,
            },
          ],
          subtotal,
          discount: discountVal,
          isTaxable: isTax,
          taxAmount,
          total,
          cashAmount: payMethod === "نقدى" ? total : 0,
          electronicAmount: payMethod === "إلكتروني" ? total : 0,
          remainingAmount: payMethod === "آجل" ? total : 0,
          paymentMethod: payMethod,
          branch: branchKey,
        };

        const treasuryList: any[] = Array.isArray(erpState.treasury) ? [...erpState.treasury] : [];
        if (payMethod !== "آجل" && total > 0) {
          treasuryList.unshift({
            id: saleId + 1,
            date: new Date().toISOString(),
            type: "sale",
            description: `فاتورة مبيعات #${invoiceNumber} - ${sale.customerName}`,
            amountIn: total,
            amountOut: 0,
            relatedId: invoiceNumber,
          });
        }

        await saveTenantErpState(slugKey, {
          dailySales: [sale, ...sales],
          products,
          treasury: treasuryList,
        });

        const appBase = String(targetBrand?.dedicatedLiveUrl || `https://t2-tenant-${slugKey}.vercel.app`).replace(/\/$/, "");
        const invoicePrintUrl = `${appBase}/#print-invoice/${saleId}`;
        backendExecutionResult = {
          success: true,
          invoiceNumber,
          sale,
          invoicePrintUrl,
          stockDeducted: Boolean(matchedProduct),
          message: `تم إصدار الفاتورة رقم #${invoiceNumber} للعميل "${sale.customerName}" بإجمالي ${total} ج.م${matchedProduct ? ` وخصم ${qty} قطعة من مخزون "${matchedProduct.name}" وترحيل المبلغ للخزينة` : ""}. رابط الطباعة الفوري: ${invoicePrintUrl}`,
        };
        executedAction = {
          type: "OPEN_INVOICE_PRINT",
          url: invoicePrintUrl,
          invoiceNumber,
          total,
        };
        return { handled: true, backendExecutionResult, executedAction };
      } else if (erpAction === "update_order_status") {
        const oid = String(args.orderId || "");
        const oIdx = orders.findIndex((o: any) => String(o.id) === oid);
        if (oIdx === -1) {
          backendExecutionResult = { success: false, error: `الطلب (${oid}) غير موجود` };
        } else {
          orders[oIdx] = { ...orders[oIdx], status: String(args.status || "confirmed") };
          await saveTenantErpState(slugKey, { orders });
          backendExecutionResult = { success: true, order: orders[oIdx], message: `تم تحديث حالة الطلب ${oid} إلى ${orders[oIdx].status}.` };
        }
      } else if (erpAction === "update_stock") {
        const needle = String(args.productName || args.sku || "").trim().toLowerCase();
        const newQty = Number(args.stock ?? 0);
        const branchKey = String(args.branch || "main").trim();
        const idx = products.findIndex((p: any) =>
          (needle && String(p.name || "").toLowerCase().includes(needle)) ||
          (needle && String(p.sku || "").toLowerCase() === needle)
        );
        if (idx === -1) {
          backendExecutionResult = { success: false, error: `لم يتم العثور على المنتج "${needle}"` };
        } else {
          const prevStock = typeof products[idx].stock === "object" ? { ...products[idx].stock } : { main: Number(products[idx].stock || 0) };
          prevStock[branchKey] = newQty;
          products[idx] = { ...products[idx], stock: prevStock };
          await saveTenantErpState(slugKey, { products });
          backendExecutionResult = { success: true, productName: products[idx].name, branch: branchKey, stock: newQty, message: `تم تحديث مخزون "${products[idx].name}" في (${branchKey}) إلى ${newQty} قطعة.` };
        }
      } else if (erpAction === "add_employee") {
        const employees: any[] = Array.isArray(erpState.employees) ? [...erpState.employees] : [];
        const emp = {
          id: Date.now(),
          name: String(args.employeeName || "موظف جديد"),
          role: String(args.employeeRole || "مبيعات"),
          salary: Number(args.salary || args.amount || 4000),
          phone: String(args.phone || ""),
          branch: String(args.branch || "main"),
          joinDate: new Date().toISOString().split("T")[0],
        };
        await saveTenantErpState(slugKey, { employees: [emp, ...employees] });
        backendExecutionResult = { success: true, employee: emp, message: `تم تسجيل الموظف "${emp.name}" براتب ${emp.salary} ج.م.` };
      } else if (erpAction === "record_advance") {
        const advances: any[] = Array.isArray(erpState.advances) ? [...erpState.advances] : [];
        const amt = Number(args.amount || 0);
        const adv = {
          id: Date.now(),
          employeeName: String(args.employeeName || "موظف"),
          amount: amt,
          date: new Date().toISOString().split("T")[0],
          notes: String(args.description || "سلفة مسجلة عبر جارفيس"),
        };
        await saveTenantErpState(slugKey, { advances: [adv, ...advances] });
        backendExecutionResult = { success: true, advance: adv, message: `تم تسجيل سلفة بقيمة ${amt} ج.م للموظف "${adv.employeeName}".` };
      } else if (erpAction === "add_supplier") {
        const suppliers: any[] = Array.isArray(erpState.suppliers) ? [...erpState.suppliers] : [];
        const sup = {
          id: Date.now(),
          name: String(args.supplierName || "مورد جديد"),
          phone: String(args.phone || ""),
          notes: String(args.description || ""),
          balance: 0,
        };
        await saveTenantErpState(slugKey, { suppliers: [sup, ...suppliers] });
        backendExecutionResult = { success: true, supplier: sup, message: `تمت إضافة المورد "${sup.name}" لقاعدة الموردين.` };
      } else if (erpAction === "record_purchase") {
        const purchases: any[] = Array.isArray(erpState.purchases) ? [...erpState.purchases] : [];
        const amt = Number(args.amount || 0);
        const pur = {
          id: Date.now(),
          date: new Date().toISOString().split("T")[0],
          supplierName: String(args.supplierName || "مورد عام"),
          description: String(args.description || args.productName || "فاتورة مشتريات"),
          total: amt,
          branch: String(args.branch || "main"),
        };
        await saveTenantErpState(slugKey, { purchases: [pur, ...purchases] });
        backendExecutionResult = { success: true, purchase: pur, message: `تم تسجيل فاتورة مشتريات من "${pur.supplierName}" بقيمة ${amt} ج.م.` };
      } else if (erpAction === "add_treasury_tx") {
        const treasury: any[] = Array.isArray(erpState.treasury) ? [...erpState.treasury] : [];
        const amt = Number(args.amount || 0);
        const isOut = String(args.txType || "in").toLowerCase() === "out";
        const tx = {
          id: Date.now(),
          date: new Date().toISOString(),
          type: isOut ? "expense" : "deposit",
          description: String(args.description || (isOut ? "صرف خزينة عبر جارفيس" : "إيداع خزينة عبر جارفيس")),
          amountIn: isOut ? 0 : amt,
          amountOut: isOut ? amt : 0,
          relatedId: `JRV-${Date.now()}`,
        };
        await saveTenantErpState(slugKey, { treasury: [tx, ...treasury] });
        backendExecutionResult = { success: true, transaction: tx, message: `تم تسجيل حركة خزينة (${isOut ? "صادر" : "وارد"}) بقيمة ${amt} ج.م.` };
      } else if (erpAction === "update_store_settings") {
        const currentSettings = (erpState.storefrontSettings && typeof erpState.storefrontSettings === "object") ? { ...erpState.storefrontSettings } : {};
        const nextSettings = {
          ...currentSettings,
          ...(args.companyName ? { companyName: String(args.companyName) } : {}),
          ...(args.tickerText ? { tickerText: String(args.tickerText) } : {}),
          ...(args.phone ? { contactPhone: String(args.phone) } : {}),
          ...(args.address ? { address: String(args.address) } : {}),
          ...(args.primaryColor ? { primaryColor: String(args.primaryColor) } : {}),
          ...(args.description ? { aboutUs: String(args.description) } : {}),
        };
        await saveTenantErpState(slugKey, { storefrontSettings: nextSettings });
        if (typeof args.branchCount === "number" || typeof args.cashierCount === "number" || args.primaryBranchLabel || args.primaryCashierLabel) {
          const cRes = await customizeAppLiveConfig(slugKey, {
            branchCount: typeof args.branchCount === "number" ? args.branchCount : undefined,
            cashierCount: typeof args.cashierCount === "number" ? args.cashierCount : undefined,
            primaryBranchLabel: args.primaryBranchLabel ? String(args.primaryBranchLabel) : undefined,
            primaryCashierLabel: args.primaryCashierLabel ? String(args.primaryCashierLabel) : undefined,
          });
          backendExecutionResult = { success: true, storefrontSettings: nextSettings, ...cRes };
        } else {
          backendExecutionResult = { success: true, storefrontSettings: nextSettings, message: "تم تحديث إعدادات المتجر السحابية بنجاح." };
        }
      } else if (erpAction === "customize_app") {
        const cRes = await customizeAppLiveConfig(slugKey, {
          branchCount: typeof args.branchCount === "number" ? args.branchCount : undefined,
          cashierCount: typeof args.cashierCount === "number" ? args.cashierCount : undefined,
          primaryBranchLabel: args.primaryBranchLabel ? String(args.primaryBranchLabel) : undefined,
          primaryCashierLabel: args.primaryCashierLabel ? String(args.primaryCashierLabel) : undefined,
        });
        backendExecutionResult = { success: true, ...cRes };
      }

      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: (erpAction === "add_product" || erpAction === "update_price") ? "CATALOG_MUTATED" : "ERP_STATE_UPDATED",
          tab: "app_cloner",
          brandId: matchedBrand?.id || slugKey,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, error: err?.message || "ERP execution error" },
      };
    }
  }

  if (callName === "edit_tenant_repo_code") {
    if (persona !== "tito") {
      return {
        handled: true,
        backendExecutionResult: { success: false, error: "أداة التعديل البرمجي متاحة للماستر تيتو فقط." },
      };
    }
    const surgeonAction = String(args.action || "inspect_repo").trim();
    const repoName = String(args.repoName || "t2-tenant-auto-house").trim();
    try {
      let backendExecutionResult: any = null;
      if (surgeonAction === "inspect_repo") {
        const res = await inspectTenantRepo(repoName, args.filePath ? String(args.filePath) : undefined);
        backendExecutionResult = { success: Boolean(res.ok), ...res };
      } else if (surgeonAction === "edit_code") {
        const res = await editTenantRepoCode({
          repoName,
          filePath: String(args.filePath || ""),
          instruction: String(args.instruction || message),
          ai,
        });
        backendExecutionResult = { success: Boolean(res.ok), ...res };
      } else if (surgeonAction === "rollback") {
        const res = await rollbackLastRepoEdit(repoName);
        backendExecutionResult = { success: Boolean(res.ok), ...res };
      }
      return { handled: true, backendExecutionResult };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, error: err?.message || "Code surgeon error" },
      };
    }
  }

  return { handled: false };
}
