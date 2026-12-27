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
        let website = try await Website(.status("failed"))
        let outcome = await charge.send(to: website.url())
        XCTAssertEqual(outcome, .failed)
        XCTAssertEqual(website.bodies.count, 1)
    }

    func testRepeatsAnUnclearAnswerWithTheSameID() async throws {
        for unclear in [Website.Answer.status("unknown"), .status("later"), .text("<html>"), .hangUp] {
            let website = try await Website(unclear, .status("paid"))
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .paid, "\(unclear)")
            XCTAssertEqual(website.bodies.map { $0["id"] as? String }, [charge.id, charge.id], "\(unclear)")
        }
    }

    func testStaysUnknownWhenTheRepeatDoesNotHelp() async throws {
        for (first, second) in [(Website.Answer.status("unknown"), Website.Answer.status("unknown")), (.hangUp, .hangUp)] {
            let website = try await Website(first, second)
            let outcome = await charge.send(to: website.url())
            XCTAssertEqual(outcome, .unknown, "\(first)")
            XCTAssertEqual(website.bodies.count, 2, "\(first)")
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
        case status(String)
        case text(String)
        /// Closes the connection after reading the request, as when the answer is lost.
        case hangUp
    }

    private let listener: NWListener
    private let queue = DispatchQueue(label: "DonationChargeTests.Website")
    private var answers: [Answer]
    private var received: [NSDictionary] = []

    var bodies: [NSDictionary] { queue.sync { received } }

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
            let body = request.range(of: Data("\r\n\r\n".utf8)).map { request[$0.upperBound...] } ?? Data()
            if let json = try? JSONSerialization.jsonObject(with: body) as? NSDictionary {
                received.append(json)
                answer(connection)
            } else if isComplete || !request.starts(with: Data("POST".prefix(request.count).utf8)) {
                connection.cancel()  // Not HTTP: the start of a TLS handshake.
            } else {
                read(from: connection, request)
            }
        }
    }

    private func answer(_ connection: NWConnection) {
        let text: String
        switch answers.isEmpty ? .hangUp : answers.removeFirst() {
        case .status(let status): text = "{\"status\":\"\(status)\"}"
        case .text(let other): text = other
        case .hangUp: return connection.cancel()
        }
        let response = "HTTP/1.1 200 OK\r\nContent-Length: \(text.utf8.count)\r\nConnection: close\r\n\r\n\(text)"
        connection.send(content: Data(response.utf8), completion: .contentProcessed { _ in connection.cancel() })
    }
}
