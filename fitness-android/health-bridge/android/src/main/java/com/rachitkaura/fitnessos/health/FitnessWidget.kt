package com.rachitkaura.fitnessos.health

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * Home-screen widget: today's four rings as text and one-tap buttons.
 * Data comes from the web app via FitnessHealth.setWidget(); nothing here reads health data.
 */
class FitnessWidget : AppWidgetProvider() {
    companion object {
        const val PREFS = "fitness_widget"
        const val EXTRA_ACTION = "fos_action"

        fun refreshAll(context: Context) {
            val mgr = AppWidgetManager.getInstance(context)
            val ids = mgr.getAppWidgetIds(ComponentName(context, FitnessWidget::class.java))
            if (ids.isNotEmpty()) ids.forEach { update(context, mgr, it) }
        }

        private fun launch(context: Context, action: String, code: Int): PendingIntent? {
            val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
            intent.putExtra(EXTRA_ACTION, action)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }

        fun update(context: Context, mgr: AppWidgetManager, id: Int) {
            val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val v = RemoteViews(context.packageName, R.layout.fitness_widget)
            v.setTextViewText(R.id.w_title, p.getString("title", "Fitness OS"))
            v.setTextViewText(R.id.w_ring1, p.getString("ring1", "Check-in —"))
            v.setTextViewText(R.id.w_ring2, p.getString("ring2", "Move —"))
            v.setTextViewText(R.id.w_ring3, p.getString("ring3", "Fuel —"))
            v.setTextViewText(R.id.w_ring4, p.getString("ring4", "Reset —"))
            v.setTextViewText(R.id.w_line1, p.getString("line1", "Open the app once to fill this in."))
            launch(context, "home", 1)?.let { v.setOnClickPendingIntent(R.id.w_root, it) }
            launch(context, "checkin", 2)?.let { v.setOnClickPendingIntent(R.id.w_weight, it) }
            launch(context, "train", 3)?.let { v.setOnClickPendingIntent(R.id.w_train, it) }
            mgr.updateAppWidget(id, v)
        }
    }

    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        ids.forEach { update(context, mgr, it) }
    }
}
