package com.openrung.update

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

/**
 * Where the "Update" buttons send an Android user, decided by the package that installed the app.
 * Google Play requires a Play-distributed app to update only through Play, so a Play install gets
 * the Play listing. Every other install (GitHub, the website, offline APK sharing) keeps the pinned
 * direct download, `AppConfig.UPDATE_URL_ANDROID` in TypeScript. The URLs here are pinned too:
 * update destinations never come from the update manifest.
 */
internal object UpdateDestination {
    const val PLAY_STORE_PACKAGE = "com.android.vending"
    const val PLAY_LISTING_MARKET_URL = "market://details?id=com.openrung.mobile"
    const val PLAY_LISTING_WEB_URL =
        "https://play.google.com/store/apps/details?id=com.openrung.mobile"

    /** Whether Google Play installed the app, so it must update through its Play listing. */
    fun isPlayInstall(installerPackageName: String?): Boolean =
        installerPackageName == PLAY_STORE_PACKAGE

    /**
     * The package that installed this app, or null when Android records none (adb, or a file
     * manager or browser that did not declare itself). Throws when Android cannot answer, so the
     * caller can tell a failed lookup from an install that no store owns.
     */
    fun installerPackageName(context: Context): String? {
        val packageManager = context.packageManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            packageManager.getInstallSourceInfo(context.packageName).installingPackageName
        } else {
            @Suppress("DEPRECATION")
            packageManager.getInstallerPackageName(context.packageName)
        }
    }

    /**
     * The intents that open the Play listing, in order. The first names the Play Store app,
     * because another store can also handle `market://` links; the second is the Play website,
     * for a device without the Play Store app.
     */
    fun playListingIntents(): List<Intent> = listOf(
        Intent(Intent.ACTION_VIEW, Uri.parse(PLAY_LISTING_MARKET_URL)).setPackage(PLAY_STORE_PACKAGE),
        Intent(Intent.ACTION_VIEW, Uri.parse(PLAY_LISTING_WEB_URL)),
    )

    /** Starts the first Play listing intent that has a handler; false when none does. */
    fun openPlayListing(start: (Intent) -> Unit): Boolean {
        for (intent in playListingIntents()) {
            try {
                start(intent)
                return true
            } catch (_: ActivityNotFoundException) {
                // Try the next destination.
            }
        }
        return false
    }
}
