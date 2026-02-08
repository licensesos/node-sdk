import { describe, it, expect, vi, afterEach } from 'vitest';
import { ValidationResult } from '../src/results/validation-result.js';
import { ActivationResult } from '../src/results/activation-result.js';
import { DeactivationResult } from '../src/results/deactivation-result.js';
import { ActivationsResult } from '../src/results/activations-result.js';
import { HeartbeatResult } from '../src/results/heartbeat-result.js';
import { UsageResult } from '../src/results/usage-result.js';
import { OfflineValidationResult } from '../src/results/offline-validation-result.js';

// ---------------------------------------------------------------------------
// ValidationResult
// ---------------------------------------------------------------------------
describe('ValidationResult', () => {
  const validData = {
    valid: true,
    license: {
      id: 'lic_123',
      status: 'active',
      entitlements: { pro: true, seats: 5 },
      expires_at: '2025-12-31T00:00:00+00:00',
      is_expired: false,
      activation_limit: 3,
      activation_count: 1,
      uses_count: 10,
      max_uses: 100,
      uses_remaining: 90,
      usage_reset_interval: 'monthly',
      uses_reset_at: '2025-02-01T00:00:00+00:00',
    },
    activated: true,
    activation: {
      id: 'act_456',
      identifier: 'example.com',
      last_seen_at: '2025-01-15T12:00:00+00:00',
    },
    offline_token: 'some.token',
  };

  const invalidData = {
    valid: false,
    error: { code: 'LICENSE_NOT_FOUND', message: 'License not found' },
  };

  it('parses a valid response', () => {
    const result = new ValidationResult(validData);
    expect(result.isValid()).toBe(true);
    expect(result.isActive()).toBe(true);
    expect(result.isExpired()).toBe(false);
    expect(result.isRevoked()).toBe(false);
    expect(result.activated).toBe(true);
    expect(result.offlineToken).toBe('some.token');
  });

  it('parses an invalid response', () => {
    const result = new ValidationResult(invalidData);
    expect(result.isValid()).toBe(false);
    expect(result.error?.code).toBe('LICENSE_NOT_FOUND');
  });

  it('handles entitlement lookups', () => {
    const result = new ValidationResult(validData);
    expect(result.hasEntitlement('pro')).toBe(true);
    expect(result.hasEntitlement('missing')).toBe(false);
    expect(result.getEntitlement('seats')).toBe(5);
    expect(result.getEntitlement('missing', 'default')).toBe('default');
  });

  it('returns null entitlements for invalid result', () => {
    const result = new ValidationResult(invalidData);
    expect(result.hasEntitlement('pro')).toBe(false);
    expect(result.getEntitlement('pro', 'default')).toBe('default');
  });

  it('calculates remaining activations', () => {
    const result = new ValidationResult(validData);
    expect(result.getRemainingActivations()).toBe(2); // limit 3 - count 1
  });

  it('returns null remaining activations when no limit', () => {
    const data = {
      ...validData,
      license: { ...validData.license, activation_limit: null },
    };
    const result = new ValidationResult(data);
    expect(result.getRemainingActivations()).toBeNull();
  });

  it('isExpired reads is_expired from full license data', () => {
    const data = {
      valid: true,
      license: { ...validData.license, is_expired: true, status: 'active' },
    };
    const result = new ValidationResult(data);
    expect(result.isExpired()).toBe(true);
  });

  it('isExpired falls back to status for invalid response', () => {
    const data = {
      valid: false,
      license: { status: 'expired' },
      error: { code: 'LICENSE_EXPIRED', message: 'License has expired' },
    };
    const result = new ValidationResult(data);
    expect(result.isExpired()).toBe(true);
  });

  it('serializes to JSON matching the input shape', () => {
    const result = new ValidationResult(validData);
    const json = result.toJSON();
    expect(json.valid).toBe(true);
    expect(json.offline_token).toBe('some.token');
    expect(json.activation?.identifier).toBe('example.com');
  });
});

