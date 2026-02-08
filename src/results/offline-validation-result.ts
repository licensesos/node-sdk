import type { OfflineTokenPayload } from '../types.js';

/**
 * Result of offline token validation.
 */
export class OfflineValidationResult {
  readonly valid: boolean;
  readonly status: string;
  readonly errorCode: string | null;
  readonly licenseId: string | null;
  readonly entitlements: Record<string, unknown> | null;
  readonly expiresAt: string | null;
  readonly activationLimit: number | null;
  readonly activationCount: number;
  readonly identifier: string | null;
  readonly activated: boolean;
  readonly issuedAt: number;
  readonly expiresAtTimestamp: number;
  readonly ttl: number;
  readonly usesCount: number;
  readonly maxUses: number | null;

  private constructor(params: {
    valid: boolean;
    status: string;
    errorCode: string | null;
    licenseId: string | null;
    entitlements: Record<string, unknown> | null;
    expiresAt: string | null;
    activationLimit: number | null;
    activationCount: number;
    identifier: string | null;
    activated: boolean;
    issuedAt: number;
    expiresAtTimestamp: number;
    ttl: number;
    usesCount: number;
    maxUses: number | null;
  }) {
    this.valid = params.valid;
    this.status = params.status;
    this.errorCode = params.errorCode;
    this.licenseId = params.licenseId;
    this.entitlements = params.entitlements;
    this.expiresAt = params.expiresAt;
    this.activationLimit = params.activationLimit;
    this.activationCount = params.activationCount;
    this.identifier = params.identifier;
    this.activated = params.activated;
    this.issuedAt = params.issuedAt;
    this.expiresAtTimestamp = params.expiresAtTimestamp;
    this.ttl = params.ttl;
    this.usesCount = params.usesCount;
    this.maxUses = params.maxUses;
  }

  /** Create a result for an invalid token (format, signature, etc.). */
  static invalid(errorCode: string): OfflineValidationResult {
    return new OfflineValidationResult({
      valid: false,
      status: 'unknown',
      errorCode,
      licenseId: null,
      entitlements: null,
      expiresAt: null,
      activationLimit: null,
      activationCount: 0,
      identifier: null,
      activated: false,
      issuedAt: 0,
      expiresAtTimestamp: 0,
      ttl: 0,
      usesCount: 0,
      maxUses: null,
    });
  }

  /** Create a result for an expired token (signature was valid but token has expired). */
  static expired(payload: OfflineTokenPayload): OfflineValidationResult {
    return OfflineValidationResult.fromPayload(payload, false, 'TOKEN_EXPIRED');
  }

  /** Create a result from a decoded token payload. */
  static fromPayload(
    payload: OfflineTokenPayload,
    valid: boolean,
    errorCode: string | null = null,
  ): OfflineValidationResult {
    return new OfflineValidationResult({
      valid,
      status: payload.status ?? 'unknown',
      errorCode,
      licenseId: payload.license_id ?? null,
      entitlements: payload.entitlements ?? null,
      expiresAt: payload.expires_at ?? null,
      activationLimit: payload.activation_limit ?? null,
      activationCount: payload.activation_count ?? 0,
      identifier: payload.identifier ?? null,
      activated: payload.activated ?? false,
      issuedAt: payload.iat ?? 0,
      expiresAtTimestamp: payload.exp ?? 0,
      ttl: payload.ttl ?? 0,
      usesCount: payload.uses_count ?? 0,
      maxUses: payload.max_uses ?? null,
    });
  }

  /** Whether the offline token is valid (signature OK and not expired). */
  isValid(): boolean {
    return this.valid;
  }

  /** Whether the offline token has expired. */
  isExpired(): boolean {
    return this.expiresAtTimestamp < Math.floor(Date.now() / 1000);
  }

  /** Get the number of seconds remaining before the token expires. */
  remainingSeconds(): number {
    return Math.max(0, this.expiresAtTimestamp - Math.floor(Date.now() / 1000));
  }

  /** Serialize to a plain object. */
  toJSON(): Record<string, unknown> {
    return {
      valid: this.valid,
      status: this.status,
      error_code: this.errorCode,
      license_id: this.licenseId,
      entitlements: this.entitlements,
      expires_at: this.expiresAt,
      activation_limit: this.activationLimit,
      activation_count: this.activationCount,
      identifier: this.identifier,
      activated: this.activated,
      issued_at: this.issuedAt,
      expires_at_timestamp: this.expiresAtTimestamp,
      ttl: this.ttl,
      uses_count: this.usesCount,
      max_uses: this.maxUses,
    };
  }
}
