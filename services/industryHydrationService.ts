export interface HydratedCatalogItem {
  id: string;
  name: string;
  price: string;
  numericPrice: number;
  category: string;
  description: string;
  image: string;
  imageUrl: string;
}

export interface ScrapedSiteMetadata {
  title?: string;
  description?: string;
  ogImage?: string;
}

const DOMAIN_FALLBACK_CATALOGS: Array<{ match: RegExp; defaultImage: string; heroImage?: string; items: Array<{ name: string; price: number; category: string; description: string; image: string }> }> = [
  {
    match: /دروب\s*شيب|dropship|ترند|gadgets|مغناطيس|إكسسوارات\s*موبايل|حامل\s*موبايل/i,
    defaultImage: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'حامل موبايل مغناطيسي MagSafe للسيارة والمكتب', price: 349, category: 'إكسسوارات الموبايل', description: 'تثبيت مغناطيسي فائق القوة مع دوران 360 درجة وتركيب سهل.', image: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=600&auto=format&fit=crop&q=80' },
      { name: 'شاحن لاسلكي سريع 3 في 1 للموبايل والساعة والسماعة', price: 1150, category: 'الشواحن الذكية', description: 'شحن متزامن سريع بقدرة 15 واط وتصميم مكتبي أنيق قابل للطي.', image: 'https://images.unsplash.com/photo-1615526675159-e248c3021d3f?w=600&auto=format&fit=crop&q=80' },
      { name: 'مصباح الغروب LED الذكي للتصوير والديكور', price: 420, category: 'إضاءة وديكور', description: 'إضاءة درامية متدرجة 16 لوناً بالريموت ومناسبة لتصوير المحتوى.', image: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=600&auto=format&fit=crop&q=80' },
      { name: 'سماعة أذن لاسلكية ANC بعزل ضوضاء', price: 890, category: 'الصوتيات', description: 'صوت نقي وعزل ضوضاء نشط مع علبة شحن سريعة USB-C.', image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&auto=format&fit=crop&q=80' },
      { name: 'خلاط عصائر محمول USB للشحن السريع', price: 540, category: 'الأجهزة الذكية', description: '6 شفرات استانلس وقابل للشحن لتحضير العصائر الطازجة في أي مكان.', image: 'https://images.unsplash.com/photo-1570222094114-d054a817e56b?w=600&auto=format&fit=crop&q=80' },
      { name: 'زجاجة حرارية ذكية بشاشة حرارة LED', price: 310, category: 'اللايف ستايل', description: 'تحفظ الحرارة والبرودة 12 ساعة مع شاشة لمس لدرجة الحرارة.', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /تأجير\s*سيار|إيجار\s*سيار|ايجار\s*سيار|ليموزين|تأجير\s*أسطول|car\s*rental|rent\s*a\s*car|limousine/i,
    defaultImage: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'مرسيدس E200 VIP بالسائق أو بدون', price: 4500, category: 'سيارات VIP فاخرة', description: 'إيجار يومي فائق الفخامة للمناسبات ورجال الأعمال وتوصيل المطار.', image: 'https://images.unsplash.com/photo-1563720223185-11003d516935?w=600&auto=format&fit=crop&q=80' },
      { name: 'كيا سبورتاج 2026 أوتوماتيك SUV', price: 2100, category: 'سيارات SUV عائلية', description: 'سيارة عائلية واسعة ومكيفة بمواصفات أمان كاملة وعداد مفتوح.', image: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=600&auto=format&fit=crop&q=80' },
      { name: 'هيونداي إلنترا CN7 حديثة', price: 1450, category: 'سيدان اقتصادي', description: 'اقتصادية في استهلاك البنزين ومناسبة للمشاوير اليومية والسفر.', image: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=600&auto=format&fit=crop&q=80' },
      { name: 'تويوتا فورتشنر دفع رباعي 4x4', price: 3200, category: 'دفع رباعي وسفر', description: 'قوة وثبات على الطرق السريعة والسفاري والرحلات الطويلة.', image: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=600&auto=format&fit=crop&q=80' },
      { name: 'خدمة ليموزين المطار واستقبال VIP', price: 1200, category: 'خدمات الليموزين', description: 'استقبال احترافي من المطار على مدار 24 ساعة مع متابعة مواعيد الرحلات.', image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=600&auto=format&fit=crop&q=80' },
      { name: 'باقة الإيجار الشهري للشركات', price: 28000, category: 'عقود الشركات', description: 'أسطول مجهز بعقود مرنة وصيانة دورية مجانية وسيارة بديلة فوراً.', image: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /شحن\s*سريع|شركة\s*شحن|لوجستيات|لوجستي|بوالص|توصيل\s*طلبات|courier|shipping\s*company|logistics|fulfillment/i,
    defaultImage: 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'شحن سريع نفس اليوم (القاهرة والجيزة)', price: 65, category: 'شحن داخلي سريع', description: 'استلام من باب التاجر وتسليم خلال ساعات مع تتبع لحظي للشحنة.', image: 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=600&auto=format&fit=crop&q=80' },
      { name: 'شحن المحافظات خلال 24-48 ساعة', price: 85, category: 'شحن المحافظات', description: 'تغطية شاملة لجميع محافظات الجمهورية بأسعار تنافسية.', image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80' },
      { name: 'باقة تحصيل الدفع عند الاستلام COD للشركات', price: 1500, category: 'باقات التجار', description: 'تحويل التحصيل خلال 48 ساعة مع تقارير مالية وبوالص شحن إلكترونية.', image: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=600&auto=format&fit=crop&q=80' },
      { name: 'خدمة التخزين والتجهيز والتغليف Fulfillment', price: 2500, category: 'التخزين والتجهيز', description: 'تخزين آمن وتغليف احترافي وجرد يومي مربوط بمتجرك الإلكتروني.', image: 'https://images.unsplash.com/photo-1553413077-190dd305871c?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /قطع غيار|سيار|عربي|أوتو|اوتو|ميكانيك|auto|car|parts/i,
    defaultImage: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=600&auto=format&fit=crop&q=80',
    items: [
      { name: 'طقم تيل فرامل أمامي أصلي', price: 1450, category: 'الفرامل والتعليق', description: 'أداء كبح فائق وعمر افتراضي طويل بدون صوت.', image: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=600&auto=format&fit=crop&q=80' },
      { name: 'فلتر زيت + فلتر هواء كوري/ياباني', price: 420, category: 'الصيانة الدورية', description: 'حماية كاملة للموتور وتقليل استهلاك البنزين.', image: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=600&auto=format&fit=crop&q=80' },
      { name: 'بطارية سيارة 70 أمبير جافة بضمان', price: 3600, category: 'الكهرباء والبطاريات', description: 'شحن قوي وتشغيل فوري في كل الأجواء مع ضمان سنة.', image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format&fit=crop&q=80' },
      { name: 'طقم بوجيهات إيريديوم أصلي', price: 980, category: 'نظام الإشعال', description: 'عزم أقوى واستجابة أسرع للموتور.', image: 'https://images.unsplash.com/photo-1530046339160-ce3e530c7d2f?w=600&auto=format&fit=crop&q=80' },
      { name: 'زيت محرك تخليقي بالكامل 5W-30 (4 لتر)', price: 1350, category: 'الزيوت والسوائل', description: 'حماية قصوى للمحركات الحديثة حتى 10,000 كم.', image: 'https://images.unsplash.com/photo-1635784063388-1ff609731d7d?w=600&auto=format&fit=crop&q=80' },
      { name: 'طقم مساعدين خلفي أصلي', price: 2800, category: 'العفشة والتعليق', description: 'ثبات عالي على الطرق السريعة وامتصاص ممتاز للصدمات.', image: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /عياد|أسنان|اسنان|طب|دكتور|مستشف|تجميل|clinic|dental|med/i,
    defaultImage: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=600&auto=format&fit=crop&q=80',
    items: [
      { name: 'كشف استشاري وتشخيص شامل', price: 400, category: 'الكشوفات', description: 'فحص دقيق مع خطة علاجية واضحة ومكتوبة.', image: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=600&auto=format&fit=crop&q=80' },
      { name: 'تنظيف وتلميع وإزالة الجير بالليزر', price: 850, category: 'العناية الوقائية', description: 'جلسة سريعة بدون ألم لابتسامة صحية ونظيفة.', image: 'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=600&auto=format&fit=crop&q=80' },
      { name: 'تبييض احترافي بالليزر', price: 2900, category: 'التجميل', description: 'نتيجة فورية بدرجات أفتح وآمنة تماماً على المينا.', image: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=600&auto=format&fit=crop&q=80' },
      { name: 'حشو تجميلي بلون السن', price: 1100, category: 'العلاج التحفظي', description: 'خامات ألمانية عالية التحمل ومطابقة للون الطبيعي.', image: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=600&auto=format&fit=crop&q=80' },
      { name: 'تركيبات زيركون عالية الجودة', price: 4500, category: 'التركيبات', description: 'ثبات ومتانة ومظهر طبيعي 100%.', image: 'https://images.unsplash.com/photo-1598256989800-fe5f95da9787?w=600&auto=format&fit=crop&q=80' },
      { name: 'متابعة واستشارة أونلاين', price: 250, category: 'الاستشارات', description: 'تقييم سريع ومتابعة خطة العلاج عن بُعد.', image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /نظاف|تعقيم|صيان|تكييف|سباك|كهرب|clean/i,
    defaultImage: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80',
    items: [
      { name: 'تنظيف وتعقيم شقة بالكامل بالبخار', price: 1200, category: 'القطاع السكني', description: 'تعقيم شامل بأحدث أجهزة البخار الألمانية.', image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80' },
      { name: 'غسيل وتنظيف أنتريه وصالون بالبخار', price: 650, category: 'المفروشات', description: 'إزالة البقع الصعبة والروائح مع تجفيف سريع.', image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=600&auto=format&fit=crop&q=80' },
      { name: 'تنظيف ما بعد التشطيب والدهانات', price: 2200, category: 'التشطيبات', description: 'إزالة بقايا الأسمنت والدهانات وتلميع الأرضيات.', image: 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?w=600&auto=format&fit=crop&q=80' },
      { name: 'تنظيف وتعقيم خزانات المياه', price: 900, category: 'التعقيم', description: 'مواد آمنة ومعتمدة لصحة الأسرة.', image: 'https://images.unsplash.com/photo-1563453392212-326f5e854473?w=600&auto=format&fit=crop&q=80' },
      { name: 'نظافة وتعقيم مقرات الشركات والمكاتب', price: 1800, category: 'قطاع الأعمال', description: 'تجهيز شامل للمكاتب وقاعات الاجتماعات.', image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=80' },
      { name: 'صيانة وتنظيف تكييف سبليت', price: 350, category: 'الصيانة', description: 'تنظيف الوحدة الداخلية والخارجية ورفع الكفاءة.', image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /عطر|عطور|بيرفيوم|عود|مسك|بخور|perfume|fragrance|scent|oud|musk/i,
    defaultImage: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1615634260167-c8cdede054de?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'عطر العود الملكي أو دو بارفان 100 مل', price: 1450, category: 'عطور شرقية', description: 'ثبات يدوم حتى 24 ساعة بلمسة العود الكمبودي والعنبر الفاخر.', image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&auto=format&fit=crop&q=80' },
      { name: 'عطر مسك الطهارة الفاخر المركز', price: 680, category: 'مسك وعنبر', description: 'تركيبة نقية خالية من الكحول مناسبة للاستخدام اليومي والمناسبات.', image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=600&auto=format&fit=crop&q=80' },
      { name: 'بارفان أمير الليل كلاسيك 100 مل', price: 1150, category: 'عطور رجالي', description: 'مزيج الأخشاب الدافئة مع البرغموت لإطلالة رسمية واثقة.', image: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=600&auto=format&fit=crop&q=80' },
      { name: 'عطر روز فانيليا النسائي الفاخر', price: 1290, category: 'عطور نسائي', description: 'نفحات الورد الدمشقي والفانيليا الفرنسية بثبات قوي وجذاب.', image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=600&auto=format&fit=crop&q=80' },
      { name: 'بخور ومعطر جو الفخامة الشرقية', price: 540, category: 'بخور ومعطرات', description: 'عطر فواح يملأ المكان بعبق البخور الشرقي الأصيل لساعات طويلة.', image: 'https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?w=600&auto=format&fit=crop&q=80' },
      { name: 'طقم هدايا العطور الملكية VIP', price: 2450, category: 'بوكسات الهدايا', description: 'مجموعة منتقاة من 3 زجاجات عطر مركزة في علبة هدايا فاخرة.', image: 'https://images.unsplash.com/photo-1615634260167-c8cdede054de?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /تجميل|مكياج|بشرة|شعر|كريم|سيروم|cosmetic|skincare|makeup|beauty/i,
    defaultImage: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'سيروم فيتامين سي المركز لنضارة البشرة', price: 590, category: 'العناية بالبشرة', description: 'ترطيب وإشراقة فورية بتركيز آمن ومناسب لجميع أنواع البشرة.', image: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=600&auto=format&fit=crop&q=80' },
      { name: 'مجموعة العناية اليومية الكاملة', price: 1350, category: 'باقات التجميل', description: 'غسول + تونر + مرطب غني بالهيالورونيك أسيد.', image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80' },
      { name: 'باليت مكياج احترافية ثابتة', price: 880, category: 'المكياج', description: 'ألوان طبيعية وغنية بثبات طويل طوال اليوم.', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&auto=format&fit=crop&q=80' },
      { name: 'زيت الأرجان الطبيعي للشعر', price: 460, category: 'العناية بالشعر', description: 'تغذية مكثفة وتقليل الهيشان بدون سيليكون.', image: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /كوفي|كافيه|كافيهات|قهوة|بن|اسبريسو|إسبريسو|لاتيه|مشروبات|عصائر|coffee|cafe|espresso|roast/i,
    defaultImage: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'إسبريسو دبل أرابيكا مختص', price: 75, category: 'القهوة الساخنة', description: 'استخلاص غني بكريمة كثيفة من حبوب أرابيكا محمصة طازجاً.', image: 'https://images.unsplash.com/photo-1510707577719-ae7c14805e3a?w=600&auto=format&fit=crop&q=80' },
      { name: 'آيس سبانيش لاتيه مميز', price: 115, category: 'المشروبات الباردة', description: 'مزيج الإسبريسو البارد مع الحليب المحلى والثلج بطعم متوازن.', image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&auto=format&fit=crop&q=80' },
      { name: 'قهوة تركي محوج فاخر (250 جم)', price: 240, category: 'عبوات البن', description: 'طحن طازج وتحميص وسط بنكهة الهيل الأصلي للمنزل والمكتب.', image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600&auto=format&fit=crop&q=80' },
      { name: 'حبوب قهوة مختصة إثيوبي (500 جم)', price: 590, category: 'حبوب مختصة', description: 'إيحاءات فاكهية وزهرية مناسبة للفلتر والإسبريسو.', image: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=600&auto=format&fit=crop&q=80' },
      { name: 'موكا شوكولاتة بلجيكية وكراميل', price: 125, category: 'مشروبات خاصة', description: 'شوكولاتة بلجيكية دافئة ممزوجة بالإسبريسو والحليب المبخر.', image: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=600&auto=format&fit=crop&q=80' },
      { name: 'بوكس الكوكيز والبراونيز للضيافة', price: 320, category: 'الحلويات والمخبوزات', description: 'تشكيلة طازجة يومياً بجانب القهوة للجلسات والتوصيل السريع.', image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /أغذية|مطاعم|مطعم|أكل|مأكولات|وجبات|مشويات|بيتزا|برجر|حلويات|مخبز|مخابز|food|restaurant|bakery|sweets/i,
    defaultImage: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'وجبة الشيف المميزة المتكاملة', price: 320, category: 'الأطباق الرئيسية', description: 'تحضير طازج يومياً بأجود المكونات وتغليف حراري يحفظ الطعم.', image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80' },
      { name: 'بوكس المشاركة العائلي الفاخر', price: 850, category: 'العروض العائلية', description: 'وجبة متكاملة تكفي 4 أفراد مع المقبلات والصوصات الخاصة.', image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80' },
      { name: 'برجر لحم أنجوس مشوي بالجبن الشيدر', price: 245, category: 'البرجر والسندويتشات', description: 'لحم طازج 100% في خبز بريوش طري مع البطاطس المقرمشة.', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80' },
      { name: 'بيتزا إيطالية أصلية بالفرن الحجري', price: 290, category: 'البيتزا والمخبوزات', description: 'عجينة مخمرة 24 ساعة مع جبنة موزاريلا طازجة وصلصة خاصة.', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80' },
      { name: 'طاجن مشويات مشكلة على الفحم', price: 460, category: 'المشويات', description: 'تتبيلة شرقية أصلية مع أرز بسمتي وسلطات وطحينة.', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80' },
      { name: 'بوكس حلويات شرقية وغربية طازجة', price: 390, category: 'الحلويات', description: 'تحلية مثالية للعزومات والطلبات اليومية بتغليف فاخر.', image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /إلكترونيات|موبايل|هاتف|لابتوب|كمبيوتر|كمبيوترات|سماعات|أجهزة|أجهزة منزلية|electronics|mobile|phone|laptop|tech|gadget/i,
    defaultImage: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'سماعة بلوتوث بعزل ضوضاء احترافي', price: 2450, category: 'الصوتيات', description: 'بطارية تدوم 30 ساعة وجودة صوت عالية النقاء مع ضمان عام.', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80' },
      { name: 'هاتف ذكي بشاشة AMOLED 256GB', price: 14500, category: 'الهواتف الذكية', description: 'أداء فائق وشحن سريع بضمان الوكيل المحلي.', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&auto=format&fit=crop&q=80' },
      { name: 'لابتوب أعمال فائق السرعة', price: 29500, category: 'أجهزة اللابتوب', description: 'معالج سريع وبطارية طويلة العمر للشغل والدراسة.', image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /ساعات|ساعة|مجوهرات|ذهب|فضة|إكسسوار|نظار|watches|jewelry|accessories/i,
    defaultImage: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'ساعة يد كلاسيك ستانلس مقاومة للماء', price: 1950, category: 'ساعات فاخرة', description: 'ماكينة يابانية دقيقة وزجاج مقاوم للخدش مع علبة فاخرة.', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80' },
      { name: 'ساعة رياضية كرونوغراف جلد طبيعي', price: 2350, category: 'ساعات رجالي', description: 'تصميم أنيق يناسب الإطلالات الكاجوال والرسمية.', image: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=600&auto=format&fit=crop&q=80' },
      { name: 'طقم إكسسوارات وهدايا مطلي ذهب', price: 1450, category: 'مجوهرات وهدايا', description: 'تغليف فاخر جاهز للإهداء مع ضمان ثبات اللون.', image: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /أثاث|مفروشات|ديكور|موبيليا|صالون|انتريه|سجاد|furniture|decor|homeware/i,
    defaultImage: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'أريكة مودرن 3 مقاعد قماش مستورد', price: 14500, category: 'غرف المعيشة', description: 'خشب زان طبيعي بالكامل وإسفنج عالي الكثافة بضمان 5 سنوات.', image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&auto=format&fit=crop&q=80' },
      { name: 'كرسي استرخاء وتصميم عصري', price: 4800, category: 'ديكور المنزل', description: 'مريح وأنيق يضيف لمسة فخامة لأي غرفة.', image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /عقار|عقارات|شقق|فيلا|تشطيب|مقاول|ديكور هندسي|real estate|property|realty/i,
    defaultImage: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'معاينة واستشارة عقارية أو تشطيب', price: 500, category: 'الاستشارات', description: 'تقييم هندسي وسوقي كامل لأفضل الفرص والأسعار المتاحة.', image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&auto=format&fit=crop&q=80' },
      { name: 'باقة التشطيب الهندسي الترا سوبر لوكس', price: 4500, category: 'باقات التشطيب', description: 'سعر المتر شامل التصميم ثلاثي الأبعاد والإشراف الهندسي الكامل.', image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /صانع محتوى|منشئ محتوى|براند شخصي|تسويق|ميديا|إنتاج|تصوير|مونتاج|بودكاست|تدريب|كوتش|استشار|creator|media|marketing|agency|coaching|personal/i,
    defaultImage: 'https://images.unsplash.com/photo-1492724441997-5dc865305da7?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'جلسة استشارة استراتيجية 1-to-1', price: 950, category: 'الاستشارات الفردية', description: 'خارطة طريق عملية لنمو المحتوى والبراند الشخصي وزيادة التحويلات.', image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80' },
      { name: 'باقة إنتاج ريلز ومحتوى فيروسي (8 مقاطع)', price: 4500, category: 'إنتاج المحتوى', description: 'كتابة سكريبت + تصوير + مونتاج احترافي بترندات المنصات.', image: 'https://images.unsplash.com/photo-1492724441997-5dc865305da7?w=600&auto=format&fit=crop&q=80' },
      { name: 'إدارة حسابات السوشيال ميديا والحملات', price: 6500, category: 'إدارة الحملات', description: 'نشر يومي مجدول وتقارير أداء أسبوعية واستهداف إعلاني دقيق.', image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80' },
      { name: 'استضافة حلقة بودكاست أو تعاون إعلاني', price: 3200, category: 'الشراكات والإعلانات', description: 'ظهور احترافي ومتكامل أمام جمهور مستهدف عالي التفاعل.', image: 'https://images.unsplash.com/photo-1478737270239-2f02b77fc618?w=600&auto=format&fit=crop&q=80' },
      { name: 'كورس وبرنامج تدريبي مكثف (أونلاين)', price: 1800, category: 'البرامج التدريبية', description: 'تدريب عملي تطبيقي خطوة بخطوة مع ملفات عمل جاهزة.', image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=600&auto=format&fit=crop&q=80' },
      { name: 'بناء الهوية البصرية والمحتوى التعريفي للبراند', price: 2900, category: 'الهوية والانطلاق', description: 'ملف هوية متكامل + خطة محتوى 30 يوم للانطلاق السريع.', image: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=600&auto=format&fit=crop&q=80' }
    ]
  },
  {
    match: /أزياء|ملابس|موض|شوز|أحذية|تيشيرت|بنطلون|فستان|رياض|سبورت|شنط|إكسسوارات|fashion|clothes|apparel|sneakers/i,
    defaultImage: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&auto=format&fit=crop&q=80',
    heroImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop&q=80',
    items: [
      { name: 'تيشيرت قطن مصري 100% أوفر سايز', price: 480, category: 'ملابس كاجوال', description: 'خامة قطن طبيعي ناعمة ومريحة للبس اليومي.', image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&auto=format&fit=crop&q=80' },
      { name: 'هودي شتوي مبطن خامة ثقيلة', price: 890, category: 'ملابس شتوية', description: 'تدفئة مثالية وتصميم عصري بألوان متعددة.', image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=600&auto=format&fit=crop&q=80' },
      { name: 'بنطلون جينز سليم فيت', price: 750, category: 'البنطلونات', description: 'قصة مريحة وخامة مرنة عالية التحمل.', image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&auto=format&fit=crop&q=80' },
      { name: 'سنيكرز رياضي خفيف الوزن', price: 1250, category: 'الأحذية', description: 'نعل طبي مريح للمشي والجري طوال اليوم.', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80' },
      { name: 'قميص كتان صيفي أنيق', price: 620, category: 'كلاسيك وكاجوال', description: 'مناسب للعمل والخروجات الرسمية وغير الرسمية.', image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&auto=format&fit=crop&q=80' },
      { name: 'بوكس هدايا متكامل', price: 1650, category: 'العروض والباقات', description: 'تنسيق أنيق جاهز للتقديم كهدية مميزة.', image: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=600&auto=format&fit=crop&q=80' }
    ]
  }
];

function resolveDomainFallbackGroup(industry: string, brandName: string) {
  return DOMAIN_FALLBACK_CATALOGS.find((d) => d.match.test(`${industry} ${brandName}`));
}

export function getIndustryHeroImage(industry: string, brandName = ''): string {
  const matched: any = resolveDomainFallbackGroup(industry, brandName);
  if (matched?.heroImage) return matched.heroImage;
  if (matched?.defaultImage) return matched.defaultImage.replace('w=600', 'w=1200');
  return 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=1200&auto=format&fit=crop&q=80';
}

export function mapCatalogItemsToErpProducts(items: HydratedCatalogItem[], industry = '', brandName = ''): any[] {
  const heroFallback = getIndustryHeroImage(industry, brandName);
  return (items || []).map((p: any, idx: number) => {
    const numPrice = Math.max(25, Number(p?.numericPrice || String(p?.price || '').replace(/[^\d.]/g, '')) || 350);
    const img = p?.imageUrl || p?.image || heroFallback;
    return {
      id: Date.now() + idx + 1,
      name: String(p?.name || `منتج ${idx + 1}`).trim(),
      sku: String(p?.sku || `SKU-${Date.now().toString().slice(-4)}-${idx + 1}`),
      category: String(p?.category || industry || 'عام').trim(),
      mainCategory: String(p?.category || industry || 'عام').trim(),
      description: String(p?.description || '').trim(),
      purchasePrice: Math.round(numPrice * 0.65),
      sellingPrice: numPrice,
      stock: { main: 25, branch1: 10, branch2: 10, branch3: 10 },
      imageUrl: img,
      images: img ? [img] : [],
    };
  });
}

export function mapCatalogItemsToServiceDefinitions(items: HydratedCatalogItem[], industry = '', brandName = ''): any[] {
  const heroFallback = getIndustryHeroImage(industry, brandName);
  return (items || []).map((p: any, idx: number) => {
    const numPrice = Math.max(25, Number(p?.numericPrice || String(p?.price || '').replace(/[^\d.]/g, '')) || 400);
    const durationMinutes = Math.max(15, Number(p?.durationMinutes) || 60);
    const depositEgp = Number(p?.depositEgp) > 0 ? Number(p.depositEgp) : Math.round(numPrice * 0.2);
    const img = p?.imageUrl || p?.image || heroFallback;
    return {
      id: p?.id || `srv_${Date.now().toString().slice(-4)}_${idx + 1}`,
      name: String(p?.name || `خدمة ${idx + 1}`).trim(),
      category: String(p?.category || industry || 'خدمات').trim(),
      description: String(p?.description || 'خدمة معتمدة وحجز فوري بالمواعيد').trim(),
      price: String(p?.price || `${numPrice} ج.م`),
      numericPrice: numPrice,
      durationMinutes,
      duration: String(p?.duration || `${durationMinutes} دقيقة`),
      depositEgp,
      visitType: p?.visitType || 'in_branch',
      imageUrl: img,
    };
  });
}

function buildCleanProductSvgDataUri(title: string, category: string, idx: number): string {
  const palettes = [
    ['#0ea5e9', '#0f172a'],
    ['#10b981', '#064e3b'],
    ['#6366f1', '#1e1b4b'],
    ['#f59e0b', '#451a03'],
    ['#ec4899', '#500724'],
    ['#14b8a6', '#134e4a'],
  ];
  const [accent, bg] = palettes[idx % palettes.length];
  const safeTitle = String(title || 'منتج').replace(/[<>&"']/g, '').slice(0, 22);
  const safeCat = String(category || 'المتجر').replace(/[<>&"']/g, '').slice(0, 18);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#020617"/></linearGradient></defs><rect width="600" height="400" fill="url(#g)"/><circle cx="510" cy="70" r="90" fill="${accent}" opacity="0.2"/><circle cx="90" cy="330" r="110" fill="${accent}" opacity="0.14"/><rect x="44" y="44" width="512" height="312" rx="28" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/><text x="300" y="175" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="bold" fill="${accent}">${safeCat}</text><text x="300" y="232" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="bold" fill="#ffffff">${safeTitle}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function buildFallbackCatalog(industry: string, brandName: string, appTemplate?: string): HydratedCatalogItem[] {
  const matched = resolveDomainFallbackGroup(industry, brandName);
  const isProductsStore = appTemplate === 'products_erp' || appTemplate === 'ecommerce_store' || /متجر|تجارة|منتج/i.test(String(industry || ''));
  const cleanBrand = String(brandName || 'المتجر').trim();
  const cleanCat = String(industry || (isProductsStore ? 'منتجات مميزة' : 'خدمات معتمدة')).trim();
  const neutralTemplates = isProductsStore
    ? [
        { name: `الإصدار المميز — ${cleanBrand}`, price: 450, category: 'الأكثر مبيعاً', description: `منتج مختار من تشكيلة ${cleanBrand} بجودة عالية وتوصيل سريع.` },
        { name: `طقم التوفير العائلي من ${cleanBrand}`, price: 790, category: 'العروض المميزة', description: `مجموعة متكاملة من ${cleanBrand} بسعر تنافسي وضمان الاستبدال.` },
        { name: `منتج يومي عملي — ${cleanBrand}`, price: 290, category: 'وصل حديثاً', description: `اختيار عملي للاستخدام اليومي مع شحن سريع لجميع المحافظات.` },
        { name: `الإصدار الفاخر VIP — ${cleanBrand}`, price: 1150, category: 'الإصدارات الخاصة', description: `خامات فاخرة وتغليف أنيق مناسب للهدايا والطلب الفوري.` },
      ]
    : [
        { name: `الجلسة الأساسية — ${cleanBrand}`, price: 400, category: cleanCat, description: `خدمة متخصصة من ${cleanBrand} بحجز موعد فوري.` },
        { name: `الجلسة الشاملة — ${cleanBrand}`, price: 850, category: 'الأكثر طلباً', description: `تنفيذ شامل ومتابعة مباشرة لضمان أفضل نتيجة.` },
        { name: `معاينة وتقييم مخصص`, price: 250, category: 'الاستشارات', description: `تقييم احترافي وخطة واضحة مناسبة لاحتياجك.` },
        { name: `خدمة الأولوية السريعة — ${cleanBrand}`, price: 650, category: 'خدمة سريعة', description: `أقرب موعد متاح وتنفيذ فوري بدون انتظار.` },
      ];

  const source = matched
    ? matched.items
    : neutralTemplates.map((it, idx) => ({
        ...it,
        image: buildCleanProductSvgDataUri(it.name, it.category, idx),
      }));

  return source.map((item, idx) => ({
    id: `item_${Date.now().toString().slice(-4)}_${idx + 1}`,
    name: item.name,
    price: `${item.price} ج.م`,
    numericPrice: item.price,
    category: item.category,
    description: item.description,
    image: item.image,
    imageUrl: item.image,
  }));
}

function cleanArabicCatalogText(val: any, fallback = ''): string {
  return String(val || fallback)
    .replace(/\uFFFD+/g, '')
    .replace(/([\u0600-\u06FF])ת/g, '$1ة')
    .replace(/[\u0590-\u05FF\u0400-\u04FF\u0370-\u03FF]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export async function generateIndustryCatalogWithAI(input: {
  ai: any;
  brandName: string;
  industry: string;
  appTemplate?: string;
}): Promise<HydratedCatalogItem[]> {
  const { ai, brandName, industry, appTemplate } = input;
  const fallbackList = buildFallbackCatalog(industry, brandName, appTemplate);
  const cleanInd = String(industry || '').trim();
  const cleanBrand = String(brandName || '').trim();
  if (!ai || (!cleanInd && !cleanBrand)) {
    return fallbackList;
  }

  const kindLabel =
    appTemplate === 'products_erp' || appTemplate === 'restaurant' || appTemplate === 'cafe'
      ? 'منتجات فعلية حقيقية للبيع في المتجر'
      : 'خدمات حقيقية للحجز';
  const prompt = `أنت مصمم كتالوج متجر. أنشئ 6 ${kindLabel} واقعية ومناسبة لاسم البراند "${cleanBrand}"${cleanInd ? ` ومجاله "${cleanInd}"` : ''}.
ممنوع منعاً باتاً كتابة باقات اشتراك منصات أو أسعار باقات البرمجيات (مثل باقة النمو 5000 أو الباقة الأساسية) أو أرقام تقييم وهمية مثل 4.9.
تأكد من سلامة الإملاء العربي 100% ومطابقة الأسماء لطبيعة المتجر أو النشاط فقط.
أرجع النتيجة كـ JSON Array فقط بدون أي نص إضافي، بحيث يحتوي كل عنصر على:
{ "name": "اسم منتج أو خدمة واضح بالعربية", "numericPrice": رقم_بالجنيه_المصري, "category": "تصنيف قصير", "description": "وصف بيعي مختصر" }`;

  try {
    const resp = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.4
        }
      }),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error('AI_CATALOG_TIMEOUT')), 8000))
    ]);
    const raw = (resp as any)?.text?.trim();
    if (raw) {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
      if (list.length >= 3) {
        return list.slice(0, 8).map((item: any, idx: number) => {
          const num = Math.max(50, Number(item.numericPrice || item.price || 500) || 500);
          const rawCat = typeof item.category === 'object' && item.category !== null
            ? (item.category.name || item.category.label || item.category.title)
            : item.category;
          const img = fallbackList[idx % fallbackList.length]?.image || getIndustryHeroImage(industry, brandName);
          return {
            id: `ai_item_${Date.now().toString().slice(-4)}_${idx + 1}`,
            name: cleanArabicCatalogText(item.name, `عنصر ${idx + 1}`),
            price: `${num} ج.م`,
            numericPrice: num,
            category: cleanArabicCatalogText(rawCat, industry || 'عام'),
            description: cleanArabicCatalogText(item.description, 'متاح للطلب والحجز الفوري'),
            image: img,
            imageUrl: img,
          };
        });
      }
    }
  } catch {}

  return fallbackList;
}

export async function scrapeWebsiteMetadata(websiteUrl?: string): Promise<ScrapedSiteMetadata> {
  const raw = String(websiteUrl || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return {};

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(raw, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; EzZelGrowthBot/1.0)' }
    });
    clearTimeout(timer);
    if (!res.ok) return {};
    const html = (await res.text()).slice(0, 60000);

    const titleMatch = html.match(/<title[^>]*>([^<]{2,120})<\/title>/i);
    const descMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{4,260})["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']{4,260})["'][^>]+name=["']description["']/i);
    const ogImgMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);

    return {
      title: titleMatch?.[1]?.trim(),
      description: descMatch?.[1]?.trim(),
      ogImage: ogImgMatch?.[1]?.trim()
    };
  } catch {
    return {};
  }
}
