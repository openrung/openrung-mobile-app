import Foundation
import XCTest

/// The Swift half of testdata/ota_state_vectors.json. The Kotlin host runs the same cases, so the
/// two cannot drift on which bundle a start loads or when one is given up.
final class OtaStateVectorsTests: XCTestCase {
    private var cases: [[String: Any]] = []

    override func setUpWithError() throws {
        let url = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()  // OpenRungTests
            .deletingLastPathComponent()  // ios
            .deletingLastPathComponent()  // repository root
            .appendingPathComponent("testdata/ota_state_vectors.json")
        let root = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        cases = try XCTUnwrap(root["cases"] as? [[String: Any]])
    }

    private func data(_ value: Any?) throws -> Data? {
        guard let value, !(value is NSNull) else { return nil }
        return try JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed])
    }

    private func seq(_ fields: [String: Any]) throws -> Int64 {
        try XCTUnwrap(fields["seq"] as? NSNumber).int64Value
    }

    private func event(_ fields: [String: Any]) throws -> OtaEvent {
        switch try XCTUnwrap(fields["type"] as? String) {
        case "rejected": return .rejected(seq: try seq(fields))
        case "healthy": return .healthy(seq: try seq(fields))
        case "installed":
            return .installed(
                seq: try seq(fields),
                directory: try XCTUnwrap(fields["directory"] as? String),
                bundleSha256: try XCTUnwrap(fields["bundleSha256"] as? String),
                canary: try XCTUnwrap(fields["canary"] as? Bool)
            )
        case "tombstone": return .tombstone(seq: try seq(fields))
        case "unusable": return .unusable(seq: try seq(fields))
        case "canary": return .canary(enabled: try XCTUnwrap(fields["enabled"] as? Bool))
        case let other:
            XCTFail("unknown event type \(other)")
            throw CocoaError(.coderInvalidValue)
        }
    }

    func testEveryCaseMatches() throws {
        XCTAssertGreaterThanOrEqual(cases.count, 30)
        for vector in cases {
            let name = try XCTUnwrap(vector["name"] as? String)
            let eventFields = try XCTUnwrap(vector["event"] as? [String: Any])
            let expect = try XCTUnwrap(vector["expect"] as? [String: Any])
            let expectedState = try XCTUnwrap(
                OtaState.decode(try data(expect["state"])),
                "\(name): the expected state must itself be valid"
            )
            let decoded = OtaState.decode(try data(vector["state"]))

            if eventFields["type"] as? String == "start" {
                let build = try XCTUnwrap(eventFields["build"] as? String)
                let result = OtaStateMachine.start(decoded, build: build)
                XCTAssertEqual(result.state, expectedState, name)
                let expectedLoad = expect["load"] as? [String: Any]
                XCTAssertEqual(result.load?.seq, try expectedLoad.map(seq), name)
                XCTAssertEqual(result.load?.directory, expectedLoad?["directory"] as? String, name)
                XCTAssertEqual(result.load?.bundleSha256, expectedLoad?["bundleSha256"] as? String, name)
            } else {
                let state = try XCTUnwrap(decoded, "\(name): the starting state must be valid")
                XCTAssertEqual(OtaStateMachine.apply(state, try event(eventFields)), expectedState, name)
            }
        }
    }

    func testEncodedStateDecodesToItself() throws {
        for vector in cases {
            let expect = try XCTUnwrap(vector["expect"] as? [String: Any])
            let state = try XCTUnwrap(OtaState.decode(try data(expect["state"])))
            XCTAssertEqual(OtaState.decode(state.encode()), state)
        }
    }
}
