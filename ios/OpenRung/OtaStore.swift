import CryptoKit
import Foundation

/// The over-the-air bundle store of one native build: a folder of unpacked bundles and the state
/// file that says which one, if any, the app loads. Everything fails toward the bundle inside
/// the app.
final class OtaStore: @unchecked Sendable {
    struct Load: Equatable {
        let seq: Int64
        let bundle: URL
    }

    static let bundleFile = "bundle.hbc"
    private static let stateFile = "state.json"

    let directory: URL
    private let build: String
    private let lock = NSLock()
    private let files = FileManager.default

    init(directory: URL, build: String) {
        self.directory = directory
        self.build = build
    }

    private var stateURL: URL { directory.appendingPathComponent(Self.stateFile) }

    /// Decides which bundle this process loads and records the decision before returning, so a
    /// bundle that crashes at start is counted. Call once per process.
    func start() -> Load? {
        lock.lock()
        defer { lock.unlock() }
        let previous = read()
        let planned = OtaStateMachine.start(previous, build: build)
        var state = planned.state
        var load: Load?
        if let bundle = planned.load {
            let file = directory
                .appendingPathComponent(bundle.directory, isDirectory: true)
                .appendingPathComponent(Self.bundleFile)
            if Self.sha256(of: file) == bundle.bundleSha256 {
                load = Load(seq: bundle.seq, bundle: file)
            } else {
                state = OtaStateMachine.apply(state, .rejected(seq: bundle.seq))
            }
        }
        if state != (previous ?? .fresh(build: build)), !write(state) {
            // A trial that cannot be counted is not started.
            return nil
        }
        removeAll(but: load?.bundle.deletingLastPathComponent().lastPathComponent)
        return load
    }

    func state() -> OtaState {
        lock.lock()
        defer { lock.unlock() }
        return current()
    }

    /// Applies one event and stores the result. Returns the state now in force, or nil when the
    /// change could not be stored: the event then did not happen.
    @discardableResult
    func apply(_ event: OtaEvent) -> OtaState? {
        lock.lock()
        defer { lock.unlock() }
        let state = current()
        let next = OtaStateMachine.apply(state, event)
        if next != state, !write(next) { return nil }
        return next
    }

    private func current() -> OtaState {
        if let state = read(), state.build == build { return state }
        return .fresh(build: build)
    }

    private func read() -> OtaState? {
        OtaState.decode(try? Data(contentsOf: stateURL))
    }

    private func write(_ state: OtaState) -> Bool {
        do {
            try files.createDirectory(at: directory, withIntermediateDirectories: true)
            // Bundles belong to one build of one install: they are fetched again, never restored.
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            var folder = directory
            try? folder.setResourceValues(values)
            try state.encode().write(to: stateURL, options: .atomic)
            return true
        } catch {
            return false
        }
    }

    private func removeAll(but keep: String?) {
        guard let entries = try? files.contentsOfDirectory(atPath: directory.path) else { return }
        for entry in entries where entry != Self.stateFile && entry != keep {
            try? files.removeItem(at: directory.appendingPathComponent(entry))
        }
    }

    static func sha256(of file: URL) -> String? {
        guard let data = try? Data(contentsOf: file, options: .mappedIfSafe) else { return nil }
        return SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }
}
