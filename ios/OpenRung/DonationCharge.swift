// SPDX-License-Identifier: GPL-3.0-or-later

import Foundation

/// How a donation ended. `unknown` means that the card may have been charged.
enum DonationOutcome: String, Decodable {
    case paid, cancelled, failed, unknown
}

/// One donation, in the form that the Foundation's website charges. Apple encrypts the card details
/// for the payment processor; the app and the website can read only the card's network and the name
/// Apple shows for it, which usually has its last four digits.
/// Never add anything about this installation or its connections: a donation must not lead to them.
struct DonationCharge: Encodable {
    struct Token: Encodable {
        let data, transaction, network, instrument: String
    }

    /// The same for every attempt, which is what keeps a repeat from charging the card twice.
    let id = UUID().uuidString.lowercased()
    /// US cents.
    let amount: Int
    let email: String
    let token: Token

    /// Must match the Apple Pay entry in OpenRung.entitlements.
    static let merchantIdentifier = "merchant.com.openrung.app"

    static let endpoint: URL = {
#if DEBUG
        // To test against another server: docs/DEVELOPMENT.md.
        if let url = ProcessInfo.processInfo.environment["OPENRUNG_DONATE_URL"].flatMap(URL.init(string:)) {
            return url
        }
#endif
        return URL(string: "https://openrung.org/api/donate")!
    }()

    private struct Answer: Decodable {
        let status: DonationOutcome
    }

    /// Keeps no cookies or cache, and sends a donation to no other address than the one it is given.
    private static let session: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        // An ephemeral session still keeps both in memory.
        configuration.httpCookieStorage = nil
        configuration.urlCache = nil
        // Just over the website's own limit, and short enough for two attempts while the payment
        // sheet is waiting.
        configuration.timeoutIntervalForResource = 13
        return URLSession(configuration: configuration, delegate: RedirectRefusal(), delegateQueue: nil)
    }()

    /// Sends the donation, and once more if the answer is lost or unclear.
    func send(to url: URL = endpoint) async -> DonationOutcome {
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(self)

        var mayBeCharged = false
        for attempt in 1...2 {
            if attempt == 2 {
                // Time for a dropped connection to come back.
                try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
            let (outcome, wasSent) = await Self.attempt(request)
            if let outcome { return outcome }
            mayBeCharged = mayBeCharged || wasSent
        }
        return mayBeCharged ? .unknown : .failed
    }

    private static func attempt(_ request: URLRequest) async -> (outcome: DonationOutcome?, wasSent: Bool) {
        await withCheckedContinuation { continuation in
            var task: URLSessionDataTask?
            task = session.dataTask(with: request) { data, response, _ in
                let answer = data.flatMap { try? JSONDecoder().decode(Answer.self, from: $0) }
                // Only what the website sends for a clear outcome (contract §3) counts as one.
                let outcome: DonationOutcome? = switch ((response as? HTTPURLResponse)?.statusCode, answer?.status) {
                case (200, .paid): .paid
                case (400, .failed), (402, .failed): .failed
                default: nil
                }
                continuation.resume(returning: (outcome, (task?.countOfBytesSent ?? 0) > 0))
            }
            task?.resume()
        }
    }
}

/// A redirect would hand the donor's email address and payment token to another address.
private final class RedirectRefusal: NSObject, URLSessionTaskDelegate {
    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest
    ) async -> URLRequest? {
        nil
    }
}
