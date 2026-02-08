import type { ActivationsResponseData, ActivationDetailData } from '../types.js';

/**
 * Result of listing activations for a license.
 */
export class ActivationsResult {
  readonly activations: ActivationDetailData[];
  readonly count: number;
  readonly limit: number | null;

  constructor(data: ActivationsResponseData) {
    this.activations = data.activations;
    this.count = data.count;
    this.limit = data.limit;
  }

  /** Get only active activations. */
  getActiveActivations(): ActivationDetailData[] {
    return this.activations.filter((a) => a.status === 'active');
  }

  /** Get the number of active activations. */
  getActiveCount(): number {
    return this.getActiveActivations().length;
  }

  /** Check if an activation with the given identifier exists. */
  hasActivation(identifier: string): boolean {
    return this.activations.some((a) => a.identifier === identifier);
  }

  /** Serialize to a plain object. */
  toJSON(): ActivationsResponseData {
    return {
      activations: this.activations,
      count: this.count,
      limit: this.limit,
    };
  }
}
