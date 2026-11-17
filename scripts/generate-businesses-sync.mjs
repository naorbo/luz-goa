import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import esbuild from 'esbuild';

const root = process.cwd();

const out = esbuild.buildSync({
  entryPoints: [resolve(root, 'src/data/prodData.ts')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
});

const mod = { exports: {} };
new Function('exports', 'module', out.outputFiles[0].text)(mod.exports, mod);
const { PROD_BUSINESSES, PROD_ENTITIES } = mod.exports;

const TIER1_LANDING_IDS = new Set([
  'prod-biz-gurukul-veda-life',
  'prod-biz-equani-amey',
  'prod-biz-hatha-yoga-vicky-patnem',
  'prod-biz-sanctuary-sauna-icebath',
  'prod-biz-jnana-kanda',
  'prod-biz-mor-mindbody-coach',
  'prod-biz-chana-jachnun',
  'prod-biz-ciarans-palolem',
  'prod-biz-simrose-agonda',
  'prod-biz-palm-trees-ayurveda',
  'prod-biz-kranti-yoga-patnem',
  'prod-biz-bhakti-kutir-colomb',
  'prod-biz-art-resort-palolem',
  'prod-biz-cuba-patnem',
  'prod-biz-roundcube-patnem',
  'prod-biz-earth-yoga-village',
]);

const INTL_TIER1_IDS = new Set([
  'prod-biz-ciarans-palolem',
  'prod-biz-simrose-agonda',
  'prod-biz-palm-trees-ayurveda',
  'prod-biz-kranti-yoga-patnem',
  'prod-biz-bhakti-kutir-colomb',
  'prod-biz-art-resort-palolem',
  'prod-biz-cuba-patnem',
  'prod-biz-roundcube-patnem',
  'prod-biz-earth-yoga-village',
]);

const LOCAL_6_IDS = new Set([
  'prod-biz-gurukul-veda-life',
  'prod-biz-equani-amey',
  'prod-biz-hatha-yoga-vicky-patnem',
  'prod-biz-sanctuary-sauna-icebath',
  'prod-biz-jnana-kanda',
  'prod-biz-mor-mindbody-coach',
]);

const businesses = PROD_BUSINESSES.map((b, idx) => {
  const linkedEvents = PROD_ENTITIES.filter((e) => e.businessId === b.id).length;
  const servicesCount = b.servicesMenu ? b.servicesMenu.length : 0;
  const hasTier1 = TIER1_LANDING_IDS.has(b.id);
  const segment = INTL_TIER1_IDS.has(b.id)
    ? 'Tier 1 International'
    : LOCAL_6_IDS.has(b.id)
      ? '6 Local Featured Showcase'
      : 'Israeli / Community Business';

  return {
    priority: idx + 1,
    segment,
    id: b.id,
    businessNameEn: b.businessNameEn,
    businessNameHe: b.businessNameHe,
    category: b.category,
    area: b.area,
    phone: b.phone || 'On request',
    hasLandingPage: hasTier1
      ? 'YES - Full Tier 1 Landing Page'
      : 'NO - Basic Profile (Needs Tier 1 Upgrade)',
    hasTier1Boolean: hasTier1,
    wadoUrl: `https://www.wado.world/?biz=${b.id}`,
    linkedEvents,
    servicesCount,
    websiteOrIg: [b.websiteUrl, b.instagramHandle].filter(Boolean).join(' | '),
    status: 'Live on WADO',
  };
});

const payload = {
  generatedAt: new Date().toISOString(),
  source: 'https://www.wado.world/businesses-sync.json',
  totalBusinesses: businesses.length,
  tier1LandingCount: businesses.filter((b) => b.hasTier1Boolean).length,
  businesses,
};

const targetPath = resolve(root, 'public', 'businesses-sync.json');
writeFileSync(targetPath, JSON.stringify(payload, null, 2), 'utf8');
console.log(
  `[Sync Feed] Generated ${targetPath} (${payload.totalBusinesses} businesses, ${payload.tier1LandingCount} Tier-1 landing pages)`
);
