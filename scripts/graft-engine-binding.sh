#!/usr/bin/env bash
# Grafts the ADR-003 B1 engine binding into a sing-box libbox source tree.
# Shared by android/build-libbox-release.sh and ios/build-libbox-release.sh so
# the Android AAR and the Apple xcframework can never ship different engine
# surfaces: the file list, the build-constraint guard, and the app-version
# generator live here once.
#
# usage: graft-engine-binding.sh <binding_source> <libbox_dest> <package_json>
#   binding_source  android/punchbridge checkout holding engine_*.go
#   libbox_dest     <sing-box>/experimental/libbox inside the release work dir
#   package_json    the app's package.json; its "version" becomes the engine's
#                   process-wide app version
set -euo pipefail

if [ "$#" -ne 3 ]; then
  echo "usage: $0 <binding_source> <libbox_dest> <package_json>" >&2
  exit 2
fi
binding_source="$1"
libbox_dest="$2"
package_json="$3"

# Engine lifecycle and in-process runtime share the existing libbox package.
for engine_source in json_binding.go engine_binding.go engine_runtime.go engine_mobile_punch.go; do
  cp "$binding_source/$engine_source" "$libbox_dest/openrung_$engine_source"
done
# The build constraint excludes these files from the standalone binding module.
# The graft provides PlatformInterface/CommandServer and always includes them:
# strip exactly the constraint line and the blank line after it, nothing else.
for constrained in engine_libbox.go engine_libbox_test.go engine_mobile_libbox.go engine_mobile_libbox_test.go; do
  if [ "$(head -n 1 "$binding_source/$constrained")" != '//go:build openrung_libbox' ] ||
    [ -n "$(sed -n 2p "$binding_source/$constrained")" ]; then
    echo "error: $constrained graft constraint changed" >&2
    exit 1
  fi
  # Graft-only tests verify the concrete service adapter on the build host.
  tail -n +3 "$binding_source/$constrained" > "$libbox_dest/openrung_$constrained"
done

# Set the engine's process-wide app version during package initialization,
# before any goroutine can read it; never mutate it from a live constructor.
python3 - "$package_json" "$libbox_dest/openrung_engine_version.go" <<'ENGINE_VERSION'
import json
from pathlib import Path
import sys
version = json.loads(Path(sys.argv[1]).read_text())["version"]
Path(sys.argv[2]).write_text(
    'package libbox\nimport "github.com/openrung/openrung/connectcore/client"\n'
    'func init() { client.SetAppVersion(' + json.dumps(version) + ') }\n'
)
ENGINE_VERSION

# Development only. OPENRUNG_OTA_DEV_FRONT=<origin> builds an engine that accepts
# OTA bundles signed with the committed TEST key (testdata/ota_descriptor_vectors.json)
# and fetches them from that origin alone, so a host can be exercised end to end
# against a local server. Anyone can sign with the test key, so such an engine
# must never be distributed: the origin is limited to this machine, CI refuses
# the variable, and packaging checks the mode exported by the generated binding.
if [ -n "${OPENRUNG_OTA_DEV_FRONT:-}" ]; then
  if [ -n "${CI:-}" ] || [ -n "${GITHUB_ACTIONS:-}" ]; then
    echo "error: OPENRUNG_OTA_DEV_FRONT is refused in CI" >&2
    exit 1
  fi
  if ! [[ "$OPENRUNG_OTA_DEV_FRONT" =~ ^http://(127\.0\.0\.1|localhost|10\.0\.2\.2):[0-9]{2,5}$ ]]; then
    echo "error: OPENRUNG_OTA_DEV_FRONT must be http://127.0.0.1:<port>, http://localhost:<port> or http://10.0.2.2:<port>" >&2
    exit 1
  fi
  python3 - "$(dirname "$package_json")/testdata/ota_descriptor_vectors.json" \
    "$libbox_dest/openrung_ota_mode.go" "$OPENRUNG_OTA_DEV_FRONT" <<'OTA_DEV'
import json
from pathlib import Path
import sys
key = json.loads(Path(sys.argv[1]).read_text())["test_key"]["public_key_hex"]
Path(sys.argv[2]).write_text(
    "package libbox\n"
    "func init() {\n"
    "\topenRungOtaSigningKeys = []string{" + json.dumps(key) + "}\n"
    "\topenRungOtaFrontBaseURLs = []string{" + json.dumps(sys.argv[3]) + "}\n"
    "}\n"
    "// OpenRungOtaDevelopmentEngine exists only in an engine that accepts the test key.\n"
    "// Release packaging looks for its generated symbol and refuses the engine.\n"
    "func OpenRungOtaDevelopmentEngine() bool { return true }\n"
)
OTA_DEV
  echo "WARNING: this engine accepts OTA bundles signed with the public TEST key from $OPENRUNG_OTA_DEV_FRONT. Development only; never distribute it." >&2
else
  cat > "$libbox_dest/openrung_ota_mode.go" <<'OTA_PRODUCTION'
package libbox

// OpenRungOtaProductionEngine marks an engine built without the OTA test key.
func OpenRungOtaProductionEngine() bool { return true }
OTA_PRODUCTION
fi
