import type { DeactivationResponseData } from '../types.js';

/**
 * Result of a license deactivation request.
 */
export class DeactivationResult {
  readonly deactivated: boolean;

  constructor(data: DeactivationResponseData) {
    this.deactivated = data.deactivated;
  }

  /** Whether the deactivation was successful. */
  isDeactivated(): boolean {
    return this.deactivated;
  }

  /** Serialize to a plain object. */
  toJSON(): DeactivationResponseData {
    return {
      deactivated: this.deactivated,
    };
  }
}
