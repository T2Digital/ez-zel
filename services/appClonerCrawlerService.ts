import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { broadcastGatewayEvent } from './microservicesGateway';
import { syncBrandToAllEcosystems } from './universalBrandSync';
import { resolveFlagshipTemplate, FlagshipTemplateSpec } from './tenantFactory';
import { getPersistentFilePath, savePersistentJson } from './persistentStorage';
import { transliterateArabicToSlug } from './brandIdentityNormalizer';

export interface CloneBrandInput {
    name?: string;
    businessName?: string;
    industry?: string;
    category?: string;
    websiteUrl?: string;
    phone?: string;
    ownerEmail?: string;
    appTemplate?: 'products_erp' | 'services_booking';
    skipBlockingRemoteSync?: boolean;
}

export interface ClonedBrandOutput {
    id: string;
    slug: string;
    name: string;
    businessType: string;
    dialect: string;
    websiteUrl: string;
    appUrl: string;
    phone: string;
    ownerEmail: string;
    directKnowledge: string;
    knowledgeText: string;
    systemPrompt: string;
    flagshipTemplate?: FlagshipTemplateSpec;
    productsCatalog: Array<{
        id: string;
        name: string;
        price: string;
        unitPrice: number;
        category: string;
        description: string;
        imageUrl: string;
    }>;
    marketAnalysis?: {
        competitorGaps: string[];
        topObjections: string[];
        irresistibleHooks: string[];
    };
    weekContentPlan?: Array<{
        day: string;
        contentType: string;
        hook: string;
        caption: string;
        bestTime: string;
    }>;
    createdAt: string;
}

