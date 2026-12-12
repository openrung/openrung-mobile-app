package com.openrung.update

import android.app.Application
import android.content.Context
import android.os.Build
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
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
    fun `a Play install updates through the Play listing, the Play Store app first`() {
        assertEquals(
            listOf(
                "market://details?id=com.openrung.mobile",
                "https://play.google.com/store/apps/details?id=com.openrung.mobile",
            ),
            UpdateDestination.storeUpdateUrls("com.android.vending"),
        )
    }

    @Test
    fun `any other installer keeps the direct download`() {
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
            assertEquals("installer $installer", emptyList<String>(), UpdateDestination.storeUpdateUrls(installer))
        }
    }

    @Test
    fun `the installer is read from the package manager`() {
        setInstaller("com.android.vending")

        assertEquals("com.android.vending", UpdateDestination.installerPackageName(context))
        assertEquals(
            UpdateDestination.storeUpdateUrls("com.android.vending"),
            UpdateDestination.storeUpdateUrls(context),
        )
    }

    @Test
    fun `a sideloaded install resolves no store URLs`() {
        setInstaller("com.google.android.packageinstaller")

        assertEquals("com.google.android.packageinstaller", UpdateDestination.installerPackageName(context))
        assertEquals(emptyList<String>(), UpdateDestination.storeUpdateUrls(context))
    }

    @Test
    fun `an unknown installer resolves no store URLs`() {
        assertNull(UpdateDestination.installerPackageName(context))
        assertEquals(emptyList<String>(), UpdateDestination.storeUpdateUrls(context))
    }

    private fun setInstaller(installer: String) {
        val packageManager = shadowOf(context.packageManager)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            packageManager.setInstallSourceInfo(context.packageName, installer, installer)
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.setInstallerPackageName(context.packageName, installer)
        }
    }
}
