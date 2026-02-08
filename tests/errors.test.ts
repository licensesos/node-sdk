import { describe, it, expect } from 'vitest';
import { LicenseOSError, ApiError, NetworkError } from '../src/errors.js';

describe('LicenseOSError', () => {
  it('is an instance of Error', () => {
    const err = new LicenseOSError('test');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(LicenseOSError);
  });

  it('has the correct name and message', () => {
    const err = new LicenseOSError('something broke');
    expect(err.name).toBe('LicenseOSError');
    expect(err.message).toBe('something broke');
  });
});

describe('ApiError', () => {
  it('extends LicenseOSError', () => {
    const err = new ApiError('License not found', 'LICENSE_NOT_FOUND', 404);
    expect(err).toBeInstanceOf(LicenseOSError);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toBeInstanceOf(Error);
  });

  it('exposes code and statusCode', () => {
    const err = new ApiError('Rate limited', 'RATE_LIMITED', 429);
    expect(err.name).toBe('ApiError');
    expect(err.message).toBe('Rate limited');
    expect(err.code).toBe('RATE_LIMITED');
    expect(err.statusCode).toBe(429);
  });
});

describe('NetworkError', () => {
  it('extends LicenseOSError', () => {
    const err = new NetworkError('timeout');
    expect(err).toBeInstanceOf(LicenseOSError);
    expect(err).toBeInstanceOf(NetworkError);
    expect(err).toBeInstanceOf(Error);
  });

  it('stores the cause', () => {
    const cause = new Error('ECONNREFUSED');
    const err = new NetworkError('connection failed', cause);
    expect(err.name).toBe('NetworkError');
    expect(err.message).toBe('connection failed');
    expect(err.cause).toBe(cause);
  });

  it('works without a cause', () => {
    const err = new NetworkError('timeout');
    expect(err.cause).toBeUndefined();
  });
});