function getGeminiClient(): GoogleGenAI {
    // Attempt lazy loading of .env if running outside server context
    if (!process.env.GEMINI_API_KEY && fs.existsSync(path.join(process.cwd(), '.env'))) {
        try {
            const dotenvContent = fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8');
            dotenvContent.split('\n').forEach(line => {
                const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
                if (match) {
                    const key = match[1];
                    let val = (match[2] || '').trim();
                    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
                    if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
                    if (!process.env[key]) process.env[key] = val;
                }
            });
        } catch {}
    }

    const rawKeys = [
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_API_KEYS,
        process.env.VITE_GEMINI_API_KEY
    ].filter(Boolean);

    let apiKey = '';
    for (const raw of rawKeys) {
        if (!raw) continue;
        const parts = raw.split(/[,;\n]/).map(k => k.replace(/^["']|["']$/g, '').trim()).filter(Boolean);
        for (const p of parts) {
            if (p && p !== "dummy" && p !== "AIzaSyDummy" && p.length > 20) {
                apiKey = p;
                break;
            }
        }
        if (apiKey) break;
    }

    if (!apiKey) {
        throw new Error("No valid Gemini API key found on server");
    }

    return new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });
}

import { classifyBrandArchetype } from './appArchetypeClassifier';

function isEcommerceProductDomain(industry: string, name: string, appTemplate?: string): boolean {
    return classifyBrandArchetype({ appTemplate, industry, businessType: industry, name }) === 'products_erp';
}

function generateSyntheticEgyptianBlueprint(name: string, industry: string, phone: string, appTemplate?: string): any {
    const isProducts = isEcommerceProductDomain(industry, name, appTemplate);
    if (isProducts) {
        return {
            summary: `${name} متجرك الإلكتروني المعتمد في مصر لتسوق منتجات ${industry} الأصلية بأعلى جودة وتوصيل سريع لجميع المحافظات.`,
            knowledgeText: `مرحباً بك في متجر ${name}.\nنحن متخصصون في ${industry}.\nمواعيد خدمة العملاء والطلبات: يومياً من 10 صباحاً حتى 10 مساءً.\nطرق الدفع: الدفع عند الاستلام (COD)، إنستاباي، فودافون كاش، وفيزا.\nالشحن والتوصيل: خلال 24-48 ساعة مع تغليف آمن ومضمون.\nرقم التواصل والواتساب: ${phone}.`,
            systemPrompt: `أنت وكيل المبيعات وخدمة العملاء الذكي لمتجر "${name}" المتخصص في "${industry}".\nتتحدث بالعامية المصرية الودودة، الذكية والمحترفة جداً.\nهدفك الأساسي هو مساعدة العميل في اختيار المنتج المناسب، توضيح الأسعار وتكلفة الشحن، وإتمام الطلب عبر سلة المتجر أونلاين أو عبر واتساب بالدفع عند الاستلام أو إنستاباي/فودافون كاش.`,
            productsCatalog: [
                {
                    id: 'prod_1',
                    name: `الإصدار الأكثر طلباً — ${name}`,
                    price: '650 ج.م',
                    unitPrice: 650,
                    category: 'الأكثر مبيعاً',
                    description: 'خامة وجودة أصلية 100% مع تغليف فاخر وشحن سريع لجميع المحافظات.',
                    imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80'
                },
                {
                    id: 'prod_2',
                    name: `باقة التوفير VIP من ${name}`,
                    price: '1,400 ج.م',
                    unitPrice: 1400,
                    category: 'باقات VIP',
                    description: 'مجموعة متكاملة بأفضل قيمة مقابل سعر مع ضمان استبدال مجاني خلال 14 يوماً.',
                    imageUrl: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=600&auto=format&fit=crop&q=80'
                },
                {
                    id: 'prod_3',
                    name: `عرض نهاية الأسبوع الحصري`,
                    price: '950 ج.م',
                    unitPrice: 950,
                    category: 'عروض حصرية',
                    description: 'خصم مميز لفترة محدودة وتوصيل خلال 24-48 ساعة.',
                    imageUrl: 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=600&auto=format&fit=crop&q=80'
                }
            ],
            marketAnalysis: {
                competitorGaps: [
                    'بطء الرد على استفسارات المنتجات والأسعار لدى المنافسين (نحن نرد في 3 ثوانٍ 24/7)',
                    'عدم وضوح مصاريف الشحن وسياسة الاستبدال (نحن نوضح السعر والشحن بشفافية)',
                    'تأخر الشحن وضعف التغليف (شحننا سريع خلال 24-48 ساعة بتغليف فاخر)'
                ],
                topObjections: [
                    'هل المنتجات أصلية ومضمونة؟ -> نعم أصلية 100% مع ضمان استبدال واسترجاع واضح.',
                    'ما هي طرق الدفع المتاحة؟ -> الدفع عند الاستلام، إنستاباي، فودافون كاش، وفيزا.',
                    'متى يصل الطلب؟ -> خلال 24 إلى 48 ساعة للقاهرة والمحافظات مع متابعة مستمرة.'
                ],
                irresistibleHooks: [
                    `اكتشف جودة ${name} في ${industry} — اطلب الآن بضمان الاستبدال وسرعة التوصيل!`,
                    `اختيارك الأصلي في عالم ${industry} — أضف للسلة الآن واستلم في أسرع وقت!`
                ]
            },
            weekContentPlan: []
        };
    }
    return {
        summary: `${name} هي العلامة الرائدة في مصر لتقديم خدمات ${industry} بأعلى مقاييس الجودة والسرعة والضمان المعتمد.`,
        knowledgeText: `مرحباً بك في ${name}.\nنحن متخصصون في ${industry}.\nمواعيد العمل: يومياً من 10 صباحاً حتى 10 مساءً.\nطرق الدفع: كاش، إنستاباي، فودافون كاش، وفيزا.\nتأكيد المواعيد ومتابعة الطلبات يتم لحظياً عبر المنصة أو واتساب.\nرقم التواصل والواتساب: ${phone}.`,
        systemPrompt: `أنت وكيل المبيعات وخدمة العملاء الذكي لبراند "${name}" المتخصص في "${industry}".\nتتحدث بالعامية المصرية الودودة، الذكية والمحترفة جداً.\nهدفك الأساسي هو الرد الفوري، شرح قيمة الخدمة بدقة بدون اختراع أي خصومات غير مذكورة في الكتالوج، ومساعدة العميل في تثبيت الموعد أو إتمام الطلب بسلاسة.`,
        productsCatalog: [
            {
                id: 'srv_1',
                name: `جلسة / خدمة ${name} الأساسية المميزة`,
                price: '650 ج.م',
                unitPrice: 650,
                category: 'خدمات أساسية',
                description: 'كشف وفحص شامل مع تقرير مفصل وخطة عمل دقيقة بأحدث التقنيات.',
                imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80'
            },
            {
                id: 'srv_2',
                name: `باقة VIP المتكاملة من ${name}`,
                price: '1,400 ج.م',
                unitPrice: 1400,
                category: 'باقات VIP',
                description: 'خدمة كاملة وشاملة المتابعة الدورية مجاناً لمدة 3 شهور وضمان معتمد.',
                imageUrl: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=600&auto=format&fit=crop&q=80'
            },
            {
                id: 'srv_3',
                name: `العرض الأسبوعي الحصري`,
                price: 'حسب الباقة المختارة',
                unitPrice: 950,
                category: 'باقات مختارة',
                description: 'باقة متكاملة تجمع بين الكفاءة العالية والمتابعة المستمرة ووضوح التكلفة.',
                imageUrl: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&auto=format&fit=crop&q=80'
            }
        ],
        marketAnalysis: {
            competitorGaps: [
                'بطء الرد على الواتساب والمحادثات لدى المنافسين (نحن نرد في 3 ثوانٍ 24/7)',
                'عدم وضوح الأسعار والمصاريف المخفية (نحن نوضح الأسعار بالكامل بالجنيه المصري)',
                'غياب المتابعة بعد تقديم الخدمة (نحن نوفر متابعة وضمان معتمد)'
            ],
            topObjections: [
                'هل الأسعار شاملة كل شيء؟ -> نعم الأسعار شاملة ومحددة ولا توجد أي رسوم خفية.',
                'هل يوجد ضمان على الخدمة؟ -> نعم يوجد ضمان معتمد ومتابعة مجانية.',
                'كيف أضمن موعدي؟ -> يتم تثبيت الموعد مباشرة عبر المنصة أو تأكيده لحظياً على واتساب.'
            ],
            irresistibleHooks: [
                `تجربة خدمة احترافية مع ${name} بمعايير جودة موثقة ومواعيد دقيقة!`,
                `ليه تنتظر؟ مع ${name} حجزك مؤكد في 30 ثانية بدون أي تعقيد!`
            ]
        },
        weekContentPlan: [
            { day: 'السبت', contentType: 'Reel فيديو', hook: `سر التميز مع ${name} في 30 ثانية!`, caption: 'فيديو يوضح طريقة العمل والاحترافية.', bestTime: '14:00' },
            { day: 'الأحد', contentType: 'بوست كاروسيل', hook: '3 نصائح ذهبية قبل أن تختار خدمتك', caption: 'دليل شامل لاختيار الأنسب لك بجودة عالية.', bestTime: '20:00' },
            { day: 'الإثنين', contentType: 'شهادات عملاء', hook: 'رأي عملائنا بعد تجربة الخدمة', caption: 'قصص نجاح حقيقية وثقة عملائنا في مصر.', bestTime: '19:00' },
            { day: 'الثلاثاء', contentType: 'سؤال وتفاعل', hook: 'إيه أكتر تفصيلة بتدور عليها قبل الحجز؟', caption: 'شاركنا رأيك في التعليقات لنرشح لك الحل الأنسب لاحتياجك.', bestTime: '21:00' },
            { day: 'الأربعاء', contentType: 'إنفوجرافيك مقارنة', hook: 'الفرق بين الخدمة العادية وباقة الـ VIP', caption: 'تفاصيل ومقارنة واضحة توفر عليك الوقت والمال.', bestTime: '16:00' },
            { day: 'الخميس', contentType: 'مواعيد نهاية الأسبوع', hook: 'جاهز تحجز ميعادك في الويك إند؟', caption: 'اختر التوقيت المناسب لك مباشرًة عبر التطبيق قبل اكتمال المواعيد.', bestTime: '20:00' },
            { day: 'الجمعة', contentType: 'ستوري لايف واستفسارات', hook: 'استفساراتكم نجاوب عليها مباشرة', caption: 'متابعة أسبوعية وتفاعل مباشر مع العملاء.', bestTime: '15:00' }
        ]
    };
}

function cleanHtmlToText(html: string): string {
    return html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ')
        .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export async function crawlUrlContent(targetUrl: string): Promise<string> {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        const resp = await fetch(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8'
            },
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!resp.ok) {
            throw new Error(`HTTP status ${resp.status}`);
        }

        const html = await resp.text();
        return cleanHtmlToText(html).slice(0, 25000);
    } catch (e: any) {
        console.warn(`[Crawler] Failed to fetch raw URL (${targetUrl}):`, e?.message);
        return '';
    }
}

