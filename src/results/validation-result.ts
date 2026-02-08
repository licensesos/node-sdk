import type {
  ValidationResponseData,
  ValidationLicenseData,
  ValidationActivationData,
} from '../types.js';

/**
 * Result of a license validation request.
 */
export class ValidationResult {
  readonly valid: boolean;
  readonly license: ValidationLicenseData | { status: string } | undefined;
  readonly activated: boolean | undefined;
  readonly activation: ValidationActivationData | undefined;
  readonly offlineToken: string | undefined;
  readonly error: { code: string; message: string } | undefined;

  constructor(data: ValidationResponseData) {
    this.valid = data.valid;
    this.license = data.license;
    this.activated = data.activated;
    this.activation = data.activation;
    this.offlineToken = data.offline_token;
    this.error = data.error;
  }

  /** Whether the license is valid. */
  isValid(): boolean {
    return this.valid;
  }

  /** Whether the license status is 'active'. */
  isActive(): boolean {
    return this.license?.status === 'active';
  }

  /** Whether the license status is 'expired'. */
  isExpired(): boolean {
    if (this.valid && this.license && 'is_expired' in this.license) {
      return this.license.is_expired;
    }
    return this.license?.status === 'expired';
  }

  /** Whether the license status is 'revoked'. */
  isRevoked(): boolean {
    return this.license?.status === 'revoked';
  }

  /** Check if the license has a specific entitlement key. */
  hasEntitlement(key: string): boolean {
    if (!this.valid || !this.license || !('entitlements' in this.license)) {
      return false;
    }
    const entitlements = this.license.entitlements;
    if (entitlements === null || entitlements === undefined) {
      return false;
    }
    return key in entitlements;
  }

  /** Get the value of an entitlement, or a default if not present. */
  getEntitlement(key: string, defaultValue?: unknown): unknown {
    if (!this.valid || !this.license || !('entitlements' in this.license)) {
      return defaultValue;
    }
    const entitlements = this.license.entitlements;
    if (entitlements === null || entitlements === undefined) {
      return defaultValue;
    }
    return key in entitlements ? entitlements[key] : defaultValue;
  }

  /**
   * Get the number of remaining activations, or null if no limit.
   * Only available for valid licenses with full license data.
   */
  getRemainingActivations(): number | null {
    if (!this.valid || !this.license || !('activation_limit' in this.license)) {
      return null;
    }
    const limit = this.license.activation_limit;
    if (limit === null || limit === undefined) {
      return null;
    }
    return Math.max(0, limit - this.license.activation_count);
  }

  /** Serialize to a plain object. */
  toJSON(): ValidationResponseData {
    return {
      valid: this.valid,
      license: this.license,
      activated: this.activated,
      activation: this.activation,
      offline_token: this.offlineToken,
      error: this.error,
    };
  }
}
