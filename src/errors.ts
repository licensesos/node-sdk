/**
 * Base error class for all LicensesOS SDK errors.
 */
export class LicensesOSError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LicensesOSError';
    // Restore prototype chain (required for extending built-ins in TS)
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the API returns a non-2xx response with an error body.
 */
export class ApiError extends LicensesOSError {
  /** Machine-readable error code from the API (e.g. 'LICENSE_NOT_FOUND'). */
  public readonly code: string;
  /** HTTP status code of the response. */
  public readonly statusCode: number;

  constructor(message: string, code: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Thrown when a network-level failure occurs (timeout, DNS, connection refused, etc.).
 */
export class NetworkError extends LicensesOSError {
  public override readonly cause?: Error;

  constructor(message: string, cause?: Error) {
    super(message);
    this.name = 'NetworkError';
    this.cause = cause;
  }
}
