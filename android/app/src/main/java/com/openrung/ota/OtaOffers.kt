package com.openrung.ota

import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/** What one offer did, as the bridge reports it. */
data class OtaOfferOutcome(
    /** "none", "install", "tombstone", or "" when the offer failed. */
    val action: String,
    val seq: Long,
    /** "" when the offer succeeded. */
    val errorKind: String,
)

/**
 * Runs bundle offers one at a time and records what each did. The Go binding verifies, downloads
 * and unpacks; this class only turns its result into a state event.
 */
class OtaOffers(
    private val store: OtaStore,
    private val build: String,
    private val operations: NativeOtaOperationFactory,
    private val executor: ExecutorService = Executors.newSingleThreadExecutor(),
) {
    private val lock = Any()
    private var active: NativeOtaOperation? = null
    private var closed = false

    fun offer(offersJson: String, onDone: (OtaOfferOutcome) -> Unit) {
        try {
            executor.execute { onDone(run(offersJson)) }
        } catch (_: Exception) {
            onDone(OtaOfferOutcome("", 0, "cancelled"))
        }
    }

    internal fun run(offersJson: String): OtaOfferOutcome {
        val operation = synchronized(lock) {
            if (closed) return OtaOfferOutcome("", 0, "cancelled")
            operations.create().also { active = it }
        }
        try {
            val state = store.state()
            val result = operation.apply(
                offersJson,
                build,
                state.highestSeenSeq,
                state.canary,
                store.directory.absolutePath,
            )
            val event = when {
                result.succeeded && result.action == NativeOtaResult.ACTION_INSTALL ->
                    OtaEvent.Installed(
                        seq = result.seq,
                        directory = File(result.directory).name,
                        bundleSha256 = result.bundleSha256,
                        canary = result.canary,
                    )
                result.succeeded && result.action == NativeOtaResult.ACTION_TOMBSTONE ->
                    OtaEvent.Tombstone(result.seq)
                !result.succeeded && result.errorKind == NativeOtaResult.ERROR_ARCHIVE && result.seq > 0 ->
                    OtaEvent.Unusable(result.seq)
                else -> null
            }
            // An install or a withdrawal that was not recorded did not happen: the next offer
            // meets the same sequence number and does it again.
            if (event != null && store.apply(event) == null && result.succeeded) {
                return OtaOfferOutcome("", result.seq, NativeOtaResult.ERROR_STORAGE)
            }
            return OtaOfferOutcome(
                action = if (result.succeeded) result.action else "",
                seq = result.seq,
                errorKind = if (result.succeeded) "" else result.errorKind.ifEmpty { "unknown" },
            )
        } catch (_: Exception) {
            return OtaOfferOutcome("", 0, "unknown")
        } finally {
            synchronized(lock) { active = null }
            operation.close()
        }
    }

    /** Cancels the offer in flight and refuses new ones. */
    fun close() {
        val operation = synchronized(lock) {
            closed = true
            active
        }
        operation?.close()
        executor.shutdown()
    }
}
