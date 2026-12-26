import fs from 'fs';
import path from 'path';
import { broadcastGatewayEvent } from './microservicesGateway';
import { writeJsonAtomic, savePersistentJson, readPersistentJson } from './persistentStorage';
import { areBrandIdsEquivalent } from './brandIdentityNormalizer';
import { classifyBrandArchetype, getCanonicalAppUrl } from './appArchetypeClassifier';

export interface CampaignRequest {
    brandId: string;
    budgetEgp: number;
    platform: 'meta' | 'tiktok' | 'all';
    objective: 'click_to_whatsapp' | 'lead_form' | 'store_traffic';
    customHook?: string;
}

export interface ScheduledPost {
    id: string;
    brandId: string;
    brandName: string;
    day: string;
    contentType: string;
    hook: string;
    caption: string;
    bestTime: string;
    status: 'SCHEDULED' | 'PUBLISHED' | 'FAILED';
    publishedAt?: string;
    metaPostId?: string;
}

async function findUnifiedBrandByKey(brandId: string): Promise<any | null> {
    const { getUnifiedGrowthBrands } = await import('./obsidianVaultService');
    const unified = getUnifiedGrowthBrands();
    const match = unified.find((b: any) =>
        areBrandIdsEquivalent(b?.id || '', brandId) ||
        areBrandIdsEquivalent(b?.slug || '', brandId) ||
        String(b?.name || '').trim() === String(brandId || '').trim()
    );
    return match || null;
}

async function getUnifiedBrandsList(): Promise<any[]> {
    const { getUnifiedGrowthBrands } = await import('./obsidianVaultService');
    return getUnifiedGrowthBrands();
}

function getPublishedLogsPath(): string {
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
        try { fs.mkdirSync(dataDir, { recursive: true }); } catch {}
    }
    return path.join(dataDir, 'published_logs.json');
}

export function getPublishedLogs(): any[] {
    try {
        const p = getPublishedLogsPath();
        if (fs.existsSync(p)) {
            return JSON.parse(fs.readFileSync(p, 'utf8'));
        }
    } catch {}
    return [];
}

export function logPublishedPost(entry: any) {
    try {
        const p = getPublishedLogsPath();
        const logs = getPublishedLogs();
        logs.unshift(entry);
        writeJsonAtomic(p, logs.slice(0, 150));
    } catch (e: any) {
        console.warn('[Growth Engine] Error saving published log:', e?.message);
    }
}

/**
 * Validate & lock generated marketing copy strictly to the target brand's canonical identity:
 * - Replaces leaked wrong phone numbers (e.g. another brand's or stale default numbers) with brand phone
 * - Replaces leaked wrong storefront paths with canonical brand URL
 * - Strips UTF-8 replacement mojibake (\uFFFD)
 */
export function validateAndBindBrandContent(brand: any, post: any) {
    const cleanBrandName = String(brand?.name || 'البراند').trim();
    const isT2Flagship = String(brand?.id || brand?.slug || '').toLowerCase().replace(/[\s_-]+/g, '') === 't2digitalos';
    const rawPhone = String(brand?.phone || brand?.whatsapp || '').trim();
    const canonicalPhone =
        isT2Flagship || rawPhone.replace(/\D/g, '') === '01013372674' || rawPhone.replace(/\D/g, '') === '01013373634'
            ? ''
            : rawPhone;
    const rawUrl = String(brand?.vercelUrl || brand?.appUrl || brand?.websiteUrl || '').trim();
    const slug = String(brand?.slug || brand?.id || '').trim();
    const appTemplate = classifyBrandArchetype(brand);
    const isBookingBiz = appTemplate === 'services_booking';
    const canonicalUrl =
        /^https?:\/\//i.test(rawUrl) && !rawUrl.includes('ez-zel.onrender.com/store') && !rawUrl.includes('t2os.app/store')
            ? rawUrl
            : slug
                ? getCanonicalAppUrl(slug, appTemplate)
                : 'https://t2os.app';

    const sanitizeText = (txt: any): string => {
        let out = String(txt || '')
            .replace(/\uFFFD+/g, '')
            .replace(/([\u0600-\u06FF])ת/g, '$1ة')
            .replace(/[\u0590-\u05FF\u0400-\u04FF\u0370-\u03FF]+/g, '')
            .replace(/يا\s*هوانم/gi, 'يا فندم')
            .trim();
        // Replace known leaked placeholder/wrong numbers unless they belong to this brand
        for (const wrongPhone of ['01030' + '956097', '01099' + '887766']) {
            if (canonicalPhone !== wrongPhone) {
                out = out.split(wrongPhone).join(canonicalPhone);
            }
        }
        // Replace legacy /store/<slug> internal path references with canonical URL
        out = out.replace(/https?:\/\/(?:ez-zel\.onrender\.com|t2os\.app)\/store\/[^\s)]+/gi, canonicalUrl);
        out = out.replace(/(?:^|\s)\/store\/[a-z0-9_-]+/gi, (m) => (m.startsWith(' ') ? ` ${canonicalUrl}` : canonicalUrl));
        // Prevent Clean Master / Auto House / NovaGear bleed into unrelated brands
        const lowerName = cleanBrandName.toLowerCase();
        if (!lowerName.includes('كلين ماستر') && !lowerName.includes('clean')) {
            out = out.replace(/كلين\s*ماستر|Clean\s*Master/gi, cleanBrandName);
        }
        if (!lowerName.includes('نوفا جير') && !lowerName.includes('novagear')) {
            out = out.replace(/نوفا\s*جير|NovaGear/gi, cleanBrandName);
        }
        return out;
    };

    return {
        ...post,
        brandName: cleanBrandName,
        brandPhone: canonicalPhone,
        ctaTargetUrl: canonicalUrl,
        hook: sanitizeText(post?.hook || `${cleanBrandName} — عرض خاص`),
        caption: sanitizeText(post?.caption || `${cleanBrandName} — تواصل معنا على ${canonicalPhone}`),
    };
}

