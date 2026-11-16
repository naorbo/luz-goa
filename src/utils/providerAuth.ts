export const PROVIDER_MASTER_PASSCODE = 'Luz2026';
export const PROVIDER_AUTH_STORAGE_KEY = 'luz_provider_unlocked_v1';

/**
 * Validates the provider/host passcode for event management and provider studio.
 * Supports primary code 'Luz2026' as well as case-insensitive and legacy friendly variations.
 */
export function verifyProviderPasscode(input: string): boolean {
  if (!input) return false;
  const clean = input.trim().toLowerCase();
  return (
    clean === 'luz2026' ||
    clean === 'luz' ||
    clean === 'luzhost2026' ||
    clean === 'host2026' ||
    clean === 'goa2026' ||
    clean === 'matnas2026' ||
    clean === 'bina2026'
  );
}

/**
 * Checks whether the current session or local storage has unlocked provider/host permissions.
 */
export function isProviderSessionUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      sessionStorage.getItem(PROVIDER_AUTH_STORAGE_KEY) === 'true' ||
      localStorage.getItem(PROVIDER_AUTH_STORAGE_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

/**
 * Stores or clears provider unlock state in session and local storage.
 */
export function setProviderSessionUnlocked(unlocked = true): void {
  if (typeof window === 'undefined') return;
  try {
    if (unlocked) {
      sessionStorage.setItem(PROVIDER_AUTH_STORAGE_KEY, 'true');
      localStorage.setItem(PROVIDER_AUTH_STORAGE_KEY, 'true');
    } else {
      sessionStorage.removeItem(PROVIDER_AUTH_STORAGE_KEY);
      localStorage.removeItem(PROVIDER_AUTH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}
