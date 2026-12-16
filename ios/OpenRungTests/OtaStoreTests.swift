import Foundation
import XCTest

final class OtaStoreTests: XCTestCase {
    private let build = "1.1.0+23"
    private var root: URL!

    override func setUpWithError() throws {
        root = FileManager.default.temporaryDirectory
            .appendingPathComponent("ota-store-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try? FileManager.default.removeItem(at: root)
    }

    private var storeDirectory: URL { root.appendingPathComponent("ota", isDirectory: true) }

    private func store(build: String? = nil) -> OtaStore {
        OtaStore(directory: storeDirectory, build: build ?? self.build)
    }

    /// Unpacks a fake bundle the way the Go binding leaves one and returns the install event.
    private func unpack(_ seq: Int64, bytecode: String? = nil, canary: Bool = false) throws -> OtaEvent {
        let name = "\(seq)-" + String(format: "%016llx", seq)
        let folder = storeDirectory.appendingPathComponent(name, isDirectory: true)
        try FileManager.default.createDirectory(
            at: folder.appendingPathComponent("assets", isDirectory: true),
            withIntermediateDirectories: true
        )
        let bundle = folder.appendingPathComponent(OtaStore.bundleFile)
        try Data((bytecode ?? "bytecode \(seq)").utf8).write(to: bundle)
        return .installed(
            seq: seq,
            directory: name,
            bundleSha256: try XCTUnwrap(OtaStore.sha256(of: bundle)),
            canary: canary
        )
    }

    private func entries() -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: storeDirectory.path)) ?? []).sorted()
    }

    func testAFreshInstallLoadsTheBuiltInBundleAndWritesNothing() {
        XCTAssertNil(store().start())
        XCTAssertFalse(FileManager.default.fileExists(atPath: storeDirectory.path))
        XCTAssertEqual(store().state(), .fresh(build: build))
    }

    func testAnInstalledBundleStartsOnTrialAndStaysAfterAHealthyReport() throws {
        store().apply(try unpack(3))

        let first = try XCTUnwrap(store().start())
        XCTAssertEqual(first.seq, 3)
        XCTAssertEqual(
            first.bundle.standardizedFileURL.path,
            storeDirectory.appendingPathComponent("3-0000000000000003/bundle.hbc").standardizedFileURL.path
        )
        XCTAssertEqual(store().state().current?.status, .trial)

        store().apply(.healthy(seq: 3))
        XCTAssertEqual(store().state().current?.status, .good)
        // Every start is followed by a healthy report, so the bundle stays for good.
        for _ in 0..<12 {
            XCTAssertEqual(store().start()?.seq, 3)
            store().apply(.healthy(seq: 3))
        }
        XCTAssertEqual(store().state().current?.unconfirmedStarts, 0)
    }

    func testAHealthyBundleThatStopsReportingIsGivenUpAfterFiveStarts() throws {
        store().apply(try unpack(3))
        XCTAssertEqual(store().start()?.seq, 3)
        store().apply(.healthy(seq: 3))

        for _ in 0..<5 { XCTAssertEqual(store().start()?.seq, 3) }
        XCTAssertNil(store().start())
        XCTAssertNil(store().state().current)
        XCTAssertEqual(entries(), ["state.json"])
    }

    func testAHealthyReportBetweenUnconfirmedStartsKeepsTheBundle() throws {
        store().apply(try unpack(3))
        XCTAssertEqual(store().start()?.seq, 3)
        store().apply(.healthy(seq: 3))

        for _ in 0..<4 { XCTAssertEqual(store().start()?.seq, 3) }
        store().apply(.healthy(seq: 3))
        for _ in 0..<5 { XCTAssertEqual(store().start()?.seq, 3) }
        XCTAssertNil(store().start())
    }

    func testTurningThePreviewSwitchOffDropsAPreviewBundleAtTheNextStart() throws {
        store().apply(.canary(enabled: true))
        store().apply(try unpack(3, canary: true))
        XCTAssertEqual(store().start()?.seq, 3)
        store().apply(.healthy(seq: 3))

        store().apply(.canary(enabled: false))
        XCTAssertNil(store().start())
        XCTAssertNil(store().state().current)
        XCTAssertEqual(entries(), ["state.json"])

        // A pending preview bundle is dropped the same way, before it ever starts.
        store().apply(.canary(enabled: true))
        store().apply(try unpack(5, canary: true))
        store().apply(.canary(enabled: false))
        XCTAssertNil(store().start())
    }

    func testAChangeThatCannotBeStoredIsReportedAndDoesNotHappen() throws {
        store().apply(try unpack(3))
        XCTAssertEqual(store().start()?.seq, 3)
        try blockStateFile()

        XCTAssertNil(store().apply(.tombstone(seq: 4)))
    }

    /// Puts a folder that is not empty where the state file goes, so no write can replace it.
    private func blockStateFile() throws {
        let state = storeDirectory.appendingPathComponent("state.json")
        try? FileManager.default.removeItem(at: state)
        try FileManager.default.createDirectory(
            at: state.appendingPathComponent("blocker", isDirectory: true),
            withIntermediateDirectories: true
        )
    }

    func testABundleThatNeverReportsHealthyIsGivenUpAfterTwoStarts() throws {
        store().apply(try unpack(3))

        XCTAssertEqual(store().start()?.seq, 3)
        XCTAssertEqual(store().start()?.seq, 3)
        XCTAssertNil(store().start())
        XCTAssertNil(store().state().current)
        XCTAssertEqual(store().state().highestSeenSeq, 3)
        XCTAssertEqual(entries(), ["state.json"])

        // The same sequence number is never taken again.
        store().apply(try unpack(3))
        XCTAssertNil(store().state().current)
        XCTAssertNil(store().start())
    }

    func testABundleThatDoesNotMatchItsHashIsNotLoaded() throws {
        store().apply(try unpack(3))
        try Data("tampered".utf8).write(
            to: storeDirectory.appendingPathComponent("3-0000000000000003/bundle.hbc")
        )

        XCTAssertNil(store().start())
        XCTAssertNil(store().state().current)
        XCTAssertEqual(entries(), ["state.json"])
    }

    func testAMissingBundleFileIsNotLoaded() throws {
        store().apply(try unpack(3))
        try FileManager.default.removeItem(at: storeDirectory.appendingPathComponent("3-0000000000000003"))

        XCTAssertNil(store().start())
        XCTAssertNil(store().state().current)
    }

    func testANewBuildForgetsTheOldBuildsBundles() throws {
        store().apply(.canary(enabled: true))
        store().apply(try unpack(3))
        XCTAssertEqual(store().start()?.seq, 3)

        let upgraded = store(build: "1.2.0+24")
        XCTAssertNil(upgraded.start())
        XCTAssertEqual(upgraded.state(), .fresh(build: "1.2.0+24", canary: true))
        XCTAssertEqual(entries(), ["state.json"])
    }

    func testStartKeepsOnlyTheBundleItLoads() throws {
        store().apply(try unpack(3))
        XCTAssertEqual(store().start()?.seq, 3)
        store().apply(.healthy(seq: 3))

        // A newer bundle arrives while 3 is running: both stay on disk until the next start.
        store().apply(try unpack(5))
        try FileManager.default.createDirectory(
            at: storeDirectory.appendingPathComponent(".incoming-left", isDirectory: true),
            withIntermediateDirectories: true
        )
        XCTAssertTrue(entries().contains("3-0000000000000003"))
        XCTAssertTrue(entries().contains("5-0000000000000005"))

        XCTAssertEqual(store().start()?.seq, 5)
        XCTAssertEqual(entries(), ["5-0000000000000005", "state.json"])
    }

    func testATombstoneGoesBackToTheBuiltInBundleAtTheNextStart() throws {
        store().apply(try unpack(3))
        XCTAssertEqual(store().start()?.seq, 3)
        store().apply(.healthy(seq: 3))

        store().apply(.tombstone(seq: 4))
        XCTAssertNil(store().start())
        XCTAssertEqual(store().state().highestSeenSeq, 4)
        XCTAssertEqual(entries(), ["state.json"])
    }

    func testACorruptStateFileLoadsTheBuiltInBundle() throws {
        store().apply(try unpack(3))
        try Data("{ not json".utf8).write(to: storeDirectory.appendingPathComponent("state.json"))

        XCTAssertNil(store().start())
        XCTAssertEqual(store().state(), .fresh(build: build))
    }

    func testATrialThatCannotBeRecordedIsNotStarted() throws {
        store().apply(try unpack(3))
        // The state file's place is taken by a folder that is not empty, so the write fails.
        let state = storeDirectory.appendingPathComponent("state.json")
        let saved = try Data(contentsOf: state)
        try FileManager.default.removeItem(at: state)
        try FileManager.default.createDirectory(
            at: state.appendingPathComponent("blocker", isDirectory: true),
            withIntermediateDirectories: true
        )

        XCTAssertNil(store().start())

        try FileManager.default.removeItem(at: state)
        try saved.write(to: state)
        XCTAssertEqual(store().state().current?.status, .pending)
    }
}