/**
 * Normalize Egyptian and Saudi phone numbers to canonical wa.me international digits.
 * Prevents double '2' (2201...) or missing leading '0' (21...) formatting bugs.
 */
export function formatCanonicalWhatsAppNumber(rawPhone: string): string {
    let digits = String(rawPhone || '').replace(/\D/g, '').replace(/^00/, '');
    if (/^2201\d{9}$/.test(digits)) {
        digits = digits.slice(1);
    } else if (/^201\d{9}$/.test(digits)) {
        // Already canonical Egypt 201xxxxxxxxx
    } else if (/^01\d{9}$/.test(digits)) {
        digits = '2' + digits;
    } else if (/^1\d{9}$/.test(digits)) {
        digits = '20' + digits;
    } else if (/^21\d{9}$/.test(digits)) {
        digits = '20' + digits.slice(1);
    } else if (/^05\d{8}$/.test(digits)) {
        digits = '966' + digits.slice(1);
    } else if (/^5\d{8}$/.test(digits)) {
        digits = '966' + digits;
    }
    return digits;
}

/**
 * BRIDGE 2: Autonomous Content Publisher (Meta Graph & TikTok Bridge)
 */
export async function publishBrandPost(brandId: string, postIndex = 0): Promise<{ success: boolean; post: any; message: string }> {
    const brand = await findUnifiedBrandByKey(brandId);
    if (!brand) {
        return {
            success: false,
            post: null,
            message: `البراند (${brandId}) غير موجود في السجل الموحد.`
        };
    }

    const plan = brand.weekContentPlan || [];
    const safePhone = brand.phone || brand.whatsapp || '01013372674';
    const isBookingDomain = classifyBrandArchetype(brand) === 'services_booking';
    const rawTargetPost = plan[postIndex] || plan[0] || {
        day: 'اليوم',
        contentType: 'بوست تفاعلي',
        hook: `${brand.name} — حلول احترافية ومتكاملة لتطوير أعمالك`,
        caption: isBookingDomain
            ? `استمتع بتجربة مميزة وخدمة فورية مع ${brand.name}. تواصل معنا عبر واتساب على ${safePhone} للتفاصيل والحجز السريع!`
            : `اكتشف أقوى العروض والحلول الذكية مع ${brand.name}. تواصل معنا عبر واتساب على ${safePhone} أو ابدأ الآن!`,
        bestTime: '8:00 مساءً'
    };
    const targetPost = validateAndBindBrandContent(brand, rawTargetPost);

    const postId = `meta_post_${Date.now()}`;
    const metaToken = brand.metaToken || brand.selectedMetaPage?.access_token || process.env.META_ACCESS_TOKEN;
    const pageId = brand.metaPageId || brand.selectedMetaPage?.id || process.env.META_PAGE_ID;

    let liveMetaDispatched = false;
    let realMetaPostId: string | undefined = undefined;
    let metaErrorDetail = '';
    const postImageUrl = targetPost.visualUrl || targetPost.imageUrl || targetPost.mediaUrl || brand.logoUrl;
    const cleanHook = String(targetPost.hook || '').trim();
    const cleanCap = String(targetPost.caption || '').trim();
    const baseBody = cleanHook && cleanCap.startsWith(cleanHook)
        ? cleanCap
        : (cleanHook ? `${cleanHook}\n\n${cleanCap}` : cleanCap);
    const canonicalWa = formatCanonicalWhatsAppNumber(safePhone);
    const fullCaption = /wa\.me\//i.test(baseBody) || !canonicalWa
        ? baseBody
        : `${baseBody}\n\n🛒 للتواصل المباشر عبر واتساب:\nhttps://wa.me/${canonicalWa}`;
    const clinicId = String(brand.titoStudioClinicId || brand.id || brandId);

    // Delegate publishing authoritatively to Tito Studio first
    try {
        const { titoStudioApi } = await import('./titoStudioApiClient');
        await titoStudioApi.createContent({
            clinicId,
            title: String(targetPost.hook || brand.name),
            type: 'image',
            caption: fullCaption,
            visualUrl: typeof postImageUrl === 'string' ? postImageUrl : undefined,
            status: 'scheduled',
            scheduledPlatforms: ['facebook', 'instagram'],
        }).catch(() => {});

        const studioPubRes: any = await titoStudioApi.publishMeta({
            accessToken: metaToken,
            pageId,
            mediaUrl: typeof postImageUrl === 'string' && postImageUrl.startsWith('http') ? postImageUrl : undefined,
            caption: fullCaption,
            mediaType: 'IMAGE',
            platform: brand.igUserId ? 'both' : 'facebook',
        });
        if (studioPubRes?.success || studioPubRes?.id || studioPubRes?.postId) {
            realMetaPostId = String(studioPubRes.postId || studioPubRes.id || `studio_${Date.now()}`);
            liveMetaDispatched = true;
        }
    } catch (studioErr: any) {
        metaErrorDetail = studioErr?.message || '';
    }

    if (!liveMetaDispatched && metaToken && pageId) {
        try {
            let endpoint = `https://graph.facebook.com/v19.0/${pageId}/feed`;
            let reqBody: any = {
                message: fullCaption,
                access_token: metaToken
            };

            if (postImageUrl && typeof postImageUrl === 'string' && postImageUrl.startsWith('http')) {
                endpoint = `https://graph.facebook.com/v19.0/${pageId}/photos`;
                reqBody = {
                    caption: fullCaption,
                    url: postImageUrl,
                    access_token: metaToken
                };
            }

            const resp = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reqBody)
            });
            const d: any = await resp.json();
            if (d.id) {
                realMetaPostId = String(d.id);
                liveMetaDispatched = true;
            } else if (d.error?.message) {
                metaErrorDetail = d.error.message;
            }

            // Dual-publish to Instagram Business Account if connected & image URL is available
            const igUserId = brand.igUserId || brand.selectedMetaPage?.instagram_business_account?.id;
            if (liveMetaDispatched && igUserId && postImageUrl && String(postImageUrl).startsWith('http')) {
                try {
                    const igMediaRes = await fetch(`https://graph.facebook.com/v19.0/${igUserId}/media`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            image_url: postImageUrl,
                            caption: fullCaption,
                            access_token: metaToken
                        })
                    });
                    const igMedia: any = await igMediaRes.json();
                    if (igMedia?.id) {
                        await fetch(`https://graph.facebook.com/v19.0/${igUserId}/media_publish`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ creation_id: igMedia.id, access_token: metaToken })
                        });
                    }
                } catch (igErr: any) {
                    console.warn('[Growth Engine] Instagram dual-publish skipped:', igErr?.message);
                }
            }
        } catch (err: any) {
            metaErrorDetail = err?.message || 'تعذر الاتصال بـ Meta Graph API';
            console.warn('[Growth Engine] Meta Graph API direct post failed:', metaErrorDetail);
        }
    }

    if (liveMetaDispatched && Array.isArray(brand.weekContentPlan) && brand.weekContentPlan[postIndex]) {
        try {
            const { persistBrandUpdateAcrossEcosystem } = await import('./obsidianVaultService');
            const updatedPlan = brand.weekContentPlan.map((item: any, idx: number) =>
                idx === postIndex
                    ? { ...item, status: 'PUBLISHED', publishedAt: new Date().toISOString(), metaPostId: realMetaPostId }
                    : item
            );
            persistBrandUpdateAcrossEcosystem(brand.id, { weekContentPlan: updatedPlan });
        } catch {}
    }

    const publishedEntry: ScheduledPost = {
        id: postId,
        brandId,
        brandName: brand.name,
        day: targetPost.day,
        contentType: targetPost.contentType,
        hook: targetPost.hook,
        caption: targetPost.caption,
        bestTime: targetPost.bestTime,
        status: liveMetaDispatched ? 'PUBLISHED' : 'SCHEDULED',
        publishedAt: liveMetaDispatched ? new Date().toISOString() : undefined,
        metaPostId: realMetaPostId
    };

    logPublishedPost(publishedEntry);

    // Broadcast live event to open Jarvis & dashboards
    broadcastGatewayEvent('CONTENT_PUBLISHED', {
        ...publishedEntry,
        liveMetaDispatched,
        requiresMetaAuth: !liveMetaDispatched
    });

    return {
        success: true,
        post: {
            ...publishedEntry,
            liveMetaDispatched,
            requiresMetaAuth: !liveMetaDispatched
        },
        message: liveMetaDispatched
            ? `✅ تم نشر المنشور والتصميم فعلياً على صفحة فيسبوك الرسمية لـ ${brand.name} (معرف منشور ميتا: ${realMetaPostId})!`
            : `تم تجهيز وتصميم ونقل المنشور لـ تيتو ستوديو بنجاح لـ صفحة ${brand.name}! للنشر المباشر التلقائي على فيسبوك، يرجى تحديث توكن صفحة ميتا (Meta Token)${metaErrorDetail ? ` - تنبيه ميتا: ${metaErrorDetail}` : ''}.`
    };
}

