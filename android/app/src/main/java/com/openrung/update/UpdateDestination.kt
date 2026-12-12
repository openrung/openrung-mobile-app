package com.openrung.update

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/**
 * Where the "Update" buttons send an Android user, decided by the package that installed the app.
 * Google Play requires a Play-distributed app to update only through Play, so a Play install gets
 * the Play listing. Every other install (GitHub, the website, offline APK sharing) keeps the pinned
 * direct download, `AppConfig.UPDATE_URL_ANDROID` in TypeScript. The URLs here are pinned too:
 * update destinations never come from the update manifest.
 */
internal object UpdateDestination {
    const val PLAY_STORE_INSTALLER = "com.android.vending"
    const val PLAY_LISTING_MARKET_URL = "market://details?id=com.openrung.mobile"
    const val PLAY_LISTING_WEB_URL =
        "https://play.google.com/store/apps/details?id=com.openrung.mobile"

    /**
     * The store URLs to try in order for an app installed by [installerPackageName]: the Play
     * Store app first, then the Play website for a device without it. Empty when no store owns
     * this install's updates, so the caller keeps its direct download.
     */
    fun storeUpdateUrls(installerPackageName: String?): List<String> =
        if (installerPackageName == PLAY_STORE_INSTALLER) {
            listOf(PLAY_LISTING_MARKET_URL, PLAY_LISTING_WEB_URL)
        } else {
            emptyList()
        }

    fun storeUpdateUrls(context: Context): List<String> =
        storeUpdateUrls(installerPackageName(context))

    /**
     * The package that installed this app, or null when Android does not know one (adb, or a file
     * manager or browser that did not declare itself).
     */
    fun installerPackageName(context: Context): String? {
        val packageManager = context.packageManager
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                packageManager.getInstallSourceInfo(context.packageName).installingPackageName
            } else {
                @Suppress("DEPRECATION")
                packageManager.getInstallerPackageName(context.packageName)
            }
        } catch (_: PackageManager.NameNotFoundException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }
}
