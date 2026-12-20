//go:build openrung_libbox

// SPDX-License-Identifier: GPL-3.0-or-later

package libbox

import "github.com/sagernet/sing-box/experimental/libbox/uiupdate"

// OpenRungUI lives in the app process, independently of any VPN session.
type OpenRungUI struct {
	updater *uiupdate.Updater
	path    string
}

func NewOpenRungUI(base, platform, build string) *OpenRungUI {
	u := uiupdate.New(base, platform, build)
	_, path := u.Launch()
	return &OpenRungUI{updater: u, path: path}
}

func (ui *OpenRungUI) BundlePath() string          { return ui.path }
func (ui *OpenRungUI) Stage(raw string)            { ui.updater.Offer(raw) }
func (ui *OpenRungUI) SetConnected(connected bool) { ui.updater.SetConnected(connected) }
func (ui *OpenRungUI) MarkHealthy()                { go ui.updater.MarkHealthy() }
