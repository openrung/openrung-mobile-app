import XCTest

/// Swift counterpart of RelayDescriptorDisplayNameTest.kt and relayDisplayName.test.ts.
final class RelayDescriptorDisplayNameTests: XCTestCase {
    func testTrimsLabelsAndCollapsesWhitespace() {
        XCTAssertEqual(displayName(label: "  proud-falcon  "), "proud-falcon")
        for label in ["proud \t\n  falcon", "proud\u{A0}\u{A0}falcon",
                      "proud\u{3000}falcon", "proud\u{2028}\u{2029}falcon"] {
            XCTAssertEqual(displayName(label: label), "proud falcon")
        }
    }

    func testStripsControlBidiAndAstralFormatCharacters() {
        XCTAssertEqual(displayName(label: "\u{202E}npj.yaler"), "npj.yaler")
        for label in ["proud\u{7}fal\u{1B}con", "proud\u{200B}\u{200D}falcon", "proud\u{E0061}falcon"] {
            XCTAssertEqual(displayName(label: label), "proudfalcon")
        }
    }

    func testClampsAt24CodePointsWithoutSplittingAstralCharacters() {
        XCTAssertEqual(displayName(label: String(repeating: "x", count: 80)),
            String(repeating: "x", count: 24))
        XCTAssertEqual(displayName(label: String(repeating: "🚀", count: 30)),
            String(repeating: "🚀", count: 24))
        XCTAssertEqual(displayName(label: String(repeating: "x", count: 23) + "🚀rocket"),
            String(repeating: "x", count: 23) + "🚀")
    }

    func testAbsentBlankOrUnprintableLabelsUseCompactID() {
        for label: String? in [nil, "", "   ", "\u{202E}\u{200B}\u{7}"] {
            XCTAssertEqual(displayName(id: "relay_03a7324205e22463b4919345337c96fa", label: label),
                "03a7324205e2")
        }
        XCTAssertEqual(displayName(id: "relay-1"), "relay-1")
    }

    func testFallbackIDIsSanitizedAndClampedByCodePoint() {
        XCTAssertEqual(displayName(id: "relay_\u{202E}0123456789abcdef"), "0123456789ab")
        XCTAssertEqual(displayName(id: "relay_" + String(repeating: "🚀", count: 20)),
            String(repeating: "🚀", count: 12))
    }

    private func displayName(id: String = "relay-1", label: String? = nil) -> String {
        RelayDescriptor.displayName(label, id: id)
    }
}
