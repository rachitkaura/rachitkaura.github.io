package com.rachitkaura.fitnessos.health

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.LocalDate
import java.time.ZoneId

/**
 * Read-only Health Connect bridge. Returns one row per local calendar day:
 * steps (aggregated, de-duplicated by Health Connect), sleep hours (sessions
 * that ended that day), resting heart rate and weight (latest that day, lb).
 */
@CapacitorPlugin(name = "FitnessHealth")
class FitnessHealthPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val contract = PermissionController.createRequestPermissionResultContract()
    private val permissions = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BloodPressureRecord::class),
        HealthPermission.getReadPermission(BodyFatRecord::class)
    )

    /** Home-screen widget: the web app pushes today's numbers here. */
    @PluginMethod
    fun setWidget(call: PluginCall) {
        val prefs = context.getSharedPreferences(FitnessWidget.PREFS, Context.MODE_PRIVATE).edit()
        listOf("title", "line1", "line2", "line3", "ring1", "ring2", "ring3", "ring4").forEach { k ->
            call.getString(k)?.let { prefs.putString(k, it.take(80)) }
        }
        prefs.putLong("updated", System.currentTimeMillis()).apply()
        FitnessWidget.refreshAll(context)
        call.resolve()
    }

    /** Action the app was opened with from the widget (checkin, train, protein), then cleared. */
    @PluginMethod
    fun takeLaunchAction(call: PluginCall) {
        val intent = activity?.intent
        val a = intent?.getStringExtra(FitnessWidget.EXTRA_ACTION)
        if (a != null) intent?.removeExtra(FitnessWidget.EXTRA_ACTION)
        call.resolve(JSObject().put("action", a))
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        val a = intent.getStringExtra(FitnessWidget.EXTRA_ACTION) ?: return
        intent.removeExtra(FitnessWidget.EXTRA_ACTION)
        notifyListeners("widgetAction", JSObject().put("action", a))
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        scope.cancel()
    }

    private fun statusName(status: Int) = when (status) {
        HealthConnectClient.SDK_AVAILABLE -> "available"
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
        else -> "unavailable"
    }

    private fun clientOrNull(): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE)
            HealthConnectClient.getOrCreate(context) else null

    private fun grantedPayload(granted: Set<String>): JSObject {
        val out = JSObject()
        out.put("steps", granted.contains(HealthPermission.getReadPermission(StepsRecord::class)))
        out.put("sleep", granted.contains(HealthPermission.getReadPermission(SleepSessionRecord::class)))
        out.put("restingHeartRate", granted.contains(HealthPermission.getReadPermission(RestingHeartRateRecord::class)))
        out.put("weight", granted.contains(HealthPermission.getReadPermission(WeightRecord::class)))
        out.put("bloodPressure", granted.contains(HealthPermission.getReadPermission(BloodPressureRecord::class)))
        out.put("bodyFat", granted.contains(HealthPermission.getReadPermission(BodyFatRecord::class)))
        out.put("any", granted.any { permissions.contains(it) })
        return out
    }

    @PluginMethod
    fun status(call: PluginCall) {
        val sdk = HealthConnectClient.getSdkStatus(context)
        val result = JSObject()
        result.put("availability", statusName(sdk))
        val client = clientOrNull()
        if (client == null) {
            result.put("granted", grantedPayload(emptySet()))
            call.resolve(result)
            return
        }
        scope.launch {
            try {
                result.put("granted", grantedPayload(client.permissionController.getGrantedPermissions()))
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Could not read Health Connect permissions.", null, e)
            }
        }
    }

    @PluginMethod
    fun requestAccess(call: PluginCall) {
        val client = clientOrNull()
        if (client == null) {
            call.reject("Health Connect is not available on this phone.")
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.containsAll(permissions)) {
                    call.resolve(JSObject().put("granted", grantedPayload(granted)))
                    return@launch
                }
                startActivityForResult(call, contract.createIntent(context, permissions), "onPermissionResult")
            } catch (e: Exception) {
                call.reject("Could not open the Health Connect permission screen.", null, e)
            }
        }
    }

    @ActivityCallback
    private fun onPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val client = clientOrNull() ?: run { call.reject("Health Connect is not available."); return }
        scope.launch {
            try {
                call.resolve(JSObject().put("granted", grantedPayload(client.permissionController.getGrantedPermissions())))
            } catch (e: Exception) {
                call.reject("Could not confirm Health Connect permissions.", null, e)
            }
        }
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        try {
            val intent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) {
            try {
                val store = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata"))
                store.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(store)
                call.resolve()
            } catch (e2: Exception) {
                call.reject("Could not open Health Connect.", null, e2)
            }
        }
    }

    private fun appLabel(pkg: String): String = try {
        val pm = context.packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (e: Exception) { pkg }

    private suspend fun <T : Record> readAll(type: kotlin.reflect.KClass<T>, range: TimeRangeFilter): List<T> {
        val out = mutableListOf<T>()
        var token: String? = null
        do {
            val res = client!!.readRecords(ReadRecordsRequest(type, range, pageSize = 1000, pageToken = token))
            out.addAll(res.records)
            token = res.pageToken
        } while (token != null && out.size < 20000)
        return out
    }

    private var client: HealthConnectClient? = null

    private fun sourceRow(map: MutableMap<String, JSObject>, pkg: String): JSObject =
        map.getOrPut(pkg) { JSObject().put("package", pkg) }

    /**
     * One row per local day. Each row has "sources": values per app that wrote them
     * (package name and display label), so the web app can prefer Google Health.
     * Steps are summed per source; sleep is sessions that ended that day; resting HR,
     * weight and blood pressure are the latest of the day.
     */
    @PluginMethod
    fun readDays(call: PluginCall) {
        val days = (call.getInt("days") ?: 14).coerceIn(1, 60)
        client = clientOrNull()
        if (client == null) {
            call.reject("Health Connect is not available on this phone.")
            return
        }
        scope.launch {
            try {
                val c = client!!
                val granted = c.permissionController.getGrantedPermissions()
                fun has(k: kotlin.reflect.KClass<out Record>) = granted.contains(HealthPermission.getReadPermission(k))
                val zone = ZoneId.systemDefault()
                val today = LocalDate.now(zone)
                val rows = JSArray()
                val labels = JSObject()
                for (i in (days - 1) downTo 0) {
                    val day = today.minusDays(i.toLong())
                    val start = day.atStartOfDay(zone).toInstant()
                    val end = day.plusDays(1).atStartOfDay(zone).toInstant()
                    val range = TimeRangeFilter.between(start, end)
                    val src = mutableMapOf<String, JSObject>()
                    val row = JSObject().put("date", day.toString())

                    if (has(StepsRecord::class)) {
                        readAll(StepsRecord::class, range).groupBy { it.metadata.dataOrigin.packageName }
                            .forEach { (pkg, recs) -> sourceRow(src, pkg).put("steps", recs.sumOf { it.count }) }
                        c.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), range))[StepsRecord.COUNT_TOTAL]
                            ?.let { row.put("steps", it) }
                    }
                    if (has(SleepSessionRecord::class)) {
                        readAll(SleepSessionRecord::class, TimeRangeFilter.between(start.minus(Duration.ofHours(18)), end))
                            .filter { !it.endTime.isBefore(start) && it.endTime.isBefore(end) }
                            .groupBy { it.metadata.dataOrigin.packageName }
                            .forEach { (pkg, recs) ->
                                val min = recs.sumOf { Duration.between(it.startTime, it.endTime).toMinutes() }
                                if (min > 0) sourceRow(src, pkg).put("sleepHours", Math.round(min / 60.0 * 100) / 100.0)
                            }
                    }
                    if (has(RestingHeartRateRecord::class)) {
                        readAll(RestingHeartRateRecord::class, range).groupBy { it.metadata.dataOrigin.packageName }
                            .forEach { (pkg, recs) -> recs.maxByOrNull { it.time }?.let { sourceRow(src, pkg).put("restingHeartRate", it.beatsPerMinute) } }
                    }
                    if (has(WeightRecord::class)) {
                        readAll(WeightRecord::class, range).groupBy { it.metadata.dataOrigin.packageName }
                            .forEach { (pkg, recs) -> recs.maxByOrNull { it.time }?.let { sourceRow(src, pkg).put("weightLb", Math.round(it.weight.inPounds * 10) / 10.0) } }
                    }
                    if (has(BloodPressureRecord::class)) {
                        readAll(BloodPressureRecord::class, range).groupBy { it.metadata.dataOrigin.packageName }
                            .forEach { (pkg, recs) -> recs.maxByOrNull { it.time }?.let {
                                sourceRow(src, pkg).put("systolic", Math.round(it.systolic.inMillimetersOfMercury))
                                    .put("diastolic", Math.round(it.diastolic.inMillimetersOfMercury))
                            } }
                    }
                    if (has(BodyFatRecord::class)) {
                        readAll(BodyFatRecord::class, range).groupBy { it.metadata.dataOrigin.packageName }
                            .forEach { (pkg, recs) -> recs.maxByOrNull { it.time }?.let { sourceRow(src, pkg).put("bodyFat", Math.round(it.percentage.value * 10) / 10.0) } }
                    }
                    val arr = JSArray()
                    src.forEach { (pkg, o) ->
                        if (!labels.has(pkg)) labels.put(pkg, appLabel(pkg))
                        arr.put(o.put("label", labels.getString(pkg)))
                    }
                    row.put("sources", arr)
                    rows.put(row)
                }
                call.resolve(JSObject().put("days", rows).put("labels", labels))
            } catch (e: Exception) {
                call.reject("Could not read Health Connect data: " + (e.message ?: "unknown error"), null, e)
            }
        }
    }
}
