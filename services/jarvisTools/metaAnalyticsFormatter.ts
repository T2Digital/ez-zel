export function formatLiveSocialAndYouTubeContext(opts: {
  brandName: string;
  studioClinicId: string;
  connStatus: any;
  ytAnalytics: any;
  metaInsights: any;
  timeouts?: { conn?: boolean; yt?: boolean; meta?: boolean };
}): string {
  const { brandName, studioClinicId, connStatus, ytAnalytics, metaInsights, timeouts } = opts;
  const hasAnyTimeout = Boolean(timeouts?.conn || timeouts?.yt || timeouts?.meta);
  if (!connStatus && !ytAnalytics && !metaInsights && !hasAnyTimeout) return "";

  const timedOutParts: string[] = [];
  if (timeouts?.conn) timedOutParts.push("حالة القنوات");
  if (timeouts?.yt) timedOutParts.push("تحليلات يوتيوب");
  if (timeouts?.meta) timedOutParts.push("تحليلات فيسبوك وإنستجرام");
  const timeoutWarningLine =
    timedOutParts.length > 0
      ? `⚠️ تعذر مؤقت (مهلة شبكة) في جلب [${timedOutParts.join("، ")}] من الاستوديو للبراند "${brandName}" — أخبر المستخدم بصراحة أن الاتصال بالاستوديو تأخر لحظياً ولا تقل أبداً إنها غير مربوطة!`
      : "";

  const accts: Record<string, any> = (connStatus?.accounts as Record<string, any>) || {};
  const ytList: any[] =
    Array.isArray(ytAnalytics?.channels) && ytAnalytics.channels.length > 0
      ? ytAnalytics.channels
      : Array.isArray(connStatus?.youtubeChannels)
        ? connStatus.youtubeChannels
        : [];
  const quota = ytAnalytics?.quota;
  const lines: string[] = [
    `[بيانات القنوات والحسابات الحية الموثقة للبراند النشط الآن (${brandName}, studioId=${studioClinicId})]:`,
    ...(timeoutWarningLine ? [timeoutWarningLine] : []),
    `- فيسبوك: ${connStatus?.facebook ? `متصل (${accts.metaPageName || "صفحة مربوطة"})` : timeouts?.conn ? "غير محسم (تأخر استجابة الاستوديو)" : "غير متصل"} | إنستجرام: ${connStatus?.instagram ? `متصل (${accts.instagramUsername || accts.metaPageName || "حساب مربوط"})` : timeouts?.conn ? "غير محسم (تأخر استجابة الاستوديو)" : "غير متصل"}`,
    `- سناب شات: ${connStatus?.snapchat ? `متصل (${accts.snapchatDisplayName || "مربوط"})` : timeouts?.conn ? "تأخر استجابة" : "غير متصل"} | تيك توك: ${connStatus?.tiktok ? `متصل (${accts.tiktokAccountName || "مربوط"})` : timeouts?.conn ? "تأخر استجابة" : "غير متصل"} | X: ${connStatus?.x ? `متصل (${accts.xAccountName || "مربوط"})` : timeouts?.conn ? "تأخر استجابة" : "غير متصل"} | جوجل بزنس: ${connStatus?.google_business ? `متصل (${accts.googleBusinessTitle || "مربوط"})` : timeouts?.conn ? "تأخر استجابة" : "غير متصل"}`,
    `- إجمالي قنوات يوتيوب المربوطة: ${ytList.length}${timeouts?.yt && ytList.length === 0 ? " (تأخر جلب تفاصيل يوتيوب لحظياً)" : ""}`,
  ];

  for (const ch of ytList) {
    const subs = ch.subscribers ?? ch.subscriberCount ?? 0;
    const views = ch.views ?? ch.viewCount ?? 0;
    const vids = ch.videos ?? ch.videoCount ?? 0;
    const topVidStr = ch.topVideo
      ? ` | أعلى فيديو: "${ch.topVideo.title}" (${ch.topVideo.viewCount} مشاهدة)`
      : "";
    const reconnectStr = ch.needsReconnect
      ? " | ⚠️ التوكن يحتاج إعادة ربط لمرة واحدة لتحديث المشاهدات اللحظية"
      : "";
    lines.push(
      `  • قناة "${ch.channelTitle}" (ID: ${ch.channelId}${ch.customUrl ? `, ${ch.customUrl}` : ""}${ch.googleAccountEmail ? `, Gmail: ${ch.googleAccountEmail}` : ""}) | افتراضية: ${ch.isDefault ? "نعم" : "لا"} | المشتركين: ${subs} | المشاهدات الإجمالية: ${views} | الفيديوهات: ${vids}${ch.avgViewsPerVideo !== undefined ? ` | متوسط/فيديو: ${ch.avgViewsPerVideo}` : ""}${topVidStr}${reconnectStr}`
    );
    if (Array.isArray(ch.recentVideos) && ch.recentVideos.length > 0) {
      const top5 = ch.recentVideos
        .slice(0, 5)
        .map((v: any) => `"${v.title}" (${v.viewCount} مشاهدة، ${v.likeCount} إعجاب)`)
        .join(" ؛ ");
      lines.push(`    أحدث فيديوهات القناة: ${top5}`);
    }
  }

  if (quota) {
    lines.push(
      `- حصة YouTube اليومية: مستخدم ${quota.usedUnits} / ${quota.dailyLimit} وحدة (متبقي ${quota.remainingUploadsToday} رفعة اليوم من حد ${quota.maxUploadsPerDay}/يوم).`
    );
  }

  if (metaInsights?.facebook?.connected) {
    const fb = metaInsights.facebook;
    const fbPosts = Array.isArray(fb.recentPosts) ? fb.recentPosts : [];
    const fbLikesSum = fbPosts.reduce((sum: number, p: any) => sum + (Number(p?.likes) || 0), 0);
    const fbCommentsSum = fbPosts.reduce((sum: number, p: any) => sum + (Number(p?.comments) || 0), 0);
    const fbSharesSum = fbPosts.reduce((sum: number, p: any) => sum + (Number(p?.shares) || 0), 0);
    const fbImprSum = fbPosts.reduce((sum: number, p: any) => sum + (Number(p?.impressions) || Number(p?.views) || 0), 0);
    const fbReachSum = fbPosts.reduce((sum: number, p: any) => sum + (Number(p?.reach) || 0), 0);
    const viewsAvailable = fbPosts.some((p: any) => Number(p?.impressions || p?.views || p?.reach || 0) > 0);
    const fbPostsSummary = fbPosts
      .slice(0, 5)
      .map(
        (p: any, idx: number) =>
          `  [${idx + 1}] "${String(p?.message || p?.id || "منشور").slice(0, 55)}" -> إعجاب: ${p?.likes || 0} | تعليق: ${p?.comments || 0} | مشاركة: ${p?.shares || 0}${viewsAvailable ? ` | مشاهدات: ${p?.impressions || 0} (وصول ${p?.reach || 0})` : ""}`
      )
      .join("\n");
    const viewsRule = viewsAvailable
      ? ` | إجمالي مشاهدات آخر البوستات (read_insights): ${fbImprSum} ظهور (${fbReachSum} وصول فريد)`
      : ` | (ملاحظة صارمة: واجهة Graph API لهذه الصفحة تعيد الإعجابات والتعليقات والمشاركات فقط حالياً — ممنوع اختراع أو تخمين أرقام مشاهدات للبوستات!)`;
    lines.push(
      `- تحليلات صفحة فيسبوك الحية ("${fb.pageName || accts.metaPageName}"): المعجبين (Fans): ${fb.fans || 0} | المتابعين: ${fb.followers || 0} | إجمالي آخر ${fbPosts.length} منشورات: (${fbLikesSum} إعجاب، ${fbCommentsSum} تعليق، ${fbSharesSum} مشاركة)${viewsRule}${fb.topPost ? ` | أعلى تفاعل: "${fb.topPost.message || fb.topPost.id}" (${fb.topPost.likes} إعجاب، ${fb.topPost.comments} تعليق، ${fb.topPost.shares} مشاركة)` : ""}${fb.postsNote ? ` | تنبيه البوستات: ${fb.postsNote}` : ""}${fb.note ? ` | ملاحظة: ${fb.note}` : ""}${fbPostsSummary ? `\n${fbPostsSummary}` : ""}`
    );
  }

  if (metaInsights?.instagram?.connected) {
    const ig = metaInsights.instagram;
    const igMedia = Array.isArray(ig.recentMedia) ? ig.recentMedia : [];
    const igLikesSum = igMedia.reduce((sum: number, m: any) => sum + (Number(m?.likes) || 0), 0);
    const igCommentsSum = igMedia.reduce((sum: number, m: any) => sum + (Number(m?.comments) || 0), 0);
    const igSummary = igMedia
      .slice(0, 5)
      .map(
        (m: any, idx: number) =>
          `  [${idx + 1}] "${String(m?.caption || m?.id || "منشور").slice(0, 55)}" -> إعجاب: ${m?.likes || 0} | تعليق: ${m?.comments || 0}`
      )
      .join("\n");
    lines.push(
      `- تحليلات إنستجرام الحية (@${ig.username || accts.instagramUsername || ig.accountId}): المتابعين: ${ig.followers || 0} | المنشورات: ${ig.mediaCount || 0} | تفاعل آخر ${igMedia.length} منشورات: (${igLikesSum} إعجاب، ${igCommentsSum} تعليق)${ig.topMedia ? ` | أعلى منشور: "${ig.topMedia.caption || ig.topMedia.id}" (تفاعل ${ig.topMedia.engagement})` : ""}${ig.note ? ` | ملاحظة: ${ig.note}` : ""}${igSummary ? `\n${igSummary}` : ""}`
    );
  }

  lines.push(
    `قاعدة صارمة: ممنوع منعاً باتاً تخمين أو اختراع أسماء قنوات وهمية مثل "Tito Media Official" أو أي أرقام تقديرية! التزم حرفياً بالأسماء والأرقام الحية أعلاه فقط.`
  );
  return lines.join("\n");
}
