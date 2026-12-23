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
              let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        else { return nil }
        // Not the caches directory: the system may empty that file by file. A staged UI can be
        // fetched again, so it stays out of backups.
        var base = support.appendingPathComponent("OpenRungUI", isDirectory: true)
        try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? base.setResourceValues(values)
        return LibboxNewOpenRungUI(base.path, "ios", "\(version)+\(build)")
#endif
    }()

    @objc static func requiresMainQueueSetup() -> Bool { false }
    @objc func stage(_ raw: String) { Self.updater?.stage(raw) }
    @objc func markHealthy() { Self.updater?.markHealthy() }
}
