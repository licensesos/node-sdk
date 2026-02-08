import type {
  ActivationResponseData,
  ActivationDetailData,
  ActivationLicenseData,
} from '../types.js';

/**
 * Result of a license activation request.
 */
export class ActivationResult {
  readonly activation: ActivationDetailData;
  readonly license: ActivationLicenseData;

  constructor(data: ActivationResponseData) {
    this.activation = data.activation;
    this.license = data.license;
  }

  /** Whether the activation was successful. Always true if the constructor ran (API returns error otherwise). */
  isActivated(): boolean {
    return this.activation.status === 'active';
  }

  /**
   * Get the number of remaining activations, or null if no limit is set.
   */
  getRemainingActivations(): number | null {
    const limit = this.license.activation_limit;
    if (limit === null || limit === undefined) {
      return null;
    }
    return Math.max(0, limit - this.license.activation_count);
  }

  /** Serialize to a plain object. */
  toJSON(): ActivationResponseData {
    return {
      activation: this.activation,
      license: this.license,
    };
  }
}
