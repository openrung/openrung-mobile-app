package com.openrung.bridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.openrung.ota.LibboxOtaOperationFactory
import com.openrung.ota.OtaBundleStatus
import com.openrung.ota.OtaBundles
import com.openrung.ota.OtaEvent
import com.openrung.ota.OtaOffers

/**
 * Over-the-air UI bundles (docs/OTA_BUNDLES.md). JavaScript only carries the update manifest's
 * `ota` list here and reports a healthy start; verification, download and the choice of bundle
 * are native.
 */
class OpenRungOtaModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    private val store = OtaBundles.store(reactContext)
    private val offers = OtaOffers(store, OtaBundles.BUILD, LibboxOtaOperationFactory)

    override fun getName(): String = NAME

    override fun invalidate() {
        offers.close()
        super.invalidate()
    }

    @ReactMethod
    fun offer(offersJson: String, promise: Promise) {
        offers.offer(offersJson) { outcome ->
            promise.resolve(
                Arguments.createMap().apply {
                    putString("action", outcome.action)
                    putDouble("seq", outcome.seq.toDouble())
                    putString("errorKind", outcome.errorKind)
                },
            )
        }
    }

    @ReactMethod
    fun markHealthy(promise: Promise) {
        OtaBundles.running?.let { store.apply(OtaEvent.Healthy(it.seq)) }
        promise.resolve(null)
    }

    @ReactMethod
    fun setCanaryEnabled(enabled: Boolean, promise: Promise) {
        promise.resolve((store.apply(OtaEvent.Canary(enabled)) ?: store.state()).canary)
    }

    @ReactMethod
    fun getStatus(promise: Promise) {
        val state = store.state()
        promise.resolve(
            Arguments.createMap().apply {
                putString("build", OtaBundles.BUILD)
                OtaBundles.running?.let { putDouble("runningSeq", it.seq.toDouble()) }
                    ?: putNull("runningSeq")
                state.current?.takeIf { it.status == OtaBundleStatus.PENDING }
                    ?.let { putDouble("pendingSeq", it.seq.toDouble()) }
                    ?: putNull("pendingSeq")
                putBoolean("canaryEnabled", state.canary)
            },
        )
    }

    companion object {
        const val NAME = "OpenRungOta"
    }
}
