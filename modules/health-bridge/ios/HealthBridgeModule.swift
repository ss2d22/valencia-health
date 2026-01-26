import ExpoModulesCore
import HealthKit

// Define the module that will be exposed to React Native
public class HealthBridgeModule: Module {
  // HealthKit store - lazy initialized
  private lazy var healthStore = HKHealthStore()

  // Keep track of active observers
  private var activeQueries: [HKObserverQuery] = []

  // UserDefaults key for tracking if permissions have been requested
  private let permissionsRequestedKey = "HealthBridge_PermissionsRequested"

  // ISO8601 formatter that handles fractional seconds from JavaScript
  private lazy var iso8601Formatter: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter
  }()

  // Fallback formatter without fractional seconds
  private lazy var iso8601FormatterNoFractional: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime]
    return formatter
  }()

  // Parse ISO8601 date string (with or without fractional seconds)
  private func parseISO8601Date(_ string: String) -> Date? {
    return iso8601Formatter.date(from: string) ?? iso8601FormatterNoFractional.date(from: string)
  }

  // Module definition
  public func definition() -> ModuleDefinition {
    // Module name
    Name("HealthBridge")

    // Events this module can emit
    Events("onHealthDataUpdate")

    // MARK: - Availability Check

    Function("isHealthDataAvailable") { () -> Bool in
      return HKHealthStore.isHealthDataAvailable()
    }

    Function("getDeviceTimezone") { () -> String in
      return TimeZone.current.identifier
    }

    // MARK: - Permissions

    AsyncFunction("requestPermissions") { (dataTypes: [String], promise: Promise) in
      let healthTypes = self.getHealthTypes(from: dataTypes)

      self.healthStore.requestAuthorization(toShare: nil, read: healthTypes) { success, error in
        if let error = error {
          promise.reject("ERR_PERMISSIONS", error.localizedDescription)
          return
        }

        // IMPORTANT: For READ permissions, iOS doesn't expose the actual authorization status
        // for privacy reasons. authorizationStatus(for:) only works for WRITE permissions.
        // After requestAuthorization completes successfully, we consider the user has been
        // prompted and they can choose what to share in the Health app.
        // The 'success' parameter only indicates the request completed, not that permissions were granted.

        // Store that we've requested permissions (for getPermissionStatus to check)
        if success {
          UserDefaults.standard.set(true, forKey: self.permissionsRequestedKey)
        }

        // We consider permissions "granted" if the request completed without error
        // The user may have denied some/all permissions, but we can't know - we just try to read data
        promise.resolve([
          "granted": success,
          "status": success ? "authorized" : "denied",
          "deniedTypes": [] as [String]  // Can't determine this for read permissions
        ])
      }
    }

    AsyncFunction("getPermissionStatus") { (dataTypes: [String]) -> String in
      // IMPORTANT: For READ permissions, iOS doesn't expose the actual authorization status.
      // authorizationStatus(for:) only works for WRITE permissions.
      //
      // We use UserDefaults to track if we've successfully requested permissions before.
      // If the user has never been prompted, we return "notDetermined".
      // Otherwise, we return "authorized" because we can't know if they granted/denied read access.
      // The actual data query will succeed or return empty based on what the user allowed.

      let hasRequestedPermissions = UserDefaults.standard.bool(forKey: self.permissionsRequestedKey)

      // If we've never requested permissions, return notDetermined
      // Otherwise return authorized (we can't actually know if read was granted)
      return hasRequestedPermissions ? "authorized" : "notDetermined"
    }

    // MARK: - Query Health Data

    AsyncFunction("queryHealthData") { (options: [String: Any], promise: Promise) in
      guard let startDateString = options["startDate"] as? String,
            let endDateString = options["endDate"] as? String,
            let dataTypes = options["dataTypes"] as? [String],
            let startDate = self.parseISO8601Date(startDateString),
            let endDate = self.parseISO8601Date(endDateString) else {
        promise.reject("ERR_INVALID_ARGS", "Invalid date format or missing arguments")
        return
      }

      self.queryHealthDataInternal(
        startDate: startDate,
        endDate: endDate,
        dataTypes: dataTypes
      ) { result in
        switch result {
        case .success(let data):
          promise.resolve(data)
        case .failure(let error):
          promise.reject("ERR_QUERY", error.localizedDescription)
        }
      }
    }

    AsyncFunction("queryHealthDataRange") { (options: [String: Any], promise: Promise) in
      guard let startDateString = options["startDate"] as? String,
            let endDateString = options["endDate"] as? String,
            let dataTypes = options["dataTypes"] as? [String],
            let startDate = self.parseISO8601Date(startDateString),
            let endDate = self.parseISO8601Date(endDateString) else {
        promise.reject("ERR_INVALID_ARGS", "Invalid date format or missing arguments")
        return
      }

      self.queryHealthDataRangeInternal(
        startDate: startDate,
        endDate: endDate,
        dataTypes: dataTypes
      ) { result in
        switch result {
        case .success(let data):
          promise.resolve(data)
        case .failure(let error):
          promise.reject("ERR_QUERY", error.localizedDescription)
        }
      }
    }

    // MARK: - Real-time Observation

    Function("startObserving") { (dataTypes: [String]) in
      let healthTypes = self.getHealthTypes(from: dataTypes)

      for type in healthTypes {
        let query = HKObserverQuery(sampleType: type, predicate: nil) { query, completionHandler, error in
          if let error = error {
            print("Observer query error: \(error.localizedDescription)")
            return
          }

          // When data changes, query the latest and emit event
          let now = Date()
          let startOfDay = Calendar.current.startOfDay(for: now)

          self.queryHealthDataInternal(
            startDate: startOfDay,
            endDate: now,
            dataTypes: dataTypes
          ) { result in
            if case .success(let data) = result {
              self.sendEvent("onHealthDataUpdate", data)
            }
          }

          completionHandler()
        }

        self.healthStore.execute(query)
        self.activeQueries.append(query)
      }
    }

    Function("stopObserving") { (dataTypes: [String]) in
      // Stop all active queries
      for query in self.activeQueries {
        self.healthStore.stop(query)
      }
      self.activeQueries.removeAll()
    }

    // MARK: - Settings

    AsyncFunction("openHealthSettings") { (promise: Promise) in
      if let url = URL(string: "x-apple-health://") {
        DispatchQueue.main.async {
          UIApplication.shared.open(url) { success in
            promise.resolve(success)
          }
        }
      } else {
        promise.reject("ERR_OPEN_SETTINGS", "Could not open Health app")
      }
    }
  }

  // MARK: - Internal Helper Methods

  private func getHealthTypes(from dataTypes: [String]) -> Set<HKSampleType> {
    var types = Set<HKSampleType>()

    for dataType in dataTypes {
      switch dataType {
      case "steps":
        if let type = HKObjectType.quantityType(forIdentifier: .stepCount) {
          types.insert(type)
        }
      case "activeCalories":
        if let type = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) {
          types.insert(type)
        }
      case "workouts":
        types.insert(HKObjectType.workoutType())
      case "sleep":
        if let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
          types.insert(type)
        }
      case "heartRate":
        if let type = HKObjectType.quantityType(forIdentifier: .heartRate) {
          types.insert(type)
        }
      case "hrv":
        if let type = HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN) {
          types.insert(type)
        }
      case "vo2Max":
        if let type = HKObjectType.quantityType(forIdentifier: .vo2Max) {
          types.insert(type)
        }
      default:
        break
      }
    }

    return types
  }

  private func getDataTypeIdentifier(for type: HKSampleType) -> String? {
    if let quantityType = type as? HKQuantityType {
      switch quantityType.identifier {
      case HKQuantityTypeIdentifier.stepCount.rawValue:
        return "steps"
      case HKQuantityTypeIdentifier.activeEnergyBurned.rawValue:
        return "activeCalories"
      case HKQuantityTypeIdentifier.heartRate.rawValue:
        return "heartRate"
      case HKQuantityTypeIdentifier.heartRateVariabilitySDNN.rawValue:
        return "hrv"
      case HKQuantityTypeIdentifier.vo2Max.rawValue:
        return "vo2Max"
      default:
        return nil
      }
    } else if type is HKWorkoutType {
      return "workouts"
    } else if let categoryType = type as? HKCategoryType,
              categoryType.identifier == HKCategoryTypeIdentifier.sleepAnalysis.rawValue {
      return "sleep"
    }
    return nil
  }

  private func queryHealthDataInternal(
    startDate: Date,
    endDate: Date,
    dataTypes: [String],
    completion: @escaping (Result<[String: Any], Error>) -> Void
  ) {
    var result: [String: Any] = [:]
    let group = DispatchGroup()

    // Query steps
    if dataTypes.contains("steps") {
      group.enter()
      self.querySteps(startDate: startDate, endDate: endDate) { steps in
        result["steps"] = steps
        group.leave()
      }
    }

    // Query active calories
    if dataTypes.contains("activeCalories") {
      group.enter()
      self.queryActiveCalories(startDate: startDate, endDate: endDate) { calories in
        result["activeCaloriesKcal"] = calories
        group.leave()
      }
    }

    // Query workouts
    if dataTypes.contains("workouts") {
      group.enter()
      self.queryWorkouts(startDate: startDate, endDate: endDate) { workouts in
        result["workouts"] = workouts.map { self.serializeWorkout($0) }
        result["totalWorkoutMinutes"] = workouts.reduce(0) { $0 + $1.duration / 60.0 }
        result["intensityMinutes"] = self.calculateIntensityMinutes(workouts)
        group.leave()
      }
    }

    // Query sleep
    if dataTypes.contains("sleep") {
      group.enter()
      self.querySleep(startDate: startDate, endDate: endDate) { sleepMinutes in
        result["totalSleepMinutes"] = sleepMinutes
        group.leave()
      }
    }

    // Query heart rate (resting)
    if dataTypes.contains("heartRate") {
      group.enter()
      self.queryRestingHeartRate(startDate: startDate, endDate: endDate) { hr in
        result["restingHR"] = hr
        group.leave()
      }
    }

    // Query HRV
    if dataTypes.contains("hrv") {
      group.enter()
      self.queryHRV(startDate: startDate, endDate: endDate) { hrv in
        result["hrv"] = hrv
        group.leave()
      }
    }

    // Query VO2 Max
    if dataTypes.contains("vo2Max") {
      group.enter()
      self.queryVO2Max(startDate: startDate, endDate: endDate) { vo2Max in
        result["vo2Max"] = vo2Max
        group.leave()
      }
    }

    group.notify(queue: .main) {
      completion(.success(result))
    }
  }

  private func queryHealthDataRangeInternal(
    startDate: Date,
    endDate: Date,
    dataTypes: [String],
    completion: @escaping (Result<[[String: Any]], Error>) -> Void
  ) {
    var results: [[String: Any]] = []
    let calendar = Calendar.current
    var currentDate = startDate
    let group = DispatchGroup()

    while currentDate <= endDate {
      let dayStart = calendar.startOfDay(for: currentDate)
      guard let dayEnd = calendar.date(byAdding: .day, value: 1, to: dayStart) else {
        continue
      }

      group.enter()
      let dateString = ISO8601DateFormatter().string(from: dayStart)

      self.queryHealthDataInternal(
        startDate: dayStart,
        endDate: dayEnd,
        dataTypes: dataTypes
      ) { result in
        if case .success(let data) = result {
          results.append([
            "date": dateString,
            "data": data
          ])
        }
        group.leave()
      }

      currentDate = dayEnd
    }

    group.notify(queue: .main) {
      completion(.success(results))
    }
  }

  // MARK: - Specific Query Methods

  private func querySteps(startDate: Date, endDate: Date, completion: @escaping (Int) -> Void) {
    guard let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount) else {
      completion(0)
      return
    }

    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKStatisticsQuery(quantityType: stepType, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, result, _ in
      let steps = result?.sumQuantity()?.doubleValue(for: HKUnit.count()) ?? 0
      completion(Int(steps))
    }

    healthStore.execute(query)
  }

  private func queryActiveCalories(startDate: Date, endDate: Date, completion: @escaping (Int) -> Void) {
    guard let calorieType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) else {
      completion(0)
      return
    }

    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKStatisticsQuery(quantityType: calorieType, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, result, _ in
      let calories = result?.sumQuantity()?.doubleValue(for: HKUnit.kilocalorie()) ?? 0
      completion(Int(calories))
    }

    healthStore.execute(query)
  }

  private func queryWorkouts(startDate: Date, endDate: Date, completion: @escaping ([HKWorkout]) -> Void) {
    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKSampleQuery(sampleType: .workoutType(), predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, _ in
      let workouts = samples as? [HKWorkout] ?? []
      completion(workouts)
    }

    healthStore.execute(query)
  }

  private func querySleep(startDate: Date, endDate: Date, completion: @escaping (Int) -> Void) {
    guard let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else {
      completion(0)
      return
    }

    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKSampleQuery(sampleType: sleepType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, _ in
      let sleepSamples = samples as? [HKCategorySample] ?? []
      let totalMinutes = sleepSamples
        .filter { $0.value == HKCategoryValueSleepAnalysis.asleep.rawValue || $0.value == HKCategoryValueSleepAnalysis.inBed.rawValue }
        .reduce(0) { $0 + $1.endDate.timeIntervalSince($1.startDate) / 60.0 }

      completion(Int(totalMinutes))
    }

    healthStore.execute(query)
  }

  private func queryRestingHeartRate(startDate: Date, endDate: Date, completion: @escaping (Int?) -> Void) {
    guard let hrType = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) else {
      completion(nil)
      return
    }

    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKStatisticsQuery(quantityType: hrType, quantitySamplePredicate: predicate, options: .discreteAverage) { _, result, _ in
      if let average = result?.averageQuantity()?.doubleValue(for: HKUnit(from: "count/min")) {
        completion(Int(average))
      } else {
        completion(nil)
      }
    }

    healthStore.execute(query)
  }

  private func queryHRV(startDate: Date, endDate: Date, completion: @escaping (Int?) -> Void) {
    guard let hrvType = HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN) else {
      completion(nil)
      return
    }

    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKStatisticsQuery(quantityType: hrvType, quantitySamplePredicate: predicate, options: .discreteAverage) { _, result, _ in
      if let average = result?.averageQuantity()?.doubleValue(for: HKUnit.secondUnit(with: .milli)) {
        completion(Int(average))
      } else {
        completion(nil)
      }
    }

    healthStore.execute(query)
  }

  private func queryVO2Max(startDate: Date, endDate: Date, completion: @escaping (Int?) -> Void) {
    guard let vo2MaxType = HKQuantityType.quantityType(forIdentifier: .vo2Max) else {
      completion(nil)
      return
    }

    let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

    let query = HKStatisticsQuery(quantityType: vo2MaxType, quantitySamplePredicate: predicate, options: .discreteAverage) { _, result, _ in
      if let average = result?.averageQuantity()?.doubleValue(for: HKUnit(from: "ml/kg*min")) {
        completion(Int(average))
      } else {
        completion(nil)
      }
    }

    healthStore.execute(query)
  }

  // MARK: - Serialization Helpers

  private func serializeWorkout(_ workout: HKWorkout) -> [String: Any] {
    let formatter = ISO8601DateFormatter()

    var result: [String: Any] = [
      "type": self.workoutTypeToString(workout.workoutActivityType),
      "startDate": formatter.string(from: workout.startDate),
      "endDate": formatter.string(from: workout.endDate),
      "durationMinutes": Int(workout.duration / 60.0),
      "caloriesKcal": Int(workout.totalEnergyBurned?.doubleValue(for: .kilocalorie()) ?? 0)
    ]

    if let distance = workout.totalDistance?.doubleValue(for: .meter()) {
      result["distance"] = distance
    }

    return result
  }

  private func workoutTypeToString(_ type: HKWorkoutActivityType) -> String {
    switch type {
    case .running: return "Running"
    case .cycling: return "Cycling"
    case .walking: return "Walking"
    case .swimming: return "Swimming"
    case .functionalStrengthTraining: return "Strength"
    case .traditionalStrengthTraining: return "Strength"
    case .highIntensityIntervalTraining: return "HIIT"
    case .yoga: return "Yoga"
    case .coreTraining: return "Core"
    case .flexibility: return "Flexibility"
    default: return "Other"
    }
  }

  private func calculateIntensityMinutes(_ workouts: [HKWorkout]) -> Int {
    // Count minutes from high-intensity workouts
    // HIIT, running, cycling, swimming get full credit
    // Other workouts get partial credit based on estimated intensity

    let highIntensityTypes: Set<HKWorkoutActivityType> = [
      .running, .cycling, .swimming, .highIntensityIntervalTraining,
      .rowing, .stairs, .stepTraining, .kickboxing, .martialArts
    ]

    var intensityMinutes = 0
    for workout in workouts {
      let minutes = Int(workout.duration / 60.0)

      if highIntensityTypes.contains(workout.workoutActivityType) {
        // Full credit
        intensityMinutes += minutes
      } else if workout.workoutActivityType == .functionalStrengthTraining ||
                workout.workoutActivityType == .traditionalStrengthTraining {
        // 70% credit for strength training
        intensityMinutes += Int(Double(minutes) * 0.7)
      } else {
        // 50% credit for other activities
        intensityMinutes += Int(Double(minutes) * 0.5)
      }
    }

    return intensityMinutes
  }
}
