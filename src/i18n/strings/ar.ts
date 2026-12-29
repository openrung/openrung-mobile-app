import type { Strings } from './en';

/** Ported from `res/values-ar/strings.xml`; missing keys fall back to English. */
export const ar: Partial<Strings> = {
  appName: 'OpenRung',
  actionConnect: 'اتصال',
  actionDisconnect: 'قطع الاتصال',
  readyLog: 'جاهز. اضغط على «اتصال» للتوجيه عبر مُرحّل.',
  logLineFormat: (line: string) => `> ${line}`,
  errorLineFormat: (error: string) => `! ${error}`,
  settingsTitle: 'الإعدادات',
  backContentDescription: 'رجوع',
  languageSettingTitle: 'اللغة',
  languageSystem: 'افتراضي النظام',
  languageEnglish: 'English',
  languageSimplifiedChinese: '简体中文',
  languageTraditionalChinese: '繁體中文',
  languagePersian: 'فارسی',
  languageRussian: 'Русский',
  languageArabic: 'العربية',
  languageTurkish: 'Türkçe',
  languageVietnamese: 'Tiếng Việt',
  languageBurmese: 'မြန်မာ',
  statusDisconnected: 'غير متصل',
  statusPreparing: 'جار تجهيز VPN',
  statusConnecting: 'جار الاتصال',
  statusConnected: 'متصل',
  statusDisconnecting: 'جار قطع الاتصال',
  statusFailed: 'فشل',

  // Redesigned shell (tabs / about / section headers).
  tabHome: 'الرئيسية',
  tabSettings: 'الإعدادات',
  tabAbout: 'من نحن',
  widgetStatusDisconnected: 'غير\nمتصل',
  widgetName: 'اتصال سريع',
  widgetDescription:
    'اتصل بمرحّل يتم اختياره تلقائيًا من الشاشة الرئيسية.',
  relayClassOfficial: 'رسمي',
  relayClassVolunteer: 'متطوع',
  settingsGeneralHeader: 'عام',

  // Content description (accessibility).

  // Speed test link (settings).
  speedTestSettingTitle: 'اختبار السرعة',
  speedTestSettingSubtitle: 'يفتح fast.com في متصفحك',
  speedTestRequiresConnection: 'اتصل أولاً لقياس النفق',

  // Map view (relay exit nodes).
  mapContentDescription:
    'خريطة عقد الخروج المتاحة في منطقة آسيا والمحيط الهادئ',
  mapLoading: 'جار تحديد مواقع عقد الخروج المتاحة…',
  mapFailed: 'تعذّر تحميل عقد الخروج — اضغط لإعادة المحاولة',
  mapRelaysOnline: (count: number) =>
    count === 1 ? 'مُرحّل واحد متاح' : `${count} مُرحّلات متاحة`,
  mapNoNodes: 'لا توجد عقد خروج متاحة الآن',

  // Recents, map/list toggle, and list view.
  recentsLabel: 'الأخيرة',
  listContentDescription: 'قائمة عقد الخروج المتاحة',
  listRelayCount: (count: number) =>
    count === 1 ? 'مُرحّل واحد' : `${count} مُرحّلات`,

  // Debug console (diagnostics).
  debugSettingSubtitle: 'وحدة تحكم الاتصال والتشخيص.',
  debugTitle: 'وحدة تحكم التصحيح',

  // Open-source licenses screen.
  licensesSettingTitle: 'تراخيص المصدر المفتوح',
  licensesTitle: 'تراخيص المصدر المفتوح',
  licensesIntro:
    'OpenRung برمجية حرة مُرخّصة بموجب GPL-3.0-or-later لأنها ترتبط بـ sing-box. الكود المصدري الكامل المقابل لهذا الإصدار متاح عبر الرابط أدناه.',
  licensesSourceTitle: 'الكود المصدري',
  privacyPolicyTitle: 'سياسة الخصوصية',
  licensesFullTextTitle: 'نصوص التراخيص الكاملة',
  licensesFullTextSubtitle: 'GNU GPL-3.0 وإشعارات الجهات الخارجية.',
  licensesComponentsHeader: 'المكوّنات',
  shareApkTitle: 'مشاركة OpenRung دون اتصال',
  shareApkSubtitle: 'أرسل ملف APK هذا إلى هاتف Android قريب دون إنترنت.',
  shareApkErrorTitle: 'تعذّرت مشاركة OpenRung',
  shareApkErrorBody:
    'تعذّرت مشاركة ملف APK. أبقِ OpenRung مفتوحًا وحاول مرة أخرى.',
  shareApkSplitInstallError:
    'ثُبّتت هذه النسخة من عدة ملفات APK ولا يمكن مشاركتها بأمان. ثبّت ملف APK المستقل لـ OpenRung لاستخدام المشاركة دون اتصال.',
  shareAppStoreTitle: 'مشاركة OpenRung',
  shareAppStoreSubtitle:
    'أرسل رابط App Store ليتمكّن الآخرون من تثبيت OpenRung.',
  shareAppStoreMessage:
    'احصل على OpenRung من App Store:',
  shareAppStoreErrorTitle: 'تعذّرت مشاركة OpenRung',
  shareAppStoreErrorBody:
    'تعذّرت مشاركة رابط App Store. حاول مرة أخرى.',

  // Home overlay and about screen.
  homeSlogan: 'الوصول إلى الإنترنت حق،\nوليس امتيازًا',
  aboutMissionLead: 'نؤمن بأن الوصول إلى الإنترنت حق، وليس امتيازًا',
  aboutMissionBody:
    'وليس ورقة مساومة يتداولها أصحاب السلطة. إن الحق في المعلومات متأصل في إنسانيتنا، ولا ينبغي السماح لأي جدار ناري بمَحوه. ومع ذلك، يعيش اليوم مليارات البشر خلف جدران بُنيت لإبقاء المعلومات خارجًا والصمت داخلًا؛ حيث يُرجع بحث Google خطأ 404، وقد يكون طرح سؤال أمرًا خطيرًا، وينتهي الفضول عند صفحة محجوبة.\n\nوُجد OpenRung ليغيّر ذلك.\n\nنحن نبني سُلّمًا يتجاوز تلك الجدران. يشارك أشخاص عاديون حول العالم اتصالاتهم كي يتمكن شخص على الجانب الآخر من جدار ناري من الوصول إلى الإنترنت المفتوح.\n\nالمعلومات قوة، وهذه القوة ملك لنا، لا لمن يريدون انتزاعها منا.',
  aboutSupportHeader: 'ادعمونا',
  donateTitle: 'تبرّع',
  donateSubtitle:
    'ساعدنا على إبقاء السلّم قائمًا. تذهب التبرعات إلى مؤسسة OpenRung.',
  donateUse:
    'يموّل تبرّعك خوادم المرحّلات وعرض النطاق، والعمل الأمني، وأدوات المتطوعين، ودعم المستخدمين.',
  donateAmountHeader: 'المبلغ بالدولار الأمريكي',
  donateOther: 'مبلغ آخر',
  donateAmountRange: 'أدخل مبلغًا بلا كسور من 1 إلى 2,500 دولار.',
  donateTaxNote:
    'مؤسسة OpenRung منظمة أمريكية غير ربحية بموجب المادة \u2066501(c)(3)\u2069، ورقمها الضريبي \u2066EIN 42-3594292\u2069. يمكن لدافعي الضرائب في الولايات المتحدة خصم التبرعات في حدود ما يسمح به القانون. لا تُقدَّم أي سلع أو خدمات مقابل التبرّع.',
  donatePrivacyNote:
    'تخصم Stripe المبلغ من بطاقتك وترسل إليك الإيصال بالبريد الإلكتروني. لا نربط أبدًا بين تبرّعك واستخدامك للتطبيق.',
  donateMoreTitle: 'طرق أخرى للتبرّع',
  donateMoreSubtitle: 'التبرعات الشهرية والمبالغ الأكبر وطرق الدفع الأخرى، على Every.org.',
  donateThanksTitle: 'شكرًا لك!',
  donateThanksBody:
    'يساعد تبرّعك الناس على الوصول إلى الإنترنت المفتوح. سيصلك الإيصال قريبًا بالبريد الإلكتروني.',
  donateFailedTitle: 'لم يكتمل التبرّع',
  donateFailedBody: 'لم يُخصم أي مبلغ من بطاقتك. حاول مرة أخرى أو اختر طريقة أخرى للتبرّع.',
  donateUnknownTitle: 'لم نتمكن من تأكيد التبرّع',
  donateUnknownBody:
    'ربما خُصم المبلغ من بطاقتك. قبل أن تحاول مرة أخرى، ابحث عن الإيصال في بريدك الإلكتروني أو راجع معاملات بطاقتك.',
  donateItem: 'تبرّع',
  mentionTitle: 'اذكرنا على X',
  mentionSubtitle: 'اذكر @OpenRung في منشور وساعد الآخرين على العثور علينا.',
  aboutLegalHeader: 'الشؤون القانونية',
  aboutFollowHeader: 'تابعنا',

  // --- Split tunneling (settings row + screen + Android app picker) ---
  splitTunnelSettingTitle: 'تقسيم النفق',
  splitTunnelSettingSubtitleOn: 'مفعّل — المرور المحدد يتجاوز المُرحّل.',
  splitTunnelSettingSubtitleOff: 'متوقف — كل المرور يمر عبر المُرحّل.',
  splitTunnelHeader: 'تقسيم النفق',
  splitTunnelMasterTitle: 'تقسيم النفق',
  splitTunnelMasterSubtitle: 'أرسل المرور المحدد خارج نفق المُرحّل.',
  splitTunnelBypassHeader: 'تجاوز',
  splitTunnelLanTitle: 'الشبكة المحلية',
  splitTunnelLanSubtitle:
    'الوصول مباشرة إلى الطابعات وأجهزة التلفاز وسائر أجهزة الشبكة المحلية.',
  splitTunnelIranTitle: 'المواقع والتطبيقات الإيرانية',
  splitTunnelIranSubtitle: 'وجّه الخدمات الإيرانية مباشرة وبالسرعة الكاملة.',
  splitTunnelChinaTitle: 'المواقع والتطبيقات الصينية',
  splitTunnelChinaSubtitle: 'وجّه الخدمات الصينية مباشرة وبالسرعة الكاملة.',
  splitTunnelAppsHeader: 'التطبيقات',
  splitTunnelAppsTitle: 'التطبيقات المتجاوِزة',
  splitTunnelAppsSubtitle: (count: number) =>
    `التطبيقات التي تتجاوز VPN: ${count}.`,
  splitTunnelAppPickerTitle: 'التطبيقات المتجاوِزة',
  splitTunnelAppPickerLoading: 'جار تحميل التطبيقات المثبّتة…',
  splitTunnelAppPickerEmpty: 'لم يُعثر على تطبيقات قابلة للتشغيل.',
  splitTunnelAppPickerClose: 'إغلاق',
  splitTunnelApplyHint:
    'تُطبَّق التغييرات فورًا؛ يعيد النفق الاتصال لبضع ثوانٍ.',
  splitTunnelResetHint:
    'تُعاد إعدادات إيران والصين إلى الوضع الافتراضي عند إعادة تشغيل التطبيق.',
  splitTunnelResetHintWithApps:
    'تُعاد إعدادات إيران والصين إلى الوضع الافتراضي عند إعادة تشغيل التطبيق؛ أما التطبيقات المستثناة فتُحفظ.',

  // --- In-app update check (manifest banner / blocking screen / broadcast notice) ---
  updateRequiredTitle: 'التحديث مطلوب',
  updateRequiredBody:
    'لم يعد بإمكان هذا الإصدار من OpenRung الاتصال بشبكة المُرحّلات. ثبّت أحدث إصدار للمتابعة.',
  updateVersionTransition: (current: string, latest: string) =>
    `v${current} -> v${latest}`,
  updateActionNow: 'تحديث',
  updateActionLater: 'لاحقًا',
  updateContinueAnyway: 'المتابعة على أي حال',
  updateBannerTitle: 'يتوفر تحديث',
  updateBannerBody: (latest: string) =>
    `يتضمّن الإصدار ${latest} إصلاحات مهمة. حدّث عندما تستطيع.`,
  updateSettingTitle: 'يتوفر تحديث',
  updateSettingSubtitle: (current: string, latest: string) =>
    `لديك v${current}؛ وصدر v${latest}. اضغط للحصول عليه.`,
  noticeDismiss: 'تجاهل',
  noticeLearnMore: 'معرفة المزيد',
  errorAccessDenied:
    'تم تعطيل وصول هذا الجهاز، لذا لا يمكنه الاتصال. تواصل مع دعم OpenRung.',
  errorEnrollmentRefused: 'فشل التسجيل. افصل شبكات VPN الأخرى وأعد المحاولة.',
  clockWarningTitle: 'تحقّق من التاريخ والوقت على جهازك',
  clockWarningBody:
    'يبدو أن التاريخ والوقت على هذا الجهاز غير صحيحين، وقد يمنع ذلك OpenRung من الاتصال. فعّل الضبط التلقائي للتاريخ والوقت في إعدادات الجهاز ثم أعد المحاولة.',
  clockWarningRetry: 'إعادة المحاولة',
  // Desktop client only: the local proxy rows in Settings (DesktopProxySection).
  desktopProxyHeader: 'الوكيل المحلي',
  desktopProxyEndpointTitle: 'العنوان',
  desktopProxyEndpointConnected: (endpoint: string) => `${endpoint} · متاح الآن`,
  desktopProxyEndpointIdle: (endpoint: string) => `${endpoint} · متاح عند الاتصال`,
  desktopProxyPreparing: 'جارٍ تجهيز عنوان الوكيل المحلي…',
  desktopProxyPersistenceTitle: 'ثبات العنوان',
  desktopShellIntegrationTitle: 'تكامل الطرفية',
  desktopShellEnableTitle: 'التفعيل في هذه الطرفية',
  desktopShellEnableSubtitle: 'يحافظ على قيم الوكيل الحالية وحالة عدم التعيين.',
  desktopShellEnableRequiresConnection: 'اتصل بـ OpenRung قبل التفعيل في هذه الطرفية.',
  desktopShellRestoreTitle: 'استعادة هذه الطرفية',
  desktopShellRestoreSubtitle: 'شغّله بعد قطع الاتصال أو الفشل أو الإغلاق أو التعطل.',
  desktopTunModeTitle: 'وضع TUN',
  desktopTunModeSubtitleOff: 'متوقف. تمر عبر OpenRung التطبيقات التي تستخدم وكيل النظام فقط.',
  desktopTunModeSubtitleOn: 'مفعّل. تمر كل حركة البيانات من هذا الجهاز عبر OpenRung.',
  desktopTunModeRestartNote: 'تفعيله يعيد تشغيل OpenRung بصلاحيات المسؤول.',
  desktopTunModeRequiresDisconnect: 'اقطع الاتصال لتغيير الوضع.',
  actionCopy: 'نسخ',
  actionCopied: 'تم النسخ',
  // Connect panel and location list.
  actionCancel: 'إلغاء',
  connectFailedTitle: 'تعذّر الاتصال',
  connectingHint: 'جارٍ البحث عن مُرحّل يعمل…',
  connectingSlowHint: 'ما زلنا نحاول. قد يستغرق ذلك دقيقة.',
  locationsTitle: 'المواقع',
  locationAutomatic: 'تلقائي',
  locationAutomaticHint: 'يختار أفضل مُرحّل لك',
  locationAnyRelay: 'أي مُرحّل متاح',
  locationUseAutomatic: 'التبديل إلى التلقائي',
  locationChange: 'تغيير الموقع',
  locationsAllHeader: 'كل المواقع',
  locationsRefresh: 'تحديث',
  locationsShowRelays: 'اختيار مُرحّل محدد',
  // Settings and About rows.
  settingsConnectionHeader: 'الاتصال',
  settingsHelpHeader: 'المساعدة',
  helpFaqTitle: 'المساعدة والأسئلة الشائعة',
  helpFaqSubtitle: 'يفتح openrung.org في المتصفح',
  aboutReadMore: 'اقرأ قصتنا',
};
