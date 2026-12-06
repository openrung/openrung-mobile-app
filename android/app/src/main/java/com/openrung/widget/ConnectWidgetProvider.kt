package com.openrung.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent

/**
 * The one OpenRung widget (docs/ANDROID_WIDGET.md). Exported only so the launcher can bind it; it
 * acts on nothing but the system's update and locale-change broadcasts, and both only redraw.
 * Taps go to the non-exported [WidgetActionReceiver] and [WidgetConnectActivity], so no other app
 * can start a tunnel through it.
 */
class ConnectWidgetProvider : AppWidgetProvider() {
    override fun onReceive(context: Context, intent: Intent) {
        // The device language changed: a widget following the system language is redrawn in it.
        if (intent.action == Intent.ACTION_LOCALE_CHANGED) redraw(context) else super.onReceive(context, intent)
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) = redraw(context)

    private fun redraw(context: Context) {
        OpenRungWidget.start(context)
        OpenRungWidget.render(context, force = true)
    }
}