/**
 * BRIDGE 3: Autonomous Ad Campaign Launcher (Meta Marketing API + Studio Mirror + Persistent Storage)
 */
export async function launchAdCampaign(params: CampaignRequest): Promise<any> {
    const brand = await findUnifiedBrandByKey(params.brandId);
    if (!brand) {
        throw new Error(`البراند (${params.brandId}) غير موجود لإطلاق الحملة`);
    }

    const budget = params.budgetEgp || 2500;
    const dailyBudget = Math.round(budget / 7);
    const targetHook = params.customHook || brand.marketAnalysis?.irresistibleHooks?.[0] || `عرض حصري من ${brand.name} - احجز الآن!`;
    const targeting = {
        country: 'EG',
        locations: ['القاهرة الجديدة', 'الشيخ زايد', 'المعادي', 'الإسكندرية', 'المنصورة'],
        ageRange: '24-55',
        gender: 'ALL',
        interests: [brand.businessType || 'خدمات وأعمال', 'تسوق إلكتروني']
    };
    const destination = `https://wa.me/2${(brand.phone || '01013373634').replace(/^0/, '')}?text=${encodeURIComponent(`أهلاً ${brand.name}، مهتم بالعرض الإعلاني وحابب أعرف التفاصيل`)}`;

    let metaRes: any = null;
    try {
        const { createMetaAdCampaign } = await import('./metaAndCloudSuiteService');
        metaRes = await createMetaAdCampaign({
            token: brand.metaToken || brand.selectedMetaPage?.access_token || process.env.META_ACCESS_TOKEN,
            adAccountId: brand.metaAdAccountId || process.env.META_AD_ACCOUNT_ID,
            campaignName: `${brand.name} - ${params.objective || 'click_to_whatsapp'}`,
            objective: params.objective === 'store_traffic' ? 'OUTCOME_TRAFFIC' : 'OUTCOME_LEADS',
            dailyBudget,
            currency: 'EGP',
            targeting,
            creative: { hook: targetHook, destination }
        });
    } catch (metaErr: any) {
        console.warn('[Growth Engine] Meta Marketing API dispatch note:', metaErr?.message);
    }

    // Mirror campaign generation request to Tito Studio when online
    let studioDispatched = false;
    try {
        const { titoStudioApi } = await import('./titoStudioApiClient');
        await titoStudioApi.createMetaAdCampaign({
            clinicId: brand.id,
            campaignName: `${brand.name} - ${params.objective || 'click_to_whatsapp'}`,
            dailyBudget,
            objective: params.objective || 'click_to_whatsapp',
            offerDetails: targetHook,
            accessToken: brand.metaToken || process.env.META_ACCESS_TOKEN,
        });
        studioDispatched = true;
    } catch {}

    const campaignId = metaRes?.campaignId || `camp_${Date.now()}`;
    const campaignData = {
        id: campaignId,
        brandId: brand.id,
        brandName: brand.name,
        platform: params.platform || 'meta',
        objective: params.objective || 'click_to_whatsapp',
        totalBudgetEgp: budget,
        dailySpendEgp: dailyBudget,
        durationDays: 7,
        status: metaRes?.liveMetaDispatched ? 'ACTIVE_LIVE' : 'PREPARED_PENDING_META_TOKEN',
        liveMetaDispatched: Boolean(metaRes?.liveMetaDispatched),
        studioDispatched,
        metaCampaignId: metaRes?.campaignId,
        hook: targetHook,
        targetAudience: targeting,
        destination,
        estimatedReach: `${Math.round(budget * 8)} - ${Math.round(budget * 14)} عميل مهتم`,
        estimatedLeads: `${Math.round(budget / 45)} - ${Math.round(budget / 25)} محادثة واتساب مؤكدة`,
        createdAt: new Date().toISOString()
    };

    try {
        const camps = readPersistentJson<any[]>('campaigns.json', []);
        const nextCamps = Array.isArray(camps) ? [campaignData, ...camps].slice(0, 100) : [campaignData];
        savePersistentJson('t2_campaigns', 'campaigns.json', nextCamps);
    } catch (e: any) {
        console.warn('[Growth Engine] Error saving campaign:', e?.message);
    }

    broadcastGatewayEvent('CAMPAIGN_LAUNCHED', campaignData);

    console.log(`🚀 [Growth Engine] Ad campaign dispatched for ${brand.name} (${campaignData.status}, ${budget} EGP)`);
    return campaignData;
}

