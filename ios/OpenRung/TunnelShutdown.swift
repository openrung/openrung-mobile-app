import Foundation

/// Waits for a tunnel that was told to stop to be gone before the next one starts.
/// NetworkExtension accepts a start while the previous session is still disconnecting, reports no
/// error and never launches the extension, so a restart has to follow the OS status, not a delay.
enum TunnelShutdown {
    enum Outcome: Equatable {
        case closed
        /// A newer connect or disconnect took over; the caller must not start anything.
        case superseded
        case timedOut
    }

    @MainActor
    static func wait(
        timeout: TimeInterval = 10,
        pollInterval: TimeInterval = 0.05,
        isCurrent: () -> Bool,
        isDown: () -> Bool
    ) async -> Outcome {
        let deadline = Date().addingTimeInterval(timeout)
        while true {
            guard isCurrent() else { return .superseded }
            if isDown() { return .closed }
            guard Date() < deadline else { return .timedOut }
            try? await Task.sleep(nanoseconds: UInt64(pollInterval * 1_000_000_000))
        }
    }
}
