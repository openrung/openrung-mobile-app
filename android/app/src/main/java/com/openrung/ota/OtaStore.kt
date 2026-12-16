package com.openrung.ota

import android.content.Context
import com.openrung.BuildConfig
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest

/**
 * The over-the-air bundle store of one native build: a folder of unpacked bundles and the state
 * file that says which one, if any, the app loads. Everything fails toward the bundle inside the
 * app.
 */
class OtaStore(
    val directory: File,
    private val build: String,
) {
    data class Load(val seq: Long, val bundle: File)

    private val lock = Any()
    private val stateFile = File(directory, STATE_FILE)

    /**
     * Decides which bundle this process loads and records the decision before returning, so a
     * bundle that crashes at start is counted. Call once per process.
     */
    fun start(): Load? = synchronized(lock) {
        try {
            val previous = read()
            val (planned, bundle) = OtaStateMachine.start(previous, build)
            var state = planned
            var load: Load? = null
            if (bundle != null) {
                val file = File(File(directory, bundle.directory), BUNDLE_FILE)
                if (sha256(file) == bundle.bundleSha256) {
                    load = Load(bundle.seq, file)
                } else {
                    state = OtaStateMachine.apply(state, OtaEvent.Rejected(bundle.seq))
                }
            }
            if (state != (previous ?: OtaState.fresh(build)) && !write(state)) {
                // A trial that cannot be counted is not started.
                return@synchronized null
            }
            removeAllBut(load?.bundle?.parentFile?.name)
            load
        } catch (_: Exception) {
            null
        }
    }

    fun state(): OtaState = synchronized(lock) { current() }

    /**
     * Applies one event and stores the result. Returns the state now in force, or null when the
     * change could not be stored: the event then did not happen.
     */
    fun apply(event: OtaEvent): OtaState? = synchronized(lock) {
        val state = current()
        val next = OtaStateMachine.apply(state, event)
        if (next != state && !write(next)) null else next
    }

    private fun current(): OtaState =
        read()?.takeIf { it.build == build } ?: OtaState.fresh(build)

    private fun read(): OtaState? = try {
        OtaState.decode(stateFile.takeIf { it.isFile }?.readText())
    } catch (_: Exception) {
        null
    }

    private fun write(state: OtaState): Boolean = try {
        directory.mkdirs()
        val temporary = File(directory, "$STATE_FILE.tmp")
        FileOutputStream(temporary).use { output ->
            output.write(state.encode().toByteArray())
            output.fd.sync()
        }
        temporary.renameTo(stateFile)
    } catch (_: Exception) {
        false
    }

    private fun removeAllBut(keep: String?) {
        directory.listFiles()?.forEach { entry ->
            if (entry.name != STATE_FILE && entry.name != keep) {
                entry.deleteRecursively()
            }
        }
    }

    companion object {
        const val BUNDLE_FILE = "bundle.hbc"
        private const val STATE_FILE = "state.json"

        fun sha256(file: File): String? = try {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().use { input ->
                val buffer = ByteArray(1 shl 16)
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    digest.update(buffer, 0, read)
                }
            }
            digest.digest().joinToString("") { "%02x".format(it) }
        } catch (_: Exception) {
            null
        }
    }
}

/** The process-wide store and the bundle this process loaded. */
object OtaBundles {
    const val BUILD = "${BuildConfig.VERSION_NAME}+${BuildConfig.VERSION_CODE}"

    private var store: OtaStore? = null
    private var decided = false

    /** The over-the-air bundle running in this process, or null for the one inside the app. */
    @Volatile
    var running: OtaStore.Load? = null
        private set

    @Synchronized
    fun store(context: Context): OtaStore =
        store ?: OtaStore(File(context.filesDir, "ota"), BUILD).also { store = it }

    /**
     * The file React Native loads at start, or null for the bundle inside the app. Decided once
     * per process. Debug builds load from the development server and never start a trial.
     */
    @Synchronized
    fun bundlePathForStart(context: Context): String? {
        if (BuildConfig.DEBUG) return null
        if (!decided) {
            decided = true
            running = store(context).start()
        }
        return running?.bundle?.absolutePath
    }
}
