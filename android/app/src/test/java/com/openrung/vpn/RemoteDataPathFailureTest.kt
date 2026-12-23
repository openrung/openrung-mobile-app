package com.openrung.vpn

import android.app.Application
import android.system.ErrnoException
import android.system.OsConstants
import com.openrung.net.InternetProbeHttpStatusException
import java.io.IOException
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import javax.net.ssl.SSLHandshakeException
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * The errno cases need real `android.system.OsConstants` values and a working [ErrnoException]
 * constructor, which a plain stubbed `android.jar` does not provide (every OsConstants value reads
 * as 0 there), so this suite runs under Robolectric.
 *
 * `application = Application` keeps Robolectric from booting the real [com.openrung.MainApplication],
 * whose `onCreate` initializes React Native / SoLoader and can't run in a JVM unit test.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class)
class RemoteDataPathFailureTest {
    /** Mirrors how Android surfaces a socket errno: a ConnectException with the errno as its cause. */
    private fun wrapped(code: Int): Throwable =
        ConnectException("failed to connect to /1.2.3.4:443").apply { initCause(ErrnoException("connect", code)) }

    @Test
    fun `only positive remote network and protocol failures are eligible`() {
        val remote = listOf(
            SocketTimeoutException("timed out"),
            UnknownHostException("relay.example"),
            ConnectException("connection refused"),
            SSLHandshakeException("remote certificate rejected"),
            InternetProbeHttpStatusException(503),
            IOException("outer", ConnectException("reset")),
        )
        remote.forEach { assertTrue(it.toString(), isGenuineRemoteDataPathFailure(it)) }

        val localOrAmbiguous = listOf(
            IOException("VPN network is unavailable"),
            SecurityException("VPN permission revoked"),
            IllegalStateException("platform engine is unavailable"),
            IOException("generic local I/O failure"),
        )
        localOrAmbiguous.forEach { assertFalse(it.toString(), isGenuineRemoteDataPathFailure(it)) }
    }

    @Test
    fun `dead local network errno beats an outer ConnectException and cannot unlock WSS`() {
        listOf(OsConstants.ENETDOWN, OsConstants.ENETUNREACH).forEach { code ->
            assertFalse("errno=$code", isGenuineRemoteDataPathFailure(wrapped(code)))
        }
    }

    @Test
    fun `only remote socket errnos remain eligible through a ConnectException wrapper`() {
        val eligible = listOf(
            OsConstants.ECONNABORTED,
            OsConstants.ECONNREFUSED,
            OsConstants.ECONNRESET,
            OsConstants.EHOSTUNREACH,
            OsConstants.ENETRESET,
            OsConstants.EPIPE,
            OsConstants.ETIMEDOUT,
        )
        eligible.forEach { code ->
            assertTrue("errno=$code", isGenuineRemoteDataPathFailure(wrapped(code)))
        }

        // A typed errno is authoritative: generic ConnectException must not turn any unrecognized
        // local/platform errno into a remote-path signal either.
        listOf(OsConstants.EADDRNOTAVAIL, OsConstants.ENONET).forEach { code ->
            assertFalse("errno=$code", isGenuineRemoteDataPathFailure(wrapped(code)))
        }
    }
}
