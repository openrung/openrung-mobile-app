package com.openrung.state

import android.app.Application
import android.content.Context
import com.openrung.config.AppConfig
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/**
 * What [OpenRungStatusStore.initialize] makes of the state a previous process left behind. No tunnel
 * survives its process, so only a failure may come back as it was stored.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class)
class OpenRungStatusStoreRestoreTest {
    private val state get() = OpenRungStatusStore.uiState.value

    @Before
    fun setUp() = forgetInitialization()

    @After
    fun tearDown() {
        forgetInitialization()
        OpenRungStatusStore.setStatus(ConnectionStatus.DISCONNECTED, relayLabel = null, lastError = null)
    }

    @Test
    fun `every stored status except a failure restores as disconnected`() {
        val restored = ConnectionStatus.entries.associateWith { stored ->
            restore(stored.name)
            state.status
        }

        assertEquals(
            ConnectionStatus.entries.associateWith {
                if (it == ConnectionStatus.FAILED) ConnectionStatus.FAILED else ConnectionStatus.DISCONNECTED
            },
            restored,
        )
    }

    @Test
    fun `a restored failure keeps its error`() {
        restore(ConnectionStatus.FAILED.name, lastError = "disabled", lastErrorCode = "access_denied")

        assertEquals(ConnectionStatus.FAILED, state.status)
        assertEquals("disabled", state.lastError)
        assertEquals("access_denied", state.lastErrorCode)
    }

    @Test
    fun `a missing or unknown stored status restores as disconnected`() {
        restore(null)
        assertEquals(ConnectionStatus.DISCONNECTED, state.status)
        assertNull(state.lastError)

        restore("RECONNECTING")
        assertEquals(ConnectionStatus.DISCONNECTED, state.status)
    }

    /** Starts the store as a new process would, with [status] left in its preferences. */
    private fun restore(status: String?, lastError: String? = null, lastErrorCode: String? = null) {
        forgetInitialization()
        val context = RuntimeEnvironment.getApplication()
        context.getSharedPreferences(AppConfig.STATUS_PREFS, Context.MODE_PRIVATE)
            .edit()
            .clear()
            .putString("status", status)
            .putString("last_error", lastError)
            .putString("last_error_code", lastErrorCode)
            .commit()
        OpenRungStatusStore.initialize(context)
    }

    /** The store is a singleton that initializes once per process; undo that between restores. */
    private fun forgetInitialization() {
        OpenRungStatusStore::class.java.getDeclaredField("appContext")
            .apply { isAccessible = true }
            .set(null, null)
    }
}
