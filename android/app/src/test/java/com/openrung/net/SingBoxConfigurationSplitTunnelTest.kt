package com.openrung.net

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Split-tunnel emission expectations, asserted against the frozen bound outputs under
 * testdata/singbox-binding (see [SingBoxBindingFixtures]). The scenario inputs these goldens are
 * built from are pinned by [SingBoxConfigurationBindingInputTest].
 */
class SingBoxConfigurationSplitTunnelTest {
    @Test
    fun `lan-only bypass adds exactly one route rule and nothing else`() {
        val baseline = SingBoxBindingFixtures.golden("android-tun")
        val config = SingBoxBindingFixtures.golden("android-split-lan")

        val routeRules = config.routeRules()
        assertEquals(baseline.routeRules().size + 1, routeRules.size)
        val lanRule = routeRules[3].jsonObject
        assertEquals(true, lanRule["ip_is_private"]!!.jsonPrimitive.content.toBoolean())
        assertEquals("direct", lanRule["outbound"]!!.jsonPrimitive.content)
        assertFalse(routeRules.any { "sniff" == it.jsonObject["action"]?.jsonPrimitive?.content })

        // Only the always-on probe/global failover chains; no country rules without countries.
        assertEquals(baseline["dns"], config["dns"])
        assertFalse(config["route"]!!.jsonObject.containsKey("rule_set"))
        assertFalse(config.tunInbound().containsKey("exclude_package"))
    }

    @Test
    fun `single country bypass wires dns and route rule sets`() {
        val config = SingBoxBindingFixtures.golden("android-split-ir")

        val routeRules = config.routeRules()
        assertEquals("hijack-dns", routeRules[0].jsonObject["action"]!!.jsonPrimitive.content)
        assertEquals("53", routeRules[1].jsonObject["port"]!!.jsonPrimitive.content)
        // Addresses in the fake-IP ranges are refused right after the DNS hijack rules.
        val fakeRangeReject = routeRules[2].jsonObject
        assertEquals("reject", fakeRangeReject["action"]!!.jsonPrimitive.content)
        assertEquals(
            listOf("198.18.0.0/15", "fc00::/18"),
            fakeRangeReject["ip_cidr"]!!.jsonArray.map { it.jsonPrimitive.content },
        )
        assertEquals("sniff", routeRules[3].jsonObject["action"]!!.jsonPrimitive.content)
        // The probe pin must sit between sniff and every bypass rule.
        val probeRule = routeRules[4].jsonObject
        assertEquals(
            ProbeTargets.RULE_DOMAIN_SUFFIXES,
            probeRule["domain_suffix"]!!.jsonArray.map { it.jsonPrimitive.content },
        )
        assertEquals("proxy", probeRule["outbound"]!!.jsonPrimitive.content)
        assertEquals("tcp", probeRule["network"]!!.jsonPrimitive.content)
        val countryRule = routeRules[5].jsonObject
        assertEquals(
            listOf("geosite-ir", "geoip-ir"),
            countryRule["rule_set"]!!.jsonArray.map { it.jsonPrimitive.content },
        )
        assertEquals("direct", countryRule["outbound"]!!.jsonPrimitive.content)
        assertEquals(7, routeRules.size)
        val reject = routeRules.last().jsonObject
        assertEquals("reject", reject["action"]!!.jsonPrimitive.content)
        assertEquals("udp", reject["network"]!!.jsonPrimitive.content)
        assertEquals("443", reject["port"]!!.jsonPrimitive.content)
        assertEquals("true", reject["no_drop"]!!.jsonPrimitive.content)

        val dns = config["dns"]!!.jsonObject
        // Iran has no encrypted public resolver we can currently stand behind, so it contributes
        // no dns server and no dns rules at all — its ROUTE bypass above is untouched, and its
        // lookups just reach the proxied global chain. A dead primary would be strictly worse:
        // every bypassed lookup would burn the full evaluate timeout on a doomed TLS handshake.
        assertEquals(SingBoxBindingFixtures.golden("android-tun")["dns"], config["dns"])
        assertTrue(
            dns["servers"]!!.jsonArray.none {
                it.jsonObject["tag"]!!.jsonPrimitive.content.startsWith("dns-direct-")
            },
        )

        val ruleSets = config["route"]!!.jsonObject["rule_set"]!!.jsonArray.map { it.jsonObject }
        assertEquals(listOf("geosite-ir", "geoip-ir"), ruleSets.map { it["tag"]!!.jsonPrimitive.content })
        ruleSets.forEach { ruleSet ->
            assertEquals("local", ruleSet["type"]!!.jsonPrimitive.content)
            assertEquals("binary", ruleSet["format"]!!.jsonPrimitive.content)
            val tag = ruleSet["tag"]!!.jsonPrimitive.content
            assertEquals("/data/user/0/rulesets/$tag.srs", ruleSet["path"]!!.jsonPrimitive.content)
        }
    }

    private fun JsonObject.routeRules(): JsonArray =
        this["route"]!!.jsonObject["rules"]!!.jsonArray

    private fun JsonObject.tunInbound(): JsonObject =
        this["inbounds"]!!.jsonArray[0].jsonObject
}
