import { describe, it, expect, vi, afterEach } from 'vitest';
import { generateKeyPairSync, sign, createPrivateKey } from 'node:crypto';
import { OfflineValidator } from '../src/offline-validator.js';
import { OfflineValidationResult } from '../src/results/offline-validation-result.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Generate an Ed25519 keypair and return the raw 32-byte public key as base64.
 */
function generateTestKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');

  // Export raw public key bytes (DER SPKI -> strip the 12-byte header)
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' });
  const rawPublicKey = spkiDer.subarray(12); // Skip the 12-byte SPKI prefix
  const publicKeyBase64 = rawPublicKey.toString('base64');

  return { publicKeyBase64, privateKey };
}

/**
 * Create a signed offline token from a payload.
 */
function createToken(
  payload: Record<string, unknown>,
  privateKey: ReturnType<typeof generateTestKeyPair>['privateKey'],
): string {
  const payloadJson = JSON.stringify(payload);
  const payloadB64 = base64UrlEncode(Buffer.from(payloadJson, 'utf-8'));

  const signature = sign(null, Buffer.from(payloadJson, 'utf-8'), privateKey);
  const signatureB64 = base64UrlEncode(signature);

  return `${payloadB64}.${signatureB64}`;
}

function base64UrlEncode(buffer: Buffer): string {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('OfflineValidator', () => {
  const { publicKeyBase64, privateKey } = generateTestKeyPair();

  const validPayload = {
    license_id: 'lic_test_123',
    status: 'active',
    entitlements: { pro: true },
    expires_at: '2025-12-31T00:00:00+00:00',
    activation_limit: 5,
    activation_count: 1,
    identifier: 'example.com',
    activated: true,
    uses_count: 10,
    max_uses: 100,
    iat: Math.floor(Date.now() / 1000) - 60,
    exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
    ttl: 3660,
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates a correctly signed token', () => {
    const validator = new OfflineValidator(publicKeyBase64);
    const token = createToken(validPayload, privateKey);

    const result = validator.validate(token);

    expect(result).toBeInstanceOf(OfflineValidationResult);
    expect(result.isValid()).toBe(true);
    expect(result.isExpired()).toBe(false);
    expect(result.licenseId).toBe('lic_test_123');
    expect(result.status).toBe('active');
    expect(result.entitlements).toEqual({ pro: true });
    expect(result.activationLimit).toBe(5);
    expect(result.activationCount).toBe(1);
    expect(result.identifier).toBe('example.com');
    expect(result.activated).toBe(true);
    expect(result.usesCount).toBe(10);
    expect(result.maxUses).toBe(100);
    expect(result.remainingSeconds()).toBeGreaterThan(3500);
  });

  it('rejects an expired token', () => {
    const validator = new OfflineValidator(publicKeyBase64);
    const expiredPayload = {
      ...validPayload,
      exp: Math.floor(Date.now() / 1000) - 60, // expired 60s ago
    };
    const token = createToken(expiredPayload, privateKey);

    const result = validator.validate(token);

    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('TOKEN_EXPIRED');
    expect(result.isExpired()).toBe(true);
    expect(result.remainingSeconds()).toBe(0);
    // Even though expired, the payload data should still be accessible
    expect(result.licenseId).toBe('lic_test_123');
    expect(result.status).toBe('active');
  });

  it('rejects a token with an invalid signature', () => {
    // Use a different keypair to sign
    const { privateKey: wrongKey } = generateTestKeyPair();
    const validator = new OfflineValidator(publicKeyBase64);
    const token = createToken(validPayload, wrongKey);

    const result = validator.validate(token);

    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('INVALID_SIGNATURE');
  });

  it('rejects a malformed token (no dot separator)', () => {
    const validator = new OfflineValidator(publicKeyBase64);
    const result = validator.validate('not-a-valid-token');

    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('INVALID_TOKEN_FORMAT');
  });

  it('rejects a token with too many parts', () => {
    const validator = new OfflineValidator(publicKeyBase64);
    const result = validator.validate('a.b.c');

    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('INVALID_TOKEN_FORMAT');
  });

  it('rejects a token with tampered payload', () => {
    const validator = new OfflineValidator(publicKeyBase64);
    const token = createToken(validPayload, privateKey);
    const parts = token.split('.');

    // Tamper with the payload
    const tamperedPayload = base64UrlEncode(
      Buffer.from(JSON.stringify({ ...validPayload, status: 'premium' }), 'utf-8'),
    );
    const tamperedToken = `${tamperedPayload}.${parts[1]}`;

    const result = validator.validate(tamperedToken);

    expect(result.isValid()).toBe(false);
    expect(result.errorCode).toBe('INVALID_SIGNATURE');
  });

  it('handles a token with minimal payload', () => {
    const validator = new OfflineValidator(publicKeyBase64);
    const minimalPayload = {
      license_id: 'lic_min',
      status: 'active',
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      ttl: 3600,
    };
    const token = createToken(minimalPayload, privateKey);

    const result = validator.validate(token);

    expect(result.isValid()).toBe(true);
    expect(result.licenseId).toBe('lic_min');
    expect(result.entitlements).toBeNull();
    expect(result.activationLimit).toBeNull();
    expect(result.activationCount).toBe(0);
  });
});