export async function cloneOrSynthesizeBrand(input: CloneBrandInput): Promise<ClonedBrandOutput> {
    const name = (input.name || input.businessName || 'براند رائد').trim();
    const industry = (input.industry || input.category || 'خدمات وأعمال عامة').trim();
    const phone = input.phone?.trim() || '01013373634';
    const ownerEmail = input.ownerEmail?.trim() || 'client@t2digital.com';
    const websiteUrl = input.websiteUrl?.trim() || '';

    // Arabic-aware Slug generator with collision suffix only if held by a different brand
    const baseSlug = transliterateArabicToSlug(name, '') || `brand-${Date.now().toString(36)}`;
    const existingBrands = readMergedClonerBrands();
    const normExisting = Object.values(existingBrands).find((b: any) =>
      String(b?.slug || b?.id || '').toLowerCase().replace(/_/g, '-') === baseSlug
    );
    const slug = (normExisting && String(normExisting.name || '').trim() !== name)
      ? `${baseSlug}-${Date.now().toString(36).slice(-3)}`
      : baseSlug;
    const brandId = slug.replace(/-/g, '_');

    let crawledText = '';
    if (websiteUrl && websiteUrl.startsWith('http') && !input.skipBlockingRemoteSync) {
        console.log(`🕷️ [App Cloner] Crawling target website: ${websiteUrl}...`);
        crawledText = await crawlUrlContent(websiteUrl);
    }

    console.log(`🧠 [App Cloner] Synthesizing complete brand blueprint for: "${name}" (${industry})...`);

    const isProductsBrand = isEcommerceProductDomain(industry, name, input.appTemplate);
    const prompt = `أنت خبير واستشاري بناء وكالات النمو الرقمي (Digital Business Growth Agency) في مصر.
مهمتك: توليد حزمة بيزنس سيادية متكاملة لبراند عميل يحمل الاسم "${name}" في مجال "${industry}".
نوع المنظومة: ${isProductsBrand ? 'متجر منتجات إلكتروني (شراء مباشر، إضافة للسلة، شحن وتوصيل، دفع عند الاستلام أو إلكتروني — ممنوع نهائياً ذكر حجز موعد أو عربون 25%)' : 'مركز خدمات وحجوزات (مواعيد، استشارات، حجز بعربون)'}.
${crawledText ? `المحتوى الذي تم سحبه من موقعه:\n"""\n${crawledText}\n"""\nاستند عليه كأساس.` : `لا يوجد موقع مسحوب، قم بتوليد أفضل نموذج عمل مصري رائد في هذا المجال بأسعار السوق الواقعية بالجنيه المصري.`}

المطلوب إخراج كائن JSON فقط باللغة العربية مطابق تماماً للهيكل التالي:
{
  "summary": "نبذة تسويقية قوية عن البراند لزيادة الثقة",
  "knowledgeText": "${isProductsBrand ? 'نص معرفي شامل بالمنتجات وأسعارها وسياسات الشحن والتوصيل والاستبدال والدفع عند الاستلام أو إنستاباي/فودافون كاش' : 'نص معرفي شامل ومفصل بجميع خدمات وسياسات الحجز والدفع والضمانات يستخدمه الأيجنت للرد على العملاء بدقة'}",
  "systemPrompt": "${isProductsBrand ? 'تعليمات وكيل المبيعات بالعامية المصرية الراقية لمساعدة العميل في اختيار المنتجات وتوضيح الشحن وإتمام الطلب أونلاين أو دفع عند الاستلام بدون اختراع أي خصومات غير حقيقية' : 'تعليمات وكيل الحجز والواتساب بالعامية المصرية الراقية للإجابة بدقة على استفسارات العملاء ومساعدتهم في اختيار الموعد المناسب بدون اختراع نسب خصم غير مذكورة في الكتالوج'}",
  "productsCatalog": [
    {
      "id": "service_1",
      "name": "اسم الخدمة أو المنتج",
      "price": "السعر المكتوب مع العملة ج.م",
      "unitPrice": 500,
      "category": "الفئة",
      "description": "شرح مميزات الخدمة",
      "imageUrl": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80"
    }
  ],
  "marketAnalysis": {
    "competitorGaps": ["فجوة 1 في السوق يتفوق فيها البراند", "فجوة 2", "فجوة 3"],
    "topObjections": ["أبرز اعتراض للعملاء في هذا المجال", "اعتراض 2", "اعتراض 3"],
    "irresistibleHooks": ["خطاف إعلاني قوي 1 يلمس ألم العميل", "خطاف 2", "خطاف 3"]
  },
  "weekContentPlan": [
    {
      "day": "الأحد",
      "contentType": "تصميم Feed احترافي (1:1)",
      "hook": "الخطاف الافتتاحي يخطف الأنظار",
      "caption": "الكابشن التسويقي مع الدعوة لاتخاذ إجراء CTA",
      "bestTime": "8:30 مساءً"
    },
    {
      "day": "الثلاثاء",
      "contentType": "فيديو ريلز وتيك توك (9:16)",
      "hook": "شوف النتيجة دي في أول 3 ثواني",
      "caption": "تفاصيل إنجاز الشغل والتفاعل السريع",
      "bestTime": "9:00 مساءً"
    },
    {
      "day": "الخميس",
      "contentType": "${isProductsBrand ? 'بوست عرض خاص وطلب فوري بنهاية الأسبوع' : 'بوست عرض خاص وحجز فوري بنهاية الأسبوع'}",
      "hook": "عرض استثنائي ومحدود لعملاء الويك إند",
      "caption": "${isProductsBrand ? 'اطلب منتجاتك الآن عبر المتجر أو واتساب مع توصيل سريع لجميع المحافظات' : 'احجز موعدك المناسب الآن عبر تطبيقنا أو واتساب وتابع التأكيد لحظياً'}",
      "bestTime": "7:30 مساءً"
    }
  ]
}
يجب أن تعيد كائن JSON صالح فقط دون كود ماركداون خارجي.`;

    let parsed: any = null;
    if (input.skipBlockingRemoteSync) {
        parsed = generateSyntheticEgyptianBlueprint(name, industry, phone, input.appTemplate);
    } else {
        try {
            const ai = getGeminiClient();
            const res = await Promise.race([
                ai.models.generateContent({
                    model: 'gemini-3.5-flash-lite',
                    contents: prompt,
                    config: {
                        temperature: 0.3,
                        responseMimeType: 'application/json'
                    }
                }),
                new Promise<never>((_, reject) => setTimeout(() => reject(new Error('AI_BLUEPRINT_TIMEOUT')), 2200))
            ]);

            const rawJson = (res as any).text || '{}';
            try {
                parsed = JSON.parse(rawJson);
            } catch {
                const clean = rawJson.replace(/```json/gi, '').replace(/```/g, '').trim();
                parsed = JSON.parse(clean);
            }
        } catch (aiErr: any) {
            console.warn(`[App Cloner] Gemini blueprint fallback activated (${aiErr?.message})`);
            parsed = generateSyntheticEgyptianBlueprint(name, industry, phone, input.appTemplate);
        }
    }

    const appUrl = isProductsBrand
      ? `https://store.t2os.app/s/${encodeURIComponent(slug)}`
      : `https://book.t2os.app/b/${encodeURIComponent(slug)}`;
    const flagshipTemplate = resolveFlagshipTemplate(`${industry} ${name}`);

    const clonedBrand: ClonedBrandOutput = {
        id: brandId,
        slug,
        name,
        businessType: industry,
        dialect: 'مصرية احترافية وسريعة',
        websiteUrl: websiteUrl || appUrl,
        appUrl,
        phone,
        ownerEmail,
        flagshipTemplate,
        directKnowledge: parsed.summary || `${name} لخدمات ${industry} بأعلى معايير الجودة في مصر.`,
        knowledgeText: parsed.knowledgeText || '',
        systemPrompt: parsed.systemPrompt || '',
        productsCatalog: Array.isArray(parsed.productsCatalog) && parsed.productsCatalog.length > 0
            ? parsed.productsCatalog
            : [
                {
                    id: 'srv_core',
                    name: `خدمة ${name} الأساسية`,
                    price: '500 ج.م',
                    unitPrice: 500,
                    category: 'core',
                    description: 'الخدمة الممتازة الشاملة بأعلى معايير الاحترافية والضمان',
                    imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80'
                }
            ],
        marketAnalysis: parsed.marketAnalysis || {
            competitorGaps: ['سرعة الرد والمتابعة اللحظية', 'وضوح الأسعار بدون مفاجآت', 'ضمان معتمد على الخدمة'],
            topObjections: ['هل فيه ضمان؟', 'مواعيد الاستلام دقيقة؟', 'هل فيه خصم للدفع مقدماً؟'],
            irresistibleHooks: [`معايير جودة موثوقة مع ${name} وتجربة عميل استثنائية!`, `تواصل معنا أو احجز إلكترونياً عبر ${name} في 30 ثانية!`]
        },
        weekContentPlan: parsed.weekContentPlan || [],
        createdAt: new Date().toISOString()
    };

    // Persist into data/brands.json
    saveBrandToDisk(clonedBrand);

    // Persist into data/tenants.json for ecosystem multi-tenancy
    saveTenantToDisk(clonedBrand);

    // Synchronize to T2 Agent & Tito Studio Firestore simultaneously
    const syncPayload = {
        id: clonedBrand.id,
        slug: clonedBrand.slug,
        name: clonedBrand.name,
        businessType: clonedBrand.businessType,
        phone: clonedBrand.phone,
        whatsapp: clonedBrand.phone,
        websiteUrl: clonedBrand.websiteUrl,
        appUrl: clonedBrand.appUrl,
        ownerEmail: clonedBrand.ownerEmail,
        systemPrompt: clonedBrand.systemPrompt,
        productsCatalog: clonedBrand.productsCatalog,
        weekContentPlan: input.skipBlockingRemoteSync ? [] : clonedBrand.weekContentPlan
    };
    if (input.skipBlockingRemoteSync) {
        void syncBrandToAllEcosystems(syncPayload).catch(() => {});
    } else {
        try {
            await syncBrandToAllEcosystems(syncPayload);
        } catch (syncErr: any) {
            console.warn('[App Cloner] Universal sync non-blocking warning:', syncErr?.message);
        }
    }

    // Broadcast live event to open Jarvis and Dashboard instances
    broadcastGatewayEvent('BRAND_CLONED', {
        id: clonedBrand.id,
        name: clonedBrand.name,
        industry: clonedBrand.businessType,
        appUrl: clonedBrand.appUrl,
        productsCount: clonedBrand.productsCatalog.length,
        createdAt: clonedBrand.createdAt
    });

    console.log(`✅ [App Cloner] Brand "${name}" successfully provisioned with ${clonedBrand.productsCatalog.length} services & live PWA!`);
    return clonedBrand;
}

