import { requireNativeModule } from 'expo-modules-core';
import type { DailySummary, WorkoutSummary } from '../../../types/health';

export interface HealthSubscription {
  remove: () => void;
}

let HealthBridgeModule: any = null;
try {
  HealthBridgeModule = requireNativeModule('HealthBridge');
} catch (e) {
  console.warn('[HealthBridge] Failed to load native module:', e);
}

export enum HealthPermissionStatus {
  NOT_DETERMINED = 'notDetermined',
  DENIED = 'denied',
  AUTHORIZED = 'authorized',
  RESTRICTED = 'restricted',
}

export enum HealthDataType {
  STEPS = 'steps',
  ACTIVE_CALORIES = 'activeCalories',
  WORKOUTS = 'workouts',
  SLEEP = 'sleep',
  HEART_RATE = 'heartRate',
  HRV = 'hrv',
  VO2_MAX = 'vo2Max',
}

export interface HealthQueryOptions {
  startDate: Date;
  endDate: Date;
  dataTypes: HealthDataType[];
}

export interface HealthPermissionResult {
  granted: boolean;
  status: HealthPermissionStatus;
  deniedTypes?: HealthDataType[];
}

export function isNativeModuleAvailable(): boolean {
  const available = HealthBridgeModule != null && typeof HealthBridgeModule.isHealthDataAvailable === 'function';
  if (!available && HealthBridgeModule) {
    console.log('[HealthBridge] Module found but methods missing:', Object.keys(HealthBridgeModule));
  }
  return available;
}

export async function isHealthDataAvailable(): Promise<boolean> {
  if (!isNativeModuleAvailable()) {
    console.warn('[HealthBridge] Native module not available. Run with a development build.');
    return false;
  }
  return await HealthBridgeModule.isHealthDataAvailable();
}

export async function requestHealthPermissions(
  dataTypes: HealthDataType[]
): Promise<HealthPermissionResult> {
  if (!isNativeModuleAvailable()) {
    return {
      granted: false,
      status: HealthPermissionStatus.NOT_DETERMINED,
      deniedTypes: dataTypes,
    };
  }
  const result = await HealthBridgeModule.requestPermissions(dataTypes);
  return {
    granted: result.granted,
    status: result.status as HealthPermissionStatus,
    deniedTypes: result.deniedTypes,
  };
}

export async function getHealthPermissionStatus(
  dataTypes: HealthDataType[]
): Promise<HealthPermissionStatus> {
  if (!isNativeModuleAvailable()) {
    return HealthPermissionStatus.NOT_DETERMINED;
  }
  const status = await HealthBridgeModule.getPermissionStatus(dataTypes);
  return status as HealthPermissionStatus;
}

export async function queryHealthData(
  options: HealthQueryOptions
): Promise<Partial<DailySummary>> {
  if (!isNativeModuleAvailable()) {
    return {};
  }

  const result = await HealthBridgeModule.queryHealthData({
    startDate: options.startDate.toISOString(),
    endDate: options.endDate.toISOString(),
    dataTypes: options.dataTypes,
  });

  if (result.workouts) {
    result.workouts = result.workouts.map((workout: any) => ({
      ...workout,
      startDate: new Date(workout.startDate),
      endDate: new Date(workout.endDate),
    }));
  }

  return result;
}

export async function queryHealthDataRange(
  startDate: Date,
  endDate: Date,
  dataTypes: HealthDataType[]
): Promise<Array<{ date: string; data: Partial<DailySummary> }>> {
  if (!isNativeModuleAvailable()) {
    return [];
  }

  const result = await HealthBridgeModule.queryHealthDataRange({
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    dataTypes,
  });

  return result.map((day: any) => ({
    date: day.date,
    data: {
      ...day.data,
      workouts: day.data.workouts?.map((workout: any) => ({
        ...workout,
        startDate: new Date(workout.startDate),
        endDate: new Date(workout.endDate),
      })),
    },
  }));
}

export function observeHealthData(
  _dataTypes: HealthDataType[],
  _callback: (update: Partial<DailySummary>) => void
): HealthSubscription | null {
  if (!isNativeModuleAvailable()) {
    console.warn('[HealthBridge] Cannot observe health data - native module not available');
    return null;
  }

  console.warn('[HealthBridge] Real-time observation not yet implemented');
  return null;
}

export async function openHealthSettings(): Promise<void> {
  if (!isNativeModuleAvailable()) {
    console.warn('[HealthBridge] Cannot open health settings - native module not available');
    return;
  }
  await HealthBridgeModule.openHealthSettings();
}

export async function getDeviceTimezone(): Promise<string> {
  if (!isNativeModuleAvailable()) {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  return await HealthBridgeModule.getDeviceTimezone();
}

export type { DailySummary, WorkoutSummary };
