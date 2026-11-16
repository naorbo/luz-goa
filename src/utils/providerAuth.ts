import { CommunityBusiness } from '../types/luz';

export const AUTHORIZED_BIZ_STORAGE_KEY = 'luz_authorized_business_id_v1';

/**
 * Per-business host passcodes (case-insensitive).
 * In addition to these codes, any business with a real phone number can unlock
 * using the last 4 digits of its registered phone number.
 */
export const BUSINESS_HOST_PASSCODES: Record<string, string[]> = {
  'prod-biz-gurukul-veda-life': ['gurukul2026', '7808'],
  'prod-biz-equani-amey': ['equani2026', '2153'],
  'prod-biz-hatha-yoga-vicky-patnem': ['vicky2026', '7122'],
  'prod-biz-sanctuary-sauna-icebath': ['sanctuary2026'],
  'prod-biz-jnana-kanda': ['jnana2026', '0671'],
  'prod-biz-mor-mindbody-coach': ['mor2026'],
};

/**
 * Validates that the input matches ONLY the specified business's passcode or phone digits.
 */
export function verifyBusinessHostPasscode(
  business: Pick<CommunityBusiness, 'id' | 'phone'> | null | undefined,
  input: string
): boolean {
  if (!business || !input) return false;
  const clean = input.trim().toLowerCase();
  if (!clean) return false;

  const dedicatedCodes = BUSINESS_HOST_PASSCODES[business.id] || [];
  if (dedicatedCodes.some((c) => c.toLowerCase() === clean)) {
    return true;
  }

  const phoneDigits = (business.phone || '').replace(/[^\d]/g, '');
  if (
    phoneDigits.length >= 8 &&
    !phoneDigits.includes('0000000') &&
    !phoneDigits.includes('1234567') &&
    !phoneDigits.endsWith('524780033')
  ) {
    const last4 = phoneDigits.slice(-4);
    const inputDigits = clean.replace(/[^\d]/g, '');
    if (inputDigits && (inputDigits === last4 || inputDigits === phoneDigits)) {
      return true;
    }
  }

  return false;
}

export function getAuthorizedBusinessId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(AUTHORIZED_BIZ_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function setAuthorizedBusinessId(businessId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (businessId) {
      sessionStorage.setItem(AUTHORIZED_BIZ_STORAGE_KEY, businessId);
    } else {
      sessionStorage.removeItem(AUTHORIZED_BIZ_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

const PROVIDER_SESSION_KEY = 'luz_provider_session_unlocked_v1';

export function verifyProviderPasscode(input: string): boolean {
  const clean = (input || '').trim().toLowerCase();
  if (!clean) return false;
  const allCodes = Object.values(BUSINESS_HOST_PASSCODES).flat();
  return allCodes.some((c) => c.toLowerCase() === clean) || clean === 'wado2026' || clean === 'luz2026';
}

export function isProviderSessionUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      sessionStorage.getItem(PROVIDER_SESSION_KEY) === 'true' ||
      Boolean(getAuthorizedBusinessId())
    );
  } catch {
    return false;
  }
}

export function setProviderSessionUnlocked(unlocked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (unlocked) {
      sessionStorage.setItem(PROVIDER_SESSION_KEY, 'true');
    } else {
      sessionStorage.removeItem(PROVIDER_SESSION_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}
