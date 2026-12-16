import Foundation

/// What the host remembers about over-the-air UI bundles (docs/OTA_BUNDLES.md). The rules here
/// are pure and are shared with the Android host through testdata/ota_state_vectors.json.
enum OtaBundleStatus: String {
    /// Unpacked, never started.
    case pending
    /// Started, not yet reported healthy.
    case trial
    /// Reported healthy at least once.
    case good
}

struct OtaBundle: Equatable {
    var seq: Int64
    /// A folder name inside the store, never a path.
    var directory: String
    var bundleSha256: String
    var status: OtaBundleStatus
    /// Starts in a row that loaded this bundle and were not followed by a healthy report.
    var unconfirmedStarts: Int
    /// Whether the descriptor marked it a preview: it loads only while the preview switch is on.
    var canary: Bool
}

struct OtaState: Equatable {
    /// "<version>+<build number>" of the native build this state belongs to.
    var build: String
    /// The highest descriptor sequence number acted on for this build; never offered again.
    var highestSeenSeq: Int64
    /// The preview switch: whether this install takes canary bundles.
    var canary: Bool
    var current: OtaBundle?

    private static let schema: Int64 = 1

    static func fresh(build: String, canary: Bool = false) -> OtaState {
        OtaState(build: build, highestSeenSeq: 0, canary: canary, current: nil)
    }

    func encode() -> Data {
        var root: [String: Any] = [
            "schema": Self.schema,
            "build": build,
            "highestSeenSeq": highestSeenSeq,
            "canary": canary,
            "current": NSNull(),
        ]
        if let current {
            root["current"] = [
                "seq": current.seq,
                "directory": current.directory,
                "bundleSha256": current.bundleSha256,
                "status": current.status.rawValue,
                "unconfirmedStarts": current.unconfirmedStarts,
                "canary": current.canary,
            ] as [String: Any]
        }
        return (try? JSONSerialization.data(withJSONObject: root, options: [.sortedKeys])) ?? Data()
    }

    /// Nil for anything that is not exactly a state this version wrote.
    static func decode(_ data: Data?) -> OtaState? {
        guard let data,
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              integer(root["schema"]) == schema,
              let build = root["build"] as? String, !build.isEmpty,
              let highestSeenSeq = integer(root["highestSeenSeq"]), highestSeenSeq >= 0,
              let canary = boolean(root["canary"]),
              let currentValue = root["current"]
        else {
            return nil
        }
        var current: OtaBundle?
        if !(currentValue is NSNull) {
            guard let fields = currentValue as? [String: Any],
                  let bundle = decodeBundle(fields, highestSeenSeq: highestSeenSeq)
            else {
                return nil
            }
            current = bundle
        }
        return OtaState(build: build, highestSeenSeq: highestSeenSeq, canary: canary, current: current)
    }

    private static func decodeBundle(_ fields: [String: Any], highestSeenSeq: Int64) -> OtaBundle? {
        guard let seq = integer(fields["seq"]), seq >= 1, seq <= highestSeenSeq,
              let directory = fields["directory"] as? String,
              directoryNames(directory) == seq,
              let bundleSha256 = fields["bundleSha256"] as? String,
              bundleSha256.count == 64, bundleSha256.allSatisfy(isLowercaseHex),
              let statusName = fields["status"] as? String,
              let status = OtaBundleStatus(rawValue: statusName),
              let unconfirmedStarts = integer(fields["unconfirmedStarts"]),
              unconfirmedStarts >= 0, unconfirmedStarts <= Int64(Int32.max),
              let canary = boolean(fields["canary"])
        else {
            return nil
        }
        return OtaBundle(
            seq: seq,
            directory: directory,
            bundleSha256: bundleSha256,
            status: status,
            unconfirmedStarts: Int(unconfirmedStarts),
            canary: canary
        )
    }

