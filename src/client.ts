import type {
  LicensesOSClientConfig,
  ApiEnvelope,
  ValidationResponseData,
  ActivationResponseData,
  DeactivationResponseData,
  ActivationsResponseData,
  HeartbeatResponseData,
  UsageResponseData,
} from './types.js';
import { ApiError, NetworkError } from './errors.js';
import { ValidationResult } from './results/validation-result.js';
import { ActivationResult } from './results/activation-result.js';
import { DeactivationResult } from './results/deactivation-result.js';
import { ActivationsResult } from './results/activations-result.js';
import { HeartbeatResult } from './results/heartbeat-result.js';
import { UsageResult } from './results/usage-result.js';

const DEFAULT_BASE_URL = 'https://api.licenseos.com';
const DEFAULT_TIMEOUT = 30_000;

/**
 * Official LicensesOS API client for Node.js.
 *
 * Uses native `fetch` (Node 18+) with no runtime dependencies.
 */
export class LicensesOSClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeout: number;

  constructor(apiKey: string, config?: LicensesOSClientConfig) {
    if (!apiKey) {
      throw new Error('apiKey is required');
    }
    this.apiKey = apiKey;
    this.baseUrl = (config?.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeout = config?.timeout ?? DEFAULT_TIMEOUT;
  }

  // ---------------------------------------------------------------------------
  // Public API methods
  // ---------------------------------------------------------------------------

  /**
   * Validate a license key, optionally with an identifier (domain/device).
   */
  async validate(
    licenseKey: string,
    identifier?: string,
    metadata?: Record<string, unknown>,
  ): Promise<ValidationResult> {
    const payload: Record<string, unknown> = { license_key: licenseKey };

    if (identifier !== undefined) {
      payload.identifier = LicensesOSClient.normalizeDomain(identifier);
    }

    if (metadata !== undefined && Object.keys(metadata).length > 0) {
      payload.metadata = metadata;
    }

    const data = await this.request<ValidationResponseData>(
      'POST',
      '/api/v1/licenses/validate',
      payload,
    );

    return new ValidationResult(data);
  }

  /**
   * Activate a license for an identifier.
   */
  async activate(
    licenseKey: string,
    identifier: string,
    options?: { label?: string; metadata?: Record<string, unknown> },
  ): Promise<ActivationResult> {
    const payload: Record<string, unknown> = {
      license_key: licenseKey,
      identifier: LicensesOSClient.normalizeDomain(identifier),
    };

    if (options?.label) {
      payload.label = options.label;
    }

    if (options?.metadata && Object.keys(options.metadata).length > 0) {
      payload.metadata = options.metadata;
    }

    const data = await this.request<ActivationResponseData>(
      'POST',
      '/api/v1/licenses/activate',
      payload,
    );

    return new ActivationResult(data);
  }

  /**
   * Deactivate a license for an identifier.
   */
  async deactivate(
    licenseKey: string,
    identifier: string,
  ): Promise<DeactivationResult> {
    const payload = {
      license_key: licenseKey,
      identifier: LicensesOSClient.normalizeDomain(identifier),
    };

    const data = await this.request<DeactivationResponseData>(
      'POST',
      '/api/v1/licenses/deactivate',
      payload,
    );

    return new DeactivationResult(data);
  }

  /**
   * List all active activations for a license.
   */
  async listActivations(licenseKey: string): Promise<ActivationsResult> {
    const data = await this.request<ActivationsResponseData>(
      'GET',
      `/api/v1/licenses/${encodeURIComponent(licenseKey)}/activations`,
    );

    return new ActivationsResult(data);
  }

  /**
   * Send a heartbeat check-in for an activation.
   */
  async heartbeat(
    licenseKey: string,
    identifier: string,
  ): Promise<HeartbeatResult> {
    const payload = {
      license_key: licenseKey,
      identifier,
    };

    const data = await this.request<HeartbeatResponseData>(
      'POST',
      '/api/v1/licenses/heartbeat',
      payload,
    );

    return new HeartbeatResult(data);
  }

  /**
   * Increment usage count for a license.
   */
  async incrementUsage(
    licenseKey: string,
    amount?: number,
  ): Promise<UsageResult> {
    const payload: Record<string, unknown> = { license_key: licenseKey };

    if (amount !== undefined) {
      payload.amount = amount;
    }

    const data = await this.request<UsageResponseData>(
      'POST',
      '/api/v1/licenses/usage/increment',
      payload,
    );

    return new UsageResult(data);
  }

  // ---------------------------------------------------------------------------
  // Static helpers
  // ---------------------------------------------------------------------------

  /**
   * Normalize a domain/URL to a consistent format.
   *
   * - Lowercases and trims
   * - Strips protocol (http:// or https://)
   * - Strips path, port, and www. prefix
   *
   * @example
   * LicensesOSClient.normalizeDomain('https://WWW.Example.Com:8080/path') // 'example.com'
   */
  static normalizeDomain(input: string): string {
    let domain = input.toLowerCase().trim();

    // Remove protocol
    domain = domain.replace(/^https?:\/\//, '');

    // Remove path and everything after
    domain = domain.replace(/\/.*$/, '');

    // Remove port
    domain = domain.replace(/:\d+$/, '');

    // Remove www. prefix
    domain = domain.replace(/^www\./, '');

    return domain;
  }

  /**
   * Determine if premium features should be allowed based on cached state.
   *
   * Useful for graceful degradation when the API is unreachable. Cache the
   * validation status and `Date.now()` timestamp, then call this to decide
   * if the cache is still fresh enough to trust.
   *
   * @param state - Object with `status` (license status string) and `cached_at` (Unix timestamp in seconds).
   * @param graceTtl - Grace period in seconds beyond the 12-hour cache TTL. Defaults to 172800 (48 hours).
   */
  static shouldAllowPremium(
    state: { status?: string; cached_at?: number },
    graceTtl: number = 172_800,
  ): boolean {
    const status = state.status;
    const cachedAt = state.cached_at ?? 0;

    if (status !== 'active') {
      return false;
    }

    const cacheTtl = 43_200; // 12 hours
    const maxAge = cacheTtl + graceTtl;
    const age = Math.floor(Date.now() / 1000) - cachedAt;

    return age <= maxAge;
  }

  // ---------------------------------------------------------------------------
  // Private HTTP layer
  // ---------------------------------------------------------------------------

  /**
   * Make an authenticated HTTP request to the LicensesOS API.
   *
   * - Adds Authorization header and JSON content type.
   * - Uses AbortController for request timeouts.
   * - Unwraps `{ success: true, data: T }` envelope, returning `T`.
   * - Throws `ApiError` for non-2xx responses with error bodies.
   * - Throws `NetworkError` for fetch-level failures (timeout, DNS, etc.).
   */
  private async request<T>(
    method: string,
    endpoint: string,
    payload?: Record<string, unknown>,
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };

      const init: RequestInit = {
        method,
        headers,
        signal: controller.signal,
      };

      if (payload !== undefined && method !== 'GET') {
        init.body = JSON.stringify(payload);
      }

      let response: Response;
      try {
        response = await fetch(url, init);
      } catch (err) {
        // Network-level failures: timeout (AbortError), DNS, connection refused, etc.
        const error = err instanceof Error ? err : new Error(String(err));
        if (error.name === 'AbortError') {
          throw new NetworkError(
            `Request to ${endpoint} timed out after ${this.timeout}ms`,
            error,
          );
        }
        throw new NetworkError(
          `Failed to connect to LicensesOS API: ${error.message}`,
          error,
        );
      }

      const body = (await response.json()) as ApiEnvelope<T>;

      if (!response.ok) {
        // The API returns { success: false, error: { code, message } }
        const errorCode = body.error?.code ?? 'UNKNOWN_ERROR';
        const errorMessage = body.error?.message ?? `API request failed with status ${response.status}`;
        throw new ApiError(errorMessage, errorCode, response.status);
      }

      // Unwrap the envelope — success responses have { success: true, data: T }
      // The validate endpoint is special: it always returns 200, even for invalid licenses.
      // Its `data` contains `{ valid: false, error: { code, message } }` which is NOT an API error.
      if (body.data !== undefined) {
        return body.data;
      }

      // Fallback: some endpoints may return the data at the top level
      return body as unknown as T;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
