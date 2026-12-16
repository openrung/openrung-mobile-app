import Foundation

/// A snapshot of the Go binding's OpenRungOtaResult.
struct NativeOtaResult: Equatable {
    static let actionNone = "none"
    static let actionInstall = "install"
    static let actionTombstone = "tombstone"
    static let errorArchive = "archive"
    static let errorUnavailable = "unavailable"
    static let errorStorage = "storage"

    var succeeded: Bool
    var errorKind: String
    var action: String
    var seq: Int64
    var directory: String
    var bundleSha256: String
    var canary: Bool = false

    static func failed(_ errorKind: String) -> NativeOtaResult {
        NativeOtaResult(succeeded: false, errorKind: errorKind, action: "", seq: 0, directory: "", bundleSha256: "")
    }
}

/// One single-use, cancelable bundle offer.
protocol NativeOtaOperation: AnyObject {
    func apply(
        offersJSON: String,
        build: String,
        highestSeenSeq: Int64,
        canaryEnabled: Bool,
        storeDir: String
    ) -> NativeOtaResult
    func close()
}

/// What one offer did, as the bridge reports it.
struct OtaOfferOutcome: Equatable {
    /// "none", "install", "tombstone", or "" when the offer failed.
    var action: String
    var seq: Int64
    /// "" when the offer succeeded.
    var errorKind: String
}

/// Runs bundle offers one at a time and records what each did. The Go binding verifies,
/// downloads and unpacks; this class only turns its result into a state event.
final class OtaOffers: @unchecked Sendable {
    private let store: OtaStore
    private let build: String
    private let makeOperation: () -> NativeOtaOperation?
    private let queue = DispatchQueue(label: "com.openrung.ota.offers")
    private let lock = NSLock()
    private var active: NativeOtaOperation?
    private var closed = false

    init(store: OtaStore, build: String, makeOperation: @escaping () -> NativeOtaOperation?) {
        self.store = store
        self.build = build
        self.makeOperation = makeOperation
    }

    func offer(_ offersJSON: String, onDone: @escaping (OtaOfferOutcome) -> Void) {
        queue.async { onDone(self.run(offersJSON)) }
    }

    func run(_ offersJSON: String) -> OtaOfferOutcome {
        lock.lock()
        if closed {
            lock.unlock()
            return OtaOfferOutcome(action: "", seq: 0, errorKind: "cancelled")
        }
        let operation = makeOperation()
        active = operation
        lock.unlock()
        guard let operation else {
            return OtaOfferOutcome(action: "", seq: 0, errorKind: NativeOtaResult.errorUnavailable)
        }
        defer {
            lock.lock()
            active = nil
            lock.unlock()
            operation.close()
        }

        let state = store.state()
        let result = operation.apply(
            offersJSON: offersJSON,
            build: build,
            highestSeenSeq: state.highestSeenSeq,
            canaryEnabled: state.canary,
            storeDir: store.directory.path
        )
        var event: OtaEvent?
        if result.succeeded, result.action == NativeOtaResult.actionInstall {
            event = .installed(
                seq: result.seq,
                directory: URL(fileURLWithPath: result.directory).lastPathComponent,
                bundleSha256: result.bundleSha256,
                canary: result.canary
            )
        } else if result.succeeded, result.action == NativeOtaResult.actionTombstone {
            event = .tombstone(seq: result.seq)
        } else if !result.succeeded, result.errorKind == NativeOtaResult.errorArchive, result.seq > 0 {
            event = .unusable(seq: result.seq)
        }
        // An install or a withdrawal that was not recorded did not happen: the next offer meets
        // the same sequence number and does it again.
        if let event, store.apply(event) == nil, result.succeeded {
            return OtaOfferOutcome(action: "", seq: result.seq, errorKind: NativeOtaResult.errorStorage)
        }
        return OtaOfferOutcome(
            action: result.succeeded ? result.action : "",
            seq: result.seq,
            errorKind: result.succeeded ? "" : (result.errorKind.isEmpty ? "unknown" : result.errorKind)
        )
    }

    /// Cancels the offer in flight and refuses new ones.
    func close() {
        lock.lock()
        closed = true
        let operation = active
        lock.unlock()
        operation?.close()
    }
}
