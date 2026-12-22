import Foundation

/// Relay names as surfaced in the UI (connect card status row, recents pills, log lines).
public enum RelayDescriptor {
    public static let maxDisplayNameCodePoints = 24
    private static let idFallbackCodePoints = 12

    /// `name` is operator-supplied free text, so strip control/format scalars (a bidi override
    /// could reorder or spoof surrounding UI text), collapse whitespace, and clamp the length.
    /// When nothing printable remains, fall back to the broker-assigned id with its `relay_`
    /// prefix dropped, clamped to 12 code points — the same compact handle the TS relay list
    /// shows, so a label-less relay reads identically before and after connection. Keep in
    /// sync with the Kotlin `RelayDescriptor.displayName()` and the TS `sanitizeRelayName()`
    /// in `src/model/exitNode.ts`.
    public static func displayName(_ name: String?, id: String) -> String {
        let cleaned = sanitizeDisplayName(name ?? "")
        if cleaned.isEmpty == false { return cleaned }
        let bareID = id.hasPrefix("relay_") ? String(id.dropFirst("relay_".count)) : id
        return sanitizeDisplayName(bareID, maxCodePoints: idFallbackCodePoints)
    }

    public static func sanitizeDisplayName(
        _ raw: String,
        maxCodePoints: Int = maxDisplayNameCodePoints
    ) -> String {
        // Scalar-level pipeline: strip control/format, collapse space-separator runs
        // (Zs/Zl/Zp — tab/newline are .control and already stripped), clamp by unicode
        // scalar (= code point) so the cut can never land mid-surrogate. Same rules as
        // the Kotlin and TS sanitizers.
        var collapsed = String.UnicodeScalarView()
        var pendingSpace = false
        for scalar in raw.unicodeScalars {
            switch scalar.properties.generalCategory {
            case .control, .format:
                continue
            case .spaceSeparator, .lineSeparator, .paragraphSeparator:
                pendingSpace = !collapsed.isEmpty
            default:
                if pendingSpace {
                    collapsed.append(" ")
                    pendingSpace = false
                }
                collapsed.append(scalar)
            }
        }
        var clamped = String.UnicodeScalarView(collapsed.prefix(maxCodePoints))
        while clamped.last == " " {
            clamped.removeLast()
        }
        return String(clamped)
    }
}
