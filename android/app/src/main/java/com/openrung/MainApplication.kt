package com.openrung

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.openrung.bridge.OpenRungVpnPackage
import com.openrung.widget.OpenRungWidget
import io.nekohasekai.libbox.Libbox

class MainApplication : Application(), ReactApplication {

  val uiUpdater by lazy {
    if (BuildConfig.DEBUG) null else Libbox.newOpenRungUI(
      noBackupFilesDir.absolutePath, "android", BuildConfig.VERSION_NAME + "+" + BuildConfig.VERSION_CODE
    )
  }

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      jsBundleFilePath = uiUpdater?.bundlePath()?.takeIf { it.isNotEmpty() },
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(OpenRungVpnPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
    // The home-screen widget follows the tunnel's status for the life of the process.
    OpenRungWidget.start(this)
  }
}