// ---------------------------------------------------------------------------
// ActivationResult
// ---------------------------------------------------------------------------
describe('ActivationResult', () => {
  const data = {
    activation: {
      id: 'act_123',
      identifier: 'device-abc',
      label: 'My Laptop',
      status: 'active',
      activated_at: '2025-01-15T12:00:00+00:00',
      last_seen_at: null,
      metadata: { os: 'linux' },
    },
    license: {
      id: 'lic_123',
      status: 'active',
      entitlements: null,
      expires_at: null,
      activation_count: 2,
      activation_limit: 5,
    },
  };

  it('reports activated status', () => {
    const result = new ActivationResult(data);
    expect(result.isActivated()).toBe(true);
  });

  it('calculates remaining activations', () => {
    const result = new ActivationResult(data);
    expect(result.getRemainingActivations()).toBe(3); // 5 - 2
  });

  it('returns null when no activation limit', () => {
    const noLimit = {
      ...data,
      license: { ...data.license, activation_limit: null },
    };
    const result = new ActivationResult(noLimit);
    expect(result.getRemainingActivations()).toBeNull();
  });

  it('serializes to JSON', () => {
    const result = new ActivationResult(data);
    const json = result.toJSON();
    expect(json.activation.identifier).toBe('device-abc');
    expect(json.license.activation_count).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// DeactivationResult
// ---------------------------------------------------------------------------
describe('DeactivationResult', () => {
  it('reports deactivation success', () => {
    const result = new DeactivationResult({ deactivated: true });
    expect(result.isDeactivated()).toBe(true);
  });

  it('serializes to JSON', () => {
    const result = new DeactivationResult({ deactivated: true });
    expect(result.toJSON()).toEqual({ deactivated: true });
  });
});

// ---------------------------------------------------------------------------
// ActivationsResult
// ---------------------------------------------------------------------------
describe('ActivationsResult', () => {
  const data = {
    activations: [
      {
        id: 'act_1',
        identifier: 'device-a',
        label: null,
        status: 'active',
        activated_at: '2025-01-01T00:00:00+00:00',
        last_seen_at: null,
        metadata: null,
      },
      {
        id: 'act_2',
        identifier: 'device-b',
        label: 'Test',
        status: 'active',
        activated_at: '2025-01-02T00:00:00+00:00',
        last_seen_at: null,
        metadata: null,
      },
    ],
    count: 2,
    limit: 5,
  };

  it('returns active activations', () => {
    const result = new ActivationsResult(data);
    expect(result.getActiveActivations()).toHaveLength(2);
    expect(result.getActiveCount()).toBe(2);
  });

  it('checks for an activation by identifier', () => {
    const result = new ActivationsResult(data);
    expect(result.hasActivation('device-a')).toBe(true);
    expect(result.hasActivation('device-c')).toBe(false);
  });

  it('serializes to JSON', () => {
    const result = new ActivationsResult(data);
    const json = result.toJSON();
    expect(json.count).toBe(2);
    expect(json.limit).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// HeartbeatResult
// ---------------------------------------------------------------------------
describe('HeartbeatResult', () => {
  const futureDate = new Date(Date.now() + 3600_000).toISOString(); // 1 hour from now

  const data = {
    activation: {
      id: 'act_123',
      identifier: 'device-abc',
      label: null,
      status: 'active',
      activated_at: '2025-01-15T12:00:00+00:00',
      last_seen_at: new Date().toISOString(),
      metadata: null,
    },
    next_check_in_at: futureDate,
  };

  it('returns the next check-in date', () => {
    const result = new HeartbeatResult(data);
    expect(result.getNextCheckInDate()).toBeInstanceOf(Date);
    expect(result.getNextCheckInDate().toISOString()).toBe(futureDate);
  });

  it('calculates milliseconds until next check-in', () => {
    const result = new HeartbeatResult(data);
    const ms = result.getMillisecondsUntilNextCheckIn();
    // Should be roughly 1 hour (3600000ms), give or take a few hundred ms for execution time
    expect(ms).toBeGreaterThan(3_500_000);
    expect(ms).toBeLessThanOrEqual(3_600_000);
  });

  it('returns 0 if next check-in is in the past', () => {
    const pastData = {
      ...data,
      next_check_in_at: '2020-01-01T00:00:00+00:00',
    };
    const result = new HeartbeatResult(pastData);
    expect(result.getMillisecondsUntilNextCheckIn()).toBe(0);
  });

  it('serializes to JSON', () => {
    const result = new HeartbeatResult(data);
    const json = result.toJSON();
    expect(json.next_check_in_at).toBe(futureDate);
  });
});

// ---------------------------------------------------------------------------
// UsageResult
// ---------------------------------------------------------------------------
describe('UsageResult', () => {
  it('detects when limit is reached', () => {
    const result = new UsageResult({
      usage: {
        uses_count: 100,
        max_uses: 100,
        uses_remaining: 0,
        usage_reset_interval: null,
        uses_reset_at: null,
      },
    });
    expect(result.isLimitReached()).toBe(true);
  });

  it('returns false for limit reached when no max', () => {
    const result = new UsageResult({
      usage: {
        uses_count: 999,
        max_uses: null,
        uses_remaining: null,
        usage_reset_interval: null,
        uses_reset_at: null,
      },
    });
    expect(result.isLimitReached()).toBe(false);
  });

  it('calculates usage percentage', () => {
    const result = new UsageResult({
      usage: {
        uses_count: 75,
        max_uses: 100,
        uses_remaining: 25,
        usage_reset_interval: 'monthly',
        uses_reset_at: '2025-02-01T00:00:00+00:00',
      },
    });
    expect(result.getUsagePercentage()).toBe(75);
  });

  it('returns null percentage when no max', () => {
    const result = new UsageResult({
      usage: {
        uses_count: 50,
        max_uses: null,
        uses_remaining: null,
        usage_reset_interval: null,
        uses_reset_at: null,
      },
    });
    expect(result.getUsagePercentage()).toBeNull();
  });

  it('caps percentage at 100', () => {
    const result = new UsageResult({
      usage: {
        uses_count: 150,
        max_uses: 100,
        uses_remaining: 0,
        usage_reset_interval: null,
        uses_reset_at: null,
      },
    });
    expect(result.getUsagePercentage()).toBe(100);
  });

  it('returns the reset date', () => {
    const resetDate = '2025-02-01T00:00:00+00:00';
    const result = new UsageResult({
      usage: {
        uses_count: 10,
        max_uses: 100,
        uses_remaining: 90,
        usage_reset_interval: 'monthly',
        uses_reset_at: resetDate,
      },
    });
    expect(result.getResetDate()).toBeInstanceOf(Date);
  });

  it('returns null reset date when not configured', () => {
    const result = new UsageResult({
      usage: {
        uses_count: 10,
        max_uses: null,
        uses_remaining: null,
        usage_reset_interval: null,
        uses_reset_at: null,
      },
    });
    expect(result.getResetDate()).toBeNull();
  });

  it('serializes to JSON', () => {
    const usageData = {
      uses_count: 10,
      max_uses: 100,
      uses_remaining: 90,
      usage_reset_interval: 'monthly' as const,
      uses_reset_at: '2025-02-01T00:00:00+00:00',
    };
    const result = new UsageResult({ usage: usageData });
    expect(result.toJSON()).toEqual({ usage: usageData });
  });
});

// ---------------------------------------------------------------------------
// OfflineValidationResult
// ---------------------------------------------------------------------------
describe('OfflineValidationResult', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const payload = {
    license_id: 'lic_123',
    status: 'active',
    entitlements: { pro: true },
    expires_at: '2025-12-31T00:00:00+00:00',
    activation_limit: 3,
    activation_count: 1,
    identifier: 'example.com',
    activated: true,
    uses_count: 10,
    max_uses: 100,
    iat: Math.floor(Date.now() / 1000) - 60,
    exp: Math.floor(Date.now() / 1000) + 3600,
    ttl: 3660,
  };

  it('creates a valid result from payload', () => {
    const result = OfflineValidationResult.fromPayload(payload, true);
    expect(result.isValid()).toBe(true);
    expect(result.isExpired()).toBe(false);
    expect(result.remainingSeconds()).toBeGreaterThan(3500);
    expect(result.licenseId).toBe('lic_123');
    expect(result.status).toBe('active');
    expect(result.entitlements).toEqual({ pro: true });
  });

  it('creates an invalid result', () => {
    const result = OfflineValidationResult.invalid('INVALID_SIGNATURE');
    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('INVALID_SIGNATURE');
    expect(result.licenseId).toBeNull();
  });

  it('creates an expired result', () => {
    const expiredPayload = {
      ...payload,
      exp: Math.floor(Date.now() / 1000) - 60,
    };
    const result = OfflineValidationResult.expired(expiredPayload);
    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('TOKEN_EXPIRED');
    expect(result.isExpired()).toBe(true);
    expect(result.remainingSeconds()).toBe(0);
  });

  it('serializes to JSON', () => {
    const result = OfflineValidationResult.fromPayload(payload, true);
    const json = result.toJSON();
    expect(json.valid).toBe(true);
    expect(json.license_id).toBe('lic_123');
    expect(json.expires_at_timestamp).toBe(payload.exp);
    expect(json.issued_at).toBe(payload.iat);
  });
});
