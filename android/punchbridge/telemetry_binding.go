package libbox

import (
	"encoding/json"

	"github.com/openrung/openrung/brokerapi"
)

// decodeOpenRungTelemetryEvent decodes one persisted legacy event. It reports
// false for a row that does not decode or has no identity fields.
func decodeOpenRungTelemetryEvent(raw string) (brokerapi.TelemetryEvent, bool) {
	var event brokerapi.TelemetryEvent
	if json.Unmarshal([]byte(raw), &event) != nil {
		return event, false
	}
	return event, event.EventID != "" && event.Event != "" && event.ClientID != "" && event.SessionID != ""
}
