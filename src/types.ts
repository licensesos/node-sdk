/**
 * Configuration options for the LicensesOS client.
 */
export interface LicensesOSClientConfig {
  /** Base URL of the LicensesOS API. Defaults to 'https://api.licenseos.com'. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Defaults to 30000 (30 seconds). */
  timeout?: number;
}

// ---------------------------------------------------------------------------
// API response shapes (match the server's JSON output exactly)
// ---------------------------------------------------------------------------

/**
 * Top-level API envelope returned by all endpoints.
 * Success: `{ success: true, data: T }`
 * Error:   `{ success: false, error: { code: string, message: string } }`
 */
export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
  };
  errors?: Record<string, string[]>;
}

// --- Validation ---

export interface ValidationLicenseData {
  id: string;
  status: string;
  entitlements: Record<string, unknown> | null;
  expires_at: string | null;
  is_expired: boolean;
  activation_limit: number | null;
  activation_count: number;
  uses_count: number | null;
  max_uses: number | null;
  uses_remaining: number | null;
  usage_reset_interval: string | null;
  uses_reset_at: string | null;
}

export interface ValidationActivationData {
  id: string;
  identifier: string;
  last_seen_at: string | null;
}

export interface ValidationResponseData {
  valid: boolean;
  /** Present when valid === true (full license info) or sometimes when invalid (status only). */
  license?: ValidationLicenseData | { status: string };
  /** Present only when identifier was provided and license is valid. */
  activated?: boolean;
  /** Present only when identifier was provided and an activation exists. */
  activation?: ValidationActivationData;
  /** Present only when the policy allows offline validation. */
  offline_token?: string;
  /** Present only when valid === false. */
  error?: {
    code: string;
    message: string;
  };
}

// --- Activation ---

export interface ActivationDetailData {
  id: string;
  identifier: string;
  label: string | null;
  status: string;
  activated_at: string;
  last_seen_at: string | null;
  metadata: Record<string, unknown> | null;
}

export interface ActivationLicenseData {
  id: string;
  status: string;
  entitlements: Record<string, unknown> | null;
  expires_at: string | null;
  activation_count: number;
  activation_limit: number | null;
}

export interface ActivationResponseData {
  activation: ActivationDetailData;
  license: ActivationLicenseData;
}

// --- Deactivation ---

export interface DeactivationResponseData {
  deactivated: boolean;
}

// --- List Activations ---

export interface ActivationsResponseData {
  activations: ActivationDetailData[];
  count: number;
  limit: number | null;
}

// --- Heartbeat ---

export interface HeartbeatResponseData {
  activation: ActivationDetailData;
  next_check_in_at: string;
}

// --- Usage Metering ---

export interface UsageData {
  uses_count: number;
  max_uses: number | null;
  uses_remaining: number | null;
  usage_reset_interval: string | null;
  uses_reset_at: string | null;
}

export interface UsageResponseData {
  usage: UsageData;
}

// --- Offline Token Payload ---

export interface OfflineTokenPayload {
  license_id: string;
  status: string;
  entitlements: Record<string, unknown> | null;
  expires_at: string | null;
  activation_limit: number | null;
  activation_count: number;
  identifier: string | null;
  activated: boolean;
  uses_count: number;
  max_uses: number | null;
  iat: number;
  exp: number;
  ttl: number;
}
