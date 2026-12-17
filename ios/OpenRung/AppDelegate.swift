import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  /// Launch options are captured here and handed to React Native from SceneDelegate, which is
  /// where the window is created under the UIScene lifecycle (required by the iOS 27 SDK).
  var launchOptions: [UIApplication.LaunchOptionsKey: Any]?

  let reactNativeDelegate = ReactNativeDelegate()
  lazy var reactNativeFactory: RCTReactNativeFactory = {
    reactNativeDelegate.dependencyProvider = RCTAppDependencyProvider()
    return RCTReactNativeFactory(delegate: reactNativeDelegate)
  }()

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    self.launchOptions = launchOptions
    // Installed here, not with React Native in SceneDelegate: the system may launch the app in the
    // background just to run the widget's Connect, and does not wait for JavaScript to do it.
    WidgetBackgroundConnect.start = { await VpnProfile.startFromWidget() }
    return true
  }

  func application(
    _ application: UIApplication,
    configurationForConnecting connectingSceneSession: UISceneSession,
    options: UIScene.ConnectionOptions
  ) -> UISceneConfiguration {
    let configuration = UISceneConfiguration(
      name: "Default Configuration",
      sessionRole: connectingSceneSession.role
    )
    configuration.delegateClass = SceneDelegate.self
    return configuration
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    // An over-the-air UI bundle when one is installed and passes its checks; otherwise the
    // bundle inside the app (docs/OTA_BUNDLES.md).
    OtaBundles.running?.bundle ?? Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
