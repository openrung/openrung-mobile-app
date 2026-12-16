package com.openrung.ota

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * The Kotlin half of testdata/ota_state_vectors.json. The Swift host runs the same cases, so the
 * two cannot drift on which bundle a start loads or when one is given up.
 */
class OtaStateVectorsTest {
    private val cases = Json.parseToJsonElement(
        File(
            requireNotNull(System.getProperty("openrung.contractVectors")) {
                "openrung.contractVectors is unset; the Gradle unit-test task should supply it"
            },
        ).parentFile.resolve("ota_state_vectors.json").readText(),
    ).jsonObject.getValue("cases").jsonArray.map { it.jsonObject }

    @Test
    fun everyCaseMatches() {
        assertTrue(cases.size >= 30)
        for (case in cases) {
            val name = case.getValue("name").jsonPrimitive.content
            val stateJson = case.getValue("state").takeIf { it !is JsonNull }?.toString()
            val event = case.getValue("event").jsonObject
            val expect = case.getValue("expect").jsonObject
            val expectedState = OtaState.decode(expect.getValue("state").toString())
            assertNotNull("$name: the expected state must itself be valid", expectedState)

            val decoded = OtaState.decode(stateJson)
            if (event.getValue("type").jsonPrimitive.content == "start") {
                val (state, load) = OtaStateMachine.start(decoded, event.string("build"))
                assertEquals(name, expectedState, state)
                val expectedLoad = expect.getValue("load").takeIf { it !is JsonNull }?.jsonObject
                assertEquals(name, expectedLoad?.long("seq"), load?.seq)
                assertEquals(name, expectedLoad?.string("directory"), load?.directory)
                assertEquals(name, expectedLoad?.string("bundleSha256"), load?.bundleSha256)
            } else {
                assertNotNull("$name: the starting state must be valid", decoded)
                assertEquals(name, expectedState, OtaStateMachine.apply(decoded!!, event.toEvent()))
            }
        }
    }

    @Test
    fun encodedStateDecodesToItself() {
        for (case in cases) {
            val state = OtaState.decode(case.getValue("expect").jsonObject.getValue("state").toString())!!
            assertEquals(state, OtaState.decode(state.encode()))
        }
    }

    private fun JsonObject.toEvent(): OtaEvent = when (val type = string("type")) {
        "rejected" -> OtaEvent.Rejected(long("seq"))
        "healthy" -> OtaEvent.Healthy(long("seq"))
        "installed" -> OtaEvent.Installed(
            long("seq"),
            string("directory"),
            string("bundleSha256"),
            getValue("canary").jsonPrimitive.boolean,
        )
        "tombstone" -> OtaEvent.Tombstone(long("seq"))
        "unusable" -> OtaEvent.Unusable(long("seq"))
        "canary" -> OtaEvent.Canary(getValue("enabled").jsonPrimitive.boolean)
        else -> error("unknown event type $type")
    }

    private fun JsonObject.string(key: String): String = getValue(key).jsonPrimitive.content

    private fun JsonObject.long(key: String): Long = getValue(key).jsonPrimitive.long
}
