package com.valencia.healthbridge

import android.content.Context
import android.content.Intent
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

class HealthBridgeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context not available")

  private val healthConnectClient: HealthConnectClient by lazy {
    HealthConnectClient.getOrCreate(context)
  }

  private val coroutineScope = CoroutineScope(Dispatchers.IO)

  override fun definition() = ModuleDefinition {
    Name("HealthBridge")

    Events("onHealthDataUpdate")

    AsyncFunction("isHealthDataAvailable") { promise: Promise ->
      coroutineScope.launch {
        try {
          val availability = HealthConnectClient.getSdkStatus(context)
          promise.resolve(availability == HealthConnectClient.SDK_AVAILABLE)
        } catch (e: Exception) {
          promise.resolve(false)
        }
      }
    }

    Function("getDeviceTimezone") {
      ZoneId.systemDefault().id
    }

    AsyncFunction("requestPermissions") { dataTypes: List<String>, promise: Promise ->
      coroutineScope.launch {
        try {
          val permissions = getHealthPermissions(dataTypes)
          val grantedPermissions = healthConnectClient.permissionController.getGrantedPermissions()
          val allGranted = permissions.all { it in grantedPermissions }

          promise.resolve(
            mapOf(
              "granted" to allGranted,
              "status" to if (allGranted) "authorized" else "notDetermined",
              "requiredPermissions" to permissions.toList()
            )
          )
        } catch (e: Exception) {
          promise.reject("ERR_PERMISSIONS", e.message, e)
        }
      }
    }

    AsyncFunction("getPermissionStatus") { dataTypes: List<String>, promise: Promise ->
      coroutineScope.launch {
        try {
          val permissions = getHealthPermissions(dataTypes)
          val grantedPermissions = healthConnectClient.permissionController.getGrantedPermissions()
          val allGranted = permissions.all { it in grantedPermissions }
          promise.resolve(if (allGranted) "authorized" else "denied")
        } catch (e: Exception) {
          promise.reject("ERR_PERMISSIONS", e.message, e)
        }
      }
    }

    AsyncFunction("queryHealthData") { options: Map<String, Any>, promise: Promise ->
      coroutineScope.launch {
        try {
          val startDate = Instant.parse(options["startDate"] as String)
          val endDate = Instant.parse(options["endDate"] as String)
          @Suppress("UNCHECKED_CAST")
          val dataTypes = options["dataTypes"] as List<String>

          val result = queryHealthDataInternal(startDate, endDate, dataTypes)
          promise.resolve(result)
        } catch (e: Exception) {
          promise.reject("ERR_QUERY", e.message, e)
        }
      }
    }

    AsyncFunction("queryHealthDataRange") { options: Map<String, Any>, promise: Promise ->
      coroutineScope.launch {
        try {
          val startDate = Instant.parse(options["startDate"] as String)
          val endDate = Instant.parse(options["endDate"] as String)
          @Suppress("UNCHECKED_CAST")
          val dataTypes = options["dataTypes"] as List<String>

          val results = mutableListOf<Map<String, Any>>()
          var currentDate = startDate

          while (currentDate.isBefore(endDate)) {
            val dayEnd = currentDate.plus(1, ChronoUnit.DAYS)
            val data = queryHealthDataInternal(currentDate, dayEnd, dataTypes)

            results.add(
              mapOf(
                "date" to DateTimeFormatter.ISO_INSTANT.format(currentDate),
                "data" to data
              )
            )

            currentDate = dayEnd
          }

          promise.resolve(results)
        } catch (e: Exception) {
          promise.reject("ERR_QUERY", e.message, e)
        }
      }
    }

    Function("startObserving") { _: List<String> -> }

    Function("stopObserving") { _: List<String> -> }

    AsyncFunction("openHealthSettings") { promise: Promise ->
      try {
        val intent = Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS")
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("ERR_OPEN_SETTINGS", e.message, e)
      }
    }
  }

  private fun getHealthPermissions(dataTypes: List<String>): Set<String> {
    val permissions = mutableSetOf<String>()

    for (dataType in dataTypes) {
      when (dataType) {
        "steps" -> permissions.add(HealthPermission.getReadPermission(StepsRecord::class))
        "activeCalories" -> permissions.add(HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class))
        "workouts" -> permissions.add(HealthPermission.getReadPermission(ExerciseSessionRecord::class))
        "sleep" -> permissions.add(HealthPermission.getReadPermission(SleepSessionRecord::class))
        "heartRate" -> permissions.add(HealthPermission.getReadPermission(HeartRateRecord::class))
        "hrv" -> permissions.add(HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class))
        "vo2Max" -> permissions.add(HealthPermission.getReadPermission(Vo2MaxRecord::class))
      }
    }

    return permissions
  }

  private suspend fun queryHealthDataInternal(
    startDate: Instant,
    endDate: Instant,
    dataTypes: List<String>
  ): Map<String, Any> {
    val result = mutableMapOf<String, Any>()

    if (dataTypes.contains("steps")) {
      result["steps"] = querySteps(startDate, endDate)
    }

    if (dataTypes.contains("activeCalories")) {
      result["activeCaloriesKcal"] = queryActiveCalories(startDate, endDate)
    }

    if (dataTypes.contains("workouts")) {
      val workouts = queryWorkouts(startDate, endDate)
      result["workouts"] = workouts.map { serializeWorkout(it) }
      result["totalWorkoutMinutes"] = workouts.sumOf {
        ChronoUnit.MINUTES.between(it.startTime, it.endTime)
      }
      result["intensityMinutes"] = calculateIntensityMinutes(workouts)
    }

    if (dataTypes.contains("sleep")) {
      result["totalSleepMinutes"] = querySleep(startDate, endDate)
    }

    if (dataTypes.contains("heartRate")) {
      queryRestingHeartRate(startDate, endDate)?.let { result["restingHR"] = it }
    }

    if (dataTypes.contains("hrv")) {
      queryHRV(startDate, endDate)?.let { result["hrv"] = it }
    }

    if (dataTypes.contains("vo2Max")) {
      queryVO2Max(startDate, endDate)?.let { result["vo2Max"] = it }
    }

    return result
  }

  private suspend fun querySteps(startDate: Instant, endDate: Instant): Long {
    return try {
      val response = healthConnectClient.aggregate(
        AggregateRequest(
          metrics = setOf(StepsRecord.COUNT_TOTAL),
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )
      response[StepsRecord.COUNT_TOTAL] ?: 0L
    } catch (e: Exception) {
      0L
    }
  }

  private suspend fun queryActiveCalories(startDate: Instant, endDate: Instant): Long {
    return try {
      val response = healthConnectClient.aggregate(
        AggregateRequest(
          metrics = setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL),
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )
      response[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories?.toLong() ?: 0L
    } catch (e: Exception) {
      0L
    }
  }

  private suspend fun queryWorkouts(startDate: Instant, endDate: Instant): List<ExerciseSessionRecord> {
    return try {
      val response = healthConnectClient.readRecords(
        ReadRecordsRequest(
          recordType = ExerciseSessionRecord::class,
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )
      response.records
    } catch (e: Exception) {
      emptyList()
    }
  }

  private suspend fun querySleep(startDate: Instant, endDate: Instant): Long {
    return try {
      val response = healthConnectClient.readRecords(
        ReadRecordsRequest(
          recordType = SleepSessionRecord::class,
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )

      response.records.sumOf { session ->
        ChronoUnit.MINUTES.between(session.startTime, session.endTime)
      }
    } catch (e: Exception) {
      0L
    }
  }

  private suspend fun queryRestingHeartRate(startDate: Instant, endDate: Instant): Int? {
    return try {
      val response = healthConnectClient.readRecords(
        ReadRecordsRequest(
          recordType = HeartRateRecord::class,
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )

      val allSamples = response.records.flatMap { it.samples }
      if (allSamples.isEmpty()) {
        null
      } else {
        allSamples.map { it.beatsPerMinute }.average().toInt()
      }
    } catch (e: Exception) {
      null
    }
  }

  private suspend fun queryHRV(startDate: Instant, endDate: Instant): Int? {
    return try {
      val response = healthConnectClient.readRecords(
        ReadRecordsRequest(
          recordType = HeartRateVariabilityRmssdRecord::class,
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )

      if (response.records.isEmpty()) {
        null
      } else {
        response.records.map { it.heartRateVariabilityMillis }.average().toInt()
      }
    } catch (e: Exception) {
      null
    }
  }

  private suspend fun queryVO2Max(startDate: Instant, endDate: Instant): Int? {
    return try {
      val response = healthConnectClient.readRecords(
        ReadRecordsRequest(
          recordType = Vo2MaxRecord::class,
          timeRangeFilter = TimeRangeFilter.between(startDate, endDate)
        )
      )

      if (response.records.isEmpty()) {
        null
      } else {
        response.records.map { it.vo2MillilitersPerMinuteKilogram }.average().toInt()
      }
    } catch (e: Exception) {
      null
    }
  }

  private fun serializeWorkout(workout: ExerciseSessionRecord): Map<String, Any?> {
    val formatter = DateTimeFormatter.ISO_INSTANT

    return mapOf(
      "type" to workoutTypeToString(workout.exerciseType),
      "startDate" to formatter.format(workout.startTime),
      "endDate" to formatter.format(workout.endTime),
      "durationMinutes" to ChronoUnit.MINUTES.between(workout.startTime, workout.endTime),
      "caloriesKcal" to null,
      "distance" to null,
      "averageHeartRate" to null
    )
  }

  private fun workoutTypeToString(type: Int): String {
    return when (type) {
      ExerciseSessionRecord.EXERCISE_TYPE_RUNNING -> "Running"
      ExerciseSessionRecord.EXERCISE_TYPE_BIKING -> "Cycling"
      ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "Walking"
      ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER,
      ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL -> "Swimming"
      ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING,
      ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING -> "Strength"
      ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING -> "HIIT"
      ExerciseSessionRecord.EXERCISE_TYPE_YOGA -> "Yoga"
      ExerciseSessionRecord.EXERCISE_TYPE_PILATES -> "Pilates"
      else -> "Other"
    }
  }

  private fun calculateIntensityMinutes(workouts: List<ExerciseSessionRecord>): Long {
    val highIntensityTypes = setOf(
      ExerciseSessionRecord.EXERCISE_TYPE_RUNNING,
      ExerciseSessionRecord.EXERCISE_TYPE_BIKING,
      ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER,
      ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL,
      ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING,
      ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE,
      ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING,
      ExerciseSessionRecord.EXERCISE_TYPE_MARTIAL_ARTS
    )

    var intensityMinutes = 0L

    for (workout in workouts) {
      val minutes = ChronoUnit.MINUTES.between(workout.startTime, workout.endTime)

      when {
        highIntensityTypes.contains(workout.exerciseType) -> {
          intensityMinutes += minutes
        }
        workout.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING ||
        workout.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING -> {
          intensityMinutes += (minutes * 0.7).toLong()
        }
        else -> {
          intensityMinutes += (minutes * 0.5).toLong()
        }
      }
    }

    return intensityMinutes
  }
}
