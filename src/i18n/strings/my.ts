import type { Strings } from './en';

/** Ported from `res/values-my/strings.xml`; missing keys fall back to English. */
export const my: Partial<Strings> = {
  appName: 'OpenRung',
  actionConnect: 'ချိတ်ဆက်မည်',
  actionDisconnect: 'ချိတ်ဆက်မှု ဖြုတ်မည်',
  readyLog:
    'အသင့်ဖြစ်ပါပြီ။ ရီလေးမှတစ်ဆင့် ချိတ်ဆက်ရန် ချိတ်ဆက်မည် ကိုနှိပ်ပါ။',
  logLineFormat: (line: string) => `> ${line}`,
  errorLineFormat: (error: string) => `! ${error}`,
  settingsTitle: 'ဆက်တင်များ',
  backContentDescription: 'နောက်သို့',
  languageSettingTitle: 'ဘာသာစကား',
  languageSystem: 'စနစ် မူလတန်ဖိုး',
  languageEnglish: 'English',
  languageSimplifiedChinese: '简体中文',
  languageTraditionalChinese: '繁體中文',
  languagePersian: 'فارسی',
  languageRussian: 'Русский',
  languageArabic: 'العربية',
  languageTurkish: 'Türkçe',
  languageVietnamese: 'Tiếng Việt',
  languageBurmese: 'မြန်မာ',
  statusDisconnected: 'ချိတ်ဆက်မှု ပြတ်နေသည်',
  statusPreparing: 'VPN ကို ပြင်ဆင်နေသည်',
  statusConnecting: 'ချိတ်ဆက်နေသည်',
  statusConnected: 'ချိတ်ဆက်ပြီး',
  statusDisconnecting: 'ချိတ်ဆက်မှု ဖြုတ်နေသည်',
  statusFailed: 'မအောင်မြင်ပါ',

  // Redesigned shell (tabs / about / section headers).
  tabHome: 'ပင်မ',
  tabSettings: 'ဆက်တင်များ',
  tabAbout: 'ကျွန်ုပ်တို့အကြောင်း',
  widgetStatusDisconnected: 'ချိတ်ဆက်မှု\nပြတ်နေသည်',
  widgetName: 'အမြန်ချိတ်ဆက်ရန်',
  widgetDescription:
    'ပင်မစာမျက်နှာမှ အလိုအလျောက် ရွေးချယ်ထားသော relay သို့ ချိတ်ဆက်ပါ။',
  relayClassOfficial: 'တရားဝင်',
  relayClassVolunteer: 'စေတနာ့ဝန်ထမ်း',
  settingsGeneralHeader: 'အထွေထွေ',

  // Open action (accessibility).

  // Speed test link (settings).
  speedTestSettingTitle: 'အမြန်နှုန်း စမ်းသပ်ခြင်း',
  speedTestSettingSubtitle: 'သင့်ဘရောက်ဇာတွင် fast.com ကို ဖွင့်သည်',
  speedTestRequiresConnection: 'ဥမင်ကို တိုင်းတာရန် ဦးစွာ ချိတ်ဆက်ပါ',

  // Map view (exit nodes).
  mapContentDescription:
    'အာရှ-ပစိဖိတ် ဒေသတစ်ဝှမ်းရှိ ရနိုင်သော ထွက်ပေါက်ဆုံမှတ်များ၏ မြေပုံ',
  mapLoading: 'ရနိုင်သော ထွက်ပေါက်ဆုံမှတ်များကို ရှာဖွေနေသည်…',
  mapFailed: 'ထွက်ပေါက်ဆုံမှတ်များ ရယူ၍မရပါ — ပြန်စမ်းရန် တို့ပါ',
  mapRelaysOnline: (count: number) => `ရီလေး ${count} ခု အွန်လိုင်း`,
  mapNoNodes: 'ယခုအချိန်တွင် ထွက်ပေါက်ဆုံမှတ် မရနိုင်ပါ',

  // Recent locations.
  recentsLabel: 'မကြာသေးမီက',

  // Map / list view toggle.

  // List view (exit nodes).
  listContentDescription: 'ရနိုင်သော ထွက်ပေါက်ဆုံမှတ်များ၏ စာရင်း',
  listRelayCount: (count: number) =>
    count === 1 ? 'ရီလေး 1 ခု' : `ရီလေး ${count} ခု`,

  // Debug console.
  debugSettingSubtitle: 'ချိတ်ဆက်မှု ကွန်ဆိုးလ်နှင့် စစ်ဆေးမှုများ။',
  debugTitle: 'အမှားရှာဖွေရေး ကွန်ဆိုးလ်',

  // Open-source licenses.
  licensesSettingTitle: 'ပွင့်လင်းအရင်းအမြစ် လိုင်စင်များ',
  licensesTitle: 'ပွင့်လင်းအရင်းအမြစ် လိုင်စင်များ',
  licensesIntro:
    'OpenRung သည် sing-box ကို ချိတ်ဆက်အသုံးပြုသောကြောင့် GPL-3.0-or-later အောက်တွင် လိုင်စင်ရရှိထားသော အခမဲ့ဆော့ဖ်ဝဲ ဖြစ်သည်။ ဤ build အတွက် ပြည့်စုံသော သက်ဆိုင်ရာ အရင်းအမြစ်ကုဒ်ကို အောက်ပါ လင့်ခ်တွင် ရယူနိုင်သည်။',
  licensesSourceTitle: 'အရင်းအမြစ်ကုဒ်',
  privacyPolicyTitle: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ',
  licensesFullTextTitle: 'လိုင်စင် စာသားအပြည့်အစုံ',
  licensesFullTextSubtitle: 'GNU GPL-3.0 နှင့် ပြင်ပ အသိပေးချက်များ။',
  licensesComponentsHeader: 'အစိတ်အပိုင်းများ',
  shareApkTitle: 'OpenRung ကို အင်တာနက်မလိုဘဲ မျှဝေပါ',
  shareApkSubtitle:
    'ဤ APK ကို အင်တာနက်မလိုဘဲ အနီးရှိ Android ဖုန်းသို့ ပို့ပါ။',
  shareApkErrorTitle: 'OpenRung ကို မျှဝေ၍မရပါ',
  shareApkErrorBody:
    'APK ကို မျှဝေ၍မရပါ။ OpenRung ကို ဖွင့်ထားပြီး ထပ်မံကြိုးစားပါ။',
  shareApkSplitInstallError:
    'ဤမိတ္တူကို APK ဖိုင်များစွာဖြင့် ထည့်သွင်းထားသဖြင့် လုံခြုံစွာ မျှဝေ၍မရပါ။ အင်တာနက်မလိုဘဲ မျှဝေရန် OpenRung ၏ သီးခြား APK ကို ထည့်သွင်းပါ။',
  shareAppStoreTitle: 'OpenRung ကို မျှဝေပါ',
  shareAppStoreSubtitle:
    'OpenRung ကို ထည့်သွင်းနိုင်ရန် App Store လင့်ခ်ကို ပေးပို့ပါ။',
  shareAppStoreMessage:
    'App Store တွင် OpenRung ကို ရယူပါ –',
  shareAppStoreErrorTitle: 'OpenRung ကို မျှဝေ၍မရပါ',
  shareAppStoreErrorBody:
    'App Store လင့်ခ်ကို မျှဝေ၍မရပါ။ ထပ်မံကြိုးစားပါ။',

  // Home overlay and about screen.
  homeSlogan: 'အင်တာနက် အသုံးပြုခွင့်သည် အခွင့်ထူးမဟုတ်ဘဲ အခွင့်အရေးဖြစ်သည်',
  aboutMissionLead:
    'အင်တာနက် အသုံးပြုခွင့်သည် အခွင့်ထူးမဟုတ်ဘဲ အခွင့်အရေးဖြစ်သည်ဟု ကျွန်ုပ်တို့ ယုံကြည်သည်',
  aboutMissionBody:
    'အာဏာရှိသူများ အလဲအလှယ်လုပ်နိုင်သည့် အရာတစ်ခုလည်း မဟုတ်ပါ။ သတင်းအချက်အလက် သိရှိပိုင်ခွင့်သည် လူသားဖြစ်ခြင်း၏ အခြေခံအစိတ်အပိုင်းတစ်ခုဖြစ်ပြီး မည်သည့် firewall ကမျှ ထိုအခွင့်အရေးကို ဖျောက်ဖျက်ခွင့်မရှိပါ။ သို့သော် ယနေ့တွင် လူဘီလီယံပေါင်းများစွာသည် သတင်းအချက်အလက်ကို အပြင်တွင်ထားပြီး တိတ်ဆိတ်မှုကို အတွင်းတွင်ပိတ်ထားသော နံရံများနောက်၌ နေထိုင်နေကြရသည်။ ထိုနေရာများတွင် Google ရှာဖွေမှုက 404 ကိုသာ ပြသသည်၊ မေးခွန်းတစ်ခုမေးခြင်းသည် အန္တရာယ်ရှိနိုင်ပြီး စူးစမ်းလိုစိတ်သည် ပိတ်ဆို့ထားသော စာမျက်နှာတစ်ခုတွင် အဆုံးသတ်သွားသည်။\n\nOpenRung သည် ထိုအခြေအနေကို ပြောင်းလဲရန် တည်ရှိသည်။\n\nကျွန်ုပ်တို့သည် ထိုနံရံများကို ကျော်နိုင်မည့် လှေကားတစ်စင်း တည်ဆောက်နေသည်။ ကမ္ဘာတစ်ဝှမ်းရှိ သာမန်လူများက မိမိတို့၏ အင်တာနက်ချိတ်ဆက်မှုကို မျှဝေကြပြီး firewall ၏ အခြားတစ်ဖက်ရှိ တစ်စုံတစ်ယောက်ကို ပွင့်လင်းသော အင်တာနက်သို့ ရောက်ရှိနိုင်စေသည်။\n\nသတင်းအချက်အလက်သည် စွမ်းအားဖြစ်သည်။ ထိုစွမ်းအားသည် ကျွန်ုပ်တို့ပိုင်ဖြစ်ပြီး ကျွန်ုပ်တို့ထံမှ လုယူလိုသူများပိုင် မဟုတ်ပါ။',
  aboutSupportHeader: 'ကျွန်ုပ်တို့ကို ထောက်ပံ့ပါ',
  donateTitle: 'လှူဒါန်းရန်',
  donateSubtitle:
    'လှေကား ဆက်လက်ရပ်တည်နိုင်အောင် ကူညီပါ။ လှူဒါန်းငွေများသည် OpenRung Foundation သို့ ရောက်ရှိပါသည်။',
  donateUse:
    'သင့်လှူဒါန်းငွေကို ရီလေးဆာဗာများနှင့် bandwidth၊ လုံခြုံရေးလုပ်ငန်းများ၊ စေတနာ့ဝန်ထမ်းများအတွက် ကိရိယာများနှင့် အသုံးပြုသူ အကူအညီတို့အတွက် အသုံးပြုပါသည်။',
  donateAmountHeader: 'ငွေပမာဏ (အမေရိကန်ဒေါ်လာ)',
  donateOther: 'အခြား',
  donateAmountRange: 'ဒေါ်လာ 1 မှ 2,500 အတွင်း ကိန်းပြည့်ဖြင့် ထည့်ပါ။',
  donateTaxNote:
    'OpenRung Foundation သည် အမေရိကန်ပြည်ထောင်စု၏ 501(c)(3) အကျိုးအမြတ်မယူသော အဖွဲ့အစည်းဖြစ်ပြီး EIN မှာ 42-3594292 ဖြစ်သည်။ အမေရိကန် အခွန်ထမ်းများသည် လှူဒါန်းငွေကို ဥပဒေခွင့်ပြုသည့် အတိုင်းအတာအထိ အခွန်မှ နုတ်ယူနိုင်သည်။ လှူဒါန်းမှုအတွက် ကုန်ပစ္စည်း သို့မဟုတ် ဝန်ဆောင်မှု ပြန်လည်ပေးအပ်ခြင်း မရှိပါ။',
  donatePrivacyNote:
    'Stripe က သင့်ကတ်မှ ငွေကောက်ခံပြီး ပြေစာကို အီးမေးလ်ဖြင့် ပေးပို့သည်။ သင့်လှူဒါန်းမှုကို အက်ပ်အသုံးပြုမှုနှင့် ကျွန်ုပ်တို့ မည်သည့်အခါမျှ ချိတ်ဆက်မည် မဟုတ်ပါ။',
  donateMoreTitle: 'အခြား လှူဒါန်းနည်းများ',
  donateMoreSubtitle:
    'လစဉ်လှူဒါန်းခြင်း၊ ပိုများသော ပမာဏနှင့် အခြား ငွေပေးချေနည်းများကို Every.org တွင် ရနိုင်သည်။',
  donateThanksTitle: 'ကျေးဇူးတင်ပါသည်!',
  donateThanksBody:
    'သင့်လှူဒါန်းမှုသည် လူများ ပွင့်လင်းသော အင်တာနက်ကို အသုံးပြုနိုင်ရန် ကူညီပေးသည်။ ပြေစာကို သင့်အီးမေးလ်သို့ မကြာမီ ပေးပို့ပါမည်။',
  donateFailedTitle: 'လှူဒါန်းမှု မပြီးမြောက်ပါ',
  donateFailedBody: 'သင့်ကတ်မှ ငွေမဖြတ်ပါ။ ထပ်မံကြိုးစားပါ သို့မဟုတ် အခြား လှူဒါန်းနည်းကို ရွေးပါ။',
  donateUnknownTitle: 'လှူဒါန်းမှုကို အတည်မပြုနိုင်ပါ',
  donateUnknownBody:
    'သင့်ကတ်မှ ငွေဖြတ်ပြီး ဖြစ်နိုင်သည်။ ထပ်မကြိုးစားမီ ပြေစာ ရ၊ မရ အီးမေးလ်တွင် စစ်ဆေးပါ သို့မဟုတ် ကတ်စာရင်းကို ကြည့်ပါ။',
  donateItem: 'လှူဒါန်းငွေ',
  mentionTitle: 'X တွင် ကျွန်ုပ်တို့အကြောင်း ပြောပြပေးပါ',
  mentionSubtitle: 'ပို့စ်တစ်ခုတွင် @OpenRung ကို မန်းရှင်းခေါ်ပြီး အခြားသူများ ကျွန်ုပ်တို့ကို ရှာတွေ့နိုင်အောင် ကူညီပါ။',
  aboutLegalHeader: 'ဥပဒေဆိုင်ရာ',
  aboutFollowHeader: 'ကျွန်ုပ်တို့ကို လိုက်နာပါ',

  // --- Split tunneling (settings row + screen + Android app picker) ---
  splitTunnelSettingTitle: 'ဥမင် ခွဲထုတ်ခြင်း',
  splitTunnelSettingSubtitleOn:
    'ဖွင့်ထားသည် — ရွေးချယ်ထားသော ဒေတာအသွားအလာသည် ရီလေးကို ကျော်သွားသည်။',
  splitTunnelSettingSubtitleOff:
    'ပိတ်ထားသည် — ဒေတာအသွားအလာ အားလုံး ရီလေးမှတစ်ဆင့် သွားသည်။',
  splitTunnelHeader: 'ဥမင် ခွဲထုတ်ခြင်း',
  splitTunnelMasterTitle: 'ဥမင် ခွဲထုတ်ခြင်း',
  splitTunnelMasterSubtitle:
    'ရွေးချယ်ထားသော ဒေတာအသွားအလာကို ရီလေး ဥမင်အပြင်ဘက်မှ ပို့ပါ။',
  splitTunnelBypassHeader: 'ကျော်လွှားခြင်း',
  splitTunnelLanTitle: 'ဒေသတွင်း ကွန်ရက်',
  splitTunnelLanSubtitle:
    'ပရင်တာ၊ တီဗီနှင့် အခြား ဒေသတွင်းကွန်ရက် စက်များကို တိုက်ရိုက် ချိတ်ဆက်ပါ။',
  splitTunnelIranTitle: 'အီရန် ဝဘ်ဆိုက်နှင့် အက်ပ်များ',
  splitTunnelIranSubtitle:
    'အီရန် ဝန်ဆောင်မှုများကို အမြန်နှုန်းအပြည့်ဖြင့် တိုက်ရိုက် လမ်းကြောင်းချပါ။',
  splitTunnelChinaTitle: 'တရုတ် ဝဘ်ဆိုက်နှင့် အက်ပ်များ',
  splitTunnelChinaSubtitle:
    'တရုတ် ဝန်ဆောင်မှုများကို အမြန်နှုန်းအပြည့်ဖြင့် တိုက်ရိုက် လမ်းကြောင်းချပါ။',
  splitTunnelAppsHeader: 'အက်ပ်များ',
  splitTunnelAppsTitle: 'ကျော်လွှားသော အက်ပ်များ',
  splitTunnelAppsSubtitle: (count: number) =>
    `အက်ပ် ${count} ခုသည် VPN ကို ကျော်သွားသည်။`,
  splitTunnelAppPickerTitle: 'ကျော်လွှားသော အက်ပ်များ',
  splitTunnelAppPickerLoading: 'ထည့်သွင်းထားသော အက်ပ်များကို ရယူနေသည်…',
  splitTunnelAppPickerEmpty: 'ဖွင့်နိုင်သော အက်ပ် မတွေ့ပါ။',
  splitTunnelAppPickerClose: 'ပိတ်မည်',
  splitTunnelApplyHint:
    'ပြောင်းလဲမှုများ ချက်ချင်း သက်ရောက်သည်။ ဥမင်သည် စက္ကန့်အနည်းငယ် ပြန်လည်ချိတ်ဆက်မည်။',
  splitTunnelResetHint:
    'အက်ပ်ကို ပြန်စတင်သည့်အခါ အီရန်နှင့် တရုတ် သတ်မှတ်ချက်များ ပြန်လည်သတ်မှတ်မည်။',
  splitTunnelResetHintWithApps:
    'အက်ပ်ကို ပြန်စတင်သည့်အခါ အီရန်နှင့် တရုတ် သတ်မှတ်ချက်များ ပြန်လည်သတ်မှတ်မည်။ ချွင်းချက်ပြုထားသော အက်ပ်များကို ထိန်းသိမ်းထားမည်။',

  // --- In-app update check (manifest banner / blocking screen / broadcast notice) ---
  updateRequiredTitle: 'အပ်ဒိတ် လုပ်ရန် လိုအပ်သည်',
  updateRequiredBody:
    'ဤ OpenRung ဗားရှင်းသည် ရီလေး ကွန်ရက်သို့ ချိတ်ဆက်၍ မရတော့ပါ။ ဆက်လက်အသုံးပြုနိုင်ရန် နောက်ဆုံးထွက် ဗားရှင်းကို ထည့်သွင်းပါ။',
  updateVersionTransition: (current: string, latest: string) =>
    `v${current} -> v${latest}`,
  updateActionNow: 'အပ်ဒိတ်လုပ်မည်',
  updateActionLater: 'နောက်မှ',
  updateContinueAnyway: 'မည်သို့ပင်ဖြစ်စေ ဆက်လုပ်မည်',
  updateBannerTitle: 'အပ်ဒိတ် ရနိုင်ပါပြီ',
  updateBannerBody: (latest: string) =>
    `ဗားရှင်း ${latest} တွင် အရေးကြီးသော ပြင်ဆင်ချက်များ ပါဝင်သည်။ အဆင်ပြေချိန်တွင် အပ်ဒိတ်လုပ်ပါ။`,
  updateSettingTitle: 'အပ်ဒိတ် ရနိုင်ပါပြီ',
  updateSettingSubtitle: (current: string, latest: string) =>
    `သင် v${current} ကို သုံးနေပြီး v${latest} ထွက်ရှိပြီးဖြစ်သည်။ ရယူရန် တို့ပါ။`,
  noticeDismiss: 'ပိတ်မည်',
  noticeLearnMore: 'ပိုမိုလေ့လာရန်',
  errorAccessDenied:
    'ဤစက်၏ ဝင်ရောက်ခွင့်ကို ပိတ်ထားသဖြင့် ချိတ်ဆက်၍ မရပါ။ OpenRung အကူအညီဌာနကို ဆက်သွယ်ပါ။',
  errorEnrollmentRefused:
    'မှတ်ပုံတင်၍ မရပါ။ အခြား VPN များကို ဖြုတ်ပြီး ထပ်စမ်းပါ။',
  clockWarningTitle: 'စက်၏ ရက်စွဲနှင့် အချိန်ကို စစ်ဆေးပါ',
  clockWarningBody:
    'ဤစက်၏ ရက်စွဲနှင့် အချိန် မှားနေပုံရပြီး ၎င်းကြောင့် OpenRung ချိတ်ဆက်၍ မရနိုင်ပါ။ စက်ဆက်တင်တွင် ရက်စွဲနှင့် အချိန်ကို အလိုအလျောက် သတ်မှတ်ရန် ဖွင့်ပြီး ထပ်စမ်းပါ။',
  clockWarningRetry: 'ထပ်စမ်းပါ',
  // Desktop client only: the local proxy rows in Settings (DesktopProxySection).
  desktopProxyHeader: 'ဒေသတွင်း ပရောက်စီ',
  desktopProxyEndpointTitle: 'လိပ်စာ',
  desktopProxyEndpointConnected: (endpoint: string) => `${endpoint} · ယခု အသုံးပြုနိုင်သည်`,
  desktopProxyEndpointIdle: (endpoint: string) => `${endpoint} · ချိတ်ဆက်ထားစဉ် အသုံးပြုနိုင်သည်`,
  desktopProxyPreparing: 'ဒေသတွင်း ပရောက်စီ လိပ်စာကို ပြင်ဆင်နေသည်…',
  desktopProxyPersistenceTitle: 'လိပ်စာ တည်မြဲမှု',
  desktopShellIntegrationTitle: 'Shell ပေါင်းစည်းမှု',
  desktopShellEnableTitle: 'ဤ shell တွင် ဖွင့်ရန်',
  desktopShellEnableSubtitle: 'ရှိပြီးသား ပရောက်စီတန်ဖိုးများနှင့် မသတ်မှတ်ထားသော အခြေအနေကို ထိန်းသိမ်းထားသည်။',
  desktopShellEnableRequiresConnection: 'ဤ shell တွင် မဖွင့်မီ OpenRung ကို ချိတ်ဆက်ပါ။',
  desktopShellRestoreTitle: 'ဤ shell ကို ပြန်လည်ရယူရန်',
  desktopShellRestoreSubtitle: 'ချိတ်ဆက်မှုဖြတ်ပြီးနောက်၊ မအောင်မြင်ပါက၊ ထွက်ပြီးနောက် သို့မဟုတ် ပျက်ကျပြီးနောက် လုပ်ဆောင်ပါ။',
  desktopTunModeTitle: 'TUN မုဒ်',
  desktopTunModeSubtitleOff:
    'ပိတ်ထားသည်။ စနစ်ပရောက်စီကို သုံးသော အက်ပ်များသာ OpenRung မှတစ်ဆင့် သွားသည်။',
  desktopTunModeSubtitleOn: 'ဖွင့်ထားသည်။ ဤစက်မှ ဒေတာအားလုံး OpenRung မှတစ်ဆင့် သွားသည်။',
  desktopTunModeRestartNote:
    'ဖွင့်လိုက်ပါက OpenRung ကို စီမံခန့်ခွဲသူအခွင့်အရေးဖြင့် ပြန်လည်စတင်မည်။',
  desktopTunModeRequiresDisconnect: 'မုဒ်ပြောင်းရန် ချိတ်ဆက်မှုကို ဖြတ်ပါ။',
  actionCopy: 'ကူးယူရန်',
  actionCopied: 'ကူးယူပြီး',
  // Connect panel and location list.
  actionCancel: 'ပယ်ဖျက်မည်',
  connectFailedTitle: 'ချိတ်ဆက်၍မရပါ',
  connectingHint: 'အလုပ်လုပ်သော relay ကို ရှာနေသည်…',
  connectingSlowHint: 'ဆက်ကြိုးစားနေသည်။ တစ်မိနစ်ခန့် ကြာနိုင်သည်။',
  locationsTitle: 'တည်နေရာများ',
  locationAutomatic: 'အလိုအလျောက်',
  locationAutomaticHint: 'သင့်အတွက် အကောင်းဆုံး relay ကို ရွေးပေးသည်',
  locationAnyRelay: 'ရနိုင်သော မည်သည့် relay မဆို',
  locationUseAutomatic: 'အလိုအလျောက်သို့ ပြောင်းမည်',
  locationChange: 'တည်နေရာ ပြောင်းမည်',
  locationsAllHeader: 'တည်နေရာအားလုံး',
  locationsRefresh: 'ပြန်လည်ဆန်းသစ်မည်',
  locationsShowRelays: 'သီးခြား relay တစ်ခု ရွေးမည်',
  // Settings and About rows.
  settingsConnectionHeader: 'ချိတ်ဆက်မှု',
  settingsHelpHeader: 'အကူအညီ',
  helpFaqTitle: 'အကူအညီနှင့် မေးလေ့ရှိသော မေးခွန်းများ',
  helpFaqSubtitle: 'openrung.org ကို ဘရောက်ဇာတွင် ဖွင့်သည်',
  aboutReadMore: 'ကျွန်ုပ်တို့၏ ဇာတ်လမ်းကို ဖတ်ရန်',
};