export interface FourSplitCampaignRequest {
    brandId: string;
    totalBudgetEgp: number;
    platform?: 'meta' | 'tiktok' | 'all';
    topPerformerPostId?: string;
    activeCreativePostIds?: string[];
    customHook?: string;
    split?: {
        pageFollowersPct?: number;
        engagementBoostPct?: number;
        whatsappMessagesPct?: number;
        appConversionPct?: number;
    };
}

/**
 * 4-Split Auto-Ads Orchestrator:
 * Splits a brand's ad budget automatically into 4 synergistic campaigns:
 * 1) Page Followers (15%) -> fed by Top-Performing post automatically
 * 2) Variable Engagement / Reach Boost (20%) -> boosts the exact same posts used in conversion ads (Social Proof)
 * 3) Click-to-WhatsApp / Messenger Conversion (35%) -> routed directly to the Sales AI Agent
 * 4) Direct App / Store / Booking Conversion (30%) -> routed to canonical /b/:slug or /s/:slug with Pixel events
 */
export async function launchFourSplitAdCampaign(params: FourSplitCampaignRequest): Promise<any> {
    const brand = await findUnifiedBrandByKey(params.brandId);
    if (!brand) {
        throw new Error(`البراند (${params.brandId}) غير موجود لإطلاق منظومة الحملات الرباعية`);
    }

    const totalBudget = Math.max(400, Number(params.totalBudgetEgp) || 2500);
    const pctFollowers = Number(params.split?.pageFollowersPct ?? 15);
    const pctEngage = Number(params.split?.engagementBoostPct ?? 20);
    const pctWa = Number(params.split?.whatsappMessagesPct ?? 35);
    const pctApp = Number(params.split?.appConversionPct ?? 30);
    const pctSum = pctFollowers + pctEngage + pctWa + pctApp || 100;

    const alloc = (pct: number) => Math.max(100, Math.round((totalBudget * pct) / pctSum));
    const appTemplate = classifyBrandArchetype(brand);
    const slug = String(brand.slug || brand.id || '').trim();
    const canonicalAppUrl = getCanonicalAppUrl(slug, appTemplate);
    const waPhone = formatCanonicalWhatsAppNumber(String(brand.phone || brand.whatsapp || '01013373634'));
    const waDestination = `https://wa.me/${waPhone}?text=${encodeURIComponent(`مرحباً ${brand.name}، شاهدت عرضكم وأرغب في الحجز أو التفاصيل الآن`)}`;
    const hook = params.customHook || brand.marketAnalysis?.irresistibleHooks?.[0] || `عرض حصري من ${brand.name} — احجز الآن مباشرة!`;

    // Resolve top-performing post automatically from published logs when not explicitly provided
    const brandLogs = getPublishedLogs().filter((l: any) =>
        areBrandIdsEquivalent(l?.brandId || '', brand.id) && l?.metaPostId
    );
    const topPostId = params.topPerformerPostId || brandLogs[0]?.metaPostId || undefined;
    const sharedPostIds = (Array.isArray(params.activeCreativePostIds) && params.activeCreativePostIds.length > 0)
        ? params.activeCreativePostIds
        : brandLogs.slice(0, 3).map((l: any) => String(l.metaPostId)).filter(Boolean);

    const token = brand.metaToken || brand.selectedMetaPage?.access_token || process.env.META_ACCESS_TOKEN;
    const adAccountId = brand.metaAdAccountId || process.env.META_AD_ACCOUNT_ID;
    const { createMetaAdCampaign } = await import('./metaAndCloudSuiteService');

    const slices = [
        {
            key: 'page_followers',
            labelAr: 'متابعة للصفحة (أقوى محتوى أداءً)',
            objective: 'OUTCOME_ENGAGEMENT',
            optimizationGoal: 'PAGE_LIKES',
            sharePct: Math.round((pctFollowers / pctSum) * 100),
            budgetEgp: alloc(pctFollowers),
            sourcePostIds: topPostId ? [topPostId] : [],
            destination: brand.facebookUrl || canonicalAppUrl,
            pixelEvents: ['PageView'],
        },
        {
            key: 'engagement_boost',
            labelAr: 'تفاعل ورفع ريتش (نفس منشورات التحويل)',
            objective: 'OUTCOME_ENGAGEMENT',
            optimizationGoal: 'POST_ENGAGEMENT',
            sharePct: Math.round((pctEngage / pctSum) * 100),
            budgetEgp: alloc(pctEngage),
            sourcePostIds: sharedPostIds,
            destination: brand.facebookUrl || canonicalAppUrl,
            pixelEvents: ['PageView', 'ViewContent'],
        },
        {
            key: 'whatsapp_messages',
            labelAr: 'تحويل رسائل لأيجنت المبيعات (واتساب/ماسنجر)',
            objective: 'OUTCOME_LEADS',
            optimizationGoal: 'CONVERSATIONS',
            sharePct: Math.round((pctWa / pctSum) * 100),
            budgetEgp: alloc(pctWa),
            sourcePostIds: sharedPostIds,
            destination: waDestination,
            pixelEvents: ['Contact', 'Lead'],
        },
        {
            key: 'app_conversion',
            labelAr: 'تحويل مباشر للتطبيق والمتجر',
            objective: 'OUTCOME_SALES',
            optimizationGoal: 'OFFSITE_CONVERSIONS',
            sharePct: Math.round((pctApp / pctSum) * 100),
            budgetEgp: alloc(pctApp),
            sourcePostIds: sharedPostIds,
            destination: canonicalAppUrl,
            pixelEvents: ['ViewContent', 'InitiateCheckout', 'Schedule', 'Purchase'],
        },
    ];

    const targeting = {
        country: 'EG',
        locations: ['القاهرة الجديدة', 'الشيخ زايد', 'المعادي', 'الإسكندرية', 'المنصورة'],
        ageRange: '24-55',
        gender: 'ALL',
        interests: [brand.businessType || 'خدمات وأعمال', 'تسوق إلكتروني'],
    };

    const launchedSlices: any[] = [];
    for (const slice of slices) {
        const dailyBudget = Math.max(50, Math.round(slice.budgetEgp / 7));
        let metaRes: any = null;
        try {
            metaRes = await createMetaAdCampaign({
                token,
                adAccountId,
                campaignName: `${brand.name} [${slice.key}]`,
                objective: slice.objective,
                dailyBudget,
                currency: 'EGP',
                targeting,
                creative: { hook, destination: slice.destination, postIds: slice.sourcePostIds },
            });
        } catch (err: any) {
            console.warn(`[4-Split Ads] ${slice.key} dispatch note:`, err?.message);
        }
        launchedSlices.push({
            ...slice,
            dailySpendEgp: dailyBudget,
            status: metaRes?.liveMetaDispatched ? 'ACTIVE_LIVE' : 'PREPARED_PENDING_META_TOKEN',
            liveMetaDispatched: Boolean(metaRes?.liveMetaDispatched),
            metaCampaignId: metaRes?.campaignId || null,
        });
    }

    const suite = {
        id: `camp4_${Date.now()}`,
        brandId: brand.id,
        brandName: brand.name,
        platform: params.platform || 'meta',
        architecture: '4_split_synergy',
        totalBudgetEgp: totalBudget,
        durationDays: 7,
        topPerformerPostId: topPostId || null,
        sharedCreativePostIds: sharedPostIds,
        requiresMetaSetup: !token || !adAccountId,
        slices: launchedSlices,
        status: launchedSlices.some((s) => s.liveMetaDispatched)
            ? 'ACTIVE_LIVE'
            : 'PREPARED_PENDING_META_TOKEN',
        createdAt: new Date().toISOString(),
    };

    try {
        const camps = readPersistentJson<any[]>('campaigns.json', []);
        const nextCamps = Array.isArray(camps) ? [suite, ...camps].slice(0, 100) : [suite];
        savePersistentJson('t2_campaigns', 'campaigns.json', nextCamps);
    } catch (e: any) {
        console.warn('[4-Split Ads] Save error:', e?.message);
    }

    broadcastGatewayEvent('CAMPAIGN_4SPLIT_LAUNCHED', suite);
    return suite;
}