function readMergedClonerBrands(): Record<string, any> {
    let brandsMap: Record<string, any> = {};
    try {
        const bundledPath = path.join(process.cwd(), 'data', 'brands.json');
        if (fs.existsSync(bundledPath)) {
            brandsMap = { ...brandsMap, ...JSON.parse(fs.readFileSync(bundledPath, 'utf8')) };
        }
    } catch {}
    try {
        const persistentPath = getPersistentFilePath('brands.json');
        if (fs.existsSync(persistentPath)) {
            brandsMap = { ...brandsMap, ...JSON.parse(fs.readFileSync(persistentPath, 'utf8')) };
        }
    } catch {}
    return brandsMap;
}

function saveBrandToDisk(brand: ClonedBrandOutput) {
    try {
        const brandsMap = readMergedClonerBrands();
        brandsMap[brand.id] = brand;
        savePersistentJson('t2_brands_vault', 'brands.json', brandsMap);
    } catch (err: any) {
        console.error('[App Cloner] Failed to update brands.json:', err?.message);
    }
}

function saveTenantToDisk(brand: ClonedBrandOutput) {
    try {
        const persistentPath = getPersistentFilePath('tenants.json');
        const bundledPath = path.join(process.cwd(), 'data', 'tenants.json');
        const readPath = fs.existsSync(persistentPath) ? persistentPath : bundledPath;
        let tenantsList: any[] = [];
        if (fs.existsSync(readPath)) {
            tenantsList = JSON.parse(fs.readFileSync(readPath, 'utf8'));
        }
        const existingIdx = tenantsList.findIndex((t: any) => t.id === brand.id || t.slug === brand.slug);
        const tenantEntry = {
            id: brand.id,
            name: brand.name,
            slug: brand.slug,
            industry: brand.businessType,
            domain: brand.appUrl,
            phone: brand.phone,
            tier: 'vip_autonomous',
            mrrEgp: 5000,
            status: 'ACTIVE',
            agentConnected: true,
            createdAt: brand.createdAt
        };

        if (existingIdx >= 0) {
            tenantsList[existingIdx] = tenantEntry;
        } else {
            tenantsList.unshift(tenantEntry);
        }
        savePersistentJson('tenants_vault', 'tenants.json', tenantsList);
    } catch (err: any) {
        console.error('[App Cloner] Failed to update tenants.json:', err?.message);
    }
}

export function getClonedBrandByIdOrSlug(idOrSlug: string): ClonedBrandOutput | null {
    try {
        const brandsMap = readMergedClonerBrands();
        if (brandsMap[idOrSlug]) return brandsMap[idOrSlug];
        const found = Object.values(brandsMap).find((b: any) => b.slug === idOrSlug || b.id === idOrSlug);
        if (found) return found as ClonedBrandOutput;
    } catch {}
    return null;
}
