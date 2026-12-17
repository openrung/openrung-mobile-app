import Foundation
import React

/// Over-the-air UI bundles (docs/OTA_BUNDLES.md). JavaScript only carries the update manifest's
/// `ota` list here and reports a healthy start; verification, download and the choice of bundle
/// are native.
@objc(OpenRungOta)
final class OpenRungOtaModule: NSObject {
    private let offers = OtaOffers(
        store: OtaBundles.store,
        build: OtaBundles.build,
        makeOperation: OtaBundles.makeOperation
    )

    deinit {
        offers.close()
    }

    @objc
    static func requiresMainQueueSetup() -> Bool { false }

    @objc(offer:resolver:rejecter:)
    func offer(
        _ offersJSON: String,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter _: @escaping RCTPromiseRejectBlock
    ) {
        offers.offer(offersJSON) { outcome in
            resolve([
                "action": outcome.action,
                "seq": NSNumber(value: outcome.seq),
                "errorKind": outcome.errorKind,
            ] as [String: Any])
        }
    }

    @objc(markHealthy:rejecter:)
    func markHealthy(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter _: @escaping RCTPromiseRejectBlock
    ) {
        if let running = OtaBundles.running {
            OtaBundles.store.apply(.healthy(seq: running.seq))
        }
        resolve(nil)
    }

    @objc(setCanaryEnabled:resolver:rejecter:)
    func setCanaryEnabled(
        _ enabled: Bool,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter _: @escaping RCTPromiseRejectBlock
    ) {
        resolve((OtaBundles.store.apply(.canary(enabled: enabled)) ?? OtaBundles.store.state()).canary)
    }

    @objc(getStatus:rejecter:)
    func getStatus(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter _: @escaping RCTPromiseRejectBlock
    ) {
        let state = OtaBundles.store.state()
        var pending: Any = NSNull()
        if let current = state.current, current.status == .pending {
            pending = NSNumber(value: current.seq)
        }
        resolve([
            "build": OtaBundles.build,
            "runningSeq": OtaBundles.running.map { NSNumber(value: $0.seq) } ?? NSNull(),
            "pendingSeq": pending,
            "canaryEnabled": state.canary,
        ] as [String: Any])
    }
}
