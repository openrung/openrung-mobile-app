package libbox

import "testing"

func TestProtectedWSSSocketFailsClosed(t *testing.T) {
	var gotFD int32
	for name, test := range map[string]struct {
		protector OpenRungWSSProtector
		want      bool
	}{
		"allowed": {engineProtectorFunc(func(fd int32) bool { gotFD = fd; return true }), true},
		"denied":  {engineProtectorFunc(func(int32) bool { return false }), false},
		"nil":     {nil, false},
		"panic":   {engineProtectorFunc(func(int32) bool { panic("broken platform protector") }), false},
	} {
		t.Run(name, func(t *testing.T) {
			if got := (protectedWSSSocket{protector: test.protector}).Protect(91); got != test.want {
				t.Fatalf("Protect = %v, want %v", got, test.want)
			}
		})
	}
	if gotFD != 91 {
		t.Fatalf("protector received fd %d, want 91", gotFD)
	}
}
