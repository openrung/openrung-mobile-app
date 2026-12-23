package libbox

// OpenRungWSSProtector is implemented by Android's VpnService. Protect must
// delegate to VpnService.protect(fd). Returning false prevents the socket from
// connecting; the shared modules never retry without protection. Protect runs
// synchronously inside a dial and must not call back into the engine.
type OpenRungWSSProtector interface {
	Protect(fd int32) bool
}

type protectedWSSSocket struct {
	protector OpenRungWSSProtector
}

func (p protectedWSSSocket) Protect(fd int32) (allowed bool) {
	if p.protector == nil {
		return false
	}
	// A broken Java/Kotlin implementation, including a typed-nil proxy, must
	// fail closed rather than escaping protection through a panic.
	defer func() {
		if recover() != nil {
			allowed = false
		}
	}()
	return p.protector.Protect(fd)
}
