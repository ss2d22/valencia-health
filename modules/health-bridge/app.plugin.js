const {
  withInfoPlist,
  withEntitlementsPlist,
  withAndroidManifest,
} = require('@expo/config-plugins');

module.exports = function withHealthBridge(config) {
  if (!config.android) {
    config.android = {};
  }
  config.android.minSdkVersion = Math.max(config.android.minSdkVersion || 24, 26);

  config = withInfoPlist(config, (config) => {
    config.modResults.NSHealthShareUsageDescription =
      config.modResults.NSHealthShareUsageDescription ||
      'Valencia Health needs access to your health data to track your daily activity, workouts, and sleep for your health duels.';

    config.modResults.NSHealthUpdateUsageDescription =
      config.modResults.NSHealthUpdateUsageDescription ||
      'Valencia Health needs to update your health data.';

    return config;
  });

  config = withEntitlementsPlist(config, (config) => {
    config.modResults['com.apple.developer.healthkit'] = true;
    return config;
  });

  config = withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults.manifest;

    if (!androidManifest['uses-permission']) {
      androidManifest['uses-permission'] = [];
    }

    const permissions = [
      'android.permission.health.READ_STEPS',
      'android.permission.health.READ_ACTIVE_CALORIES_BURNED',
      'android.permission.health.READ_EXERCISE',
      'android.permission.health.READ_SLEEP',
      'android.permission.health.READ_HEART_RATE',
      'android.permission.health.READ_HEART_RATE_VARIABILITY',
      'android.permission.health.READ_VO2_MAX',
    ];

    for (const permission of permissions) {
      if (
        !androidManifest['uses-permission'].find(
          (p) => p.$['android:name'] === permission
        )
      ) {
        androidManifest['uses-permission'].push({
          $: {
            'android:name': permission,
          },
        });
      }
    }

    const application = androidManifest.application[0];
    if (!application.activity) {
      application.activity = [];
    }

    let mainActivity = application.activity.find((activity) =>
      activity['intent-filter']?.some(
        (filter) =>
          filter.action?.some(
            (action) =>
              action.$['android:name'] === 'android.intent.action.MAIN'
          )
      )
    );

    if (mainActivity) {
      if (!mainActivity['intent-filter']) {
        mainActivity['intent-filter'] = [];
      }

      const hasRationaleFilter = mainActivity['intent-filter'].some(
        (filter) =>
          filter.action?.some(
            (action) =>
              action.$['android:name'] ===
              'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE'
          )
      );

      if (!hasRationaleFilter) {
        mainActivity['intent-filter'].push({
          action: [
            {
              $: {
                'android:name':
                  'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE',
              },
            },
          ],
        });
      }

      const hasPermissionUsageFilter = mainActivity['intent-filter'].some(
        (filter) =>
          filter.action?.some(
            (action) =>
              action.$['android:name'] === 'android.intent.action.VIEW_PERMISSION_USAGE'
          ) &&
          filter.category?.some(
            (cat) =>
              cat.$['android:name'] === 'android.intent.category.HEALTH_PERMISSIONS'
          )
      );

      if (!hasPermissionUsageFilter) {
        mainActivity['intent-filter'].push({
          action: [
            {
              $: {
                'android:name': 'android.intent.action.VIEW_PERMISSION_USAGE',
              },
            },
          ],
          category: [
            {
              $: {
                'android:name': 'android.intent.category.HEALTH_PERMISSIONS',
              },
            },
          ],
        });
      }
    }

    if (!androidManifest.queries) {
      androidManifest.queries = [];
    }

    const healthConnectPackage = 'com.google.android.apps.healthdata';
    const hasHealthConnectQuery = androidManifest.queries.some((query) =>
      query.package?.some(
        (pkg) => pkg.$['android:name'] === healthConnectPackage
      )
    );

    if (!hasHealthConnectQuery) {
      androidManifest.queries.push({
        package: [
          {
            $: {
              'android:name': healthConnectPackage,
            },
          },
        ],
      });
    }

    return config;
  });

  return config;
};
