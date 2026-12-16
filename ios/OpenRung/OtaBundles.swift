import Foundation
import Libbox

/// The process-wide store and the bundle this process loaded.
enum OtaBundles {
    static let build: String = {
        let info = Bundle.main.infoDictionary ?? [:]
        let version = info["CFBundleShortVersionString"] as? String ?? "unknown"
        let number = info["CFBundleVersion"] as? String ?? "unknown"
        return "\(version)+\(number)"
    }()

    static let store: OtaStore = {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return OtaStore(directory: support.appendingPathComponent("ota", isDirectory: true), build: build)
    }()

    /// The over-the-air bundle running in this process, or nil for the one inside the app.
    /// Decided once per process, the first time it is read. Debug builds load from the
    /// development server, so they never start a bundle or count a trial.
    static let running: OtaStore.Load? = {
        #if DEBUG
        return nil
        #else
        return store.start()
        #endif
    }()

    static func makeOperation() -> NativeOtaOperation? {
        guard let operation = LibboxNewOpenRungOtaOperationForIOS(
            DeviceAttributes.appVersion,
            DeviceAttributes.osVersion
        ) else {
            return nil
        }
        return LibboxOtaOperation(operation: operation)
    }
}

/// A generated gomobile operation is not Sendable, but ownership is tightly scoped: one blocking
/// call runs on the offer queue while cancellation may call the concurrent-safe `Close`.
private final class LibboxOtaOperation: NativeOtaOperation, @unchecked Sendable {
    private let operation: any LibboxOpenRungOtaOperationProtocol

    init(operation: any LibboxOpenRungOtaOperationProtocol) {
        self.operation = operation
    }

    func apply(
        offersJSON: String,
        build: String,
        highestSeenSeq: Int64,
        canaryEnabled: Bool,
        storeDir: String
    ) -> NativeOtaResult {
        guard let result = operation.apply(
            offersJSON,
            build: build,
            highestSeenSeq: highestSeenSeq,
            canaryEnabled: canaryEnabled,
            storeDir: storeDir
        ) else {
            return .failed(NativeOtaResult.errorUnavailable)
        }
        return NativeOtaResult(
            succeeded: result.succeeded(),
            errorKind: result.errorKind(),
            action: result.action(),
            seq: result.seq(),
            directory: result.directory(),
            bundleSha256: result.bundleSHA256(),
            canary: result.canary()
        )
    }

    func close() {
        operation.close()
    }
}
