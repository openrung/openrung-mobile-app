package com.openrung.net

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import java.io.File

/**
 * The sing-box binding fixtures shared by the platform suites and `android/punchbridge`'s Go
 * tests: one `<scenario>.input.json` per platform scenario (the binding input the assembly must
 * produce), and one frozen `<scenario>.golden.json` holding the bound builder's output.
 * The Go suite is the only writer of the goldens and pins input→config through the shared Go builder;
 * the suites here pin platform state→input and hold the goldens to this platform's own constants
 * (resolvers, probe domains) — without the JVM loading the gomobile engine.
 */
object SingBoxBindingFixtures {
    private val directory: File = File(
        requireNotNull(System.getProperty("openrung.contractVectors")) {
            "openrung.contractVectors is unset; the Gradle unit-test task should supply it"
        },
    ).parentFile.resolve("singbox-binding")

    fun input(scenario: String): JsonObject = parse("$scenario.input.json")

    fun golden(scenario: String): JsonObject = parse("$scenario.golden.json")

    /** Scenario names for this platform, derived from the checked-in input files. */
    fun scenarios(platform: String): List<String> =
        requireNotNull(directory.list()) { "missing fixture directory $directory" }
            .filter { it.startsWith("$platform-") && it.endsWith(".input.json") }
            .map { it.removeSuffix(".input.json") }
            .sorted()

    private fun parse(name: String): JsonObject =
        Json.parseToJsonElement(directory.resolve(name).readText()).jsonObject
}
