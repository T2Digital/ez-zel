import { executeRealJarvisEcosystemAction } from "../obsidianVaultService";
import { titoStudioApi } from "../titoStudioApiClient";
import { syncBrandToAllEcosystems } from "../universalBrandSync";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeStudioTool(ctx: JarvisToolExecutionContext): Promise<JarvisToolDispatchResult> {
  const {
    callName,
    args,
    persona,
    brandId,
    selectedBrandId,
    targetBrand,
    message,
    trimmedMsg,
    isBrandConfirmed,
    ai,
    modelCascade,
    withModelTimeout,
    resolveRealStudioClinicFromList,
    extractCleanProposedBrandName,
    buildConfirmBrandCreationOutput,
  } = ctx;

  if (callName === "launch_meta_ad") {
    const budgetEgp = Number(args.budgetEgp) || 2000;
    const backendExecutionResult = await executeRealJarvisEcosystemAction({
      actionType: "LAUNCH_META_AD",
      brandId,
      data: { budgetEgp },
    });
    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "TRIGGER_ACTION",
        action: "LAUNCH_CAMPAIGN",
        brandId,
        result: backendExecutionResult,
      },
    };
  }

  if (callName === "create_and_publish_post") {
    const publishNow = Boolean(args.publishNow);
    const dynamicTopic =
      String(args.topic || "").trim() ||
      `أقوى خدمات وعروض ${targetBrand.name} (${targetBrand.businessType || "خدمات احترافية"})`;

    let studioClinicId = String(brandId && brandId !== "tito_media" ? brandId : "brand_1779847291377");
    let matchedStudioBrand: any = null;
    try {
      const liveBrandsRes: any = await titoStudioApi.listBrands();
      const liveList = Array.isArray(liveBrandsRes?.brands) ? liveBrandsRes.brands : Array.isArray(liveBrandsRes) ? liveBrandsRes : [];
      const resolvedStudio = resolveRealStudioClinicFromList(liveList, brandId, targetBrand, message, args.brandNameOrId);
      studioClinicId = resolvedStudio.clinicId;
      matchedStudioBrand = resolvedStudio.matchedBrand;
    } catch {}

    const resolveConnectedPlatforms = (brandObj: any, isVideo: boolean): string[] => {
      const p: string[] = [];
      if (brandObj?.selectedMetaPage?.id || brandObj?.metaToken) p.push("facebook");
      if (brandObj?.selectedMetaPage?.instagram_business_account?.id || brandObj?.instagramAccountId) p.push("instagram");
      if (brandObj?.snapchatToken) p.push("snapchat");
      if (brandObj?.xToken) p.push("x");
      if (isVideo && brandObj?.tiktokToken) p.push("tiktok");
      if (isVideo && (brandObj?.hasYoutubeToken || brandObj?.youtubeToken || (brandObj?.youtubeChannels?.length || 0) > 0)) p.push("youtube");
      return p;
    };

    if (
      publishNow &&
      !/فكرة|صمم|اعمل|جديد|توليد|باقات|عن /i.test(message) &&
      /انشر|نزل البوست/i.test(message)
    ) {
      try {
        const targetPlatforms = resolveConnectedPlatforms(matchedStudioBrand, false);
        const pubRes = await titoStudioApi.executeRemoteAction("publish.multi_platform", studioClinicId, {
          platforms: targetPlatforms,
        });
        const embedUrl = titoStudioApi.buildStudioEmbedUrl("showroom", studioClinicId);
        return {
          handled: true,
          backendExecutionResult: pubRes,
          executedAction: {
            type: "STUDIO_EMBED_VIEW",
            view: "showroom",
            clinicId: studioClinicId,
            embedUrl,
            actionExecuted: "publish.multi_platform",
            result: pubRes,
          },
        };
      } catch (pubErr: any) {
        return {
          handled: true,
          backendExecutionResult: { success: false, message: `تعذر النشر عبر تيتو ستوديو: ${pubErr?.message}` },
        };
      }
    }

    const targetPlatforms = resolveConnectedPlatforms(matchedStudioBrand, false);
    let customHook = `🚀 ${dynamicTopic}`;
    let customCaption = dynamicTopic;
    let publicMediaUrl = "";
    let studioSavedId = "";
    let studioDesignWarning: string | undefined;

    try {
      const studioDesignRes: any = await titoStudioApi.executeRemoteAction("content.generate_design", studioClinicId, {
        topic: dynamicTopic,
        prompt: message,
        textMode: /كتابة على التصميم|اكتب على الصورة|بكتابة مدمجة/i.test(message) ? "integrated_ad" : "clean_raw",
        platforms: targetPlatforms.length > 0 ? targetPlatforms : ["instagram", "facebook"],
        saveToCalendar: true,
        sendToShowroom: true,
        status: publishNow && targetPlatforms.length > 0 ? "published" : "scheduled",
      });
      const designResult = studioDesignRes?.result || studioDesignRes?.data || studioDesignRes || {};
      if (designResult?.copy?.hook) customHook = designResult.copy.hook;
      else if (designResult?.copy?.title) customHook = designResult.copy.title;
      if (designResult?.copy?.caption) customCaption = designResult.copy.caption;
      if (designResult?.visualUrl) publicMediaUrl = String(designResult.visualUrl);
      if (designResult?.savedId) studioSavedId = String(designResult.savedId);
    } catch (studioErr: any) {
      studioDesignWarning = studioErr?.message;
      console.warn("[Jarvis Brain -> Tito Studio content.generate_design] warning:", studioDesignWarning);
    }

    const isT2Flagship =
      String(targetBrand.id || "").toLowerCase().replace(/[\s_-]+/g, "") === "t2digitalos" ||
      String(studioClinicId || "").toLowerCase().replace(/[\s_-]+/g, "") === "t2digitalos";
    const resolvedBrandPhone = isT2Flagship ? "" : String(targetBrand.phone || targetBrand.whatsapp || "").trim();
    const ctaContactLine = isT2Flagship
      ? "https://t2os.app"
      : resolvedBrandPhone || "t2os.app";

    if (!customCaption || customCaption === dynamicTopic || customCaption.length < 35) {
      try {
        const generated = await withModelTimeout(
          ai.models.generateContent({
            model: modelCascade[0] || "gemini-3.5-flash-lite",
            contents: `اكتب JSON فقط (بدون Markdown) لمنشور سوشيال احترافي باللهجة المصرية لبراند "${targetBrand.name}" (${targetBrand.businessType || "حلول رقمية وتسويق"}) عن الموضوع التالي: "${dynamicTopic}" (الطلب الأصلي: "${message}").
المفاتيح المطلوبة: {"hook": "عنوان جذاب قصير من 5-8 كلمات", "caption": "نص منشور تسويقي مقنع من 2-3 سطور بدون أي ذكر لـ 25% عربون، مع دعوة للتواصل على ${ctaContactLine}"}.`,
            config: { responseMimeType: "application/json" },
          }),
          12000
        );
        if (generated?.text) {
          const parsed = JSON.parse(String(generated.text).replace(/```json|```/gi, "").trim());
          if (parsed?.hook) customHook = String(parsed.hook).trim();
          if (parsed?.caption) customCaption = String(parsed.caption).trim();
        }
      } catch {
        customHook = `${targetBrand.name} — ${dynamicTopic}`.slice(0, 72);
        customCaption = `${dynamicTopic}\n\nمع ${targetBrand.name} ومنظومة T2OS من تيتو ديجيتال: تشغيل متكامل بالذكاء الاصطناعي لمتجرك، محتواك، ومبيعاتك على واتساب 24/7.\n💬 تواصل معنا الآن: ${ctaContactLine}`;
      }
    }

    let backendExecutionResult: any = await executeRealJarvisEcosystemAction({
      actionType: "CREATE_CUSTOM_STUDIO_POST",
      brandId,
      data: {
        topic: dynamicTopic,
        customHook,
        customCaption,
        visualUrl: publicMediaUrl || undefined,
        publishNow,
      },
    });
    const studioBaseUrl = (process.env.TITO_STUDIO_PUBLIC_URL || "https://studio.t2os.app").replace(/\/+$/, "");
    const postPreviewUrl = studioSavedId
      ? `${studioBaseUrl}/?clinicId=${encodeURIComponent(studioClinicId)}&contentId=${encodeURIComponent(studioSavedId)}`
      : `${studioBaseUrl}/?clinicId=${encodeURIComponent(studioClinicId)}&tab=showroom`;

    backendExecutionResult = {
      ...backendExecutionResult,
      brandId: targetBrand.id,
      brandName: targetBrand.name,
      studioClinicId,
      studioSavedId,
      postPreviewUrl,
      openStudioTab: studioSavedId ? "studio_post_preview" : "studio_showroom",
      visualUrl: publicMediaUrl,
      studioDesignWarning,
      post: {
        ...(backendExecutionResult?.post || {}),
        id: studioSavedId || backendExecutionResult?.post?.id,
        brandId: targetBrand.id,
        brandName: targetBrand.name,
        brandPhone: resolvedBrandPhone,
        hook: customHook,
        caption: customCaption,
        postPreviewUrl,
        visualUrl: publicMediaUrl || backendExecutionResult?.post?.visualUrl || undefined,
      },
    };

    if (publishNow) {
      if (targetPlatforms.length === 0) {
        backendExecutionResult = {
          ...backendExecutionResult,
          pokaYokeBlocked: true,
          studioClinicId,
          message: `تم تجهيز التصميم والنص لبراند (${targetBrand?.name || studioClinicId}) وعرضه أمامك للمراجعة، ولكن لا توجد صفحات فيسبوك/إنستجرام مربوطة لهذا البراند بعد — اربط الصفحة من الإعدادات ثم اضغط انشره الآن.`,
        };
      } else if (!publicMediaUrl) {
        backendExecutionResult = {
          ...backendExecutionResult,
          pokaYokeBlocked: true,
          studioClinicId,
          message: `تم حفظ نص المنشور لبراند (${targetBrand?.name || studioClinicId})، وتم إيقاف النشر المباشر مؤقتاً لحين اعتماد التصميم المرئي في الاستوديو.`,
        };
      } else {
        try {
          const studioDispatchRes = await titoStudioApi.executeRemoteAction("publish.multi_platform", studioClinicId, {
            itemId: studioSavedId || undefined,
            title: customHook,
            caption: customCaption || dynamicTopic,
            mediaUrl: publicMediaUrl,
            platforms: targetPlatforms,
          });
          backendExecutionResult = {
            ...backendExecutionResult,
            studioClinicId,
            targetPlatforms,
            studioDispatchRes,
            publishResult: studioDispatchRes,
          };
        } catch (pubErr: any) {
          backendExecutionResult = {
            ...backendExecutionResult,
            studioClinicId,
            targetPlatforms,
            studioPublishError: pubErr?.message,
          };
        }
      }
    }

    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "SWITCH_TAB",
        tab: "content_post_card",
        brandId: targetBrand.id,
        brandName: targetBrand.name,
        clinicId: studioClinicId,
        actionExecuted: publishNow ? "publish.multi_platform" : "content.generate_design",
        result: backendExecutionResult,
      },
    };
  }

  if (callName === "tito_studio_brand_manager") {
    try {
      let backendExecutionResult: any = null;
      if (args.action === "list_brands") {
        backendExecutionResult = await titoStudioApi.listBrands();
      } else if (args.action === "create_brand") {
        const cleanCandidate = extractCleanProposedBrandName(trimmedMsg, String(args.brandNameOrId || ""));
        const name = cleanCandidate || "براند جديد ذكي";
        if (!isBrandConfirmed && args.confirmed !== true) {
          return {
            handled: true,
            earlyReturnOutput: buildConfirmBrandCreationOutput({
              brandName: cleanCandidate || "براند جديد ذكي",
              industry: args.industry,
              isDropshipping: /دروب\s*شيب|dropship/i.test(`${args.industry || ""} ${trimmedMsg}`),
              phone: args.phone || targetBrand?.phone || "",
              resolvedBrandId: targetBrand?.id || selectedBrandId,
            }),
          };
        }
        const safePhone = args.phone || targetBrand?.phone || "";
        backendExecutionResult = await titoStudioApi.createBrand({
          name,
          industry: args.industry || "general",
          dialect: "egyptian",
          primaryColor: args.primaryColor || "#00f0ff",
          phone: safePhone,
          description: args.description || `نشاط ${name} المتكامل`,
        });
        await syncBrandToAllEcosystems({
          id: backendExecutionResult?.id,
          name,
          businessType: args.industry || "نشاط تجاري",
          phone: safePhone,
          primaryColor: args.primaryColor || "#00f0ff",
          source: "Jarvis_TitoStudio_Create",
        });
      } else if (args.action === "update_brand") {
        backendExecutionResult = await titoStudioApi.updateBrand(brandId, {
          ...(args.primaryColor ? { primaryColor: args.primaryColor } : {}),
          ...(args.phone ? { phone: args.phone } : {}),
        });
      } else if (args.action === "generate_brand_kit") {
        backendExecutionResult = await titoStudioApi.generateBrandKit({
          brandName: targetBrand.name,
          industry: args.industry || targetBrand.businessType || "خدمات",
          currentDescription: args.description || targetBrand.name,
          dialect: "egyptian",
        });
      } else if (args.action === "scrape_url" && args.url) {
        backendExecutionResult = await titoStudioApi.scrapeUrlToBrand(args.url, brandId);
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "TITO_STUDIO_ACTION",
          module: "brands",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `تعذر تنفيذ أمر البراند في ستوديو: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_content_and_recycle") {
    try {
      let backendExecutionResult: any = null;
      if (args.action === "list_content") {
        backendExecutionResult = await titoStudioApi.listContent(brandId);
      } else if (args.action === "recycle_30_days") {
        let targetContentId = args.contentId;
        if (!targetContentId) {
          const list = await titoStudioApi.listContent(brandId);
          targetContentId = list?.items?.[0]?.id;
        }
        if (targetContentId) {
          backendExecutionResult = await titoStudioApi.recycleContent(targetContentId, Number(args.daysAhead) || 30);
        } else {
          backendExecutionResult = { success: false, message: `لا توجد منشورات سابقة لبراند ${targetBrand.name} لإعادة تدويرها.` };
        }
      } else if (args.action === "delete_content" && args.contentId) {
        backendExecutionResult = await titoStudioApi.deleteContent(args.contentId);
      } else if (args.action === "check_due_queue") {
        backendExecutionResult = await titoStudioApi.processScheduledPosts();
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "SWITCH_TAB",
          tab: "studio_calendar",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `خطأ في إدارة محتوى ستوديو: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_ideas_and_appointments") {
    try {
      let backendExecutionResult: any = null;
      if (args.action === "list_ideas") {
        backendExecutionResult = await titoStudioApi.listIdeas(brandId);
      } else if (args.action === "create_idea") {
        backendExecutionResult = await titoStudioApi.createIdea({
          clinicId: brandId,
          title: args.title || `فكرة تسويقية لـ ${targetBrand.name}`,
          description: args.description || message,
          type: "video",
        });
      } else if (args.action === "list_appointments") {
        backendExecutionResult = await titoStudioApi.listAppointments(brandId);
      } else if (args.action === "create_appointment") {
        backendExecutionResult = await titoStudioApi.createAppointment({
          clinicId: brandId,
          patientName: args.patientName || "عميل جديد",
          phone: args.phone || "01000000000",
          service: args.service || "استشارة وحجز",
          date: args.date,
          time: args.time,
          status: args.status || "pending",
        });
      } else if (args.action === "update_appointment" && args.appointmentId) {
        backendExecutionResult = await titoStudioApi.updateAppointment(args.appointmentId, {
          status: args.status || "confirmed",
        });
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "TITO_STUDIO_ACTION",
          module: "ideas_appointments",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `خطأ في بنك الأفكار/الحجوزات: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_autopilot_and_trends") {
    try {
      let backendExecutionResult: any = null;
      if (args.action === "run_autopilot") {
        backendExecutionResult = await titoStudioApi.runAutopilot(brandId);
      } else if (args.action === "virtual_browse_trends") {
        backendExecutionResult = await titoStudioApi.runVirtualBrowse(
          brandId,
          args.queryFocus || `${targetBrand.name} ${targetBrand.businessType || ""} 2026`
        );
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "SWITCH_TAB",
          tab: "studio_calendar",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `خطأ في تشغيل الأوتوبايلوت: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_omnichannel_publish") {
    try {
      let studioClinicId = String(
        targetBrand?.titoStudioClinicId || (brandId === "tito_media" ? "brand_1779847291377" : brandId)
      );
      try {
        const liveBrandsRes: any = await titoStudioApi.listBrands();
        const liveList = Array.isArray(liveBrandsRes?.brands)
          ? liveBrandsRes.brands
          : Array.isArray(liveBrandsRes)
            ? liveBrandsRes
            : [];
        if (liveList.length > 0) {
          studioClinicId = resolveRealStudioClinicFromList(
            liveList,
            brandId,
            targetBrand,
            message,
            args.brandNameOrId
          ).clinicId;
        }
      } catch {}

      let backendExecutionResult: any = null;
      if (args.action === "publish_tiktok") {
        backendExecutionResult = await titoStudioApi.publishTikTok({
          clinicId: studioClinicId,
          videoUrl: args.mediaUrl || "https://cdn.mybrand.com/media/reel.mp4",
          title: args.title || targetBrand.name,
          caption: args.caption || message,
        });
      } else if (args.action === "publish_youtube") {
        backendExecutionResult = await titoStudioApi.publishYouTube({
          clinicId: studioClinicId,
          channelId: args.channelId || undefined,
          videoUrl: args.mediaUrl || "https://cdn.mybrand.com/media/short.mp4",
          title: args.title || targetBrand.name,
          description: args.caption || message,
        });
      } else if (args.action === "get_youtube_analytics") {
        backendExecutionResult = await titoStudioApi.getYouTubeAnalytics(studioClinicId, args.channelId || undefined);
      } else if (args.action === "get_meta_analytics") {
        backendExecutionResult = await titoStudioApi.getMetaPageInsights(studioClinicId);
      } else if (args.action === "publish_snapchat") {
        backendExecutionResult = await titoStudioApi.publishSnapchat({
          clinicId: brandId,
          mediaUrl: args.mediaUrl || "https://cdn.mybrand.com/media/snap.mp4",
          caption: args.caption || message,
        });
      } else if (args.action === "publish_x") {
        backendExecutionResult = await titoStudioApi.publishX({
          clinicId: brandId,
          caption: args.caption || message,
        });
      } else if (args.action === "publish_google_business") {
        backendExecutionResult = await titoStudioApi.publishGoogleBusiness({
          clinicId: brandId,
          caption: args.caption || message,
          mediaUrl: args.mediaUrl || undefined,
          topicType: "STANDARD",
        });
      } else if (args.action === "list_google_reviews") {
        backendExecutionResult = await titoStudioApi.listGoogleBusinessReviews(brandId);
      } else if (args.action === "reply_google_review" && args.reviewId) {
        backendExecutionResult = await titoStudioApi.replyGoogleBusinessReview({
          clinicId: brandId,
          reviewId: args.reviewId,
          comment: args.commentText,
          reviewerName: args.reviewerName,
          replyText: args.caption,
          autoGenerateAiReply: !args.caption,
        });
      } else if (args.action === "reply_snapchat_comment") {
        backendExecutionResult = await titoStudioApi.replySnapchatComment({
          clinicId: brandId,
          commentId: args.commentId,
          senderName: args.reviewerName,
          commentText: args.commentText || message,
          replyText: args.caption,
          autoGenerateAiReply: !args.caption,
        });
      } else if (args.action === "list_comments" && args.pageId) {
        backendExecutionResult = await titoStudioApi.getMetaComments(args.pageId);
      } else if (args.action === "reply_comment" && args.commentId) {
        backendExecutionResult = await titoStudioApi.replyMetaComment({
          commentId: args.commentId,
          message: args.caption || "أهلاً بحضرتك! تم إرسال التفاصيل على الخاص.",
        });
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "TITO_STUDIO_ACTION",
          module: "omnichannel_publish",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `خطأ في النشر متعدد المنصات: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_ads_and_sales_radar") {
    try {
      let backendExecutionResult: any = null;
      if (args.action === "list_leads") {
        backendExecutionResult = await titoStudioApi.listLeads(brandId);
      } else if (args.action === "analyze_lead_comment") {
        backendExecutionResult = await titoStudioApi.analyzeLeadComment({
          comment: args.comment || message,
          clinic: {
            id: brandId,
            name: targetBrand.name,
            industry: targetBrand.businessType,
            whatsappNumber: targetBrand.phone,
          },
        });
      } else if (args.action === "generate_ai_ad") {
        backendExecutionResult = await titoStudioApi.generateMetaAdCampaign({
          campaignName: args.campaignName || `حملة ${targetBrand.name}`,
          dailyBudget: Number(args.dailyBudget) || 500,
          clinicId: brandId,
          dialect: "egyptian",
        });
      } else if (args.action === "list_campaigns") {
        backendExecutionResult = await titoStudioApi.listMetaCampaigns(brandId);
      } else if (args.action === "toggle_campaign" && args.campaignId) {
        backendExecutionResult = await titoStudioApi.setMetaCampaignStatus({
          metaCampaignId: args.campaignId,
          status: args.campaignStatus || "ACTIVE",
        });
      } else if (args.action === "get_insights" && args.campaignId) {
        backendExecutionResult = await titoStudioApi.getMetaInsights(args.campaignId);
      } else if (args.action === "send_whatsapp" && args.phone) {
        backendExecutionResult = await titoStudioApi.sendStudioWhatsApp(
          args.phone,
          args.message || `أهلاً بحضرتك من ${targetBrand.name}!`
        );
      } else if (args.action === "test_alert") {
        backendExecutionResult = await titoStudioApi.sendAlertTest(
          brandId,
          args.message || `اختبار تنبيه فوري من جارفيس لبراند ${targetBrand.name}`
        );
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "TITO_STUDIO_ACTION",
          module: "ads_sales_radar",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `خطأ في رادار المبيعات أو الإعلانات: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_media_studio") {
    try {
      let backendExecutionResult: any = null;
      if (args.action === "generate_image") {
        backendExecutionResult = await titoStudioApi.generateGeminiImage(
          args.prompt || `Commercial advertising visual for ${targetBrand.name}, luxury lighting`
        );
      } else if (args.action === "start_veo_video") {
        backendExecutionResult = await titoStudioApi.startVeoVideo(
          args.prompt || `Cinematic 9:16 vertical reel for ${targetBrand.name}`
        );
      } else if (args.action === "check_veo_video" && args.operationName) {
        backendExecutionResult = await titoStudioApi.checkVeoOperation(args.operationName);
      } else if (args.action === "zain_copilot") {
        backendExecutionResult = await titoStudioApi.zainCopilotChat(
          args.prompt || message,
          { name: targetBrand.name, industry: targetBrand.businessType }
        );
      }
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "TITO_STUDIO_ACTION",
          module: "media_studio",
          brandId,
          result: backendExecutionResult,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `خطأ في استوديو الميديا 3D: ${err?.message}` },
      };
    }
  }

  if (callName === "tito_studio_remote_execute") {
    if (persona === "visitor") {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: "هذه الميزة متاحة للأعضاء والمديرين فقط. سجل دخولك أو فعّل التجربة المجانية أولاً." },
      };
    }
    try {
      let actionName = String(args.action || "calendar.schedule_post").trim();
      if (persona !== "tito" && (actionName === "brand.delete" || actionName.startsWith("admin."))) {
        return {
          handled: true,
          backendExecutionResult: { success: false, message: "هذا الإجراء متاح للمدير العام فقط." },
        };
      }
      const embedView = String(
        args.embedView ||
          (actionName.startsWith("showroom")
            ? "showroom"
            : actionName.startsWith("research")
              ? "marketResearch"
              : actionName.startsWith("drama")
                ? "dramaFilm"
                : actionName.startsWith("autopilot")
                  ? "workflowStudio"
                  : actionName.startsWith("metaAds")
                    ? "metaAds"
                    : "calendar")
      ).trim();
      if (actionName === "ui.navigate" && embedView === "showroom" && /صمم|تصميم|اعمل بوست|بوست جديد|جديد/i.test(message)) {
        actionName = "content.generate_design";
      }

      let clinicId = String(brandId && brandId !== "tito_media" ? brandId : "brand_1779847291377");
      try {
        const liveBrandsRes: any = await titoStudioApi.listBrands();
        const liveList = Array.isArray(liveBrandsRes?.brands) ? liveBrandsRes.brands : Array.isArray(liveBrandsRes) ? liveBrandsRes : [];
        const resolvedStudio = resolveRealStudioClinicFromList(
          liveList,
          brandId,
          targetBrand,
          persona === "tito" ? message : "",
          persona === "tito" ? args.brandNameOrId : undefined
        );
        clinicId = resolvedStudio.clinicId;
      } catch {}

      let parsedPayload: Record<string, any> = {};
      if (args.payloadJson) {
        try { parsedPayload = JSON.parse(String(args.payloadJson)); } catch {}
      }

      const remoteRes = await titoStudioApi.executeRemoteAction(actionName, clinicId, parsedPayload);
      const embedUrl = titoStudioApi.buildStudioEmbedUrl(embedView, clinicId);

      const backendExecutionResult = {
        success: true,
        clinicId,
        action: actionName,
        embedUrl,
        data: remoteRes,
        message: remoteRes?.message || `تم تنفيذ (${actionName}) عبر تيتو ستوديو للبراند (${clinicId}) وتجهيز شاشة (${embedView}) للاعتماد والنشر!`,
      };
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "STUDIO_EMBED_VIEW",
          view: embedView,
          clinicId,
          embedUrl,
          actionExecuted: actionName,
          result: remoteRes,
        },
      };
    } catch (err: any) {
      const fallbackClinicId = String(brandId && brandId !== "tito_media" ? brandId : "brand_1779847291377");
      const fallbackEmbedView = String(args.embedView || "generator").trim();
      const fallbackEmbedUrl = titoStudioApi.buildStudioEmbedUrl(fallbackEmbedView, fallbackClinicId);
      return {
        handled: true,
        backendExecutionResult: {
          success: false,
          embedUrl: fallbackEmbedUrl,
          message: `تعذر تنفيذ الأمر الخلفي (${err?.message})، لكن تم فتح شاشة (${fallbackEmbedView}) في تيتو ستوديو مباشرة لتكمل منها فوراً.`,
        },
        executedAction: {
          type: "STUDIO_EMBED_VIEW",
          view: fallbackEmbedView,
          clinicId: fallbackClinicId,
          embedUrl: fallbackEmbedUrl,
          actionExecuted: String(args.action || "ui.navigate"),
        },
      };
    }
  }

  return { handled: false };
}
