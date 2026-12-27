import type { Strings } from './en';

/** Ported from `res/values-vi/strings.xml`; missing keys fall back to English. */
export const vi: Partial<Strings> = {
  appName: 'OpenRung',
  actionConnect: 'KẾT NỐI',
  actionDisconnect: 'NGẮT KẾT NỐI',
  readyLog: 'sẵn sàng. nhấn kết nối để định tuyến qua relay.',
  logLineFormat: (line: string) => `> ${line}`,
  errorLineFormat: (error: string) => `! ${error}`,
  settingsTitle: 'Cài đặt',
  backContentDescription: 'Quay lại',
  languageSettingTitle: 'Ngôn ngữ',
  languageSystem: 'Mặc định hệ thống',
  languageEnglish: 'English',
  languageSimplifiedChinese: '简体中文',
  languageTraditionalChinese: '繁體中文',
  languagePersian: 'فارسی',
  languageRussian: 'Русский',
  languageArabic: 'العربية',
  languageTurkish: 'Türkçe',
  languageVietnamese: 'Tiếng Việt',
  languageBurmese: 'မြန်မာ',
  statusDisconnected: 'Đã ngắt kết nối',
  statusPreparing: 'Đang chuẩn bị VPN',
  statusConnecting: 'Đang kết nối',
  statusConnected: 'Đã kết nối',
  statusDisconnecting: 'Đang ngắt kết nối',
  statusFailed: 'Thất bại',

  // Redesigned shell (tabs / about / section headers).
  tabHome: 'Trang chủ',
  tabSettings: 'Cài đặt',
  tabAbout: 'Về chúng tôi',
  widgetStatusDisconnected: 'Chưa\nkết nối',
  widgetName: 'Kết nối nhanh',
  widgetDescription:
    'Kết nối tới relay được chọn tự động ngay từ màn hình chính.',
  relayClassOfficial: 'Chính thức',
  relayClassVolunteer: 'Tình nguyện',
  settingsGeneralHeader: 'Chung',

  // Content description (open action).

  // Speed test link (settings).
  speedTestSettingTitle: 'Kiểm tra tốc độ',
  speedTestSettingSubtitle: 'Mở fast.com trong trình duyệt của bạn',
  speedTestRequiresConnection: 'Hãy kết nối trước để đo đường hầm',

  // Map and list views (exit nodes).
  mapContentDescription:
    'Bản đồ các nút thoát khả dụng khắp khu vực Châu Á - Thái Bình Dương',
  mapLoading: 'Đang định vị các nút thoát khả dụng…',
  mapFailed: 'Không tải được các nút thoát — nhấn để thử lại',
  mapRelaysOnline: (count: number) => `${count} relay trực tuyến`,
  mapNoNodes: 'Hiện không có nút thoát nào khả dụng',
  recentsLabel: 'Gần đây',
  listContentDescription: 'Danh sách các nút thoát khả dụng',
  listRelayCount: (count: number) =>
    count === 1 ? '1 relay' : `${count} relay`,

  // Debug console (diagnostics).
  debugSettingSubtitle: 'Bảng điều khiển kết nối và chẩn đoán.',
  debugTitle: 'Bảng điều khiển gỡ lỗi',

  // Open-source licenses.
  licensesSettingTitle: 'Giấy phép nguồn mở',
  licensesTitle: 'Giấy phép nguồn mở',
  licensesIntro:
    'OpenRung là phần mềm tự do được cấp phép theo GPL-3.0-or-later vì nó liên kết sing-box. Toàn bộ mã nguồn tương ứng của bản dựng này có sẵn tại liên kết bên dưới.',
  licensesSourceTitle: 'Mã nguồn',
  privacyPolicyTitle: 'Chính sách quyền riêng tư',
  licensesFullTextTitle: 'Toàn văn giấy phép',
  licensesFullTextSubtitle: 'GNU GPL-3.0 và thông báo của bên thứ ba.',
  licensesComponentsHeader: 'Thành phần',
  shareApkTitle: 'Chia sẻ OpenRung ngoại tuyến',
  shareApkSubtitle:
    'Gửi APK này đến một điện thoại Android ở gần mà không cần Internet.',
  shareApkErrorTitle: 'Không thể chia sẻ OpenRung',
  shareApkErrorBody:
    'Không thể chia sẻ APK. Hãy giữ OpenRung đang mở và thử lại.',
  shareApkSplitInstallError:
    'Bản này được cài bằng nhiều tệp APK nên không thể chia sẻ an toàn. Hãy cài APK OpenRung độc lập để dùng tính năng chia sẻ ngoại tuyến.',
  shareAppStoreTitle: 'Chia sẻ OpenRung',
  shareAppStoreSubtitle:
    'Gửi liên kết App Store để người khác cài OpenRung.',
  shareAppStoreMessage:
    'Tải OpenRung trên App Store:',
  shareAppStoreErrorTitle: 'Không thể chia sẻ OpenRung',
  shareAppStoreErrorBody:
    'Không thể chia sẻ liên kết App Store. Hãy thử lại.',

  // Home overlay and about screen.
  homeSlogan: 'Truy cập internet là một quyền,\nkhông phải đặc ân',
  aboutMissionLead:
    'Chúng tôi tin rằng truy cập internet là một quyền, không phải đặc ân',
  aboutMissionBody:
    'và không phải quân bài mặc cả để những người nắm quyền đem ra trao đổi. Quyền tiếp cận thông tin nằm trong chính bản chất con người, và không tường lửa nào được phép xóa bỏ quyền đó. Thế nhưng ngày nay, hàng tỷ người sống sau những bức tường được dựng lên để ngăn thông tin đi vào và giữ sự im lặng ở lại; nơi một tìm kiếm Google trả về lỗi 404, một câu hỏi có thể trở nên nguy hiểm và sự tò mò kết thúc tại một trang bị chặn.\n\nOpenRung tồn tại để thay đổi điều đó.\n\nChúng tôi đang dựng một chiếc thang vượt qua những bức tường ấy. Những người bình thường trên khắp thế giới chia sẻ kết nối của họ để ai đó ở phía bên kia tường lửa có thể tiếp cận internet mở.\n\nThông tin là sức mạnh, và sức mạnh đó thuộc về chúng ta, không thuộc về những kẻ muốn lấy nó khỏi tay chúng ta.',
  aboutSupportHeader: 'Ủng hộ chúng tôi',
  donateTitle: 'Quyên góp',
  donateSubtitle:
    'Giúp chiếc thang luôn đứng vững. Các khoản quyên góp được chuyển đến OpenRung Foundation.',
  donateUse:
    'Khoản quyên góp của bạn chi trả cho máy chủ relay và băng thông, công tác bảo mật, công cụ cho tình nguyện viên và hỗ trợ người dùng.',
  donateAmountHeader: 'Số tiền (đô la Mỹ)',
  donateOther: 'Khác',
  donateAmountRange: 'Hãy nhập một số nguyên từ 1 đến 2500 đô la.',
  donateTaxNote:
    'OpenRung Foundation là tổ chức phi lợi nhuận 501(c)(3) của Hoa Kỳ, EIN 42-3594292. Người nộp thuế tại Hoa Kỳ có thể khấu trừ khoản quyên góp trong phạm vi pháp luật cho phép. Bạn không nhận lại hàng hóa hay dịch vụ nào.',
  donatePrivacyNote:
    'Stripe trừ tiền từ thẻ của bạn và gửi biên nhận qua email. Chúng tôi không bao giờ liên kết khoản quyên góp với việc bạn sử dụng ứng dụng.',
  donateMoreTitle: 'Cách quyên góp khác',
  donateMoreSubtitle:
    'Quyên góp hằng tháng, số tiền lớn hơn và các phương thức thanh toán khác trên Every.org.',
  donateThanksTitle: 'Cảm ơn bạn!',
  donateThanksBody:
    'Khoản quyên góp của bạn giúp mọi người truy cập internet mở. Biên nhận sẽ sớm được gửi đến email của bạn.',
  donateFailedTitle: 'Quyên góp chưa hoàn tất',
  donateFailedBody: 'Thẻ của bạn chưa bị trừ tiền. Hãy thử lại hoặc chọn cách quyên góp khác.',
  donateUnknownTitle: 'Chưa xác nhận được khoản quyên góp',
  donateUnknownBody:
    'Thẻ của bạn có thể đã bị trừ tiền. Trước khi thử lại, hãy kiểm tra biên nhận trong email hoặc xem giao dịch của thẻ.',
  donateItem: 'Quyên góp',
  mentionTitle: 'Nhắc đến chúng tôi trên X',
  mentionSubtitle: 'Nhắc đến @OpenRung trong một bài đăng để giúp nhiều người biết đến chúng tôi hơn.',
  aboutLegalHeader: 'Pháp lý',
  aboutFollowHeader: 'Theo dõi chúng tôi',

  // --- Split tunneling (settings row + screen + Android app picker) ---
  splitTunnelSettingTitle: 'Chia đường hầm',
  splitTunnelSettingSubtitleOn: 'Bật — lưu lượng được chọn đi vòng qua relay.',
  splitTunnelSettingSubtitleOff: 'Tắt — toàn bộ lưu lượng đi qua relay.',
  splitTunnelHeader: 'Chia đường hầm',
  splitTunnelMasterTitle: 'Chia đường hầm',
  splitTunnelMasterSubtitle:
    'Gửi lưu lượng được chọn ra ngoài đường hầm relay.',
  splitTunnelBypassHeader: 'Đi vòng',
  splitTunnelLanTitle: 'Mạng cục bộ',
  splitTunnelLanSubtitle:
    'Truy cập trực tiếp máy in, TV và các thiết bị mạng cục bộ khác.',
  splitTunnelIranTitle: 'Trang web & ứng dụng Iran',
  splitTunnelIranSubtitle:
    'Định tuyến trực tiếp các dịch vụ Iran với tốc độ tối đa.',
  splitTunnelChinaTitle: 'Trang web & ứng dụng Trung Quốc',
  splitTunnelChinaSubtitle:
    'Định tuyến trực tiếp các dịch vụ Trung Quốc với tốc độ tối đa.',
  splitTunnelAppsHeader: 'Ứng dụng',
  splitTunnelAppsTitle: 'Ứng dụng đi vòng',
  splitTunnelAppsSubtitle: (count: number) =>
    `${count} ứng dụng không đi qua VPN.`,
  splitTunnelAppPickerTitle: 'Ứng dụng đi vòng',
  splitTunnelAppPickerLoading: 'Đang tải các ứng dụng đã cài…',
  splitTunnelAppPickerEmpty: 'Không tìm thấy ứng dụng khởi chạy được.',
  splitTunnelAppPickerClose: 'ĐÓNG',
  splitTunnelApplyHint:
    'Thay đổi áp dụng ngay; đường hầm sẽ kết nối lại trong vài giây.',
  splitTunnelResetHint:
    'Các thiết lập sẵn cho Iran và Trung Quốc sẽ đặt lại khi bạn mở lại ứng dụng.',
  splitTunnelResetHintWithApps:
    'Các thiết lập sẵn cho Iran và Trung Quốc sẽ đặt lại khi bạn mở lại ứng dụng; các ứng dụng được bỏ qua vẫn được giữ.',

  // --- In-app update check (manifest banner / blocking screen / broadcast notice) ---
  updateRequiredTitle: 'Cần cập nhật',
  updateRequiredBody:
    'Phiên bản OpenRung này không còn kết nối được với mạng lưới relay. Hãy cài bản mới nhất để tiếp tục sử dụng.',
  updateVersionTransition: (current: string, latest: string) =>
    `v${current} -> v${latest}`,
  updateActionNow: 'CẬP NHẬT',
  updateActionLater: 'Để sau',
  updateContinueAnyway: 'Vẫn tiếp tục',
  updateBannerTitle: 'Có bản cập nhật',
  updateBannerBody: (latest: string) =>
    `Phiên bản ${latest} có các bản sửa lỗi quan trọng. Hãy cập nhật khi có thể.`,
  updateSettingTitle: 'Có bản cập nhật',
  updateSettingSubtitle: (current: string, latest: string) =>
    `Bạn đang dùng v${current}; v${latest} đã ra mắt. Nhấn để tải về.`,
  noticeDismiss: 'Bỏ qua',
  noticeLearnMore: 'Tìm hiểu thêm',
  errorAccessDenied:
    'Quyền truy cập của thiết bị này đã bị vô hiệu hóa nên không thể kết nối. Hãy liên hệ bộ phận hỗ trợ OpenRung.',
  errorEnrollmentRefused: 'Đăng ký thất bại. Hãy ngắt các VPN khác và thử lại.',
  clockWarningTitle: 'Hãy kiểm tra ngày giờ trên thiết bị',
  clockWarningBody:
    'Ngày giờ trên thiết bị này có vẻ không đúng, điều này có thể khiến OpenRung không kết nối được. Hãy bật tự động đặt ngày giờ trong phần cài đặt của thiết bị rồi thử lại.',
  clockWarningRetry: 'Thử lại',
  // Desktop client only: the local proxy rows in Settings (DesktopProxySection).
  desktopProxyHeader: 'Proxy cục bộ',
  desktopProxyEndpointTitle: 'Điểm cuối',
  desktopProxyEndpointConnected: (endpoint: string) => `${endpoint} · hiện có thể dùng`,
  desktopProxyEndpointIdle: (endpoint: string) => `${endpoint} · dùng được khi đã kết nối`,
  desktopProxyPreparing: 'Đang chuẩn bị điểm cuối proxy cục bộ…',
  desktopProxyPersistenceTitle: 'Tính ổn định của điểm cuối',
  desktopShellIntegrationTitle: 'Tích hợp shell',
  desktopShellEnableTitle: 'Bật trong shell này',
  desktopShellEnableSubtitle: 'Giữ nguyên các giá trị proxy hiện có và trạng thái chưa đặt.',
  desktopShellEnableRequiresConnection: 'Hãy kết nối OpenRung trước khi bật trong shell này.',
  desktopShellRestoreTitle: 'Khôi phục shell này',
  desktopShellRestoreSubtitle: 'Chạy sau khi ngắt kết nối, lỗi, thoát hoặc sự cố.',
  desktopTunModeTitle: 'Chế độ TUN',
  desktopTunModeSubtitleOff: 'Tắt. Chỉ các ứng dụng dùng proxy hệ thống mới đi qua OpenRung.',
  desktopTunModeSubtitleOn: 'Bật. Toàn bộ lưu lượng của thiết bị này đi qua OpenRung.',
  desktopTunModeRestartNote: 'Bật chế độ này sẽ khởi động lại OpenRung với quyền quản trị viên.',
  desktopTunModeRequiresDisconnect: 'Ngắt kết nối để đổi chế độ.',
  actionCopy: 'Sao chép',
  actionCopied: 'Đã sao chép',
  // Connect panel and location list.
  actionCancel: 'HỦY',
  connectFailedTitle: 'Không thể kết nối',
  connectingHint: 'Đang tìm relay hoạt động…',
  connectingSlowHint: 'Vẫn đang thử. Có thể mất một phút.',
  locationsTitle: 'Vị trí',
  locationAutomatic: 'Tự động',
  locationAutomaticHint: 'Chọn relay tốt nhất cho bạn',
  locationAnyRelay: 'Bất kỳ relay nào đang có',
  locationUseAutomatic: 'Chuyển sang tự động',
  locationChange: 'Đổi vị trí',
  locationsAllHeader: 'Tất cả vị trí',
  locationsRefresh: 'Làm mới',
  locationsShowRelays: 'Chọn một relay cụ thể',
  // Settings and About rows.
  settingsConnectionHeader: 'Kết nối',
  settingsHelpHeader: 'Trợ giúp',
  helpFaqTitle: 'Trợ giúp và câu hỏi thường gặp',
  helpFaqSubtitle: 'Mở openrung.org trong trình duyệt',
  aboutReadMore: 'Đọc câu chuyện của chúng tôi',
};
