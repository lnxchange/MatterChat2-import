/**
 * Feature flags for controlling application behavior
 * Provides a centralized way to enable/disable features
 */

export interface FeatureConfig {
  enableDebugLogs: boolean;
  enableRealtime: boolean;
  enableAnalytics: boolean;
  enableAdvancedSecurity: boolean;
  enableFileUpload: boolean;
  enableNotifications: boolean;
  enableInputValidation: boolean;
  enablePerformanceMonitoring: boolean;
}

const defaultFeatures: FeatureConfig = {
  enableDebugLogs: import.meta.env.DEV,
  enableRealtime: true,
  enableAnalytics: false,
  enableAdvancedSecurity: true,
  enableFileUpload: true,
  enableNotifications: true,
  enableInputValidation: import.meta.env.DEV,
  enablePerformanceMonitoring: import.meta.env.DEV
};

class FeatureManager {
  private features: FeatureConfig = { ...defaultFeatures };

  /**
   * Gets the current value of a feature flag
   */
  isEnabled<K extends keyof FeatureConfig>(feature: K): FeatureConfig[K] {
    return this.features[feature];
  }

  /**
   * Sets a feature flag value
   */
  setFeature<K extends keyof FeatureConfig>(feature: K, value: FeatureConfig[K]): void {
    this.features[feature] = value;
  }

  /**
   * Gets all current feature settings
   */
  getAllFeatures(): Readonly<FeatureConfig> {
    return { ...this.features };
  }

  /**
   * Resets all features to default values
   */
  resetToDefaults(): void {
    this.features = { ...defaultFeatures };
  }
}

export const features = new FeatureManager();

/**
 * Convenience function to check if a feature is enabled
 */
export function isFeatureEnabled<K extends keyof FeatureConfig>(feature: K): FeatureConfig[K] {
  return features.isEnabled(feature);
}