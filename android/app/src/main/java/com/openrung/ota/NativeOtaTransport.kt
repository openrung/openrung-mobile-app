package com.openrung.ota

import android.os.Build
import com.openrung.BuildConfig
import io.nekohasekai.libbox.Libbox
import io.nekohasekai.libbox.OpenRungOtaOperation

/** A snapshot of the Go binding's OpenRungOtaResult. */
data class NativeOtaResult(
    val succeeded: Boolean,
    val errorKind: String,
    val action: String,
    val seq: Long,
    val directory: String,
    val bundleSha256: String,
    val canary: Boolean,
) {
    companion object {
        const val ACTION_NONE = "none"
        const val ACTION_INSTALL = "install"
        const val ACTION_TOMBSTONE = "tombstone"
        const val ERROR_ARCHIVE = "archive"
        const val ERROR_UNAVAILABLE = "unavailable"
        const val ERROR_STORAGE = "storage"

        fun failed(errorKind: String): NativeOtaResult =
            NativeOtaResult(false, errorKind, "", 0, "", "", false)
    }
}

/** One single-use, cancelable bundle offer. */
interface NativeOtaOperation {
    fun apply(
        offersJson: String,
        build: String,
        highestSeenSeq: Long,
        canaryEnabled: Boolean,
        storeDir: String,
    ): NativeOtaResult

    fun close()
}

fun interface NativeOtaOperationFactory {
    fun create(): NativeOtaOperation
}

/** The Go binding. An engine library without it reports every offer as unavailable. */
object LibboxOtaOperationFactory : NativeOtaOperationFactory {
    override fun create(): NativeOtaOperation = try {
        LibboxOtaOperation(
            Libbox.newOpenRungOtaOperationForAndroid(
                BuildConfig.VERSION_NAME,
                Build.VERSION.SDK_INT.toString(),
            ),
        )
    } catch (_: LinkageError) {
        UnavailableOtaOperation
    }
}

private class LibboxOtaOperation(private val operation: OpenRungOtaOperation) : NativeOtaOperation {
    override fun apply(
        offersJson: String,
        build: String,
        highestSeenSeq: Long,
        canaryEnabled: Boolean,
        storeDir: String,
    ): NativeOtaResult = try {
        val result = operation.apply(offersJson, build, highestSeenSeq, canaryEnabled, storeDir)
        NativeOtaResult(
            succeeded = result.succeeded(),
            errorKind = result.errorKind(),
            action = result.action(),
            seq = result.seq(),
            directory = result.directory(),
            bundleSha256 = result.bundleSHA256(),
            canary = result.canary(),
        )
    } catch (_: LinkageError) {
        NativeOtaResult.failed(NativeOtaResult.ERROR_UNAVAILABLE)
    }

    override fun close() {
        try {
            operation.close()
        } catch (_: LinkageError) {
        }
    }
}

private object UnavailableOtaOperation : NativeOtaOperation {
    override fun apply(
        offersJson: String,
        build: String,
        highestSeenSeq: Long,
        canaryEnabled: Boolean,
        storeDir: String,
    ): NativeOtaResult = NativeOtaResult.failed(NativeOtaResult.ERROR_UNAVAILABLE)

    override fun close() {}
}