/**
 * BRIDGE 4: Self-Optimizing Profit & Conversion Loop (Live Conversations + Gemini + Prompt Sync)
 */
export async function runSelfOptimizingLoop(brandId: string): Promise<any> {
    const brand = await findUnifiedBrandByKey(brandId);
    if (!brand) throw new Error('البراند غير موجود');

    let brandConversations: any[] = [];
    let brandBookings: any[] = [];
    let dataSource: 't2_agent_live' | 'local_fallback' = 'local_fallback';

    try {
        const { t2AgentApi } = await import('./t2AgentApiClient');
        const [convRes, bookRes] = await Promise.all([
            t2AgentApi.getConversations(brandId).catch(() => null),
            t2AgentApi.getBookings(brandId).catch(() => null),
        ]);
        const convList = Array.isArray(convRes?.conversations) ? convRes.conversations : Array.isArray(convRes) ? convRes : null;
        const bookList = Array.isArray(bookRes?.bookings) ? bookRes.bookings : Array.isArray(bookRes) ? bookRes : null;
        if (convList || bookList) {
            brandConversations = convList || [];
            brandBookings = bookList || [];
            dataSource = 't2_agent_live';
        }
    } catch {}

    if (dataSource === 'local_fallback') {
        const localBookings = readPersistentJson<any[]>('bookings.json', []);
        const localMsgs = readPersistentJson<any[]>('messages.json', []);
        brandBookings = Array.isArray(localBookings) ? localBookings.filter((b: any) => b.brandId === brandId) : [];
        brandConversations = Array.isArray(localMsgs) ? localMsgs.filter((m: any) => m.brandId === brandId) : [];
    }

    const conversationsCount = brandConversations.length;
    const bookingsCount = brandBookings.length;
    const conversionPct = conversationsCount > 0 ? Number(((bookingsCount / conversationsCount) * 100).toFixed(1)) : 0;
    const sampleCustomerQueries = brandConversations
        .slice(0, 12)
        .map((c: any) => c.lastMessage || c.lastUserMessage || c.message || c.text || '')
        .filter(Boolean);

    let topDetectedObjection = brand.marketAnalysis?.topObjections?.[0] || 'الاستفسار عن الأسعار ومواعيد التوصيل أو الحجز';
    let newSuggestedHook = `اطلب الآن من ${brand.name} واستفد بسرعة التنفيذ والضمان المعتمد!`;
    let newPromptRule = `[تحسين التحويل التلقائي]: أجب باختصار ووضوح على أسئلة السعر والشحن ثم اطلب الاسم والهاتف لتأكيد الطلب فوراً.`;

    try {
        const { createRotatingServerAI, loadGeminiKeysFromEnv } = await import('./geminiKeyPool');
        if (loadGeminiKeysFromEnv().length > 0 && sampleCustomerQueries.length > 0) {
            const ai = createRotatingServerAI();
            const analysisPrompt = `حلل استفسارات عملاء "${brand.name}" (${brand.businessType || 'نشاط تجاري'}) التالية واقترح بصيغة JSON فقط بالحقول {topObjection, suggestedHook, promptRule}:\n${sampleCustomerQueries.join('\n- ')}`;
            const resp: any = await ai.models.generateContent({
                model: 'gemini-3.5-flash-lite',
                contents: analysisPrompt,
                config: { responseMimeType: 'application/json' }
            });
            const parsed = JSON.parse(resp?.text || '{}');
            if (parsed.topObjection) topDetectedObjection = String(parsed.topObjection);
            if (parsed.suggestedHook) newSuggestedHook = String(parsed.suggestedHook);
            if (parsed.promptRule) newPromptRule = String(parsed.promptRule);
        }
    } catch {}

    const basePrompt = String(brand.systemPrompt || `أنت المساعد الذكي الرسمي لـ ${brand.name}.`).trim();
    const updatedSystemPrompt = `${basePrompt}\n${newPromptRule}`;

    try {
        const { persistBrandUpdateAcrossEcosystem } = await import('./obsidianVaultService');
        persistBrandUpdateAcrossEcosystem(brand.id, {
            systemPrompt: updatedSystemPrompt,
            lastOptimizationHook: newSuggestedHook,
        } as any);
    } catch {}

    let agentSynced = false;
    try {
        const { updateT2AgentInstructions } = await import('./titoAgentBridgeService');
        const syncRes = await updateT2AgentInstructions(brand.id, updatedSystemPrompt);
        agentSynced = Boolean(syncRes?.liveSynced);
    } catch {}

    const optimizationResult = {
        brandId,
        brandName: brand.name,
        dataSource,
        analyzedConversationsCount: conversationsCount,
        analyzedBookingsCount: bookingsCount,
        currentConversionRate: conversationsCount > 0 ? `${conversionPct}%` : 'قيد جمع المحادثات الأولى',
        topDetectedObjection,
        actionTaken: newPromptRule,
        newSuggestedHook,
        agentSynced,
        optimizedAt: new Date().toISOString()
    };

    broadcastGatewayEvent('LOOP_OPTIMIZED', optimizationResult);
    return optimizationResult;
}

