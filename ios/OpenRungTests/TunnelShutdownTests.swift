import Foundation
import XCTest

/// Restarting a tunnel (switching location, reapplying split tunneling): the next start waits for
/// the old session to be gone, and never overrides a newer command.
@MainActor
final class TunnelShutdownTests: XCTestCase {
    func testReturnsAtOnceWhenTheTunnelIsAlreadyDown() async {
        let outcome = await TunnelShutdown.wait(timeout: 0, isCurrent: { true }, isDown: { true })
        XCTAssertEqual(outcome, .closed)
    }

    func testWaitsUntilTheTunnelIsDown() async {
        var polls = 0
        let outcome = await TunnelShutdown.wait(pollInterval: 0.001, isCurrent: { true }, isDown: {
            polls += 1
            return polls == 5
        })
        XCTAssertEqual(outcome, .closed)
        XCTAssertEqual(polls, 5)
    }

    func testANewerCommandEndsTheWait() async {
        var polls = 0
        let outcome = await TunnelShutdown.wait(pollInterval: 0.001, isCurrent: { polls < 3 }, isDown: {
            polls += 1
            return false
        })
        XCTAssertEqual(outcome, .superseded)
    }

    func testANewerCommandWinsEvenOnceTheTunnelIsDown() async {
        let outcome = await TunnelShutdown.wait(isCurrent: { false }, isDown: { true })
        XCTAssertEqual(outcome, .superseded)
    }

    func testGivesUpOnATunnelThatNeverCloses() async {
        let outcome = await TunnelShutdown.wait(
            timeout: 0.02, pollInterval: 0.001, isCurrent: { true }, isDown: { false }
        )
        XCTAssertEqual(outcome, .timedOut)
    }
}
