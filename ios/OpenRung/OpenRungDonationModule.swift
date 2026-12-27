// SPDX-License-Identifier: GPL-3.0-or-later

import Foundation
import PassKit
import React

/// Donations to the OpenRung Foundation with Apple Pay (contract §3). Separate from the VPN and
/// broker modules, so that nothing about a connection can end up in a donation.
@objc(OpenRungDonation)
final class OpenRungDonationModule: NSObject {
    private static let networks: [PKPaymentNetwork] = [.visa, .masterCard, .amex, .discover]
    @MainActor private static var sheet: DonationSheet?

    @objc static func requiresMainQueueSetup() -> Bool { false }

    /// Whether this device has a card in Wallet that can pay for a donation.
    @objc(canDonate:rejecter:)
    func canDonate(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        resolve(PKPaymentAuthorizationController.canMakePayments(
            usingNetworks: Self.networks, capabilities: .threeDSecure))
    }

    /// Asks for a payment and resolves with a `DonationOutcome` once the payment sheet is gone.
    /// `label` names the donation on the sheet, in the app's language.
    @objc(donate:label:resolver:rejecter:)
    func donate(
        _ dollars: NSNumber,
        label: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: RCTPromiseRejectBlock
    ) {
        let amount = NSDecimalNumber(value: dollars.intValue)
        let request = PKPaymentRequest()
        request.merchantIdentifier = DonationCharge.merchantIdentifier
        request.merchantCapabilities = .threeDSecure
        request.supportedNetworks = Self.networks
        request.countryCode = "US"
        request.currencyCode = "USD"
        // For the receipt. The Foundation needs no name or address.
        request.requiredShippingContactFields = [.emailAddress]
        request.paymentSummaryItems = [
            PKPaymentSummaryItem(label: label, amount: amount),
            PKPaymentSummaryItem(label: "OpenRung Foundation", amount: amount),
        ]
        Task { @MainActor in
            // A second tap while a sheet is up.
            guard Self.sheet == nil else { return resolve(DonationOutcome.cancelled.rawValue) }
            let sheet = DonationSheet(cents: dollars.intValue * 100)
            Self.sheet = sheet
            let outcome = await sheet.run(request)
            Self.sheet = nil
            resolve(outcome.rawValue)
        }
    }
}

/// One payment sheet, from opening to closing.
@MainActor
private final class DonationSheet: NSObject, PKPaymentAuthorizationControllerDelegate {
    private let cents: Int
    private var charge: Task<DonationOutcome, Never>?
    /// Ends when the sheet asks to be closed.
    private let open = AsyncStream<Never>.makeStream()

    init(cents: Int) {
        self.cents = cents
    }

    func run(_ request: PKPaymentRequest) async -> DonationOutcome {
        let controller = PKPaymentAuthorizationController(paymentRequest: request)
        controller.delegate = self
        guard await controller.present() else { return .failed }
        for await _ in open.stream {}
        await controller.dismiss()
        // The sheet can close before the charge is settled, when the donor or the system gives up.
        return await charge?.value ?? .cancelled
    }

    func paymentAuthorizationController(
        _ controller: PKPaymentAuthorizationController,
        didAuthorizePayment payment: PKPayment
    ) async -> PKPaymentAuthorizationResult {
        var outcome = await charge?.value
        // After a failure the sheet may let the donor pay again. Unless the first charge certainly
        // failed, that could charge the card twice.
        if outcome == nil || outcome == .failed {
            let donation = DonationCharge(payment, cents: cents)
            let charge = Task { await donation.send() }
            self.charge = charge
            outcome = await charge.value
        }
        return PKPaymentAuthorizationResult(status: outcome == .paid ? .success : .failure, errors: nil)
    }

    func paymentAuthorizationControllerDidFinish(_ controller: PKPaymentAuthorizationController) {
        open.continuation.finish()
    }
}

private extension DonationCharge {
    init(_ payment: PKPayment, cents: Int) {
        let token = payment.token
        var transaction = token.transactionIdentifier
#if targetEnvironment(simulator)
        // The simulator has no real token. Stripe's test mode takes this one, as its own library does.
        transaction = "ApplePayStubs~4242424242424242~0~USD~\(UUID().uuidString)"
#endif
        self.init(
            amount: cents,
            email: payment.shippingContact?.emailAddress ?? "",
            token: Token(
                data: String(decoding: token.paymentData, as: UTF8.self),
                transaction: transaction,
                network: token.paymentMethod.network?.rawValue ?? "",
                instrument: token.paymentMethod.displayName ?? ""
            )
        )
    }
}
