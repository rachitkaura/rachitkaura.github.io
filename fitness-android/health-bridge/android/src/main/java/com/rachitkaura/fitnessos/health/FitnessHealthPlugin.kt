package com.rachitkaura.fitnessos.health

import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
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
        HealthPermission.getReadPermission(WeightRecord::class)
    )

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

    @PluginMethod
    fun readDays(call: PluginCall) {
        val days = (call.getInt("days") ?: 14).coerceIn(1, 60)
        val client = clientOrNull()
        if (client == null) {
            call.reject("Health Connect is not available on this phone.")
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                val zone = ZoneId.systemDefault()
                val today = LocalDate.now(zone)
                val rows = JSArray()
                for (i in (days - 1) downTo 0) {
                    val day = today.minusDays(i.toLong())
                    val start = day.atStartOfDay(zone).toInstant()
                    val end = day.plusDays(1).atStartOfDay(zone).toInstant()
                    val range = TimeRangeFilter.between(start, end)
                    val row = JSObject()
                    row.put("date", day.toString())

                    if (granted.contains(HealthPermission.getReadPermission(StepsRecord::class))) {
                        val agg = client.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), range))
                        agg[StepsRecord.COUNT_TOTAL]?.let { row.put("steps", it) }
                    }
                    if (granted.contains(HealthPermission.getReadPermission(SleepSessionRecord::class))) {
                        // Sleep that ended on this day (overnight sleep is credited to the wake-up date).
                        val sessions = client.readRecords(
                            ReadRecordsRequest(SleepSessionRecord::class,
                                TimeRangeFilter.between(start.minus(Duration.ofHours(18)), end))
                        ).records.filter { !it.endTime.isBefore(start) && it.endTime.isBefore(end) }
                        val minutes = sessions.sumOf { Duration.between(it.startTime, it.endTime).toMinutes() }
                        if (minutes > 0) row.put("sleepHours", Math.round(minutes / 60.0 * 4) / 4.0)
                    }
                    if (granted.contains(HealthPermission.getReadPermission(RestingHeartRateRecord::class))) {
                        val rhr = client.readRecords(ReadRecordsRequest(RestingHeartRateRecord::class, range)).records
                            .maxByOrNull { it.time }
                        rhr?.let { row.put("restingHeartRate", it.beatsPerMinute) }
                    }
                    if (granted.contains(HealthPermission.getReadPermission(WeightRecord::class))) {
                        val w = client.readRecords(ReadRecordsRequest(WeightRecord::class, range)).records
                            .maxByOrNull { it.time }
                        w?.let { row.put("weightLb", Math.round(it.weight.inPounds * 10) / 10.0) }
                    }
                    rows.put(row)
                }
                call.resolve(JSObject().put("days", rows))
            } catch (e: Exception) {
                call.reject("Could not read Health Connect data: " + (e.message ?: "unknown error"), null, e)
            }
        }
    }
}
