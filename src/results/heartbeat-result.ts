import type { HeartbeatResponseData, ActivationDetailData } from '../types.js';

/**
 * Result of a heartbeat check-in request.
 */
export class HeartbeatResult {
  readonly activation: ActivationDetailData;
  readonly nextCheckInAt: string;

  constructor(data: HeartbeatResponseData) {
    this.activation = data.activation;
    this.nextCheckInAt = data.next_check_in_at;
  }

  /** Get the next check-in date as a Date object. */
  getNextCheckInDate(): Date {
    return new Date(this.nextCheckInAt);
  }

  /** Get milliseconds until the next required check-in. */
  getMillisecondsUntilNextCheckIn(): number {
    return Math.max(0, this.getNextCheckInDate().getTime() - Date.now());
  }

  /** Serialize to a plain object. */
  toJSON(): HeartbeatResponseData {
    return {
      activation: this.activation,
      next_check_in_at: this.nextCheckInAt,
    };
  }
}
