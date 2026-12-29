import type { Strings } from './en';

/** Ported from `res/values-zh-rCN/strings.xml`; missing keys fall back to English. */
export const zhCN: Partial<Strings> = {
  appName: 'OpenRung',
  actionConnect: '连接',
  actionDisconnect: '断开连接',
  readyLog: '就绪。点按"连接"即可通过中继路由。',
  logLineFormat: (line: string) => `> ${line}`,
  errorLineFormat: (error: string) => `! ${error}`,
  settingsTitle: '设置',
  backContentDescription: '返回',
  languageSettingTitle: '语言',
  languageSystem: '跟随系统',
  languageEnglish: 'English',
  languageSimplifiedChinese: '简体中文',
  languageTraditionalChinese: '繁體中文',
  languagePersian: 'فارسی',
  languageRussian: 'Русский',
  languageArabic: 'العربية',
  languageTurkish: 'Türkçe',
  languageVietnamese: 'Tiếng Việt',
  languageBurmese: 'မြန်မာ',
  statusDisconnected: '已断开',
  statusPreparing: '正在准备 VPN',
  statusConnecting: '正在连接',
  statusConnected: '已连接',
  statusDisconnecting: '正在断开',
  statusFailed: '失败',

  // Redesigned shell (tabs / about / section headers).
  tabHome: '首页',
  tabSettings: '设置',
  tabAbout: '关于我们',
  widgetStatusDisconnected: '未连接',
  widgetName: '快速连接',
  widgetDescription:
    '从主屏幕连接到自动选择的中继。',
  relayClassOfficial: '官方',
  relayClassVolunteer: '志愿',
  settingsGeneralHeader: '常规',

  // Generic open affordance (accessibility).

  // Speed test link (settings).
  speedTestSettingTitle: '测速',
  speedTestSettingSubtitle: '在浏览器中打开 fast.com',
  speedTestRequiresConnection: '请先连接，再测量隧道速度',

  // Map view (relay exit nodes).
  mapContentDescription: '亚太地区可用出口节点的地图',
  mapLoading: '正在定位可用的出口节点…',
  mapFailed: '无法加载出口节点 — 点按重试',
  mapRelaysOnline: (count: number) => `${count} 个可用中继`,
  mapNoNodes: '当前没有可用的出口节点',

  // Recent locations.
  recentsLabel: '最近使用',

  // Map / list view toggle.

  // List view (relay exit nodes).
  listContentDescription: '可用出口节点列表',
  listRelayCount: (count: number) =>
    count === 1 ? '1 个中继' : `${count} 个中继`,

  // Debug console (diagnostics).
  debugSettingSubtitle: '连接控制台与诊断信息。',
  debugTitle: '调试控制台',

  // Open-source licenses.
  licensesSettingTitle: '开源许可',
  licensesTitle: '开源许可',
  licensesIntro:
    'OpenRung 是自由软件，依据 GPL-3.0-or-later 授权，因为它链接了 sing-box。本次构建的完整对应源代码可通过下方链接获取。',
  licensesSourceTitle: '源代码',
  privacyPolicyTitle: '隐私政策',
  licensesFullTextTitle: '完整许可文本',
  licensesFullTextSubtitle: 'GNU GPL-3.0 及第三方声明。',
  licensesComponentsHeader: '组件',
  shareApkTitle: '离线分享 OpenRung',
  shareApkSubtitle: '无需互联网，将此 APK 发送到附近的 Android 手机。',
  shareApkErrorTitle: '无法分享 OpenRung',
  shareApkErrorBody: '无法分享 APK。请保持 OpenRung 打开并重试。',
  shareApkSplitInstallError:
    '此版本由多个 APK 文件安装，无法安全分享。请安装 OpenRung 独立 APK 后使用离线分享。',
  shareAppStoreTitle: '分享 OpenRung',
  shareAppStoreSubtitle:
    '发送 App Store 链接，供他人安装 OpenRung。',
  shareAppStoreMessage:
    '在 App Store 获取 OpenRung：',
  shareAppStoreErrorTitle: '无法分享 OpenRung',
  shareAppStoreErrorBody:
    '无法分享 App Store 链接。请重试。',

  // Home tagline and about screen.
  homeSlogan: '互联网本非特权',
  aboutMissionLead: '我们相信，互联网接入是一项权利，而不是特权',
  aboutMissionBody:
    '更不应成为掌权者用来交易的筹码。获取信息的权利根植于我们作为人的本质之中，任何防火墙都不应抹去它。然而今天，数十亿人生活在高墙之后；这些墙把信息挡在外面，把沉默困在里面。在那里，Google 搜索只返回 404，提出问题可能带来危险，好奇心止步于被屏蔽的页面。\n\nOpenRung 的存在就是为了改变这一切。\n\n我们正在搭建一架越过高墙的梯子。世界各地的普通人分享自己的网络连接，让防火墙另一边的人能够访问开放的互联网。\n\n信息就是力量，这份力量属于我们，而不属于那些企图从我们手中夺走它的人。',
  aboutSupportHeader: '支持我们',
  donateTitle: '捐助',
  donateSubtitle: '帮助这架梯子继续矗立。捐款将用于 OpenRung 基金会。',
  donateUse: '你的捐款用于中继服务器与带宽、安全工作、志愿者工具以及用户支持。',
  donateAmountHeader: '金额（美元）',
  donateOther: '其他',
  donateAmountRange: '请输入 1 至 2,500 美元之间的整数金额。',
  donateTaxNote:
    'OpenRung 基金会是美国 501(c)(3) 非营利组织，EIN 为 42-3594292。美国纳税人的捐款可在法律允许的范围内抵税。捐款不附带任何商品或服务回报。',
  donatePrivacyNote: '由 Stripe 从你的银行卡扣款，并通过电子邮件发送收据。我们绝不会将捐款与你使用本应用的情况相关联。',
  donateMoreTitle: '其他捐款方式',
  donateMoreSubtitle: '在 Every.org 上可以按月捐款、捐赠更大金额或使用其他付款方式。',
  donateThanksTitle: '谢谢你！',
  donateThanksBody: '你的捐款帮助更多人访问开放的互联网。收据将发送到你的邮箱。',
  donateFailedTitle: '捐款未完成',
  donateFailedBody: '你的银行卡未被扣款。请重试，或选择其他捐款方式。',
  donateUnknownTitle: '捐款未能确认',
  donateUnknownBody: '你的银行卡可能已被扣款。再次尝试之前，请先查看邮箱中是否有收据，或查看银行卡账单。',
  donateItem: '捐款',
  mentionTitle: '在 X 上提及我们',
  mentionSubtitle: '发帖提及 @OpenRung，帮助更多人找到我们。',
  aboutLegalHeader: '法律信息',
  aboutFollowHeader: '关注我们',

  // --- Split tunneling (settings row + screen + Android app picker) ---
  splitTunnelSettingTitle: '分流',
  splitTunnelSettingSubtitleOn: '已开启 — 选定的流量不经过中继。',
  splitTunnelSettingSubtitleOff: '已关闭 — 所有流量都经过中继。',
  splitTunnelHeader: '分流',
  splitTunnelMasterTitle: '分流',
  splitTunnelMasterSubtitle: '让选定的流量绕过中继隧道。',
  splitTunnelBypassHeader: '绕行',
  splitTunnelLanTitle: '本地网络',
  splitTunnelLanSubtitle: '直接访问打印机、电视等局域网设备。',
  splitTunnelIranTitle: '伊朗网站与应用',
  splitTunnelIranSubtitle: '将伊朗服务直连，获得全速体验。',
  splitTunnelChinaTitle: '中国网站与应用',
  splitTunnelChinaSubtitle: '将中国服务直连，获得全速体验。',
  splitTunnelAppsHeader: '应用',
  splitTunnelAppsTitle: '绕行的应用',
  splitTunnelAppsSubtitle: (count: number) => `${count} 个应用不走 VPN。`,
  splitTunnelAppPickerTitle: '绕行的应用',
  splitTunnelAppPickerLoading: '正在加载已安装的应用…',
  splitTunnelAppPickerEmpty: '未找到可启动的应用。',
  splitTunnelAppPickerClose: '关闭',
  splitTunnelApplyHint: '更改会立即生效；隧道将重连几秒钟。',
  splitTunnelResetHint: '重启应用后，伊朗和中国预设会重置。',
  splitTunnelResetHintWithApps:
    '重启应用后，伊朗和中国预设会重置；已绕过的应用会保留。',

  // --- In-app update check (manifest banner / blocking screen / broadcast notice) ---
  updateRequiredTitle: '需要更新',
  updateRequiredBody:
    '当前版本的 OpenRung 已无法连接中继网络。请安装最新版本以继续使用。',
  updateVersionTransition: (current: string, latest: string) =>
    `v${current} -> v${latest}`,
  updateActionNow: '立即更新',
  updateActionLater: '稍后',
  updateContinueAnyway: '仍然继续',
  updateBannerTitle: '有可用更新',
  updateBannerBody: (latest: string) =>
    `版本 ${latest} 包含重要修复。方便时更新即可。`,
  updateSettingTitle: '有可用更新',
  updateSettingSubtitle: (current: string, latest: string) =>
    `当前为 v${current}，最新版 v${latest} 已发布。点按获取。`,
  noticeDismiss: '关闭',
  noticeLearnMore: '了解更多',
  errorAccessDenied:
    '此设备的访问权限已被停用，无法连接。请联系 OpenRung 支持。',
  errorEnrollmentRefused: '注册失败。请断开其他 VPN 后重试。',
  clockWarningTitle: '请检查设备的日期和时间',
  clockWarningBody:
    '此设备的日期和时间似乎不正确，这可能导致 OpenRung 无法连接。请在设备设置中开启自动设置日期和时间，然后重试。',
  clockWarningRetry: '重试',
  // Desktop client only: the local proxy rows in Settings (DesktopProxySection).
  desktopProxyHeader: '本地代理',
  desktopProxyEndpointTitle: '端点',
  desktopProxyEndpointConnected: (endpoint: string) => `${endpoint} · 现在可用`,
  desktopProxyEndpointIdle: (endpoint: string) => `${endpoint} · 连接后可用`,
  desktopProxyPreparing: '正在准备本地代理端点…',
  desktopProxyPersistenceTitle: '端点持久性',
  desktopShellIntegrationTitle: 'Shell 集成',
  desktopShellEnableTitle: '在此 Shell 中启用',
  desktopShellEnableSubtitle: '保留现有的代理设置和未设置状态。',
  desktopShellEnableRequiresConnection: '请先连接 OpenRung，再在此 Shell 中启用。',
  desktopShellRestoreTitle: '恢复此 Shell',
  desktopShellRestoreSubtitle: '在断开连接、失败、退出或崩溃后运行。',
  desktopTunModeTitle: 'TUN 模式',
  desktopTunModeSubtitleOff: '已关闭。只有使用系统代理的应用会经过 OpenRung。',
  desktopTunModeSubtitleOn: '已开启。此设备的所有流量都会经过 OpenRung。',
  desktopTunModeRestartNote: '开启后，OpenRung 将以管理员权限重新启动。',
  desktopTunModeRequiresDisconnect: '请先断开连接再更改模式。',
  actionCopy: '复制',
  actionCopied: '已复制',
  // Connect panel and location list.
  actionCancel: '取消',
  connectFailedTitle: '无法连接',
  connectingHint: '正在寻找可用的中继…',
  connectingSlowHint: '仍在尝试，可能需要一分钟。',
  locationsTitle: '位置',
  locationAutomatic: '自动',
  locationAutomaticHint: '为你选择最合适的中继',
  locationAnyRelay: '任一可用中继',
  locationUseAutomatic: '切换到自动',
  locationChange: '更改位置',
  locationsAllHeader: '所有位置',
  locationsRefresh: '刷新',
  locationsShowRelays: '选择具体的中继',
  // Settings and About rows.
  settingsConnectionHeader: '连接',
  settingsHelpHeader: '帮助',
  helpFaqTitle: '帮助与常见问题',
  helpFaqSubtitle: '在浏览器中打开 openrung.org',
  aboutReadMore: '阅读我们的故事',
};
