#!/usr/bin/env python3
"""Exercise the release packaging checks without a native toolchain."""
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile


CHECK = Path(__file__).with_name("check-ota-engine.py")


class OtaEngineTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def check(self, allowed, artifact, *args, **settings):
        result = subprocess.run(
            [sys.executable, CHECK, artifact, *args],
            env={**os.environ, "OPENRUNG_ALLOW_OTA_DEV_ENGINE": "NO", **settings},
            capture_output=True, text=True,
        )
        self.assertEqual(result.returncode == 0, allowed, result.stderr)

    def aar(self, *modes):
        jar = io.BytesIO()
        with zipfile.ZipFile(jar, "w") as classes:
            methods = "".join(f"openRungOta{mode}Engine" for mode in modes)
            classes.writestr("io/nekohasekai/libbox/Libbox.class", methods)
        path = self.root / "libbox.aar"
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr("classes.jar", jar.getvalue())
        return path

    def framework(self, device, simulator):
        path = self.root / "Libbox.xcframework"
        for platform, mode in (("ios-arm64", device), ("ios-arm64_x86_64-simulator", simulator)):
            header = path / platform / "Libbox.framework/Headers/Libbox.objc.h"
            header.parent.mkdir(parents=True, exist_ok=True)
            header.write_text(f"FOUNDATION_EXPORT BOOL LibboxOpenRungOta{mode}Engine(void);")
        return path

    def test_android(self):
        self.check(True, self.aar("Production"))
        self.check(False, self.aar("Development"))
        self.check(True, self.aar("Development"), "--allow-development")
        self.check(False, self.aar())
        self.check(False, self.aar("Production", "Development"))
        self.check(False, self.root / "missing.aar")

    def test_ios_requires_both_slices(self):
        settings = dict(ACTION="install", PLATFORM_NAME="iphoneos", CONFIGURATION="Release")
        self.check(True, self.framework("Production", "Production"), **settings)
        self.check(False, self.framework("Development", "Production"), **settings)
        self.check(False, self.framework("Production", "Development"), **settings)
        self.check(False, self.framework("Legacy", "Legacy"), **settings)
        framework = self.framework("Production", "Production")
        next(framework.rglob("Libbox.objc.h")).unlink()
        self.check(False, framework, **settings)

    def test_ios_development_only_on_simulator_outside_archives(self):
        framework = self.framework("Development", "Development")
        for config in ("Debug", "Release"):
            settings = dict(CONFIGURATION=config, OPENRUNG_ALLOW_OTA_DEV_ENGINE="YES")
            for platform in ("iphoneos", "iphonesimulator"):
                self.check(False, framework, ACTION="install", PLATFORM_NAME=platform, **settings)
            self.check(False, framework, ACTION="build", PLATFORM_NAME="iphoneos", **settings)
            self.check(True, framework, ACTION="build", PLATFORM_NAME="iphonesimulator", **settings)
            self.check(config == "Debug", framework, ACTION="build",
                       PLATFORM_NAME="iphonesimulator", CONFIGURATION=config)


if __name__ == "__main__":
    unittest.main()