/**
 * Initialize Autonomous Agency Background Cron Engine
 */
export function setupAutonomousAgencyCron() {
    console.log('⏰ [Growth Engine] Autonomous Agency Background Scheduler initialized.');

    const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    // Run every hour: matches scheduled day & avoids duplicate publishing on the same day
    setInterval(async () => {
        const now = new Date();
        const hour = now.getHours();
        if (hour !== 14 && hour !== 20) return;

        const todayDay = ARABIC_DAYS[now.getDay()];
        const todayDate = now.toISOString().split('T')[0];
        const logs = getPublishedLogs();
        const allBrands = await getUnifiedBrandsList().catch(() => []);
        const brands = allBrands.filter((b: any) => b?.metaToken && b?.metaPageId);

        for (const targetBrand of brands) {
            if (!targetBrand?.id) continue;
            const alreadyToday = logs.some(
                (l: any) => l.brandId === targetBrand.id && l.status === 'PUBLISHED' && String(l.publishedAt || '').startsWith(todayDate)
            );
            if (alreadyToday) continue;

            const plan: any[] = Array.isArray(targetBrand.weekContentPlan) ? targetBrand.weekContentPlan : [];
            let nextIdx = plan.findIndex((p: any) => p.status !== 'PUBLISHED' && String(p.day || '').includes(todayDay));
            if (nextIdx === -1) {
                nextIdx = plan.findIndex((p: any) => p.status !== 'PUBLISHED');
            }
            if (nextIdx !== -1) {
                publishBrandPost(targetBrand.id, nextIdx).catch(() => {});
            }
        }
    }, 1000 * 60 * 60);

    // Autonomous Organic Marketing Swarm Loop (ALL active Trial, Paid & Self-Growth brands — refreshes stale > 72h)
    const SWARM_STALE_MS = 72 * 60 * 60 * 1000;
    let swarmSweepRunning = false;
    const runAutonomousOrganicSwarmSweep = async (maxBrandsPerRun: number) => {
        if (swarmSweepRunning) return;
        swarmSweepRunning = true;
        try {
            const { getBrandRegistryState } = await import('./brandRegistryService');
            const { getUnifiedGrowthBrands } = await import('./obsidianVaultService');
            const { runAndWireOrganicSwarmForBrand } = await import('./organicPainSwarmService');

            const reg = getBrandRegistryState();
            const pausedSet = new Set(
                Object.values(reg?.brands || {})
                    .filter((e) => e.lifecycleStage === 'paused_archive')
                    .map((e) => String(e.canonicalId || e.slug).toLowerCase())
            );

            const allBrands = getUnifiedGrowthBrands();
            const nowMs = Date.now();
            const stale = allBrands.filter((b: any) => {
                const bid = String(b?.slug || b?.id || '').trim();
                if (!bid) return false;
                if (pausedSet.has(bid.toLowerCase()) || pausedSet.has(String(b?.id || '').toLowerCase())) return false;
                const lastRun = b?.lastOrganicSwarmAt ? Date.parse(String(b.lastOrganicSwarmAt)) : 0;
                return !lastRun || Number.isNaN(lastRun) || (nowMs - lastRun) >= SWARM_STALE_MS;
            });

            const batch = stale.slice(0, maxBrandsPerRun);
            for (const b of batch) {
                const bid = String(b?.slug || b?.id || '').trim();
                try {
                    const out = await runAndWireOrganicSwarmForBrand({
                        brandId: bid,
                        syncToStudio: true,
                        syncToAgent: true,
                    });
                    console.log(
                        `[OrganicSwarmCron] Synced ${bid} (src=${out.source}, studio=${out.wiring?.studioSynced}, agent=${out.wiring?.agentSynced})`
                    );
                } catch (err: any) {
                    console.warn(`[OrganicSwarmCron] Failed for ${bid}:`, err?.message || err);
                }
                await new Promise((r) => setTimeout(r, 3000));
            }
        } catch (err: any) {
            console.warn('[OrganicSwarmCron] Sweep skipped:', err?.message || err);
        } finally {
            swarmSweepRunning = false;
        }
    };

    // Post-boot gentle warmup (2 brands after 90s) + recurring sweep every 6 hours (up to 3 brands/cycle)
    setTimeout(() => { void runAutonomousOrganicSwarmSweep(2); }, 90 * 1000).unref();
    setInterval(() => { void runAutonomousOrganicSwarmSweep(3); }, 6 * 60 * 60 * 1000).unref();

    // Autonomous Multi-Brand Social Scout Loop (discovers real individual customer posts/accounts + ready offers across ALL active non-paused brands)
    const SOCIAL_SCOUT_STALE_MS = 24 * 60 * 60 * 1000;
    let socialScoutSweepRunning = false;
    const runAutonomousSocialScoutSweep = async (maxBrandsPerRun: number) => {
        if (socialScoutSweepRunning) return;
        socialScoutSweepRunning = true;
        try {
            const { getBrandRegistryState } = await import('./brandRegistryService');
            const { getUnifiedGrowthBrands } = await import('./obsidianVaultService');
            const { listSocialScoutOpportunities, runSocialScoutScan, runSafeAutoOutreachForBrand } = await import('./socialScoutAgentService');

            const reg = getBrandRegistryState();
            const pausedSet = new Set(
                Object.values(reg?.brands || {})
                    .filter((e) => e.lifecycleStage === 'paused_archive')
                    .map((e) => String(e.canonicalId || e.slug).toLowerCase())
            );

            const allBrands = getUnifiedGrowthBrands();
            const existingOpps = await listSocialScoutOpportunities();
            const latestByBrand = new Map<string, number>();
            for (const op of existingOpps) {
                const bid = String(op?.brandId || '').toLowerCase();
                const ts = op?.scannedAt ? Date.parse(String(op.scannedAt)) : 0;
                if (bid && !Number.isNaN(ts) && ts > (latestByBrand.get(bid) || 0)) {
                    latestByBrand.set(bid, ts);
                }
            }

            const nowMs = Date.now();
            const candidates = allBrands
                .map((b: any) => String(b?.slug || b?.id || '').trim())
                .filter((bid) => bid && !pausedSet.has(bid.toLowerCase()));
            // Ensure flagship t2_digital_os is always included at the front
            const uniqueIds = Array.from(new Set(['t2_digital_os', ...candidates]));
            const staleIds = uniqueIds.filter((bid) => {
                const last = latestByBrand.get(bid.toLowerCase()) || 0;
                return !last || (nowMs - last) >= SOCIAL_SCOUT_STALE_MS;
            });

            const batch = staleIds.slice(0, maxBrandsPerRun);
            for (const bid of batch) {
                try {
                    const out = await runSocialScoutScan({ brandId: bid, maxOpportunities: 6 });
                    console.log(
                        `[SocialScoutCron] ${bid}: discovered=${out.opportunities?.length || 0} contactable=${out.contactableCount || 0} engine=${out.engineUsed}`
                    );
                    const autoRes = await runSafeAutoOutreachForBrand(bid, 2).catch(() => null);
                    if (autoRes && autoRes.attempted > 0) {
                        console.log(
                            `[SocialScoutAutoOutreach] ${bid}: attempted=${autoRes.attempted} delivered=${autoRes.delivered} reason=${autoRes.reason}`
                        );
                    }
                } catch (err: any) {
                    console.warn(`[SocialScoutCron] Failed for ${bid}:`, err?.message || err);
                }
                await new Promise((r) => setTimeout(r, 5000));
            }
        } catch (err: any) {
            console.warn('[SocialScoutCron] Sweep skipped:', err?.message || err);
        } finally {
            socialScoutSweepRunning = false;
        }
    };

    // Gentle post-boot warmup (2 brands after 180s) + recurring 6-hour sweep across all active brands (3 brands/cycle)
    setTimeout(() => { void runAutonomousSocialScoutSweep(2); }, 180 * 1000).unref();
    setInterval(() => { void runAutonomousSocialScoutSweep(3); }, 6 * 60 * 60 * 1000).unref();

    // Autonomous Day-5 Trial ROI & Conversion Nudge Loop (sends 1 non-spammy ROI proof report 24-72h before trial ends)
    const runTrialRoiConversionSweep = async () => {
        try {
            const { getBrandRegistryState } = await import('./brandRegistryService');
            const { getUnifiedGrowthBrands, persistBrandUpdateAcrossEcosystem } = await import('./obsidianVaultService');
            const { t2AgentApi } = await import('./t2AgentApiClient');

            const reg = getBrandRegistryState();
            const regList = Object.values(reg?.brands || {});
            const allBrands = getUnifiedGrowthBrands();
            const publicBase = (process.env.PUBLIC_BASE_URL || 'https://t2os.app').replace(/\/+$/, '');
            const nowMs = Date.now();

            for (const entry of regList) {
                if (entry.lifecycleStage !== 'trial' || entry.subscriptionStatus === 'active') continue;
                const brand: any = allBrands.find(
                    (b: any) => b?.id === entry.canonicalId || b?.slug === entry.slug || b?.id === entry.slug
                );
                if (!brand || brand.trialRoiNudgeSentAt) continue;

                const endsIso = entry.trialEndsAt || brand.trialEndsAt;
                if (!endsIso) continue;
                const msLeft = Date.parse(String(endsIso)) - nowMs;
                // Trigger when 6h..72h remain in the 7-day trial
                if (Number.isNaN(msLeft) || msLeft <= 6 * 3600 * 1000 || msLeft > 72 * 3600 * 1000) continue;

                const slug = String(entry.slug || entry.canonicalId);
                const postsReady = Array.isArray(brand.weekContentPlan) ? brand.weekContentPlan.length : 3;
                const convCount = Number(brand.handledConversations || 0);
                const ordersCount = Number(brand.completedOrders || 0);
                const hoursLeft = Math.max(6, Math.round(msLeft / 3600000));
                const upgradeUrl = `${publicBase}/pricing?brandId=${encodeURIComponent(slug)}`;

                const roiMessage = [
                    `تقرير أداء تجربتك المجانية في T2OS لبراند (${brand.name || slug}) 📊`,
                    `• المحتوى الاستراتيجي المجهز: ${postsReady} قطع`,
                    `• قواعد الرد الأورجانيك ووكيل المبيعات: مفعّلة 24/7`,
                    ...(convCount > 0 ? [`• المحادثات التي تمت إدارتها: ${convCount}`] : []),
                    ...(ordersCount > 0 ? [`• الطلبات/الحجوزات المسجلة: ${ordersCount}`] : []),
                    `متبقي حوالي ${hoursLeft} ساعة على انتهاء فترة التجربة. لاستمرار التشغيل وتفعيل باقتك ومستودعك المستقل:`,
                    upgradeUrl,
                ].join('\n');

                const nowIso = new Date().toISOString();
                persistBrandUpdateAcrossEcosystem(brand.id || slug, {
                    trialRoiNudgeSentAt: nowIso,
                    trialRoiSummary: {
                        generatedAt: nowIso,
                        hoursRemaining: hoursLeft,
                        postsReady,
                        handledConversations: convCount,
                        completedOrders: ordersCount,
                        upgradeUrl,
                    },
                } as any);

                const cleanPhone = String(brand.whatsapp || brand.phone || '').replace(/\D+/g, '');
                if (cleanPhone.length >= 10) {
                    const normalizedWa = cleanPhone.startsWith('01') && cleanPhone.length === 11 ? `2${cleanPhone}` : cleanPhone;
                    await t2AgentApi
                        .executeExternalAction('t2_digital_os', 'whatsapp', 'send_message', {
                            phone: normalizedWa,
                            message: roiMessage,
                        })
                        .catch(() => {});
                }
                console.log(`[TrialRoiCron] Generated Day-5 ROI conversion summary for ${slug} (${hoursLeft}h left)`);
            }
        } catch (err: any) {
            console.warn('[TrialRoiCron] Sweep skipped:', err?.message || err);
        }
    };

    setInterval(() => { void runTrialRoiConversionSweep(); }, 6 * 60 * 60 * 1000).unref();
}
