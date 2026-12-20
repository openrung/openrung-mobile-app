// SPDX-License-Identifier: GPL-3.0-or-later

import Foundation
import Libbox
import React

@objc(OpenRungUI)
final class OpenRungUIModule: NSObject {
    // Shared by the bundle resolver and the bridge. Only the UI process calls it.
    static let updater: LibboxOpenRungUI? = {
#if DEBUG
        return nil
#else
        let info = Bundle.main.infoDictionary
        guard let version = info?["CFBundleShortVersionString"] as? String,
              let build = info?["CFBundleVersion"] as? String,
              let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
        else { return nil }
        return LibboxNewOpenRungUI(base.path, "ios", "\(version)+\(build)")
#endif
    }()

    @objc static func requiresMainQueueSetup() -> Bool { false }
    @objc func stage(_ raw: String) { Self.updater?.stage(raw) }
    @objc func markHealthy() { Self.updater?.markHealthy() }
}
