package com.rachitkaura.fitnessos.health

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

class HealthRationaleActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (20 * resources.displayMetrics.density).toInt()
        val text = TextView(this).apply {
            setPadding(pad, pad, pad, pad)
            textSize = 15f
            text = "Fitness OS reads your daily steps, sleep, resting heart rate, weight and blood pressure from Health Connect (for example, what your Google Health app shares there) " +
                "to fill in your check-ins automatically.\n\n" +
                "It only reads this data. It never writes to Health Connect, never sells or shares the data, " +
                "and stores it on this device inside your Fitness OS records. If you turned on the daily Claude review, " +
                "a summary of your logs (including these values) is sent to your own private server for that review.\n\n" +
                "You can turn access off at any time in Health Connect settings."
        }
        setContentView(ScrollView(this).apply { addView(text) })
        title = "Fitness OS and your health data"
    }
}
