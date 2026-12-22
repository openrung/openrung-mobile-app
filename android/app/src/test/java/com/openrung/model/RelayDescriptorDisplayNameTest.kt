package com.openrung.model

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * `displayName()` renders operator-supplied relay labels safe for the UI (connect card,
 * recents pills, log lines): control/format characters stripped, whitespace collapsed,
 * length clamped, id fallback when nothing printable remains.
 */
class RelayDescriptorDisplayNameTest {

    @Test
    fun `uses the trimmed label when present`() {
        assertEquals("proud-falcon", displayName(label = "  proud-falcon  "))
    }

    @Test
    fun `falls back to the relay id when the label is blank`() {
        assertEquals("relay-1", displayName(label = ""))
        assertEquals("relay-1", displayName(label = "   "))
    }

    @Test
    fun `fallback drops the relay_ prefix and clamps to 12 code points`() {
        // Same compact handle the TS relay list shows for label-less relays.
        val name = displayName(label = "", id = "relay_03a7324205e22463b4919345337c96fa")
        assertEquals("03a7324205e2", name)
    }

    @Test
    fun `fallback id is sanitized too`() {
        // A hostile directory could put bidi controls in ids; the fallback path
        // must strip them exactly like labels.
        assertEquals("0123456789ab", displayName(label = "", id = "relay_\u202E0123456789abcdef"))
    }

    @Test
    fun `strips control characters`() {
        assertEquals("proudfalcon", displayName(label = "proud\u0007fal\u001Bcon"))
    }

    @Test
    fun `strips bidi override and other format characters`() {
        // U+202E RIGHT-TO-LEFT OVERRIDE could reorder surrounding UI text.
        assertEquals("npj.yaler", displayName(label = "\u202Enpj.yaler"))
        // Zero-width space / joiner vanish rather than smuggling hidden boundaries.
        assertEquals("proudfalcon", displayName(label = "proud\u200B\u200Dfalcon"))
    }

    @Test
    fun `strips astral-plane format characters`() {
        // Plane-14 TAG characters (here U+E0061 TAG LATIN SMALL LETTER A) encode hidden
        // text; as surrogate pairs they must not survive a char-level filter.
        assertEquals("proudfalcon", displayName(label = "proud\uDB40\uDC61falcon"))
    }

    @Test
    fun `collapses interior whitespace runs`() {
        assertEquals("proud falcon", displayName(label = "proud \t\n  falcon"))
    }

    @Test
    fun `collapses unicode space separators like NBSP and ideographic space`() {
        // U+00A0 NBSP and U+3000 IDEOGRAPHIC SPACE are Zs — Java's ASCII \s misses them,
        // which used to diverge from the Swift sanitizer.
        assertEquals("proud falcon", displayName(label = "proud\u00A0\u00A0falcon"))
        assertEquals("proud falcon", displayName(label = "proud\u3000falcon"))
    }

    @Test
    fun `clamps to 24 code points`() {
        assertEquals("x".repeat(24), displayName(label = "x".repeat(80)))
    }

    @Test
    fun `clamps by code points not UTF-16 units`() {
        // 30 rockets = 60 UTF-16 units; a code-point clamp keeps 24 rockets where a
        // UTF-16 clamp would keep 12 (and could split a pair). Matches Swift/TS.
        val rocket = "\uD83D\uDE80"
        assertEquals(rocket.repeat(24), displayName(label = rocket.repeat(30)))
    }

    @Test
    fun `keeps a whole surrogate pair at the clamp boundary`() {
        // 23 ASCII chars then U+1F680: the pair is the 24th code point and survives whole.
        val name = displayName(label = "x".repeat(23) + "\uD83D\uDE80rocket")
        assertEquals("x".repeat(23) + "\uD83D\uDE80", name)
    }

    @Test
    fun `falls back to the id when only unprintable characters remain`() {
        assertEquals("relay-1", displayName(label = "\u202E\u200B\u0007"))
    }

    private fun displayName(label: String, id: String = "relay-1"): String =
        RelayDescriptor.displayName(label, id)
}
