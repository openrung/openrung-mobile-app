import Foundation

/// The sing-box binding fixtures shared by the platform suites and `android/punchbridge`'s Go
/// tests: one `<scenario>.input.json` per platform scenario (the binding input the assembly must
/// produce), and one frozen `<scenario>.golden.json` holding the bound builder's output. The Go
/// suite is the only writer of the goldens and pins input→config through the shared Go builder; the
/// suites here pin platform state→input and hold the goldens to this platform's own constants
/// (resolvers, probe domains) — without this pod-free test bundle loading the engine.
enum SingBoxBindingFixtures {
    /// Resolved from this file's own path, like the contract-vector suites, so the fixtures stay
    /// plain checked-in files and the Xcode target needs no resource wiring.
    private static let directory = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent()  // OpenRungTests
        .deletingLastPathComponent()  // ios
        .deletingLastPathComponent()  // repository root
        .appendingPathComponent("testdata/singbox-binding", isDirectory: true)

    static func input(_ scenario: String) throws -> [String: Any] {
        try object(file: "\(scenario).input.json")
    }

    static func golden(_ scenario: String) throws -> [String: Any] {
        try object(file: "\(scenario).golden.json")
    }

    /// Scenario names for this platform, derived from the checked-in input files.
    static func scenarios(platform: String) throws -> [String] {
        try FileManager.default.contentsOfDirectory(atPath: directory.path)
            .filter { $0.hasPrefix("\(platform)-") && $0.hasSuffix(".input.json") }
            .map { String($0.dropLast(".input.json".count)) }
            .sorted()
    }

    private static func object(file: String) throws -> [String: Any] {
        let data = try Data(contentsOf: directory.appendingPathComponent(file))
        guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw NSError(
                domain: "SingBoxBindingFixtures",
                code: 1,
                userInfo: [NSLocalizedDescriptionKey: "\(file) is not a JSON object"]
            )
        }
        return object
    }
}
