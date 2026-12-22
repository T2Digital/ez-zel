import {
  executeRealJarvisEcosystemAction,
  getUnifiedGrowthBrands,
  persistBrandUpdateAcrossEcosystem,
} from "../obsidianVaultService";
import { syncBrandToAllEcosystems } from "../universalBrandSync";
import { generateBrandingAndSocialKit, saveBrandedClientToVault } from "../brandingForgeService";
import { resolveFlagshipTemplate } from "../tenantFactory";
import { classifyBrandArchetype } from "../appArchetypeClassifier";
import { transliterateArabicToSlug } from "../brandIdentityNormalizer";
import { generateIndustryCatalogWithAI, mapCatalogItemsToErpProducts, getIndustryHeroImage } from "../industryHydrationService";
import { buildFlagshipTenantUrl } from "../tenantAppRenderer";
import { loadTenantErpState, saveTenantErpState, normalizeSlugKey } from "../tenantErpStoreService";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeOnboardingAndDeployTool(ctx: JarvisToolExecutionContext): Promise<JarvisToolDispatchResult> {
  const {
    callName,
    args,
    persona,
    brandId,
    selectedBrandId,
    targetBrand,
    setTargetBrand,
    message,
    trimmedMsg,
    isBrandConfirmed,
    ai,
    isRawPromptSentenceNotBrandName,
    extractCleanProposedBrandName,
    buildConfirmBrandCreationOutput,
  } = ctx;

  if (callName === "update_brand_identity") {
    const targetId = String(args.brandId || targetBrand?.slug || targetBrand?.id || selectedBrandId || brandId || "").trim();
    if (!targetId) {
      return { handled: true, backendExecutionResult: { ok: false, message: "يرجى تحديد البراند المراد تعديل اسمه أو بياناته." } };
    }
    const patch: Record<string, any> = {};
    if (args.name) patch.name = String(args.name).trim();
    if (args.businessType) patch.businessType = String(args.businessType).trim();
    if (args.phone) {
      patch.phone = String(args.phone).trim();
      patch.whatsapp = String(args.phone).trim();
    }
    if (args.slogan) patch.slogan = String(args.slogan).trim();
    if (args.logoUrl) patch.logoUrl = String(args.logoUrl).trim();
    if (args.primaryColor) patch.primaryColor = String(args.primaryColor).trim();
    if (Object.keys(patch).length === 0) {
      return { handled: true, backendExecutionResult: { ok: false, message: "لم يتم تمرير أي حقل للتعديل (مثل name أو phone أو slogan)." } };
    }
    try {
      const updated = persistBrandUpdateAcrossEcosystem(targetId, patch);
      if (updated) setTargetBrand(updated);
      await syncBrandToAllEcosystems({
        id: updated?.id || targetId,
        slug: updated?.slug || targetId,
        name: patch.name || updated?.name || targetId,
        businessType: patch.businessType || updated?.businessType || "",
        phone: patch.phone || updated?.phone || "",
        whatsapp: patch.whatsapp || updated?.whatsapp || "",
        slogan: patch.slogan || updated?.slogan || "",
        logoUrl: patch.logoUrl || updated?.logoUrl || "",
        primaryColor: patch.primaryColor || updated?.primaryColor || "#0ea5e9",
      }).catch(() => {});
      return {
        handled: true,
        backendExecutionResult: {
          ok: true,
          message: `تم تحديث بيانات البراند (${patch.name || updated?.name || targetId}) ومزامنتها في الظل والاستوديو والأيجنت بنجاح.`,
          updated: { id: updated?.id || targetId, slug: updated?.slug || targetId, ...patch },
        },
      };
    } catch (err: any) {
      return { handled: true, backendExecutionResult: { ok: false, message: err?.message || "تعذر تحديث بيانات البراند." } };
    }
  }

  if (callName === "onboard_new_client_brand") {
    try {
      const rawCategory = String(args.category || "متجر إلكتروني ودروب شيبنج").trim();
      const rawIdeaOrName = String(args.businessIdeaOrName || "").trim();
      const cleanCandidate = extractCleanProposedBrandName(trimmedMsg, rawIdeaOrName);
      const isDropshippingReq = /دروب\s*شيب|dropship/i.test(`${rawCategory} ${rawIdeaOrName} ${message}`);
      if (!isBrandConfirmed && args.confirmed !== true) {
        return {
          handled: true,
          earlyReturnOutput: buildConfirmBrandCreationOutput({
            brandName: cleanCandidate || "براند جديد ذكي",
            industry: rawCategory,
            isDropshipping: isDropshippingReq,
            phone: String(args.phone || targetBrand?.phone || "").trim(),
            resolvedBrandId: targetBrand?.id || selectedBrandId,
          }),
        };
      }
      const category = isDropshippingReq && !/عطر|ملابس|سيار/i.test(rawCategory)
        ? "دروب شيبنج وإكسسوارات ذكية"
        : rawCategory;
      const isSentenceNotBrand =
        !cleanCandidate ||
        isRawPromptSentenceNotBrandName(rawIdeaOrName) ||
        /^(?:متجر|محل|شركة|موقع|تطبيق)?\s*(?:دروب\s*شيب|إ?لكتروني|تجارة\s*إلكترونية|dropship)/i.test(rawIdeaOrName) ||
        rawIdeaOrName === category;
      const phone = String(args.phone || "").trim();

      const kit = await generateBrandingAndSocialKit({
        brandName: rawIdeaOrName || cleanCandidate || "براند جديد",
        category,
        phone,
        isNewBusiness: isSentenceNotBrand || args.isNewBusiness !== false,
      });
      if (rawIdeaOrName && rawIdeaOrName.length >= 2 && rawIdeaOrName !== category) {
        kit.brandName = rawIdeaOrName;
      } else if (cleanCandidate && cleanCandidate.length >= 2) {
        kit.brandName = cleanCandidate;
      } else {
        const firstSuggested = String(kit.suggestedNames?.[0]?.arabic || "").trim();
        kit.brandName = firstSuggested && firstSuggested !== category ? firstSuggested : `${category} الجديد`;
      }

      const cleanSlug = transliterateArabicToSlug(kit.brandName) || `brand-${Date.now().toString(36)}`;
      kit.brandId = cleanSlug;

      const flagshipApp = resolveFlagshipTemplate(`${category} ${kit.brandName} ${isDropshippingReq ? "متجر منتجات" : ""}`);
      const onboardAppTpl = isDropshippingReq
        ? "products_erp"
        : classifyBrandArchetype({
            templateId: flagshipApp.templateKey,
            category,
            businessType: category,
            name: kit.brandName,
          });

      const hydratedCatalog = await generateIndustryCatalogWithAI({
        ai,
        brandName: kit.brandName,
        industry: category,
        appTemplate: onboardAppTpl,
      });
      const seededErpProducts = mapCatalogItemsToErpProducts(hydratedCatalog, category, kit.brandName);
      const heroImg = getIndustryHeroImage(category, kit.brandName);

      const savedBrand = saveBrandedClientToVault(kit, { phone, whatsapp: phone });
      savedBrand.slug = cleanSlug;
      savedBrand.productsCatalog = hydratedCatalog;
      savedBrand.heroImage = heroImg;
      savedBrand.enableDropshipping = isDropshippingReq;
      savedBrand.storeType = isDropshippingReq ? "dropshipping" : "standard_ecommerce";

      const instantMultiTenantUrl = buildFlagshipTenantUrl(cleanSlug, onboardAppTpl);
      savedBrand.vercelUrl = instantMultiTenantUrl;

      try {
        await syncBrandToAllEcosystems({
          id: savedBrand.id,
          slug: cleanSlug,
          name: savedBrand.name,
          businessType: category,
          phone: savedBrand.phone,
          whatsapp: savedBrand.whatsapp,
          slogan: savedBrand.slogan,
          primaryColor: savedBrand.primaryColor,
          accentColor: savedBrand.accentColor,
          appTemplate: onboardAppTpl,
          enableDropshipping: isDropshippingReq,
          storeType: isDropshippingReq ? "dropshipping" : "standard_ecommerce",
          productsCatalog: hydratedCatalog,
          weekContentPlan: savedBrand.weekContentPlan,
          vercelUrl: instantMultiTenantUrl,
          heroImage: heroImg,
        });
      } catch {}

      const slugKey = normalizeSlugKey(cleanSlug);
      await saveTenantErpState(slugKey, {
        products: seededErpProducts,
        storefrontSettings: {
          companyName: savedBrand.name,
          slogan: savedBrand.slogan,
          contactPhone: phone,
          whatsappPhone: phone,
          primaryColor: savedBrand.primaryColor,
        },
        appCustomization: {
          brandName: savedBrand.name,
          primaryColor: savedBrand.primaryColor,
          enableDropshipping: isDropshippingReq,
          heroImage: heroImg,
        },
      });
      const verifiedErp = await loadTenantErpState(slugKey);
      const verifiedProductsCount = Array.isArray(verifiedErp?.products) ? verifiedErp.products.length : 0;

      const wantsDedicatedDeploy = Boolean(
        args.dedicatedRepo === true || args.planId === "enterprise_20000" || args.planId === "sovereign_50000"
      );
      let dedicatedDeploy: any = null;
      if (args.provisionWebApp === true && wantsDedicatedDeploy && process.env.GITHUB_TOKEN && process.env.VERCEL_TOKEN) {
        try {
          const { provisionDedicatedRepoAndVercel } = await import("../dedicatedDeployService");
          dedicatedDeploy = await provisionDedicatedRepoAndVercel({
            brandId: savedBrand.id,
            brandName: savedBrand.name,
            businessType: savedBrand.businessType,
            phone: savedBrand.phone,
            appTemplate: onboardAppTpl,
            templateId: flagshipApp.templateKey,
          });
          if (dedicatedDeploy?.dedicatedLiveUrl) {
            savedBrand.dedicatedLiveUrl = dedicatedDeploy.dedicatedLiveUrl;
            savedBrand.dedicatedRepoUrl = dedicatedDeploy.dedicatedRepoUrl;
          }
        } catch {}
      }
      const finalLiveUrl = dedicatedDeploy?.dedicatedLiveUrl || instantMultiTenantUrl;

      try {
        const { triggerTrialOnboardingCycle } = await import("../../routes/ecosystemOrchestrationRoutes");
        void triggerTrialOnboardingCycle({
          brandId: savedBrand.id,
          brandName: savedBrand.name,
          industry: category,
          dialect: "اللهجة المصرية الاحترافية",
        }).catch(() => {});
      } catch {}

      const backendExecutionResult = {
        success: verifiedProductsCount > 0,
        suggestedNames: kit.suggestedNames,
        suggestedSlogans: kit.suggestedSlogans,
        selectedBrandName: savedBrand.name,
        brandSlug: slugKey,
        slogan: kit.slogan,
        logoUrl: kit.logoUrl,
        logoPrompt: kit.logoPrompt,
        colors: kit.colors,
        enableDropshipping: isDropshippingReq,
        verifiedProductsCount,
        seededProductsPreview: seededErpProducts.slice(0, 4).map((p: any) => ({ name: p.name, priceEgp: p.sellingPrice })),
        liveStoreUrl: finalLiveUrl,
        dedicatedLiveUrl: finalLiveUrl,
        ...(dedicatedDeploy?.dedicatedRepoUrl ? { dedicatedRepoUrl: dedicatedDeploy.dedicatedRepoUrl } : {}),
        flagshipWebApp: {
          templateKey: flagshipApp.templateKey,
          name: flagshipApp.name,
          repoUrl: flagshipApp.repoUrl,
          referenceLiveUrl: flagshipApp.referenceLiveUrl,
          liveDeployedUrl: finalLiveUrl,
          modulesEnabled: flagshipApp.modulesEnabled,
          descriptionAr: flagshipApp.adminCustomization.descriptionAr,
        },
        socialKits: kit.socialKits,
        nextSteps: [
          `فتح المتجر الحي الآن: ${finalLiveUrl}`,
          "إضافة أو تعديل أي منتج بأمر مباشر لجارفيس",
          "ربط رقم الواتساب وصفحات Meta من لوحة البراند",
        ],
        brand: savedBrand,
      };
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "DYNAMIC_WIDGET",
          widgetType: "brand_dna",
          brandId: savedBrand.id,
          data: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, error: err?.message || "Failed to onboard client brand" },
      };
    }
  }

  if (callName === "deploy_brand_web_app") {
    try {
      const rawBrandInput = String(args.brandIdOrName || "").trim();
      const englishSlugInput = String(args.englishSlug || "").trim();
      const rawIndustry = String(args.industry || "متجر إلكتروني").trim();
      const isDropshippingReq = /دروب\s*شيب|dropship/i.test(`${rawIndustry} ${rawBrandInput} ${message}`);
      const industry = isDropshippingReq && !/عطر|ملابس|سيار/i.test(rawIndustry)
        ? "دروب شيبنج وإكسسوارات ذكية"
        : rawIndustry;
      const phone = String(args.phone || "").trim();
      const currentBrands = getUnifiedGrowthBrands();
      const isRawSentence =
        !rawBrandInput ||
        isRawPromptSentenceNotBrandName(rawBrandInput) ||
        /^(?:متجر|محل|شركة|موقع|تطبيق)?\s*(?:دروب\s*شيب|إ?لكتروني|تجارة\s*إلكترونية|dropship)/i.test(rawBrandInput);
      let target: any = !isRawSentence && rawBrandInput
        ? currentBrands.find(
            (b: any) =>
              String(b.id || "").toLowerCase() === rawBrandInput.toLowerCase() ||
              String(b.slug || "").toLowerCase() === rawBrandInput.toLowerCase() ||
              String(b.name || "").trim().toLowerCase() === rawBrandInput.toLowerCase()
          )
        : null;

      const flagship = resolveFlagshipTemplate(`${args.templateId || ""} ${industry} ${rawBrandInput} ${isDropshippingReq ? "متجر منتجات" : ""}`);
      const resolvedAppTpl = args.appTemplate
        ? classifyBrandArchetype({ appTemplate: String(args.appTemplate) })
        : isDropshippingReq
          ? "products_erp"
          : classifyBrandArchetype({
              templateId: String(args.templateId || flagship.templateKey),
              industry,
              businessType: industry,
              name: rawBrandInput,
            });

      if (!target) {
        if (!isBrandConfirmed && args.confirmed !== true) {
          const cleanProposed = extractCleanProposedBrandName(trimmedMsg, rawBrandInput);
          return {
            handled: true,
            earlyReturnOutput: buildConfirmBrandCreationOutput({
              brandName: cleanProposed || "براند جديد ذكي",
              industry,
              appTemplate: resolvedAppTpl,
              isDropshipping: isDropshippingReq,
              phone: String(args.phone || targetBrand?.phone || "").trim(),
              resolvedBrandId: targetBrand?.id || selectedBrandId,
            }),
          };
        }

        let chosenName = rawBrandInput;
        let chosenEnglishName = englishSlugInput;
        let chosenKit: any = null;
        if (isRawSentence || !chosenName) {
          chosenKit = await generateBrandingAndSocialKit({
            brandName: isDropshippingReq ? "نوفا ترند ستور" : "متجر ذكي جديد",
            category: industry,
            phone,
            isNewBusiness: true,
          });
          const suggestedAr = String(chosenKit?.suggestedNames?.[0]?.arabic || "").trim();
          const suggestedEn = String(chosenKit?.suggestedNames?.[0]?.english || chosenKit?.englishName || "").trim();
          const cand =
            suggestedAr &&
            suggestedAr !== industry &&
            !isRawPromptSentenceNotBrandName(suggestedAr) &&
            !/دروب\s*شيب|نشاط\s*تجاري/i.test(suggestedAr)
              ? suggestedAr
              : isDropshippingReq
                ? "نوفا ترند ستور"
                : "بيكسل مارت";
          chosenName = cand;
          if (!chosenEnglishName && suggestedEn && /^[a-zA-Z0-9\s-]+$/.test(suggestedEn)) {
            chosenEnglishName = suggestedEn;
          }
        }

        const cleanSlug =
          (chosenEnglishName ? transliterateArabicToSlug(chosenEnglishName) : transliterateArabicToSlug(chosenName)) ||
          `brand-${Date.now().toString(36)}`;
        const slugKey = normalizeSlugKey(cleanSlug);
        const hydratedCatalog = await generateIndustryCatalogWithAI({
          ai,
          brandName: chosenName,
          industry,
          appTemplate: resolvedAppTpl,
        });
        const erpProducts = mapCatalogItemsToErpProducts(hydratedCatalog, industry, chosenName);
        const heroImg = getIndustryHeroImage(industry, chosenName);
        const liveUrlNow = buildFlagshipTenantUrl(slugKey, resolvedAppTpl);

        const persisted: any = await syncBrandToAllEcosystems({
          id: slugKey.replace(/-/g, "_"),
          slug: slugKey,
          name: chosenName,
          englishName: englishSlugInput || slugKey,
          businessType: industry,
          phone,
          slogan: chosenKit?.slogan || `${chosenName} — الجودة والسرعة بأفضل سعر`,
          primaryColor: chosenKit?.colors?.primary || "#06b6d4",
          appTemplate: resolvedAppTpl,
          enableDropshipping: isDropshippingReq,
          storeType: isDropshippingReq ? "dropshipping" : "standard_ecommerce",
          productsCatalog: hydratedCatalog,
          heroImage: heroImg,
          vercelUrl: liveUrlNow,
          source: "Jarvis_Deploy_Brand_Web_App",
        });

        await saveTenantErpState(slugKey, {
          products: erpProducts,
          storefrontSettings: {
            companyName: chosenName,
            slogan: chosenKit?.slogan || `${chosenName} — الجودة والسرعة بأفضل سعر`,
            contactPhone: phone,
            whatsappPhone: phone,
            primaryColor: chosenKit?.colors?.primary || "#06b6d4",
          },
          appCustomization: {
            brandName: chosenName,
            primaryColor: chosenKit?.colors?.primary || "#06b6d4",
            enableDropshipping: isDropshippingReq,
            heroImage: heroImg,
          },
        });

        target = persisted?.brand || {
          id: slugKey.replace(/-/g, "_"),
          slug: slugKey,
          name: chosenName,
          englishName: englishSlugInput || slugKey,
          businessType: industry,
          appTemplate: resolvedAppTpl,
          enableDropshipping: isDropshippingReq,
        };
      }

      const slugKey = normalizeSlugKey(target.slug || target.id);
      const multiTenantUrl = buildFlagshipTenantUrl(slugKey, resolvedAppTpl);
      const verifiedErp = await loadTenantErpState(slugKey);
      const verifiedProductsCount = Array.isArray(verifiedErp?.products) ? verifiedErp.products.length : 0;

      const wantsDedicated = Boolean(
        args.dedicatedRepo === true ||
        args.planId === "enterprise_20000" ||
        args.planId === "sovereign_50000"
      );

      let deployRes: any = {
        ok: verifiedProductsCount > 0,
        dedicatedLiveUrl: multiTenantUrl,
        dedicatedRepoUrl: undefined,
        status: "live_multi_tenant",
        message: `تم تأسيس وإطلاق متجر "${target.name}" (${isDropshippingReq ? "دروب شيبنج" : "متجر إلكتروني"}) مع ${verifiedProductsCount} منتج جاهز على: ${multiTenantUrl}`,
      };
      if (wantsDedicated && process.env.GITHUB_TOKEN && process.env.VERCEL_TOKEN) {
        const { provisionDedicatedRepoAndVercel } = await import("../dedicatedDeployService");
        deployRes = await provisionDedicatedRepoAndVercel({
          brandId: target.id,
          englishSlug: englishSlugInput || target.englishName || slugKey,
          brandName: target.name,
          businessType: target.businessType || industry,
          phone: phone || target.phone,
          templateId: (args.templateId as any) || flagship.templateKey,
          appTemplate: resolvedAppTpl,
        });
      } else {
        try {
          persistBrandUpdateAcrossEcosystem(target.id, {
            vercelUrl: multiTenantUrl,
            appTemplate: resolvedAppTpl,
            enableDropshipping: isDropshippingReq,
          } as any);
        } catch {}
      }

      setTargetBrand(target);
      const backendExecutionResult = {
        success: Boolean(deployRes.ok && verifiedProductsCount > 0),
        brandId: target.id,
        brandName: target.name,
        brandSlug: slugKey,
        enableDropshipping: isDropshippingReq,
        verifiedProductsCount,
        liveStoreUrl: multiTenantUrl,
        dedicatedLiveUrl: deployRes.dedicatedLiveUrl,
        dedicatedRepoUrl: deployRes.dedicatedRepoUrl,
        status: deployRes.status,
        message: deployRes.message,
      };
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "OPEN_BRAND_HUB",
          brandId: target.id,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: {
          success: false,
          error: err?.message || "Failed to deploy brand web app to Vercel",
        },
      };
    }
  }

  if (callName === "update_brand_lifecycle_and_plan") {
    if (persona !== "tito") {
      return {
        handled: true,
        backendExecutionResult: { success: false, error: "Forbidden: Admin privileges required" },
      };
    }
    const backendExecutionResult = await executeRealJarvisEcosystemAction({
      actionType: "UPDATE_BRAND_LIFECYCLE_AND_PLAN",
      brandId: String(args.brandNameOrId || brandId),
      data: {
        canonicalId: args.brandNameOrId || brandId,
        lifecycleStage: args.lifecycleStage,
        accountOrigin: args.accountOrigin,
        planId: args.planId,
        planAmount: args.planAmount,
        titoStudioClinicId: args.titoStudioClinicId,
        agentBrandId: args.agentBrandId,
        appUrl: args.appUrl,
      },
    });
    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "OPEN_BRAND_HUB",
        brandId: String(args.brandNameOrId || brandId),
        result: backendExecutionResult,
      },
    };
  }

  return { handled: false };
}
