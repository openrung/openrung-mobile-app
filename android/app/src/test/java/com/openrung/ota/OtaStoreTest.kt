package com.openrung.ota

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class OtaStoreTest {
    @get:Rule
    val temporary = TemporaryFolder()

    private val build = "1.1.0+23"

    private fun storeDirectory(): File = File(temporary.root, "ota")

    private fun store(build: String = this.build): OtaStore = OtaStore(storeDirectory(), build)

    /** Unpacks a fake bundle the way the Go binding leaves one and returns the install event. */
    private fun unpack(
        seq: Long,
        bytecode: String = "bytecode $seq",
        canary: Boolean = false,
    ): OtaEvent.Installed {
        val name = "$seq-${"%016x".format(seq)}"
        val folder = File(storeDirectory(), name).apply { mkdirs() }
        val bundle = File(folder, OtaStore.BUNDLE_FILE).apply { writeText(bytecode) }
        File(folder, "assets").mkdirs()
        return OtaEvent.Installed(seq, name, OtaStore.sha256(bundle)!!, canary)
    }

    private fun entries(): List<String> = storeDirectory().list()?.sorted() ?: emptyList()

    @Test
    fun aFreshInstallLoadsTheBuiltInBundleAndWritesNothing() {
        assertNull(store().start())
        assertFalse(storeDirectory().exists())
        assertEquals(OtaState.fresh(build), store().state())
    }

    @Test
    fun anInstalledBundleStartsOnTrialAndStaysAfterAHealthyReport() {
        val installed = unpack(3)
        store().apply(installed)

        val first = store().start()!!
        assertEquals(3L, first.seq)
        assertEquals(File(storeDirectory(), "${installed.directory}/bundle.hbc"), first.bundle)
        assertEquals(OtaBundleStatus.TRIAL, store().state().current!!.status)

        store().apply(OtaEvent.Healthy(3))
        assertEquals(OtaBundleStatus.GOOD, store().state().current!!.status)
        // Every start is followed by a healthy report, so the bundle stays for good.
        repeat(12) {
            assertEquals(3L, store().start()!!.seq)
            store().apply(OtaEvent.Healthy(3))
        }
        assertEquals(0, store().state().current!!.unconfirmedStarts)
    }

    @Test
    fun aHealthyBundleThatStopsReportingIsGivenUpAfterFiveStarts() {
        store().apply(unpack(3))
        assertEquals(3L, store().start()!!.seq)
        store().apply(OtaEvent.Healthy(3))

        repeat(5) { assertEquals(3L, store().start()!!.seq) }
        assertNull(store().start())
        assertNull(store().state().current)
        assertEquals(listOf("state.json"), entries())
    }

    @Test
    fun aHealthyReportBetweenUnconfirmedStartsKeepsTheBundle() {
        store().apply(unpack(3))
        assertEquals(3L, store().start()!!.seq)
        store().apply(OtaEvent.Healthy(3))

        repeat(4) { assertEquals(3L, store().start()!!.seq) }
        store().apply(OtaEvent.Healthy(3))
        repeat(5) { assertEquals(3L, store().start()!!.seq) }
        assertNull(store().start())
    }

    @Test
    fun turningThePreviewSwitchOffDropsAPreviewBundleAtTheNextStart() {
        store().apply(OtaEvent.Canary(true))
        store().apply(unpack(3, canary = true))
        assertEquals(3L, store().start()!!.seq)
        store().apply(OtaEvent.Healthy(3))

        store().apply(OtaEvent.Canary(false))
        assertNull(store().start())
        assertNull(store().state().current)
        assertEquals(listOf("state.json"), entries())

        // A pending preview bundle is dropped the same way, before it ever starts.
        store().apply(OtaEvent.Canary(true))
        store().apply(unpack(5, canary = true))
        store().apply(OtaEvent.Canary(false))
        assertNull(store().start())
    }

    @Test
    fun aChangeThatCannotBeStoredIsReportedAndDoesNotHappen() {
        store().apply(unpack(3))
        assertEquals(3L, store().start()!!.seq)
        File(storeDirectory(), "state.json.tmp").mkdirs()

        assertNull(store().apply(OtaEvent.Tombstone(4)))
        assertEquals(3L, store().state().current!!.seq)
        assertEquals(3L, store().state().highestSeenSeq)
        // An event that changes nothing needs no write and still reports the state.
        assertEquals(3L, store().apply(OtaEvent.Tombstone(2))!!.highestSeenSeq)
    }

    @Test
    fun aBundleThatNeverReportsHealthyIsGivenUpAfterTwoStarts() {
        val installed = unpack(3)
        store().apply(installed)

        assertEquals(3L, store().start()!!.seq)
        assertEquals(3L, store().start()!!.seq)
        assertNull(store().start())
        assertNull(store().state().current)
        assertEquals(3L, store().state().highestSeenSeq)
        assertEquals(listOf("state.json"), entries())

        // The same sequence number is never taken again.
        store().apply(unpack(3))
        assertNull(store().state().current)
        assertNull(store().start())
    }

    @Test
    fun aBundleThatDoesNotMatchItsHashIsNotLoaded() {
        val installed = unpack(3)
        store().apply(installed)
        File(storeDirectory(), "${installed.directory}/bundle.hbc").writeText("tampered")

        assertNull(store().start())
        assertNull(store().state().current)
        assertEquals(listOf("state.json"), entries())
    }

    @Test
    fun aMissingBundleFileIsNotLoaded() {
        val installed = unpack(3)
        store().apply(installed)
        File(storeDirectory(), installed.directory).deleteRecursively()

        assertNull(store().start())
        assertNull(store().state().current)
    }

    @Test
    fun aNewBuildForgetsTheOldBuildsBundles() {
        store().apply(OtaEvent.Canary(true))
        store().apply(unpack(3))
        assertEquals(3L, store().start()!!.seq)

        val upgraded = store("1.2.0+24")
        assertNull(upgraded.start())
        assertEquals(OtaState.fresh("1.2.0+24", canary = true), upgraded.state())
        assertEquals(listOf("state.json"), entries())
    }

    @Test
    fun startKeepsOnlyTheBundleItLoads() {
        store().apply(unpack(3))
        assertEquals(3L, store().start()!!.seq)
        store().apply(OtaEvent.Healthy(3))

        // A newer bundle arrives while 3 is running: both stay on disk until the next start.
        store().apply(unpack(5))
        File(storeDirectory(), ".incoming-left").mkdirs()
        assertTrue(entries().containsAll(listOf("3-0000000000000003", "5-0000000000000005")))

        assertEquals(5L, store().start()!!.seq)
        assertEquals(listOf("5-0000000000000005", "state.json"), entries())
    }

    @Test
    fun aTombstoneGoesBackToTheBuiltInBundleAtTheNextStart() {
        store().apply(unpack(3))
        assertEquals(3L, store().start()!!.seq)
        store().apply(OtaEvent.Healthy(3))

        store().apply(OtaEvent.Tombstone(4))
        assertNull(store().start())
        assertEquals(4L, store().state().highestSeenSeq)
        assertEquals(listOf("state.json"), entries())
    }

    @Test
    fun aCorruptStateFileLoadsTheBuiltInBundle() {
        store().apply(unpack(3))
        File(storeDirectory(), "state.json").writeText("{ not json")

        assertNull(store().start())
        assertEquals(OtaState.fresh(build), store().state())
    }

    @Test
    fun aTrialThatCannotBeRecordedIsNotStarted() {
        val installed = unpack(3)
        store().apply(installed)
        // The state file's temporary name is taken by a folder, so the write fails.
        File(storeDirectory(), "state.json.tmp").mkdirs()

        assertNull(store().start())
        assertEquals(OtaBundleStatus.PENDING, store().state().current!!.status)
    }
}
