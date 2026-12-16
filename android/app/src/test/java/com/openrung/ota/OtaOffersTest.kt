package com.openrung.ota

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class OtaOffersTest {
    @get:Rule
    val temporary = TemporaryFolder()

    private val build = "1.1.0+23"

    private class FakeOperation(private val result: NativeOtaResult) : NativeOtaOperation {
        var arguments: List<Any>? = null
        var closed = 0

        override fun apply(
            offersJson: String,
            build: String,
            highestSeenSeq: Long,
            canaryEnabled: Boolean,
            storeDir: String,
        ): NativeOtaResult {
            arguments = listOf(offersJson, build, highestSeenSeq, canaryEnabled, storeDir)
            return result
        }

        override fun close() {
            closed++
        }
    }

    private fun store(): OtaStore = OtaStore(File(temporary.root, "ota"), build)

    private fun offers(operation: NativeOtaOperation): OtaOffers =
        OtaOffers(store(), build, { operation })

    private val sha = "ab".repeat(32)

    @Test
    fun anInstallBecomesThePendingBundle() {
        store().apply(OtaEvent.Canary(true))
        store().apply(OtaEvent.Unusable(2))
        val directory = File(temporary.root, "ota/3-abababababababab")
        val operation = FakeOperation(
            NativeOtaResult(true, "", NativeOtaResult.ACTION_INSTALL, 3, directory.absolutePath, sha),
        )

        val outcome = offers(operation).run("[]")

        assertEquals(OtaOfferOutcome("install", 3, ""), outcome)
        assertEquals(
            listOf("[]", build, 2L, true, File(temporary.root, "ota").absolutePath),
            operation.arguments,
        )
        assertEquals(1, operation.closed)
        val current = store().state().current!!
        assertEquals("3-abababababababab", current.directory)
        assertEquals(sha, current.bundleSha256)
        assertEquals(OtaBundleStatus.PENDING, current.status)
        assertEquals(3L, store().state().highestSeenSeq)
    }

    @Test
    fun aTombstoneDropsTheBundle() {
        store().apply(OtaEvent.Installed(3, "3-abababababababab", sha))
        val outcome = offers(
            FakeOperation(NativeOtaResult(true, "", NativeOtaResult.ACTION_TOMBSTONE, 4, "", "")),
        ).run("[]")

        assertEquals(OtaOfferOutcome("tombstone", 4, ""), outcome)
        assertNull(store().state().current)
        assertEquals(4L, store().state().highestSeenSeq)
    }

    @Test
    fun nothingForThisInstallChangesNothing() {
        val outcome = offers(
            FakeOperation(NativeOtaResult(true, "", NativeOtaResult.ACTION_NONE, 0, "", "")),
        ).run("[]")

        assertEquals(OtaOfferOutcome("none", 0, ""), outcome)
        assertEquals(OtaState.fresh(build), store().state())
    }

    @Test
    fun anArchiveThatCanNeverUnpackIsNotAskedForAgain() {
        val outcome = offers(FakeOperation(NativeOtaResult(false, "archive", "", 6, "", ""))).run("[]")

        assertEquals(OtaOfferOutcome("", 6, "archive"), outcome)
        assertEquals(6L, store().state().highestSeenSeq)
    }

    @Test
    fun aFailureThatMayPassIsOfferedAgain() {
        for (kind in listOf("network", "integrity", "storage", "timeout", "verification", "unavailable")) {
            val outcome = offers(FakeOperation(NativeOtaResult(false, kind, "", 6, "", ""))).run("[]")
            assertEquals(OtaOfferOutcome("", 6, kind), outcome)
        }
        assertEquals(0L, store().state().highestSeenSeq)
    }

    @Test
    fun aClosedRunnerRefusesOffers() {
        val operation = FakeOperation(NativeOtaResult(true, "", NativeOtaResult.ACTION_NONE, 0, "", ""))
        val offers = offers(operation)
        offers.close()

        assertEquals(OtaOfferOutcome("", 0, "cancelled"), offers.run("[]"))
        assertNull(operation.arguments)
        var delivered: OtaOfferOutcome? = null
        offers.offer("[]") { delivered = it }
        assertTrue(delivered?.errorKind == "cancelled")
    }
}
