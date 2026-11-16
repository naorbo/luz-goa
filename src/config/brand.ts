/**
 * Centralized Brand & Active Destination Hub Configuration.
 *
 * WADO ("What To Do") is the global brand identity.
 * The active geographic hub (currently South Goa) is decoupled so future
 * destinations (e.g. Koh Phangan, Bali, Rishikesh) can be added without
 * changing the core brand, logo, or referral attribution mechanics.
 */

export const BRAND = {
  /** Global brand name */
  name: 'WADO',
  /** Brand acronym expansion / tagline */
  meaningEn: 'What To Do',
  meaningHe: 'מה עושים היום',
  /** Full global title */
  taglineEn: 'WADO — What To Do',
  taglineHe: 'WADO — מה עושים היום',

  /** Active destination hub (decoupled for multi-city expansion) */
  hubId: 'south-goa',
  hubNameEn: 'South Goa',
  hubNameHe: 'דרום גואה',
  hubAreasSummaryEn: 'Canacona · Palolem · Patnem · Colomb · Agonda',
  hubAreasSummaryHe: 'קנקונה · פאלולם · פטנם · קולומב · אגונדה',

  /** Combined display labels for the current hub */
  hubTitleEn: 'WADO · South Goa',
  hubTitleHe: 'WADO · דרום גואה',

  /** Referral & Attribution */
  refPrefix: 'WADO',
  utmSource: 'wado',
  utmMedium: 'community_platform',
  utmCampaign: 'south_goa_referral',

  /** Current canonical host (swap once custom domain is connected) */
  canonicalUrl: 'https://my-luz-dc028.web.app',
  shortHost: 'my-luz-dc028.web.app',
  contactEmail: 'luzschedu@gmail.com',
} as const;
