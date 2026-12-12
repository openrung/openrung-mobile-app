package com.openrung.bridge

import android.content.Intent
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.openrung.update.UpdateDestination

/**
 * Android-only bridge for the "Update" buttons. `isPlayInstall` reports whether Google Play
 * installed the app, and rejects when Android cannot say. `openPlayListing` opens the pinned
 * Play listing in the Play Store app, or on the Play website when that app is missing.
 */
class OpenRungInstallSourceModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    override fun getName(): String = NAME

    @ReactMethod
    fun isPlayInstall(promise: Promise) {
        try {
            val installer = UpdateDestination.installerPackageName(reactContext.applicationContext)
            promise.resolve(UpdateDestination.isPlayInstall(installer))
        } catch (error: Throwable) {
            promise.reject(ERROR_INSTALL_SOURCE, "unable to read the install source", error)
        }
    }

    @ReactMethod
    fun openPlayListing(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val activity = reactContext.currentActivity
                val opened = UpdateDestination.openPlayListing { intent ->
                    if (activity != null) {
                        activity.startActivity(intent)
                    } else {
                        reactContext.startActivity(Intent(intent).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    }
                }
                if (opened) {
                    promise.resolve(null)
                } else {
                    promise.reject(ERROR_NO_HANDLER, "nothing can open the Play listing")
                }
            } catch (error: Throwable) {
                promise.reject(ERROR_OPEN_FAILED, "unable to open the Play listing", error)
            }
        }
    }

    companion object {
        const val NAME = "OpenRungInstallSource"
        private const val ERROR_INSTALL_SOURCE = "E_INSTALL_SOURCE"
        private const val ERROR_NO_HANDLER = "E_NO_HANDLER"
        private const val ERROR_OPEN_FAILED = "E_OPEN_FAILED"
    }
}
