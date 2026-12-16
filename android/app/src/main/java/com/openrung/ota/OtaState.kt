package com.openrung.ota

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/**
 * What the host remembers about over-the-air UI bundles (docs/OTA_BUNDLES.md). The rules here are
 * pure and are shared with the iOS host through testdata/ota_state_vectors.json.
 */
enum class OtaBundleStatus(val value: String) {
    /** Unpacked, never started. */
    PENDING("pending"),

    /** Started, not yet reported healthy. */
    TRIAL("trial"),

    /** Reported healthy at least once. */
    GOOD("good"),
}

data class OtaBundle(
    val seq: Long,
    /** A folder name inside the store, never a path. */
    val directory: String,
    val bundleSha256: String,
    val status: OtaBundleStatus,
    /** Starts in a row that loaded this bundle and were not followed by a healthy report. */
    val unconfirmedStarts: Int,
    /** Whether the descriptor marked it a preview: it loads only while the preview switch is on. */
    val canary: Boolean,
)

data class OtaState(
    /** "<version>+<build number>" of the native build this state belongs to. */
    val build: String,
    /** The highest descriptor sequence number acted on for this build; never offered again. */
    val highestSeenSeq: Long,
    /** The preview switch: whether this install takes canary bundles. */
    val canary: Boolean,
    val current: OtaBundle?,
) {
    fun encode(): String = buildJsonObject {
        put("schema", SCHEMA)
        put("build", build)
        put("highestSeenSeq", highestSeenSeq)
        put("canary", canary)
        put(
            "current",
            current?.let { bundle ->
                buildJsonObject {
                    put("seq", bundle.seq)
                    put("directory", bundle.directory)
                    put("bundleSha256", bundle.bundleSha256)
                    put("status", bundle.status.value)
                    put("unconfirmedStarts", bundle.unconfirmedStarts)
                    put("canary", bundle.canary)
                }
            } ?: JsonNull,
        )
    }.toString()

    companion object {
        private const val SCHEMA = 1
        private val DIRECTORY = Regex("^([0-9]{1,16})-[0-9a-f]{16}$")
        private val SHA256 = Regex("^[0-9a-f]{64}$")

        fun fresh(build: String, canary: Boolean = false): OtaState =
            OtaState(build = build, highestSeenSeq = 0, canary = canary, current = null)

        /** Null for anything that is not exactly a state this version wrote. */
        fun decode(text: String?): OtaState? {
            if (text == null) return null
            val root = try {
                Json.parseToJsonElement(text) as? JsonObject
            } catch (_: Exception) {
                null
            } ?: return null
            if (root["schema"].long() != SCHEMA.toLong()) return null
            val build = root["build"].string()?.takeIf { it.isNotEmpty() } ?: return null
            val highestSeenSeq = root["highestSeenSeq"].long()?.takeIf { it >= 0 } ?: return null
            val canary = root["canary"].boolean() ?: return null
            val current = when (val value = root["current"]) {
                null -> return null
                is JsonNull -> null
                is JsonObject -> decodeBundle(value, highestSeenSeq) ?: return null
                else -> return null
            }
            return OtaState(build, highestSeenSeq, canary, current)
        }

        private fun decodeBundle(value: JsonObject, highestSeenSeq: Long): OtaBundle? {
            val seq = value["seq"].long()?.takeIf { it in 1..highestSeenSeq } ?: return null
            val directory = value["directory"].string() ?: return null
            val named = DIRECTORY.matchEntire(directory)?.groupValues?.get(1)?.toLongOrNull()
            if (named != seq) return null
            val bundleSha256 = value["bundleSha256"].string()?.takeIf(SHA256::matches) ?: return null
            val status = value["status"].string()
                ?.let { name -> OtaBundleStatus.entries.firstOrNull { it.value == name } }
                ?: return null
            val unconfirmedStarts = value["unconfirmedStarts"].long()
                ?.takeIf { it in 0..Int.MAX_VALUE } ?: return null
            val canary = value["canary"].boolean() ?: return null
            return OtaBundle(seq, directory, bundleSha256, status, unconfirmedStarts.toInt(), canary)
        }

        private fun JsonElement?.boolean(): Boolean? =
            (this as? JsonPrimitive)?.takeIf { !it.isString }?.booleanOrNull

        private fun JsonElement?.long(): Long? =
            (this as? JsonPrimitive)?.takeIf { !it.isString }?.longOrNull

        private fun JsonElement?.string(): String? =
            (this as? JsonPrimitive)?.takeIf { it.isString }?.content
    }
}

