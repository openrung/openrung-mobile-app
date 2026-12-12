package com.openrung.bridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.openrung.update.UpdateDestination

/**
 * Android-only bridge that tells TypeScript where updates for this install come from. It resolves
 * the store listing URLs for a Google Play install and an empty list for any other install, which
 * keeps the pinned direct download.
 */
class OpenRungInstallSourceModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    override fun getName(): String = NAME

    @ReactMethod
    fun getStoreUpdateUrls(promise: Promise) {
        try {
            val urls = Arguments.createArray()
            UpdateDestination.storeUpdateUrls(reactContext.applicationContext).forEach(urls::pushString)
            promise.resolve(urls)
        } catch (error: Throwable) {
            promise.reject(ERROR_INSTALL_SOURCE, "unable to read the install source", error)
        }
    }

    companion object {
        const val NAME = "OpenRungInstallSource"
        private const val ERROR_INSTALL_SOURCE = "E_INSTALL_SOURCE"
    }
}
