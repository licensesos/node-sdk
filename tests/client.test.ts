import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LicensesOSClient } from '../src/client.js';
import { ApiError, NetworkError } from '../src/errors.js';
import { ValidationResult } from '../src/results/validation-result.js';
import { ActivationResult } from '../src/results/activation-result.js';
import { DeactivationResult } from '../src/results/deactivation-result.js';
import { ActivationsResult } from '../src/results/activations-result.js';
import { HeartbeatResult } from '../src/results/heartbeat-result.js';
import { UsageResult } from '../src/results/usage-result.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mockFetchResponse(data: unknown, status = 200): void {
  const response = {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  } as Response;

  vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

function lastFetchCall(): { url: string; init: RequestInit } {
  const calls = vi.mocked(globalThis.fetch).mock.calls;
  const lastCall = calls[calls.length - 1];
  return { url: lastCall[0] as string, init: lastCall[1] as RequestInit };
}

const API_KEY = 'test_api_key_123';
const BASE_URL = 'https://api.test.com';

// ---------------------------------------------------------------------------
// Constructor
// ---------------------------------------------------------------------------
describe('LicensesOSClient constructor', () => {
  it('throws if apiKey is empty', () => {
    expect(() => new LicensesOSClient('')).toThrow('apiKey is required');
  });

  it('strips trailing slashes from baseUrl', () => {
    const client = new LicensesOSClient(API_KEY, { baseUrl: 'https://api.test.com///' });
    // Validate by making a request and checking the URL
    mockFetchResponse({ success: true, data: { valid: true } });
    client.validate('key');
    const { url } = lastFetchCall();
    expect(url.startsWith('https://api.test.com/api/')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Static helpers
// ---------------------------------------------------------------------------
describe('LicensesOSClient.normalizeDomain', () => {
  it.each([
    ['https://www.Example.Com:8080/path?q=1', 'example.com'],
    ['http://WWW.test.org/', 'test.org'],
    ['example.com', 'example.com'],
    ['HTTPS://APP.EXAMPLE.IO', 'app.example.io'],
    ['  example.com  ', 'example.com'],
    ['www.example.com', 'example.com'],
    ['localhost:3000', 'localhost'],
    ['http://sub.domain.com:443/foo/bar', 'sub.domain.com'],
  ])('normalizes "%s" to "%s"', (input, expected) => {
    expect(LicensesOSClient.normalizeDomain(input)).toBe(expected);
  });
});

describe('LicensesOSClient.shouldAllowPremium', () => {
  it('returns true for active license within grace period', () => {
    const cachedAt = Math.floor(Date.now() / 1000) - 100; // 100s ago
    expect(LicensesOSClient.shouldAllowPremium({ status: 'active', cached_at: cachedAt })).toBe(true);
  });

  it('returns false for non-active status', () => {
    const cachedAt = Math.floor(Date.now() / 1000);
    expect(LicensesOSClient.shouldAllowPremium({ status: 'expired', cached_at: cachedAt })).toBe(false);
    expect(LicensesOSClient.shouldAllowPremium({ status: 'revoked', cached_at: cachedAt })).toBe(false);
    expect(LicensesOSClient.shouldAllowPremium({ cached_at: cachedAt })).toBe(false);
  });

  it('returns false when cache is too old', () => {
    // 12h cache + 48h grace = 60h = 216000 seconds
    const cachedAt = Math.floor(Date.now() / 1000) - 300_000; // ~83 hours ago
    expect(LicensesOSClient.shouldAllowPremium({ status: 'active', cached_at: cachedAt })).toBe(false);
  });

  it('returns true at the boundary of cache + grace', () => {
    // Exactly at 12h + 48h = 216000 seconds
    const cachedAt = Math.floor(Date.now() / 1000) - 216_000;
    expect(LicensesOSClient.shouldAllowPremium({ status: 'active', cached_at: cachedAt })).toBe(true);
  });

  it('accepts custom grace TTL', () => {
    // 12h cache + 0 grace = 43200 seconds
    const cachedAt = Math.floor(Date.now() / 1000) - 50_000; // >12h ago
    expect(LicensesOSClient.shouldAllowPremium({ status: 'active', cached_at: cachedAt }, 0)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// API methods
// ---------------------------------------------------------------------------
describe('LicensesOSClient API methods', () => {
  let client: LicensesOSClient;

  beforeEach(() => {
    client = new LicensesOSClient(API_KEY, { baseUrl: BASE_URL });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // --- validate ---
  describe('validate', () => {
    it('sends a POST with license_key and returns ValidationResult', async () => {
      mockFetchResponse({
        success: true,
        data: {
          valid: true,
          license: {
            id: 'lic_1',
            status: 'active',
            entitlements: null,
            expires_at: null,
            is_expired: false,
            activation_limit: null,
            activation_count: 0,
            uses_count: 0,
            max_uses: null,
            uses_remaining: null,
            usage_reset_interval: null,
            uses_reset_at: null,
          },
        },
      });

      const result = await client.validate('LIC-KEY-123');
      expect(result).toBeInstanceOf(ValidationResult);
      expect(result.isValid()).toBe(true);

      const { url, init } = lastFetchCall();
      expect(url).toBe(`${BASE_URL}/api/v1/licenses/validate`);
      expect(init.method).toBe('POST');
      expect(init.headers).toEqual(
        expect.objectContaining({
          Authorization: `Bearer ${API_KEY}`,
        }),
      );

      const body = JSON.parse(init.body as string);
      expect(body.license_key).toBe('LIC-KEY-123');
    });

    it('normalizes the identifier', async () => {
      mockFetchResponse({
        success: true,
        data: { valid: true, license: { id: 'x', status: 'active', entitlements: null, expires_at: null, is_expired: false, activation_limit: null, activation_count: 0, uses_count: 0, max_uses: null, uses_remaining: null, usage_reset_interval: null, uses_reset_at: null } },
      });

      await client.validate('KEY', 'https://WWW.Example.Com/path');

      const body = JSON.parse(lastFetchCall().init.body as string);
      expect(body.identifier).toBe('example.com');
    });

    it('includes metadata when provided', async () => {
      mockFetchResponse({ success: true, data: { valid: true } });

      await client.validate('KEY', undefined, { version: '2.0' });

      const body = JSON.parse(lastFetchCall().init.body as string);
      expect(body.metadata).toEqual({ version: '2.0' });
      expect(body.identifier).toBeUndefined();
    });

    it('returns ValidationResult for invalid license (still 200)', async () => {
      mockFetchResponse({
        success: true,
        data: {
          valid: false,
          error: { code: 'LICENSE_NOT_FOUND', message: 'License not found' },
        },
      });

      const result = await client.validate('BAD-KEY');
      expect(result).toBeInstanceOf(ValidationResult);
      expect(result.isValid()).toBe(false);
      expect(result.error?.code).toBe('LICENSE_NOT_FOUND');
    });
  });

  // --- activate ---
  describe('activate', () => {
    it('sends activation request and returns ActivationResult', async () => {
      mockFetchResponse({
        success: true,
        data: {
          activation: {
            id: 'act_1',
            identifier: 'example.com',
            label: null,
            status: 'active',
            activated_at: '2025-01-01T00:00:00+00:00',
            last_seen_at: null,
            metadata: null,
          },
          license: {
            id: 'lic_1',
            status: 'active',
            entitlements: null,
            expires_at: null,
            activation_count: 1,
            activation_limit: 5,
          },
        },
      });

      const result = await client.activate('KEY', 'https://example.com', {
        label: 'Production',
        metadata: { env: 'prod' },
      });

      expect(result).toBeInstanceOf(ActivationResult);
      expect(result.isActivated()).toBe(true);
      expect(result.getRemainingActivations()).toBe(4);

      const body = JSON.parse(lastFetchCall().init.body as string);
      expect(body.identifier).toBe('example.com');
      expect(body.label).toBe('Production');
      expect(body.metadata).toEqual({ env: 'prod' });
    });
  });

  // --- deactivate ---
  describe('deactivate', () => {
    it('sends deactivation request and returns DeactivationResult', async () => {
      mockFetchResponse({
        success: true,
        data: { deactivated: true },
      });

      const result = await client.deactivate('KEY', 'example.com');
      expect(result).toBeInstanceOf(DeactivationResult);
      expect(result.isDeactivated()).toBe(true);
    });
  });

  // --- listActivations ---
  describe('listActivations', () => {
    it('sends GET request and returns ActivationsResult', async () => {
      mockFetchResponse({
        success: true,
        data: {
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
          ],
          count: 1,
          limit: 5,
        },
      });

      const result = await client.listActivations('KEY-123');
      expect(result).toBeInstanceOf(ActivationsResult);
      expect(result.count).toBe(1);

      const { url, init } = lastFetchCall();
      expect(url).toBe(`${BASE_URL}/api/v1/licenses/KEY-123/activations`);
      expect(init.method).toBe('GET');
      expect(init.body).toBeUndefined();
    });
  });

  // --- heartbeat ---
  describe('heartbeat', () => {
    it('sends heartbeat and returns HeartbeatResult', async () => {
      const nextCheckIn = new Date(Date.now() + 3600_000).toISOString();
      mockFetchResponse({
        success: true,
        data: {
          activation: {
            id: 'act_1',
            identifier: 'device-abc',
            label: null,
            status: 'active',
            activated_at: '2025-01-01T00:00:00+00:00',
            last_seen_at: new Date().toISOString(),
            metadata: null,
          },
          next_check_in_at: nextCheckIn,
        },
      });

      const result = await client.heartbeat('KEY', 'device-abc');
      expect(result).toBeInstanceOf(HeartbeatResult);
      expect(result.nextCheckInAt).toBe(nextCheckIn);
    });
  });

  // --- incrementUsage ---
  describe('incrementUsage', () => {
    it('sends usage increment and returns UsageResult', async () => {
      mockFetchResponse({
        success: true,
        data: {
          usage: {
            uses_count: 11,
            max_uses: 100,
            uses_remaining: 89,
            usage_reset_interval: 'monthly',
            uses_reset_at: '2025-02-01T00:00:00+00:00',
          },
        },
      });

      const result = await client.incrementUsage('KEY', 5);
      expect(result).toBeInstanceOf(UsageResult);
      expect(result.usage.uses_count).toBe(11);

      const body = JSON.parse(lastFetchCall().init.body as string);
      expect(body.amount).toBe(5);
    });

    it('sends without amount when not specified', async () => {
      mockFetchResponse({
        success: true,
        data: {
          usage: {
            uses_count: 1,
            max_uses: null,
            uses_remaining: null,
            usage_reset_interval: null,
            uses_reset_at: null,
          },
        },
      });

      await client.incrementUsage('KEY');

      const body = JSON.parse(lastFetchCall().init.body as string);
      expect(body.amount).toBeUndefined();
    });
  });

  // --- Error handling ---
  describe('error handling', () => {
    it('throws ApiError for non-2xx response', async () => {
      mockFetchResponse(
        {
          success: false,
          error: { code: 'LICENSE_NOT_FOUND', message: 'License not found' },
        },
        404,
      );

      await expect(client.activate('KEY', 'id')).rejects.toThrow(ApiError);

      try {
        await client.activate('KEY', 'id');
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        const apiErr = err as ApiError;
        expect(apiErr.code).toBe('LICENSE_NOT_FOUND');
        expect(apiErr.statusCode).toBe(404);
        expect(apiErr.message).toBe('License not found');
      }
    });

    it('throws ApiError with UNKNOWN_ERROR for responses without error body', async () => {
      mockFetchResponse({ success: false }, 500);

      await expect(client.validate('KEY')).rejects.toThrow(ApiError);

      try {
        await client.validate('KEY');
      } catch (err) {
        const apiErr = err as ApiError;
        expect(apiErr.code).toBe('UNKNOWN_ERROR');
        expect(apiErr.statusCode).toBe(500);
      }
    });

    it('throws NetworkError on fetch failure', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

      await expect(client.validate('KEY')).rejects.toThrow(NetworkError);

      try {
        await client.validate('KEY');
      } catch (err) {
        const netErr = err as NetworkError;
        expect(netErr.message).toContain('Failed to connect');
        expect(netErr.cause).toBeInstanceOf(Error);
      }
    });

    it('throws NetworkError on timeout (AbortError)', async () => {
      const abortErr = new DOMException('The operation was aborted', 'AbortError');
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(abortErr);

      await expect(client.validate('KEY')).rejects.toThrow(NetworkError);

      try {
        await client.validate('KEY');
      } catch (err) {
        const netErr = err as NetworkError;
        expect(netErr.message).toContain('timed out');
      }
    });
  });
});
