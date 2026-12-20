// SPDX-License-Identifier: GPL-3.0-or-later

package com.openrung.bridge

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.openrung.MainApplication

class OpenRungUIModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val updater = (context.applicationContext as MainApplication).uiUpdater

    override fun getName() = "OpenRungUI"

    @ReactMethod
    fun stage(raw: String) {
        updater?.stage(raw)
    }

    @ReactMethod
    fun markHealthy() {
        updater?.markHealthy()
    }
}
