/**
 * Get a unique machine identifier using the `node-machine-id` package.
 *
 * `node-machine-id` is an optional peer dependency. If not installed,
 * these functions will throw a clear error message.
 *
 * @example
 * ```typescript
 * import { getMachineId } from '@licenseos/node-sdk';
 *
 * const id = await getMachineId();
 * const result = await client.validate('LICENSE-KEY', id);
 * ```
 */
export async function getMachineId(): Promise<string> {
  const mod = await loadMachineIdModule();
  return mod.machineId();
}

/**
 * Synchronous version of `getMachineId()`.
 *
 * Note: This still requires an async initialization on first call in ESM context.
 * For truly synchronous usage, prefer calling `getMachineId()` once at startup.
 *
 * @throws {Error} If `node-machine-id` is not installed.
 */
export function getMachineIdSync(): string {
  if (!_cachedModule) {
    throw new Error(
      'getMachineIdSync() requires that getMachineId() has been called first to load the module, ' +
        'or that "node-machine-id" is installed. Install it with: npm install node-machine-id',
    );
  }
  return _cachedModule.machineIdSync();
}

// ---------------------------------------------------------------------------
// Internal: dynamic import with clear error on missing peer dep
// ---------------------------------------------------------------------------

interface MachineIdModule {
  machineId: () => Promise<string>;
  machineIdSync: () => string;
}

let _cachedModule: MachineIdModule | null = null;

async function loadMachineIdModule(): Promise<MachineIdModule> {
  if (_cachedModule) {
    return _cachedModule;
  }

  try {
    // Dynamic import to avoid bundling the optional peer dependency.
    // The module specifier is built at runtime to prevent bundlers from resolving it.
    const moduleName = 'node-machine-id';
    const mod = (await import(/* @vite-ignore */ moduleName)) as MachineIdModule;
    _cachedModule = mod;
    return mod;
  } catch {
    throw new Error(
      'The "node-machine-id" package is required for machine fingerprinting. ' +
        'Install it with: npm install node-machine-id',
    );
  }
}
