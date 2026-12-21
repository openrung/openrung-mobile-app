package libbox

import "testing"

// The queue itself is tested in connectcore/clienttelemetry; this pins which
// legacy rows the engine constructor hands to it.
func TestDecodeOpenRungTelemetryEvent(t *testing.T) {
	event, ok := decodeOpenRungTelemetryEvent(`{"schema_version":1,"event_id":"prefs-1","event":"connection_failed","occurred_at":"2026-08-21T12:00:00Z","client_id":"c","session_id":"s","attributes":{"failure_reason":"timeout"}}`)
	if !ok || event.EventID != "prefs-1" || event.Attributes["failure_reason"] != "timeout" {
		t.Fatalf("valid legacy row rejected or changed: ok=%v event=%+v", ok, event)
	}
	for name, raw := range map[string]string{
		"not JSON":           `not json`,
		"no identity fields": `{"event":"x"}`,
		"undecodable time":   `{"event_id":"e","event":"x","client_id":"c","session_id":"s","occurred_at":"yesterday"}`,
	} {
		if _, ok := decodeOpenRungTelemetryEvent(raw); ok {
			t.Errorf("%s: row must be dropped", name)
		}
	}
}
