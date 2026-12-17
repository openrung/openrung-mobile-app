#!/usr/bin/env python3
"""Check the OTA mode exported by gomobile before packaging a mobile app."""
import io
import os
from pathlib import Path
import sys
import zipfile


def check_marker(data, signature, allow_development):
    production = (signature % b"Production") in data
    development = (signature % b"Development") in data
    if production == development:
        raise ValueError("missing or conflicting OTA engine markers")
    if development and not allow_development:
        raise ValueError("development engine accepts the public OTA test key")


def check_android(aar, allow_development):
    with zipfile.ZipFile(aar) as archive:
        with zipfile.ZipFile(io.BytesIO(archive.read("classes.jar"))) as classes:
            binding = classes.read("io/nekohasekai/libbox/Libbox.class")
    check_marker(binding, b"openRungOta%sEngine", allow_development)


def check_ios(framework):
    # Xcode archives use ACTION=install, even with a Debug configuration.
    allow_development = (
        os.getenv("ACTION") == "build"
        and os.getenv("PLATFORM_NAME") == "iphonesimulator"
        and (os.getenv("CONFIGURATION") == "Debug" or os.getenv("OPENRUNG_ALLOW_OTA_DEV_ENGINE") == "YES")
    )
    for platform in ("ios-arm64", "ios-arm64_x86_64-simulator"):
        header = framework / platform / "Libbox.framework/Headers/Libbox.objc.h"
        check_marker(header.read_bytes().splitlines(),
                     b"FOUNDATION_EXPORT BOOL LibboxOpenRungOta%sEngine(void);", allow_development)


if __name__ == "__main__":
    artifact = Path(sys.argv[1])
    try:
        if artifact.suffix == ".aar":
            check_android(artifact, sys.argv[2:] == ["--allow-development"])
        elif artifact.suffix == ".xcframework":
            check_ios(artifact)
        else:
            raise ValueError("expected an AAR or XCFramework")
    except (OSError, KeyError, ValueError, zipfile.BadZipFile) as error:
        sys.exit(f"error: cannot package {artifact}: {error}. Rebuild with build-libbox-release.sh.")
