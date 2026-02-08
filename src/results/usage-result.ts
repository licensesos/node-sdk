import type { UsageResponseData, UsageData } from '../types.js';

/**
 * Result of a usage increment request.
 */
export class UsageResult {
  readonly usage: UsageData;

  constructor(data: UsageResponseData) {
    this.usage = data.usage;
  }

  /** Whether the usage limit has been reached. */
  isLimitReached(): boolean {
    if (this.usage.max_uses === null || this.usage.max_uses === undefined) {
      return false;
    }
    return this.usage.uses_count >= this.usage.max_uses;
  }

  /**
   * Get the current usage as a percentage of the limit.
   * Returns null if no limit is set.
   */
  getUsagePercentage(): number | null {
    if (this.usage.max_uses === null || this.usage.max_uses === undefined || this.usage.max_uses === 0) {
      return null;
    }
    return Math.min(100, (this.usage.uses_count / this.usage.max_uses) * 100);
  }

  /**
   * Get the next usage reset date as a Date, or null if no reset is configured.
   */
  getResetDate(): Date | null {
    if (this.usage.uses_reset_at === null || this.usage.uses_reset_at === undefined) {
      return null;
    }
    return new Date(this.usage.uses_reset_at);
  }

  /** Serialize to a plain object. */
  toJSON(): UsageResponseData {
    return {
      usage: this.usage,
    };
  }
}
