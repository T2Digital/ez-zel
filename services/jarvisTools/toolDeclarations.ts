import { Type, FunctionDeclaration } from "@google/genai";

export const JARVIS_BRAIN_TOOLS: FunctionDeclaration[] = [
  {
    name: "update_store_catalog",
    description:
      "إضافة أو تعديل منتج أو خدمة أو باقة وحفظها فوراً في كتالوج المتجر السحابي (Cloud ERP). إذا ذكر المستخدم اسم براند جديد غير مسجل بعد (مثل 'نوفا جير') تنشئه هذه الأداة تلقائياً وتضيف المنتج إليه فوراً — نفّذها مباشرة بدون أسئلة توضيحية.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو المتجر كما ذكره المستخدم (حتى لو كان براند جديد لم يُسجّل بعد) أو المعرف الحالي.",
        },
        serviceName: {
          type: Type.STRING,
          description: "اسم الخدمة أو المنتج المطلوب إضافته أو تعديله.",
        },
        servicePrice: {
          type: Type.STRING,
          description: "سعر المنتج أو الخدمة بالجنيه المصري (مثال: '349 ج.م').",
        },
      },
      required: ["serviceName"],
    },
  },
  {
    name: "update_bot_instructions",
    description:
      "تعديل أو تحديث تعليمات أو برومبت أو أسلوب رد وكيل الواتساب الذكي (Tito Agent) الخاص ببراند معين.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو المعرف الخاص به.",
        },
        systemInstruction: {
          type: Type.STRING,
          description: "التعليمات الجديدة لوكيل الواتساب.",
        },
      },
      required: ["systemInstruction"],
    },
  },
  {
    name: "create_and_publish_post",
    description:
      "إنشاء فكرة بوست أو منشور تسويقي في تيتو ستوديو لبراند معين، مع خيار النشر الفوري على ميتا أو الجدولة.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو المعرف الخاص به.",
        },
        topic: {
          type: Type.STRING,
          description: "موضوع أو فكرة المنشور المطلوب إنشاؤه للبراند.",
        },
        publishNow: {
          type: Type.BOOLEAN,
          description: "true إذا طلب المستخدم النشر فوراً الآن، false إذا طلب الإنشاء أو الجدولة فقط.",
        },
      },
      required: ["publishNow"],
    },
  },
  {
    name: "launch_meta_ad",
    description:
      "إطلاق حملة إعلانية ممولة على فيسبوك وإنستجرام (Click-to-WhatsApp) بميزانية محددة لبراند معين.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو المعرف الخاص به.",
        },
        budgetEgp: {
          type: Type.NUMBER,
          description: "ميزانية الإعلان بالجنيه المصري (الافتراضي 2000 إذا لم يحدد المستخدم).",
        },
      },
      required: ["budgetEgp"],
    },
  },
  {
    name: "navigate_jarvis_ui",
    description:
      "التحكم في واجهة جارفيس: استخدم SWITCH_BRAND عندما يطلب المستخدم الانتقال لبراند معين أو فتح شاشة/لوحة براند كذا (سيفتح شاشة البراند الشاملة ذات الأركان الأربعة في مربع العرض مكان الشبكة)، أو SWITCH_TAB لتبديل التبويب، أو OPEN_MODAL لربط واتساب/ميتا. لا تستخدم OPEN_BRAND_SUPER_WINDOW إلا إذا طلب المستخدم نافذة القيادة المتعددة بالاسم.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        actionType: {
          type: Type.STRING,
          enum: ["SWITCH_BRAND", "SWITCH_TAB", "OPEN_MODAL", "TOGGLE_BOT", "OPEN_BRAND_SUPER_WINDOW"],
          description: "نوع إجراء الواجهة المطلوب.",
        },
        tab: {
          type: Type.STRING,
          enum: [
            "obsidian_graph",
            "mind_map",
            "studio_calendar",
            "content_post_card",
            "agent_fleet",
            "app_cloner",
            "ad_launcher",
            "vault_crm",
            "agency_overview",
            "trading_desk",
          ],
          description: "اسم التبويب المطلوب عند اختيار SWITCH_TAB.",
        },
        modal: {
          type: Type.STRING,
          enum: ["whatsapp_connect", "meta_connect"],
          description: "اسم النافذة المنبثقة عند اختيار OPEN_MODAL.",
        },
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو المعرف المرتبط بالإجراء.",
        },
        botStatus: {
          type: Type.STRING,
          enum: ["paused", "active"],
          description: "حالة البوت عند اختيار TOGGLE_BOT.",
        },
      },
      required: ["actionType"],
    },
  },
  {
    name: "toggle_matrix_wall",
    description:
      "حصري للماستر تيتو: فتح أو إغلاق شاشة المراقبة الموحدة Matrix Wall (/wall-matrix) بملء الشاشة بدون تبويبات.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, enum: ["open", "close"], description: "open لفتح الشاشة أو close لإغلاقها" },
      },
      required: ["action"],
    },
  },
  {
    name: "switch_workspace_scope",
    description:
      "حصري للماستر تيتو: التبديل بين وضع القيادة الشاملة للمنظومة ('global') أو الدخول لبراند محدد ('brand').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        scope: { type: Type.STRING, enum: ["global", "brand"] },
        brandNameOrId: { type: Type.STRING, description: "اسم البراند عند اختيار scope=brand" },
      },
      required: ["scope"],
    },
  },
  {
    name: "analyze_market_technicals",
    description:
      "حصري للماستر تيتو: تحليل فني حي وحقيقي بالشموع ومؤشرات EMA20/EMA50/RSI-14/MACD والدعوم والمقاومات لأي عملة رقمية أو الذهب XAUUSD أو الفوركس أو نازداك.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        symbol: { type: Type.STRING, description: "رمز الأصل المالي مثل BTCUSDT أو ETHUSDT أو XAUUSD أو EURUSD أو NAS100" },
        interval: { type: Type.STRING, enum: ["15m", "1h", "4h", "1d"], description: "الإطار الزمني للتحليل" },
      },
      required: ["symbol"],
    },
  },
  {
    name: "open_live_trading_chart",
    description:
      "حصري للماستر تيتو: فتح غرفة التداول الحية (TradingView Interactive Chart) على العملة والإطار الزمني المطلوب داخل نواة جارفيس.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        symbol: { type: Type.STRING, description: "رمز الأصل المالي مثل BTCUSDT أو XAUUSD أو EURUSD" },
        interval: { type: Type.STRING, enum: ["15m", "1h", "4h", "1d"], description: "الإطار الزمني" },
      },
      required: ["symbol"],
    },
  },
  {
    name: "record_visitor_diagnostic",
    description:
      "تسجيل بيانات التشخيص للزائر الجديد (هل لديه نشاط قائم، موقع، صفحات تواصل اجتماعي، مجاله، ورقم هاتفه) أثناء الحوار الاستشاري.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        hasExistingBusiness: { type: Type.BOOLEAN },
        hasWebsite: { type: Type.BOOLEAN },
        hasSocialPages: { type: Type.BOOLEAN },
        industry: { type: Type.STRING },
        businessName: { type: Type.STRING },
        phone: { type: Type.STRING },
      },
    },
  },
  {
    name: "tito_studio_brand_manager",
    description:
      "إدارة البراندات في تيتو ستوديو السحابي: جلب البراندات، إنشاء براند جديد ومزامنته، تحديث بياناته، توليد ميثاق الهوية (Brand Kit: الرسالة والرؤية والألوان)، أو استخلاص بيانات موقع منافس/عميل من رابط URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["list_brands", "create_brand", "update_brand", "generate_brand_kit", "scrape_url"],
        },
        brandNameOrId: { type: Type.STRING },
        industry: { type: Type.STRING },
        phone: { type: Type.STRING },
        primaryColor: { type: Type.STRING },
        description: { type: Type.STRING },
        url: { type: Type.STRING },
      },
      required: ["action"],
    },
  },
  {
    name: "tito_studio_content_and_recycle",
    description:
      "إدارة التقويم والمحتوى في تيتو ستوديو: استعراض المنشورات، إعادة تدوير منشور بعد 30 يوم بهوك ذكي جديد، حذف منشور، أو فحص طابور المنشورات المستحقة للنشر.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["list_content", "recycle_30_days", "delete_content", "check_due_queue"],
        },
        brandNameOrId: { type: Type.STRING },
        contentId: { type: Type.STRING },
        daysAhead: { type: Type.NUMBER },
      },
      required: ["action"],
    },
  },
  {
    name: "tito_studio_ideas_and_appointments",
    description:
      "إدارة بنك الأفكار التسويقية وحجوزات ومواعيد العملاء في تيتو ستوديو: إضافة أو عرض الأفكار، استعراض الحجوزات، تسجيل حجز عميل جديد، أو تأكيد/إلغاء حجز.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["list_ideas", "create_idea", "list_appointments", "create_appointment", "update_appointment"],
        },
        brandNameOrId: { type: Type.STRING },
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        patientName: { type: Type.STRING },
        phone: { type: Type.STRING },
        service: { type: Type.STRING },
        date: { type: Type.STRING },
        time: { type: Type.STRING },
        appointmentId: { type: Type.STRING },
        status: { type: Type.STRING, enum: ["pending", "confirmed", "cancelled", "completed"] },
      },
      required: ["action"],
    },
  },
  {
    name: "tito_studio_autopilot_and_trends",
    description:
      "تشغيل الأوتوبايلوت في تيتو ستوديو لتوليد مسودة تلقائية أو التصفح السحابي الافتراضي لاقتناص تريندات السوق وتحويلها لمحتوى جاهز.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["run_autopilot", "virtual_browse_trends"],
        },
        brandNameOrId: { type: Type.STRING },
        queryFocus: { type: Type.STRING, description: "موضوع التريند أو البحث المطلوب اقتناصه." },
      },
      required: ["action"],
    },
  },
  {
    name: "tito_studio_omnichannel_publish",
    description:
      "النشر الفوري على جميع المنصات المفعلة (فيسبوك، إنستجرام، تيك توك، يوتيوب شورتس، سناب شات، جوجل بزنس وخرائط جوجل Google Business & Maps، منصة X) أو جلب تحليلات وإحصائيات قنوات يوتيوب الحقيقية (get_youtube_analytics) أو إحصائيات فيسبوك وإنستجرام الحقيقية (get_meta_analytics: المتابعين، المعجبين، أعلى منشور وتفاعل)، أو جلب والرد الذكي على تعليقات ميتا وسناب شات وتقييمات خرائط جوجل.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: [
            "publish_tiktok",
            "publish_youtube",
            "get_youtube_analytics",
            "get_meta_analytics",
            "publish_snapchat",
            "publish_x",
            "publish_google_business",
            "list_comments",
            "reply_comment",
            "reply_snapchat_comment",
            "list_google_reviews",
            "reply_google_review",
          ],
        },
        brandNameOrId: { type: Type.STRING },
        channelId: { type: Type.STRING },
        caption: { type: Type.STRING },
        title: { type: Type.STRING },
        mediaUrl: { type: Type.STRING },
        commentId: { type: Type.STRING },
        pageId: { type: Type.STRING },
        reviewId: { type: Type.STRING },
        reviewerName: { type: Type.STRING },
        commentText: { type: Type.STRING },
      },
      required: ["action"],
    },
  },
  {
    name: "onboard_new_client_brand",
    description:
      "أداة تأسيس العميل والبراند الجديد من الصفر: تقترح على العميل 3 أسماء براند مميزة ليختار منها + 3 سلوجانات بيعية رنانة + تصمم له شعاراً حقيقياً بالذكاء الاصطناعي (AI Logo) + ترشح له تطبيق الويب المناسب (Battah للمنتجات أو Clean Master للخدمات) + تجهز خطوة ربط واتساب وباقي المنصات المفعلة.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        businessIdeaOrName: { type: Type.STRING, description: "فكرة النشاط أو الاسم المبدئي أو مجال العمل" },
        category: { type: Type.STRING, description: "نوع النشاط (بيع منتجات أم حجز خدمات، ومجاله التخصصي)" },
        phone: { type: Type.STRING, description: "رقم واتساب/هاتف العميل إن وجد" },
        isNewBusiness: { type: Type.BOOLEAN, description: "true إذا كان بيزنس جديد من الصفر" },
        provisionWebApp: { type: Type.BOOLEAN, description: "true إذا طلب العميل إطلاق تطبيق الويب فوراً على Vercel" },
      },
      required: ["category"],
    },
  },
  {
    name: "deploy_brand_web_app",
    description:
      "بناء ونشر متجر إلكتروني كامل أو متجر دروب شيبنج أو تطبيق ويب مستقل للبراند (مع 6 منتجات بالصور والأسعار ومزامنة Cloud ERP). استخدم هذه الأداة فوراً عند طلب إنشاء متجر إلكتروني أو دروب شيبنج حتى لو لم يذكر المستخدم اسم البراند — سيبتكر النظام اسماً تجارياً قصيراً تلقائياً.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandIdOrName: { type: Type.STRING, description: "اختياري: اسم البراند أو معرفه، أو اتركه فارغاً ليبتكر النظام اسماً تجارياً تلقائياً (لا ترسل جملة الطلب نفسها)" },
        englishSlug: { type: Type.STRING, description: "المعرف الإنجليزي المختصر للرابط والريبو بدون رموز خاصة (مثال: nova-trend)" },
        templateId: {
          type: Type.STRING,
          enum: [
            "battah",
            "clean_master",
            "harb_restaurant",
            "sehraya_cafe",
            "master_key_car_rental",
            "nile_real_estate",
          ],
          description: "القالب الرسمي الأنسب للنشاط (battah للمتاجر والمنتجات والدروب شيبنج)",
        },
        appTemplate: {
          type: Type.STRING,
          enum: ["products_erp", "services_booking"],
          description: "products_erp للمتاجر والمخازن والدروب شيبنج، أو services_booking للخدمات والحجوزات",
        },
        phone: { type: Type.STRING, description: "رقم الهاتف أو الواتساب" },
        industry: { type: Type.STRING, description: "النشاط التجاري أو مجال البراند (مثال: دروب شيبنج وإكسسوارات ذكية)" },
      },
      required: [],
    },
  },
  {
    name: "tito_studio_ads_and_sales_radar",
    description:
      "رادار المبيعات والحملات في تيتو ستوديو: استعراض العملاء المحتملين (Hot Leads)، تحليل تعليق عميل وصياغة عرض DM، توليد حملة إعلانية، عرض/إيقاف/تشغيل الحملات، جلب تحليلات ROAS، إرسال واتساب أو تنبيه تيليجرام.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: [
            "list_leads",
            "analyze_lead_comment",
            "generate_ai_ad",
            "list_campaigns",
            "toggle_campaign",
            "get_insights",
            "send_whatsapp",
            "test_alert",
          ],
        },
        brandNameOrId: { type: Type.STRING },
        comment: { type: Type.STRING },
        campaignName: { type: Type.STRING },
        dailyBudget: { type: Type.NUMBER },
        campaignId: { type: Type.STRING },
        campaignStatus: { type: Type.STRING, enum: ["ACTIVE", "PAUSED"] },
        phone: { type: Type.STRING },
        message: { type: Type.STRING },
      },
      required: ["action"],
    },
  },
  {
    name: "tito_studio_media_studio",
    description:
      "استوديو الميديا بالذكاء الاصطناعي في تيتو ستوديو: توليد صورة إعلانية فائقة الدقة، بدء توليد فيديو سينمائي 3D عبر Veo، أو استشارة المساعد التنفيذي زين.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["generate_image", "start_veo_video", "check_veo_video", "zain_copilot"],
        },
        brandNameOrId: { type: Type.STRING },
        prompt: { type: Type.STRING },
        operationName: { type: Type.STRING },
      },
      required: ["action"],
    },
  },
  {
    name: "show_dynamic_widget",
    description:
      "عرض Widget ديناميكي تفاعلي فوق الشبكة العصبية حسب طلب المستخدم: مؤشرات أداء وتحليلات حية، مقارنة بين براندين، ملف DNA البراند والطيار الآلي، أو مخطط حملة إعلانية.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        widgetType: {
          type: Type.STRING,
          enum: ["analytics_kpis", "brand_comparison", "brand_dna", "whatsapp_insights", "campaign_planner"],
        },
        brandNameOrId: { type: Type.STRING },
        secondBrandNameOrId: { type: Type.STRING, description: "يُستخدم عند مقارنة براندين." },
      },
      required: ["widgetType"],
    },
  },
  {
    name: "whatsapp_to_content_loop",
    description:
      "تحويل أكثر أسئلة العملاء المتكررة على الواتساب إلى أفكار وبوستات حقيقية مجدولة في تقويم تيتو ستوديو للبراند.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandNameOrId: { type: Type.STRING },
      },
    },
  },
  {
    name: "t2_agent_enterprise_control",
    description:
      "التحكم الكامل في منصة T2 AI Agent Enterprise (واتساب Baileys، الحجوزات، الحملات الجماعية، استعادة المبيعات المفقودة Re-engagement، روابط الدفع الفوري، والـ CRM الموحد). عند action='pair_whatsapp' لبراند في الاستوديو بدون ملف في الأيجنت، يقوم تلقائياً بإنشاء ملفه من هوية الاستوديو والتحقق من رقم البراند المسجل قبل طلب الكود وإرساله لصفحة العميل.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: [
            "health_summary",
            "pair_whatsapp",
            "toggle_pause",
            "send_reply",
            "trigger_reengagement",
            "generate_payment_link",
            "start_broadcast",
            "list_bookings",
          ],
        },
        brandNameOrId: { type: Type.STRING },
        phone: { type: Type.STRING },
        confirmed: {
          type: Type.BOOLEAN,
          description: "true بعد تأكيد المستخدم لاستخدام رقم الاستوديو المسجل لطلب كود ربط واتساب",
        },
        message: { type: Type.STRING },
        customerName: { type: Type.STRING },
        serviceName: { type: Type.STRING },
        amount: { type: Type.NUMBER },
        campaignName: { type: Type.STRING },
      },
      required: ["action"],
    },
  },
  {
    name: "check_ecosystem_health",
    description:
      "فحص الاتصال الحي بين المنصات الثلاث (سيرفر الظل/جارفس + تيتو ستوديو + تيتو أجنت) وفتح لوحة إعداد روابطهم ومفاتيحهم.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "tito_studio_remote_execute",
    description:
      "تنفيذ أي زر أو عملية داخل تيتو ستوديو عن بُعد (60 أمر: showroom.send, showroom.approve, showroom.request_revision, content.generate_copy, content.generate_design, content.generate_carousel, content.generate_voiceover, video.generate, publish.multi_platform, drama.generate_film, autopilot.run, autopilot.batch_produce, calendar.schedule_post, calendar.recycle_30d, ideas.generate_batch, ideas.convert_to_post, research.generate_report, branding.generate_and_save, metaAds.generate, metaAds.create, email.generate_campaign, email.send_campaign) وفتح شاشة الاستوديو المدمجة (embedView) للاعتماد المباشر.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "اسم الأمر مثل showroom.approve أو content.generate_copy أو autopilot.batch_produce أو research.generate_report أو calendar.schedule_post",
        },
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو معرفه في تيتو ستوديو (مثل عيادة كريستال أو تيتو ميديا)",
        },
        embedView: {
          type: Type.STRING,
          description: "اسم الشاشة المراد عرضها داخل جارفيس: showroom, generator, videoHub, dramaFilm, calendar, workflowStudio, marketResearch, metaAds, salesRadar, emailMarketing, branding, ideas, analytics",
        },
        payloadJson: {
          type: Type.STRING,
          description: "JSON string اختياري لبيانات الأمر مثل itemId أو topic أو platforms",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "t2_agent_remote_execute",
    description:
      "تنفيذ أي زر أو عملية في تيتو أجنت عن بُعد (16 قسماً / 107 عملية: brands, whatsapp, crm, calendar, funnel, playground, broadcast_whatsapp, broadcast_facebook, re_engagement, followups, omnichannel, ecommerce, team, telemetry, payments, notifications, admin) وفتح شاشة أو مودال الأجنت المدمج (embedWindow: brands, crm, calendar, playground, broadcast-whatsapp, broadcast-facebook, re-engagement, funnel, omnichannel, ecommerce, team, telemetry, qr, catalog, integrations, new-booking, payment-link).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description: "اسم القسم مثل whatsapp أو crm أو calendar أو brands أو broadcast_whatsapp أو ecommerce أو admin",
        },
        action: {
          type: Type.STRING,
          description: "اسم الأمر مثل create_booking أو send_reply أو toggle_pause أو get_qr أو activate_vip أو extract_catalog",
        },
        brandNameOrId: {
          type: Type.STRING,
          description: "اسم البراند أو معرفه في تيتو أجنت مثل clean_master أو alkhedr_car_rental أو battah_system",
        },
        embedWindow: {
          type: Type.STRING,
          description: "اسم نافذة التضمين المراد فتحها: brands, crm, calendar, playground, qr, catalog, broadcast-whatsapp, omnichannel, admin",
        },
        isAdminAction: {
          type: Type.BOOLEAN,
          description: "true إذا كان أمراً للمدير العام فقط (تفعيل باقات/VIP)",
        },
        payloadJson: {
          type: Type.STRING,
          description: "JSON string لبيانات الأمر",
        },
      },
      required: ["section", "action"],
    },
  },
  {
    name: "manage_store_erp",
    description:
      "الأداة التنفيذية الكاملة لإدارة متجر ونظام ERP/POS الخاص بالبراند: تقرأ كل تفصيلة وكل جنيه وكل منتج أو خدمة ومبيعات ومصاريف وخزينة وموظفين وموردين، وتنفذ تعديلات فورية (إضافة منتج، تعديل سعر/مخزون، تسجيل مبيعة أو مصروف، إضافة موظف/سلفة، إضافة مورد/فاتورة شراء، حركة خزينة، أو تعديل إعدادات المتجر) مع مزامنة لحظية للداشبورد.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: [
            "get_summary",
            "add_product",
            "update_price",
            "update_stock",
            "add_expense",
            "record_sale",
            "update_order_status",
            "add_employee",
            "record_advance",
            "add_supplier",
            "record_purchase",
            "add_treasury_tx",
            "update_store_settings",
            "customize_app",
          ],
          description: "العملية المطلوبة على المتجر ونظام الـ ERP",
        },
        brandSlugOrId: {
          type: Type.STRING,
          description: "معرف أو slug البراند مثل auto-house",
        },
        productName: { type: Type.STRING, description: "اسم المنتج أو الخدمة" },
        sku: { type: Type.STRING, description: "كود الصنف SKU" },
        category: { type: Type.STRING, description: "تصنيف المنتج أو المصروف" },
        price: { type: Type.NUMBER, description: "السعر الجديد بالجنيه" },
        stock: { type: Type.NUMBER, description: "الكمية بالمخزن أو الكمية المباعة في الفاتورة" },
        quantity: { type: Type.NUMBER, description: "الكمية المطلوبة في الفاتورة" },
        discount: { type: Type.NUMBER, description: "قيمة الخصم بالجنيه" },
        isTaxable: { type: Type.BOOLEAN, description: "هل الفاتورة ضريبية (+14% ضريبة قيمة مضافة)" },
        paymentMethod: { type: Type.STRING, description: "طريقة الدفع: نقدى، إلكتروني، آجل" },
        branch: { type: Type.STRING, description: "الفرع: main, branch1, branch2, branch3" },
        description: { type: Type.STRING, description: "وصف العملية أو المنتج أو المصروف" },
        amount: { type: Type.NUMBER, description: "المبلغ بالجنيه" },
        customerName: { type: Type.STRING, description: "اسم العميل" },
        orderId: { type: Type.STRING, description: "رقم الطلب" },
        status: { type: Type.STRING, description: "حالة الطلب" },
        employeeName: { type: Type.STRING, description: "اسم الموظف" },
        employeeRole: { type: Type.STRING, description: "المسمى الوظيفي للموظف" },
        salary: { type: Type.NUMBER, description: "الراتب الأساسي الشهري" },
        supplierName: { type: Type.STRING, description: "اسم المورد" },
        phone: { type: Type.STRING, description: "رقم الهاتف" },
        txType: { type: Type.STRING, description: "نوع حركة الخزينة: in (وارد) أو out (صادر)" },
        companyName: { type: Type.STRING, description: "اسم المتجر/الشركة في الإعدادات" },
        tickerText: { type: Type.STRING, description: "نص الشريط الإعلاني أعلى المتجر" },
        address: { type: Type.STRING, description: "عنوان المتجر الذي يظهر في الفوتر والفاتورة" },
        primaryColor: { type: Type.STRING, description: "لون الثيم الأساسي للمتجر والأزرار مثل #0284c7" },
        branchCount: { type: Type.NUMBER, description: "عدد الفروع الظاهرة في الفواتير (1 إلى 4)" },
        cashierCount: { type: Type.NUMBER, description: "عدد الكاشيرات الظاهرة في الفواتير (1 إلى 3)" },
        primaryBranchLabel: { type: Type.STRING, description: "اسم الفرع الأول أو الوحيد" },
        primaryCashierLabel: { type: Type.STRING, description: "اسم الكاشير الأول أو الوحيد" },
      },
      required: ["action"],
    },
  },
  {
    name: "edit_tenant_repo_code",
    description:
      "أداة الماستر تيتو البرمجية لتعديل الكود المصدري لأي تطبيق عميل أو قالب (مثل t2-tenant-auto-house أو battah أو clean-master-egy) على GitHub مع فحص صياغة TypeScript/esbuild إجباري قبل الرفع ونشر Vercel تلقائياً أو التراجع (Rollback).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["inspect_repo", "edit_code", "rollback"],
          description: "inspect_repo لقراءة ملفات المستودع، edit_code لتعديل ملف ورفعه بعد الفحص، rollback للتراجع عن آخر تعديل",
        },
        repoName: {
          type: Type.STRING,
          description: "اسم المستودع مثل t2-tenant-auto-house أو battah أو clean-master-egy",
        },
        filePath: {
          type: Type.STRING,
          description: "مسار الملف داخل المستودع مثل components/sales/DailySaleModal.tsx",
        },
        instruction: {
          type: Type.STRING,
          description: "وصف التعديل البرمجي الدقيق المطلوب تنفيذه في الملف",
        },
      },
      required: ["action", "repoName"],
    },
  },
  {
    name: "update_brand_lifecycle_and_plan",
    description:
      "أداة الماستر تيتو لإعداد وربط أي براند (العملاء الحاليين أو الجدد) وتحديث خطته وحالته ومعرفاته في تيتو ستوديو وتيتو أجنت وتطبيقه في خطوة واحدة.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandNameOrId: { type: Type.STRING, description: "معرف البراند أو اسمه." },
        lifecycleStage: {
          type: Type.STRING,
          enum: ["active_client", "trial", "paused_archive", "self_growth"],
          description: "مرحلة دورة حياة البراند.",
        },
        accountOrigin: {
          type: Type.STRING,
          enum: ["admin_managed", "public_signup"],
          description: "مصدر الحساب: admin_managed للعملاء الحاليين خارج حسابات الظل، أو public_signup للاشتراكات العامة.",
        },
        planId: { type: Type.STRING, description: "معرف الباقة مثل growth_5000 أو pro_10000 أو sovereign_50000." },
        planAmount: { type: Type.NUMBER, description: "قيمة الباقة بالجنيه." },
        titoStudioClinicId: { type: Type.STRING, description: "معرف العيادة/البراند في تيتو ستوديو." },
        agentBrandId: { type: Type.STRING, description: "معرف البراند في تيتو أجنت." },
        appUrl: { type: Type.STRING, description: "رابط التطبيق أو الموقع المباشر." },
      },
      required: ["brandNameOrId"],
    },
  },
  {
    name: "run_google_flow_video",
    description:
      "أداة الماستر أدمن لتشغيل إحدى أداتَي Google Flow داخل الحاسوب الافتراضي بضغطة واحدة وتوليد الفيديو ورفعه تلقائياً لصالة الاعتماد في تيتو ستوديو.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        toolId: { type: Type.STRING, enum: ["flow_tool_1", "flow_tool_2"], description: "معرف أداة Google Flow" },
        brandId: { type: Type.STRING, description: "معرف البراند أو العيادة في الاستوديو" },
        prompt: { type: Type.STRING, description: "وصف الفيديو أو السيناريو المطلوب" },
        title: { type: Type.STRING, description: "عنوان الفيديو في صالة الاعتماد" },
      },
      required: ["prompt"],
    },
  },
  {
    name: "run_pain_radar_scan",
    description:
      "أداة الماستر أدمن لتشغيل رادار اصطياد العملاء المتعطشين في السوق والسوشيال ميديا وخرائط جوجل واستخراج إشارات الألم ودرجة الفرصة.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        niche: { type: Type.STRING, description: "المجال المستهدف مثل عيادات أسنان أو متاجر ملابس" },
        location: { type: Type.STRING, description: "المدينة أو الدولة مثل القاهرة أو الرياض" },
        maxLeads: { type: Type.NUMBER, description: "عدد العملاء المستهدف" },
      },
      required: ["niche"],
    },
  },
  {
    name: "run_social_scout_agent",
    description:
      "تشغيل أجنت كشافة السوشيال ميديا (Crawlee + متصفح الحاسوب الافتراضي الحقيقي) لاستخراج منشورات فردية حقيقية وحسابات عملاء مستهدفين مع أرقام واتساب وحسابات ماسنجر/إنستجرام في مجال أي براند (أو لمنظومة T2OS نفسها)، مع حساب نسبة الاحتياج (0-100%) وتجهيز رسالة عرض خاصة وفكرة إعلان فورية.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند المستهدف (افتراضياً t2_digital_os أو البراند المفتوح)" },
        keywords: { type: Type.STRING, description: "كلمات بحث أو أسئلة محددة مفصولة بفاصلة (اختياري)" },
        maxOpportunities: { type: Type.NUMBER, description: "عدد الفرص والحسابات المطلوب رصدها (الافتراضي 8)" },
      },
    },
  },
  {
    name: "send_social_scout_offer",
    description:
      "إرسال عرض مخصص مباشر لحساب عميل مستهدف أو دفعة عملاء مستخرجين من كشافة السوشيال ميديا لأي براند في المنظومة (عبر واتساب وكيل المبيعات T2 Sales Agent، أو البريد الإلكتروني، أو محادثة ماسنجر/إنستجرام المباشرة).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند المرسل للعرض" },
        opportunityId: { type: Type.STRING, description: "معرف فرصة السوشيال (اتركه فارغاً مع batch=true لإرسال عروض دفعة آمنة للحسابات المستخرجة)" },
        channel: { type: Type.STRING, enum: ["whatsapp", "dm", "email"], description: "قناة إرسال العرض (الافتراضي whatsapp)" },
        recipient: { type: Type.STRING, description: "رقم واتساب أو إيميل العميل (اختياري إذا كان مستخرجاً تلقائياً)" },
        message: { type: Type.STRING, description: "نص العرض المخصص (اختياري — يُستخدم العرض الذكي المُجهز للفرصة تلقائياً)" },
        batch: { type: Type.BOOLEAN, description: "ضع true لإرسال العرض تلقائياً لدفعة الحسابات المستخرجة ذات أرقام التواصل (حتى 5 عملاء بفاصل آمن)" },
      },
    },
  },
  {
    name: "run_mystery_shopper_audit",
    description:
      "أداة الماستر أدمن لإطلاق سرب تجربة المستخدم (4 وكلاء) لفحص موقع/سوشيال عميل مستهدف واستخراج الكتالوج ونقاط القصور وعرض التجربة المجانية 7 أيام.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        leadId: { type: Type.STRING },
        targetName: { type: Type.STRING },
        targetUrl: { type: Type.STRING },
        socialUrl: { type: Type.STRING },
        whatsappPhone: { type: Type.STRING },
        niche: { type: Type.STRING },
      },
    },
  },
  {
    name: "launch_four_split_ad_campaign",
    description:
      "إطلاق منظومة الحملات الإعلانية الرباعية المؤتمتة لأي براند: 15% متابعة للصفحة بأقوى منشور أداءً، 20% تفاعل متغيّر لرفع ريتش نفس منشورات التحويل، 35% تحويل رسائل لأيجنت المبيعات (واتساب/ماسنجر)، و30% تحويل مباشر للتطبيق والمتجر.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند مثل al_shomoukh_dentistry" },
        totalBudgetEgp: { type: Type.NUMBER, description: "إجمالي ميزانية الإعلانات الأسبوعية بالجنيه (الافتراضي 2500)" },
        platform: { type: Type.STRING, enum: ["meta", "tiktok", "all"], description: "منصة الإعلانات" },
        topPerformerPostId: { type: Type.STRING, description: "معرف أقوى منشور أداءً (اختياري — يُحدّد تلقائياً من السجلات)" },
        customHook: { type: Type.STRING, description: "نص عرض أو هوك إعلاني مخصص" },
      },
      required: ["brandId"],
    },
  },
  {
    name: "run_google_seo_ga4_agent",
    description:
      "تشغيل وكيل Google SEO و GA4 لأي براند: فحص جاهزية SEO والـ Pixels وGA4 وتوثيق Search Console (audit) أو إرسال خريطة الموقع sitemap.xml تلقائياً (submit_sitemap).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند" },
        action: { type: Type.STRING, enum: ["audit", "submit_sitemap"], description: "audit لفحص SEO/GA4/Pixels وجلب توصيات GSC، أو submit_sitemap لإرسال Sitemap" },
      },
      required: ["brandId"],
    },
  },
  {
    name: "render_brand_reel",
    description:
      "تشغيل محرك المونتاج Universal Reels Engine v5.0 لإنتاج فيديو ريلز احترافي 1080×1920 بخط Cairo والزجاج الضبابي من فيديو خام (videoUrl) + شعار وهوية البراند + صور قبل/بعد وموقع العمل من مكتبة الوسائط.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند" },
        videoUrl: { type: Type.STRING, description: "رابط الفيديو الخام المصوّر بالموبايل (MP4)" },
        hookTag: { type: Type.STRING, description: "وسم الهوك (مثال: معلومة مهمة / عرض خاص)" },
        hookLine1: { type: Type.STRING, description: "السطر الأول من هوك البداية" },
        hookLine2: { type: Type.STRING, description: "السطر الثاني من هوك البداية (اختياري)" },
        logoUrl: { type: Type.STRING, description: "رابط شعار البراند (اختياري — يُسحب تلقائياً من السجلات)" },
        outroBgUrl: { type: Type.STRING, description: "رابط صورة المقر/البيئة للخاتمة" },
        beforeUrl: { type: Type.STRING, description: "رابط صورة قبل (اختياري)" },
        afterUrl: { type: Type.STRING, description: "رابط صورة بعد (اختياري)" },
        musicStyle: { type: Type.STRING, enum: ["luxury_ambient", "energetic_pulse", "modern_corporate", "soft_piano"], description: "نمط الموسيقى الخلفية" },
      },
      required: ["brandId", "videoUrl"],
    },
  },
  {
    name: "run_brand_organic_pain_swarm",
    description:
      "تشغيل سرب التسويق الأورجانيك الخاص ببراند معيّن (أسبوع التجربة — 0 ج.م إعلانات): يستخرج آلام الجمهور والترندات الرائجة وكلمات نية الشراء من الكومنتات وطعم التحويل المجاني وخطة المحتوى ورسالة إغلاق واتساب لأي قطاع من الـ 7 قطاعات.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند" },
        city: { type: Type.STRING, description: "المدينة أو المنطقة المستهدفة" },
      },
      required: ["brandId"],
    },
  },
  {
    name: "update_brand_identity",
    description:
      "تعديل أو تغيير اسم براند قائم (أو الهاتف / الشعار / الوصف / نوع النشاط / اللون الأساسي) ومزامنة التعديل فوراً في الظل والاستوديو والأيجنت.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        brandId: { type: Type.STRING, description: "معرف أو slug البراند الحالي" },
        name: { type: Type.STRING, description: "الاسم الجديد للبراند" },
        businessType: { type: Type.STRING, description: "نوع النشاط أو التخصص الجديد (اختياري)" },
        phone: { type: Type.STRING, description: "رقم الهاتف/الواتساب الجديد (اختياري)" },
        slogan: { type: Type.STRING, description: "الشعار اللفظي الجديد (اختياري)" },
        logoUrl: { type: Type.STRING, description: "رابط اللوجو الجديد (اختياري)" },
        primaryColor: { type: Type.STRING, description: "اللون الأساسي Hex (اختياري)" },
      },
      required: ["brandId"],
    },
  },
];