sealed interface OtaEvent {
    /** The bundle chosen at start is missing or does not match its recorded hash. */
    data class Rejected(val seq: Long) : OtaEvent

    /** The running bundle reported a healthy start. */
    data class Healthy(val seq: Long) : OtaEvent

    data class Installed(
        val seq: Long,
        val directory: String,
        val bundleSha256: String,
        val canary: Boolean,
    ) : OtaEvent

    data class Tombstone(val seq: Long) : OtaEvent

    /** The signed archive for this sequence number can never unpack. */
    data class Unusable(val seq: Long) : OtaEvent

    data class Canary(val enabled: Boolean) : OtaEvent
}

object OtaStateMachine {
    /** A bundle on trial that started this many times without reporting healthy is given up. */
    const val MAX_UNCONFIRMED_TRIAL_STARTS = 2

    /**
     * A bundle that was healthy before is given more room, because closing the app before it
     * reports is ordinary use. It is still given up: a bundle that can no longer start could not
     * otherwise be replaced, since the bundle itself carries the offers.
     */
    const val MAX_UNCONFIRMED_GOOD_STARTS = 5

    /**
     * The state after one process start for [build], and the bundle that start loads: null means
     * the bundle inside the app. A missing state, or one for another build, starts fresh.
     */
    fun start(state: OtaState?, build: String): Pair<OtaState, OtaBundle?> {
        if (state == null) return OtaState.fresh(build) to null
        if (state.build != build) return OtaState.fresh(build, state.canary) to null
        val current = state.current ?: return state to null
        if (current.canary && !state.canary) return state.copy(current = null) to null
        val limit = when (current.status) {
            OtaBundleStatus.PENDING -> {
                val trial = current.copy(status = OtaBundleStatus.TRIAL, unconfirmedStarts = 1)
                return state.copy(current = trial) to trial
            }
            OtaBundleStatus.TRIAL -> MAX_UNCONFIRMED_TRIAL_STARTS
            OtaBundleStatus.GOOD -> MAX_UNCONFIRMED_GOOD_STARTS
        }
        if (current.unconfirmedStarts >= limit) return state.copy(current = null) to null
        val again = current.copy(unconfirmedStarts = current.unconfirmedStarts + 1)
        return state.copy(current = again) to again
    }

    fun apply(state: OtaState, event: OtaEvent): OtaState = when (event) {
        is OtaEvent.Rejected ->
            if (state.current?.seq == event.seq) state.copy(current = null) else state
        is OtaEvent.Healthy -> {
            val current = state.current
            if (current != null && current.seq == event.seq && current.status != OtaBundleStatus.PENDING) {
                state.copy(current = current.copy(status = OtaBundleStatus.GOOD, unconfirmedStarts = 0))
            } else {
                state
            }
        }
        is OtaEvent.Installed ->
            if (event.seq > state.highestSeenSeq) {
                state.copy(
                    highestSeenSeq = event.seq,
                    current = OtaBundle(
                        seq = event.seq,
                        directory = event.directory,
                        bundleSha256 = event.bundleSha256,
                        status = OtaBundleStatus.PENDING,
                        unconfirmedStarts = 0,
                        canary = event.canary,
                    ),
                )
            } else {
                state
            }
        is OtaEvent.Tombstone ->
            if (event.seq > state.highestSeenSeq) {
                state.copy(highestSeenSeq = event.seq, current = null)
            } else {
                state
            }
        is OtaEvent.Unusable -> state.copy(highestSeenSeq = maxOf(state.highestSeenSeq, event.seq))
        is OtaEvent.Canary -> state.copy(canary = event.enabled)
    }
}