    /// The sequence number in a "<seq>-<16 hex>" folder name, nil for any other shape.
    private static func directoryNames(_ directory: String) -> Int64? {
        let parts = directory.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2,
              (1...16).contains(parts[0].count), parts[0].allSatisfy({ ("0"..."9").contains($0) }),
              parts[1].count == 16, parts[1].allSatisfy(isLowercaseHex)
        else {
            return nil
        }
        return Int64(parts[0])
    }

    private static func isLowercaseHex(_ character: Character) -> Bool {
        ("0"..."9").contains(character) || ("a"..."f").contains(character)
    }

    private static func isBoolean(_ number: NSNumber) -> Bool {
        CFGetTypeID(number) == CFBooleanGetTypeID()
    }

    private static func integer(_ value: Any?) -> Int64? {
        guard let number = value as? NSNumber, !isBoolean(number),
              number.doubleValue == Double(number.int64Value)
        else {
            return nil
        }
        return number.int64Value
    }

    private static func boolean(_ value: Any?) -> Bool? {
        guard let number = value as? NSNumber, isBoolean(number) else { return nil }
        return number.boolValue
    }
}

enum OtaEvent: Equatable {
    /// The bundle chosen at start is missing or does not match its recorded hash.
    case rejected(seq: Int64)
    /// The running bundle reported a healthy start.
    case healthy(seq: Int64)
    case installed(seq: Int64, directory: String, bundleSha256: String, canary: Bool)
    case tombstone(seq: Int64)
    /// The signed archive for this sequence number can never unpack.
    case unusable(seq: Int64)
    case canary(enabled: Bool)
}

enum OtaStateMachine {
    /// A bundle on trial that started this many times without reporting healthy is given up.
    static let maxUnconfirmedTrialStarts = 2

    /// A bundle that was healthy before is given more room, because closing the app before it
    /// reports is ordinary use. It is still given up: a bundle that can no longer start could not
    /// otherwise be replaced, since the bundle itself carries the offers.
    static let maxUnconfirmedGoodStarts = 5

    /// The state after one process start for `build`, and the bundle that start loads: nil means
    /// the bundle inside the app. A missing state, or one for another build, starts fresh.
    static func start(_ state: OtaState?, build: String) -> (state: OtaState, load: OtaBundle?) {
        guard var state else { return (.fresh(build: build), nil) }
        guard state.build == build else { return (.fresh(build: build, canary: state.canary), nil) }
        guard var current = state.current else { return (state, nil) }
        if current.canary, !state.canary {
            state.current = nil
            return (state, nil)
        }
        if current.status == .pending {
            current.status = .trial
            current.unconfirmedStarts = 1
        } else {
            let limit = current.status == .trial ? maxUnconfirmedTrialStarts : maxUnconfirmedGoodStarts
            guard current.unconfirmedStarts < limit else {
                state.current = nil
                return (state, nil)
            }
            current.unconfirmedStarts += 1
        }
        state.current = current
        return (state, current)
    }

    static func apply(_ state: OtaState, _ event: OtaEvent) -> OtaState {
        var next = state
        switch event {
        case .rejected(let seq):
            if state.current?.seq == seq { next.current = nil }
        case .healthy(let seq):
            if var current = state.current, current.seq == seq, current.status != .pending {
                current.status = .good
                current.unconfirmedStarts = 0
                next.current = current
            }
        case .installed(let seq, let directory, let bundleSha256, let canary):
            if seq > state.highestSeenSeq {
                next.highestSeenSeq = seq
                next.current = OtaBundle(
                    seq: seq,
                    directory: directory,
                    bundleSha256: bundleSha256,
                    status: .pending,
                    unconfirmedStarts: 0,
                    canary: canary
                )
            }
        case .tombstone(let seq):
            if seq > state.highestSeenSeq {
                next.highestSeenSeq = seq
                next.current = nil
            }
        case .unusable(let seq):
            next.highestSeenSeq = max(state.highestSeenSeq, seq)
        case .canary(let enabled):
            next.canary = enabled
        }
        return next
    }
}
