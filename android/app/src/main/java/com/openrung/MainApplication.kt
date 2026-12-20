package com.openrung

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.hotupdater.HotUpdater
import com.openrung.bridge.OpenRungVpnPackage
import com.openrung.widget.OpenRungWidget

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(OpenRungVpnPackage())
        },
      // Release builds start the newest verified over-the-air bundle, or the one in the APK
      // (docs/OTA_UPDATES.md). Debug builds load from Metro.
      jsBundleFilePath =
        if (BuildConfig.DEBUG) null else HotUpdater.getJSBundleFile(applicationContext),
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
    // The home-screen widget follows the tunnel's status for the life of the process.
    OpenRungWidget.start(this)
  }
}
