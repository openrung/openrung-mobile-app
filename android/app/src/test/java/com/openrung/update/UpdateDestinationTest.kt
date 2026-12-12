package com.openrung.update

import android.app.Application
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28, 34], application = Application::class)
class UpdateDestinationTest {
    private lateinit var context: Context

    @Before
    fun setUp() {
        context = RuntimeEnvironment.getApplication()
    }

    @Test
    fun `only the Play Store as installer routes updates to the Play listing`() {
        assertTrue(UpdateDestination.isPlayInstall("com.android.vending"))
        for (installer in listOf(
            null,
            "",
            "com.google.android.packageinstaller",
            "com.android.packageinstaller",
            "com.android.chrome",
            "org.fdroid.fdroid",
            "com.android.vending.debug",
            "COM.ANDROID.VENDING",
        )) {
            assertFalse("installer $installer", UpdateDestination.isPlayInstall(installer))
        }
    }

    @Test
    fun `the installer is read from the package manager`() {
        setInstaller("com.android.vending")
        assertEquals("com.android.vending", UpdateDestination.installerPackageName(context))

        setInstaller("com.google.android.packageinstaller")
        assertEquals("com.google.android.packageinstaller", UpdateDestination.installerPackageName(context))
    }

    @Test
    fun `an install with no recorded installer reads as null`() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            shadowOf(context.packageManager).setInstallSourceInfo(context.packageName, null, null)
        }
        assertNull(UpdateDestination.installerPackageName(context))
    }

    // API 34 only: Robolectric's API 28 shadow answers null for an unknown package, where Android
    // throws IllegalArgumentException.
    @Test
    @Config(sdk = [34])
    fun `a failed lookup throws instead of reading as an install no store owns`() {
        val unknownPackage = object : ContextWrapper(context) {
            override fun getPackageName(): String = "com.openrung.not.installed"
        }
        assertThrows(Exception::class.java) { UpdateDestination.installerPackageName(unknownPackage) }
    }

    @Test
    fun `the Play listing opens in the Play Store app first, then on the Play website`() {
        val (store, web) = UpdateDestination.playListingIntents()

        assertEquals(Intent.ACTION_VIEW, store.action)
        assertEquals(Uri.parse("market://details?id=com.openrung.mobile"), store.data)
        assertEquals("com.android.vending", store.`package`)

        assertEquals(Intent.ACTION_VIEW, web.action)
        assertEquals(Uri.parse("https://play.google.com/store/apps/details?id=com.openrung.mobile"), web.data)
        assertNull(web.`package`)
    }

    @Test
    fun `opening stops at the first intent that starts`() {
        val started = mutableListOf<Intent>()
        assertTrue(UpdateDestination.openPlayListing { started += it })
        assertEquals(listOf("com.android.vending"), started.map { it.`package` })
    }

    @Test
    fun `without the Play Store app the Play website opens`() {
        val attempts = mutableListOf<Intent>()
        val opened = UpdateDestination.openPlayListing { intent ->
            attempts += intent
            if (intent.`package` != null) throw ActivityNotFoundException()
        }
        assertTrue(opened)
        assertEquals(
            listOf(
                "market://details?id=com.openrung.mobile",
                "https://play.google.com/store/apps/details?id=com.openrung.mobile",
            ),
            attempts.map { it.dataString },
        )
    }

    @Test
    fun `opening reports failure when nothing can handle either intent`() {
        assertFalse(UpdateDestination.openPlayListing { throw ActivityNotFoundException() })
    }

    private fun setInstaller(installer: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            shadowOf(context.packageManager).setInstallSourceInfo(context.packageName, installer, installer)
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.setInstallerPackageName(context.packageName, installer)
        }
    }
}
