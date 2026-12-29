// SPDX-License-Identifier: GPL-3.0-or-later

import Foundation
import Network
import XCTest

/// What the app tells a donor must be right even when the connection to the website is not:
/// "failed" promises that the card was not charged.
final class DonationChargeTests: XCTestCase {
    private let charge = DonationCharge(
        amount: 2500,
        email: "donor@example.com",
        token: .init(data: "{\"version\":\"EC_v1\"}", transaction: "abc123", network: "Visa", instrument: "Visa 1234")
    )

    /// The fields that the website's donation endpoint reads.
    func testSendsTheDonationOnce() async throws {
        let website = try await Website(.status("paid"))
        let outcome = await charge.send(to: website.url())

        XCTAssertEqual(outcome, .paid)
        XCTAssertEqual(website.bodies.count, 1)
        XCTAssertEqual(website.bodies.first, [
            "id": charge.id,
            "amount": 2500,
            "email": "donor@example.com",
            "token": [
                "data": "{\"version\":\"EC_v1\"}", "transaction": "abc123",
                "network": "Visa", "instrument": "Visa 1234",
            ],
        ] as NSDictionary)
        XCTAssertNotNil(UUID(uuidString: charge.id))
    }

    func testReportsARefusalWithoutTryingAgain() async throws {
        for code in [400, 402] {
            let website = try await Website(.status("failed", code))
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .failed, "\(code)")
            XCTAssertEqual(website.bodies.count, 1, "\(code)")
        }
    }

    func testRepeatsAnUnclearAnswerWithTheSameID() async throws {
        for unclear in [Website.Answer.status("unknown", 500), .status("later"), .text("<html>"), .hangUp] {
            let website = try await Website(unclear, .status("paid"))
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .paid, "\(unclear)")
            XCTAssertEqual(website.bodies.map { $0["id"] as? String }, [charge.id, charge.id], "\(unclear)")
        }
    }

    func testStaysUnknownWhenTheRepeatDoesNotHelp() async throws {
        for unclear in [Website.Answer.status("unknown", 500), .hangUp] {
            let website = try await Website(unclear, unclear)
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .unknown, "\(unclear)")
            XCTAssertEqual(website.bodies.count, 2, "\(unclear)")
        }
    }

    /// An outcome under a code that the website never sends it with promises nothing.
    func testDoesNotBelieveAnOutcomeWithTheWrongCode() async throws {
        for wrong in [
            Website.Answer.status("failed", 503), .status("failed", 200), .status("paid", 500), .status("cancelled", 200),
        ] {
            let website = try await Website(.status("unknown", 500), wrong)
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .unknown, "\(wrong)")
        }
    }

    func testSendsNoCookiesBack() async throws {
        let website = try await Website(
            .status("unknown", 500, header: "Set-Cookie: donor=1; Path=/"), .status("paid"), .status("paid"))
        let first = await charge.send(to: website.url())
        let second = await charge.send(to: website.url())
        XCTAssertEqual([first, second], [.paid, .paid])
        XCTAssertEqual(website.heads.count, 3)
        for head in website.heads {
            XCTAssertNil(head.range(of: "\r\nCookie:", options: .caseInsensitive), head)
        }
    }

    func testTakesNoDonationToAnotherAddress() async throws {
        for code in [302, 307, 308] {
            let elsewhere = try await Website(.status("paid"), .status("paid"))
            let redirect = Website.Answer.status("failed", code, header: "Location: \(elsewhere.url())")
            let website = try await Website(redirect, redirect)
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .unknown, "\(code)")
            XCTAssertEqual(website.heads.count, 2, "\(code)")
            XCTAssertEqual(elsewhere.heads, [], "\(code)")
        }
    }

    /// A website that cannot be reached: the donation never left the device.
    func testCountsAsNotChargedWhenNothingWasSent() async throws {
        let website = try await Website(.hangUp, .hangUp)
        let outcome = await charge.send(to: website.url(scheme: "https"))
        XCTAssertEqual(outcome, .failed)
        XCTAssertEqual(website.bodies.count, 0)
    }

    func testMerchantIdentifierMatchesTheEntitlement() throws {
        let file = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()  // OpenRungTests
            .deletingLastPathComponent()  // ios
            .appendingPathComponent("OpenRung/OpenRung.entitlements")
        let entitlements = try XCTUnwrap(NSDictionary(contentsOf: file))
        XCTAssertEqual(
            entitlements["com.apple.developer.in-app-payments"] as? [String],
            [DonationCharge.merchantIdentifier]
        )
    }
}

/// A web server on this machine that gives one answer per connection.
private final class Website: @unchecked Sendable {
    enum Answer {
        case status(String, Int = 200, header: String = "X-Test: 1")
        case text(String)
        /// Closes the connection after reading the request, as when the answer is lost.
        case hangUp
    }

    private let listener: NWListener
    private let queue = DispatchQueue(label: "DonationChargeTests.Website")
    private var answers: [Answer]
    private var received: [(head: String, body: NSDictionary?)] = []

    /// The request line and headers of every request, and the bodies of those that brought one.
    var heads: [String] { queue.sync { received.map(\.head) } }
    var bodies: [NSDictionary] { queue.sync { received.compactMap(\.body) } }

    init(_ answers: Answer...) async throws {
        self.answers = answers
        listener = try NWListener(using: .tcp, on: .any)
        listener.newConnectionHandler = { [unowned self] connection in
            connection.start(queue: queue)
            read(from: connection, Data())
        }
        await withCheckedContinuation { (ready: CheckedContinuation<Void, Never>) in
            listener.stateUpdateHandler = { if case .ready = $0 { ready.resume() } }
            listener.start(queue: queue)
        }
    }

    deinit { listener.cancel() }

    func url(scheme: String = "http") -> URL {
        URL(string: "\(scheme)://127.0.0.1:\(listener.port!.rawValue)/api/donate")!
    }

    private func read(from connection: NWConnection, _ soFar: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65_536) { [unowned self] data, _, isComplete, _ in
            let request = soFar + (data ?? Data())
            let end = request.range(of: Data("\r\n\r\n".utf8))
            let head = String(decoding: request[..<(end?.lowerBound ?? request.endIndex)], as: UTF8.self)
            let json = end.flatMap { try? JSONSerialization.jsonObject(with: request[$0.upperBound...]) as? NSDictionary }
            // A redirect can turn the donation into a GET, which has no body.
            if json != nil || (end != nil && head.hasPrefix("GET ")) {
                received.append((head, json))
                answer(connection)
            } else if isComplete || !["POST", "GET "].contains(where: { request.starts(with: Data($0.prefix(request.count).utf8)) }) {
                connection.cancel()  // Not HTTP: the start of a TLS handshake.
            } else {
                read(from: connection, request)
            }
        }
    }

    private func answer(_ connection: NWConnection) {
        let text: String
        var code = 200
        var header = "X-Test: 1"
        switch answers.isEmpty ? .hangUp : answers.removeFirst() {
        case .status(let status, let itsCode, let itsHeader):
            text = "{\"status\":\"\(status)\"}"
            code = itsCode
            header = itsHeader
        case .text(let other): text = other
        case .hangUp: return connection.cancel()
        }
        let response = "HTTP/1.1 \(code) Test\r\n\(header)\r\nContent-Length: \(text.utf8.count)\r\nConnection: close\r\n\r\n\(text)"
        connection.send(content: Data(response.utf8), completion: .contentProcessed { _ in connection.cancel() })
    }
}
