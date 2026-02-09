// Core client
export { LicensesOSClient } from './client.js';

// Offline validation
export { OfflineValidator } from './offline-validator.js';

// Machine ID helpers
export { getMachineId, getMachineIdSync } from './machine-id.js';

// Error classes
export { LicensesOSError, ApiError, NetworkError } from './errors.js';

// Result classes
export {
  ValidationResult,
  ActivationResult,
  DeactivationResult,
  ActivationsResult,
  HeartbeatResult,
  UsageResult,
  OfflineValidationResult,
} from './results/index.js';

// Type exports
export type {
  LicensesOSClientConfig,
  ApiEnvelope,
  ValidationResponseData,
  ValidationLicenseData,
  ValidationActivationData,
  ActivationResponseData,
  ActivationDetailData,
  ActivationLicenseData,
  DeactivationResponseData,
  ActivationsResponseData,
  HeartbeatResponseData,
  UsageResponseData,
  UsageData,
  OfflineTokenPayload,
} from './types.js';
