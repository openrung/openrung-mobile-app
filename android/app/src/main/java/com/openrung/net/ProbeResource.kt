package com.openrung.net

import kotlinx.coroutines.*
import java.util.concurrent.atomic.AtomicBoolean

/** Close a blocking socket on cancellation, and join its worker before returning to Go. */
internal suspend fun <T, R> withProbeResource(open: () -> T, close: (T) -> Unit, exchange: (T) -> R): R = coroutineScope {
    val resource = open()
    // Set before the close, so an exchange woken by it always sees the flag.
    val closed = AtomicBoolean(false)
    val closer = launch(Dispatchers.IO, start = CoroutineStart.UNDISPATCHED) {
        try { awaitCancellation() } finally { closed.set(true); close(resource) }
    }
    try {
        withContext(Dispatchers.IO) {
            try { exchange(resource) } catch (error: Exception) {
                // Socket.close wakes blocking I/O with SocketException. Preserve
                // cancellation so it cannot be reported as a remote path failure.
                // The closer only runs during the exchange on cancellation, and
                // can wake it before this job is marked cancelled.
                currentCoroutineContext().ensureActive()
                if (closed.get()) throw CancellationException("probe cancelled").apply { initCause(error) }
                throw error
            }
        }
    } finally {
        withContext(NonCancellable) { closer.cancelAndJoin() }
    }
}
