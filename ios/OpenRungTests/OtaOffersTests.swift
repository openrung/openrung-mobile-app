import Foundation
import XCTest

final class OtaOffersTests: XCTestCase {
    private let build = "1.1.0+23"
    private let sha = String(repeating: "ab", count: 32)
    private var root: URL!

    override func setUpWithError() throws {
        root = FileManager.default.temporaryDirectory
            .appendingPathComponent("ota-offers-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try? FileManager.default.removeItem(at: root)
    }

    private final class FakeOperation: NativeOtaOperation {
        struct Arguments: Equatable {
            var offersJSON: String
            var build: String
            var highestSeenSeq: Int64
            var canaryEnabled: Bool
            var storeDir: String
        }

        private let result: NativeOtaResult
        var arguments: Arguments?
        var closed = 0

        init(_ result: NativeOtaResult) {
            self.result = result
        }

        func apply(
            offersJSON: String,
            build: String,
            highestSeenSeq: Int64,
            canaryEnabled: Bool,
            storeDir: String
        ) -> NativeOtaResult {
            arguments = Arguments(
                offersJSON: offersJSON,
                build: build,
                highestSeenSeq: highestSeenSeq,
                canaryEnabled: canaryEnabled,
                storeDir: storeDir
            )
            return result
        }

        func close() {
            closed += 1
        }
    }

    private var storeDirectory: URL { root.appendingPathComponent("ota", isDirectory: true) }

    private func store() -> OtaStore {
        OtaStore(directory: storeDirectory, build: build)
    }

    private func offers(_ operation: FakeOperation?) -> OtaOffers {
        OtaOffers(store: store(), build: build) { operation }
    }

    private func result(
        _ succeeded: Bool,
        error: String = "",
        action: String = "",
        seq: Int64 = 0,
        directory: String = "",
        bundleSha256: String = "",
        canary: Bool = false
    ) -> NativeOtaResult {
        NativeOtaResult(
            succeeded: succeeded,
            errorKind: error,
            action: action,
            seq: seq,
            directory: directory,
            bundleSha256: bundleSha256,
            canary: canary
        )
    }

    func testAnInstallBecomesThePendingBundle() {
        store().apply(.canary(enabled: true))
        store().apply(.unusable(seq: 2))
        let directory = storeDirectory.appendingPathComponent("3-abababababababab").path
        let operation = FakeOperation(
            result(true, action: NativeOtaResult.actionInstall, seq: 3, directory: directory, bundleSha256: sha, canary: true)
        )

        let outcome = offers(operation).run("[]")

        XCTAssertEqual(outcome, OtaOfferOutcome(action: "install", seq: 3, errorKind: ""))
        XCTAssertEqual(
            operation.arguments,
            .init(offersJSON: "[]", build: build, highestSeenSeq: 2, canaryEnabled: true, storeDir: storeDirectory.path)
        )
        XCTAssertEqual(operation.closed, 1)
        let current = store().state().current
        XCTAssertEqual(current?.directory, "3-abababababababab")
        XCTAssertEqual(current?.bundleSha256, sha)
        XCTAssertEqual(current?.status, .pending)
        XCTAssertEqual(current?.canary, true)
        XCTAssertEqual(store().state().highestSeenSeq, 3)
    }

    func testATombstoneDropsTheBundle() {
        store().apply(.installed(seq: 3, directory: "3-abababababababab", bundleSha256: sha, canary: false))
        let outcome = offers(FakeOperation(result(true, action: NativeOtaResult.actionTombstone, seq: 4))).run("[]")

        XCTAssertEqual(outcome, OtaOfferOutcome(action: "tombstone", seq: 4, errorKind: ""))
        XCTAssertNil(store().state().current)
        XCTAssertEqual(store().state().highestSeenSeq, 4)
    }

    func testNothingForThisInstallChangesNothing() {
        let outcome = offers(FakeOperation(result(true, action: NativeOtaResult.actionNone))).run("[]")

        XCTAssertEqual(outcome, OtaOfferOutcome(action: "none", seq: 0, errorKind: ""))
        XCTAssertEqual(store().state(), .fresh(build: build))
    }

    func testAnArchiveThatCanNeverUnpackIsNotAskedForAgain() {
        let outcome = offers(FakeOperation(result(false, error: "archive", seq: 6))).run("[]")

        XCTAssertEqual(outcome, OtaOfferOutcome(action: "", seq: 6, errorKind: "archive"))
        XCTAssertEqual(store().state().highestSeenSeq, 6)
    }

    func testAFailureThatMayPassIsOfferedAgain() {
        for kind in ["network", "integrity", "storage", "timeout", "verification", "unavailable"] {
            let outcome = offers(FakeOperation(result(false, error: kind, seq: 6))).run("[]")
            XCTAssertEqual(outcome, OtaOfferOutcome(action: "", seq: 6, errorKind: kind))
        }
        XCTAssertEqual(store().state().highestSeenSeq, 0)
    }

    func testAnInstallOrWithdrawalThatCannotBeRecordedIsAStorageFailure() throws {
        // A folder that is not empty sits where the state file goes, so no write can replace it.
        try FileManager.default.createDirectory(
            at: storeDirectory.appendingPathComponent("state.json/blocker", isDirectory: true),
            withIntermediateDirectories: true
        )

        let withdrawn = offers(FakeOperation(result(true, action: NativeOtaResult.actionTombstone, seq: 4))).run("[]")
        XCTAssertEqual(withdrawn, OtaOfferOutcome(action: "", seq: 4, errorKind: "storage"))

        let directory = storeDirectory.appendingPathComponent("5-abababababababab").path
        let installed = offers(FakeOperation(
            result(true, action: NativeOtaResult.actionInstall, seq: 5, directory: directory, bundleSha256: sha)
        )).run("[]")
        XCTAssertEqual(installed, OtaOfferOutcome(action: "", seq: 5, errorKind: "storage"))

        // The archive failure keeps its own kind: it is the binding's answer, not the store's.
        let unusable = offers(FakeOperation(result(false, error: "archive", seq: 6))).run("[]")
        XCTAssertEqual(unusable, OtaOfferOutcome(action: "", seq: 6, errorKind: "archive"))
    }

    func testAnEngineWithoutTheBindingIsUnavailable() {
        XCTAssertEqual(
            offers(nil).run("[]"),
            OtaOfferOutcome(action: "", seq: 0, errorKind: "unavailable")
        )
    }

    func testAClosedRunnerRefusesOffers() {
        let operation = FakeOperation(result(true, action: NativeOtaResult.actionNone))
        let runner = offers(operation)
        runner.close()

        XCTAssertEqual(runner.run("[]"), OtaOfferOutcome(action: "", seq: 0, errorKind: "cancelled"))
        XCTAssertNil(operation.arguments)

        let delivered = expectation(description: "the queued offer reports cancellation")
        runner.offer("[]") { outcome in
            XCTAssertEqual(outcome.errorKind, "cancelled")
            delivered.fulfill()
        }
        wait(for: [delivered], timeout: 5)
    }
}
