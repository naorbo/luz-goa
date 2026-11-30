import { CommunityBusiness, Language, LuzEntity } from '../types/luz';
import { BRAND } from '../config/brand';

const AREA_COORDS: Record<string, { lat: number; lng: number }> = {
  Colomb: { lat: 15.001, lng: 74.0292 },
  Patnem: { lat: 14.9965, lng: 74.0329 },
  Palolem: { lat: 15.01, lng: 74.0232 },
  Agonda: { lat: 15.0448, lng: 73.9856 },
  Galgibaga: { lat: 14.9612, lng: 74.0491 },
};

/**
 * Dynamically updates document title, meta description, OpenGraph tags,
 * and injects Schema.org JSON-LD for Events, LocalBusinesses, and Accommodations
 * so Google Search & AI engines index live community data.
 */
export function syncSeoAndStructuredData(params: {
  activeTab: string;
  lang: Language;
  entities: LuzEntity[];
  businesses: CommunityBusiness[];
  selectedEntity?: LuzEntity | null;
  selectedBusiness?: CommunityBusiness | null;
}) {
  const { activeTab, lang, entities, businesses, selectedEntity, selectedBusiness } = params;
  const isHe = lang === 'he';

  // 1. Dynamic Title & Description per View or Selected Modal
  let title = isHe
    ? `${BRAND.name} — ${BRAND.meaningHe} (${BRAND.hubNameHe}) | אירועים, עסקים ובתים`
    : `${BRAND.name} — ${BRAND.meaningEn} | ${BRAND.hubNameEn} Events, Businesses & Stays`;

  let description = isHe
    ? 'כל מה שקורה בקולום, פטנם, פאלולם ואגונדה: לוח אירועים שבועי, מתנ"ס נוער, מטפלים ובעלי עסקים מאומתים ובתים להשכרה עם סיבים אופטיים.'
    : 'Everything happening across Colomb, Patnem, Palolem & Agonda: verified events, 4-day Youth Center, trusted local therapists & businesses, and homes with fiber WiFi.';

  if (selectedBusiness) {
    const bizName = isHe ? selectedBusiness.businessNameHe : selectedBusiness.businessNameEn;
    const bizBio = isHe ? selectedBusiness.bioHe : selectedBusiness.bioEn;
    title = `${bizName} (${selectedBusiness.area}) | ${BRAND.name}`;
    description = bizBio.slice(0, 160);
  } else if (selectedEntity) {
    const entTitle = isHe ? selectedEntity.titleHe : selectedEntity.titleEn;
    const entDesc = isHe ? selectedEntity.descriptionHe : selectedEntity.descriptionEn;
    title = `${entTitle} (${selectedEntity.area}) | ${BRAND.name}`;
    description = entDesc.slice(0, 160);
  } else {
    switch (activeTab) {
      case 'homes':
        title = isHe
          ? `בתים ווילות להשכרה בדרום גואה | ${BRAND.name}`
          : `Homes & Villas for Rent in South Goa | ${BRAND.name}`;
        description = isHe
          ? 'בתים ווילות מאומתים להשכרה בפטנם, פאלולם, קולום ואגונדה — עם סיב אופטי (WiFi), גיבוי חשמל ויצירת קשר ישירה בוואטסאפ.'
          : 'Verified homes and villas for rent in Patnem, Palolem, Colomb & Agonda with fiber WiFi, power backup, and direct host WhatsApp contact.';
        break;
      case 'businesses':
        title = isHe
          ? `אינדקס בעלי עסקים ומטפלים בדרום גואה | ${BRAND.name}`
          : `Verified Local Businesses & Therapists in South Goa | ${BRAND.name}`;
        break;
      case 'business_studio':
        title = isHe
          ? `הקמת דף נחיתה עסקי ואירועים בדרום גואה | ${BRAND.name}`
          : `Create Your Goa Business Landing Page & Events | ${BRAND.name}`;
        break;
      case 'pricing':
        title = isHe
          ? `תמחור ופרסום עסקים (₹1,000 הקמת דף + חבילות אירועים) | ${BRAND.name}`
          : `Partner Pricing & Business Landing Pages | ${BRAND.name}`;
        description = isHe
          ? 'הקמת דף נחיתה עסקי דו-לשוני ב-WADO ב-₹1,000 חד-פעמי (0% עמלה) + עד 5 אירועים בחודש חינם ב-Freemium וחבילות Pro/Venue.'
          : 'Launch a bilingual WADO Business Landing Page for ₹1,000 one-time (0% commission) + 5 free events/month Freemium & Pro/Venue plans.';
        break;
      case 'youth_center':
        title = isHe
          ? `מתנ"ס פטנם וקולום לנוער וילדים בדרום גואה | ${BRAND.name}`
          : `Patnem & Colomb Youth Center (Ages 11-15), South Goa | ${BRAND.name}`;
        description = isHe
          ? 'מתנ"ס הנוער בפטנם וקולום (גילאי 11-15): סדנאות בנייה וחבלים, יצירה, משחקי קופסה, ערבי סרטים ומפגשי נוער בדרום גואה.'
          : 'Patnem & Colomb Community Youth Center (ages 11-15) in South Goa: hands-on ropes & building workshops, arts, movie nights, and parent-led youth activities.';
        break;
      case 'beit_bina':
        title = isHe
          ? `בית בינ"ה בגואה (15.11–21.11) — לו"ז שבועי, סדנאות וקבלת שבת | ${BRAND.name}`
          : `Beit BINA in Goa (Nov 15–21) — Weekly Schedule, Workshops & Kabbalat Shabbat | ${BRAND.name}`;
        description = isHe
          ? 'הלו"ז השבועי של בית בינ"ה בגואה (15.11–21.11): פייס יוגה וויסות מערכת העצבים, ריברסינג עם חיים, אימוני קליסטניקס, ערב משחקי קופסה, כתיבת סיפור חיים, הרצאה של דורון שדה וקבלת שבת.'
          : 'Weekly schedule at Beit BINA in Goa (Nov 15–21): Face Yoga, Rebirthing breathwork, Calisthenics, Board Games night, Life-Story writing, Lecture by Doron Sadeh, and Israeli Kabbalat Shabbat.';
        break;
      case 'ben':
        title = isHe
          ? `הבוט "בן" — עוזר הוואטסאפ החכם של קהילת גואה | ${BRAND.name}`
          : `Meet "Ben" — South Goa WhatsApp Community AI Assistant | ${BRAND.name}`;
        break;
      case 'provider':
        title = isHe
          ? `פרסום אירוע, סדנה או בית להשכרה בגואה | ${BRAND.name}`
          : `Publish an Event, Class, or Home Rental | ${BRAND.name}`;
        break;
    }
  }

  document.title = title;
  setMetaContent('name', 'description', description);
  setMetaContent('property', 'og:title', title);
  setMetaContent('property', 'og:description', description);

  const canonicalUrl = selectedBusiness
    ? `${BRAND.canonicalUrl}/?tab=businesses&biz=${encodeURIComponent(selectedBusiness.id)}`
    : activeTab && activeTab !== 'events'
      ? `${BRAND.canonicalUrl}/?tab=${encodeURIComponent(activeTab)}`
      : `${BRAND.canonicalUrl}/`;
  setMetaContent('property', 'og:url', canonicalUrl);
  if (selectedBusiness?.imageUrl) {
    setMetaContent('property', 'og:image', selectedBusiness.imageUrl);
  }
  const canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (canonicalEl) {
    canonicalEl.href = canonicalUrl;
  }

  // 2. Build Dynamic Schema.org JSON-LD Graph
  const graph: Record<string, unknown>[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);

  // Events & Workshops -> schema.org/Event
  entities
    .filter((e) => e.type === 'event' || e.type === 'workshop')
    .slice(0, 20)
    .forEach((ev) => {
      const coords = AREA_COORDS[ev.area] || AREA_COORDS.Colomb;
      const startDate = ev.date
        ? `${ev.date}T${ev.startTime || '17:00'}:00+05:30`
        : `${todayIso}T${ev.startTime || '16:30'}:00+05:30`;

      graph.push({
        '@type': 'Event',
        '@id': `${BRAND.canonicalUrl}/#entity-${ev.id}`,
        name: isHe ? ev.titleHe : ev.titleEn,
        description: isHe ? ev.descriptionHe : ev.descriptionEn,
        startDate,
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        image: [ev.imageUrl],
        location: {
          '@type': 'Place',
          name: `${ev.area}, South Goa`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: ev.area,
            addressRegion: 'Goa',
            addressCountry: 'IN',
          },
          geo: {
            '@type': 'GeoCoordinates',
            latitude: coords.lat,
            longitude: coords.lng,
          },
        },
        organizer: {
          '@type': 'Person',
          name: isHe ? ev.hostName : ev.hostNameEn || ev.hostName,
          telephone: ev.hostPhone,
        },
        offers: {
          '@type': 'Offer',
          price: ev.priceCurrency === 'FREE' || ev.priceCurrency === 'CONTACT' ? 0 : ev.priceAmount,
          priceCurrency:
            ev.priceCurrency === 'FREE' || ev.priceCurrency === 'CONTACT'
              ? 'INR'
              : ev.priceCurrency,
          availability: 'https://schema.org/InStock',
        },
      });
    });

  // Rentals -> schema.org/Accommodation
  entities
    .filter((e) => e.type === 'rental')
    .slice(0, 10)
    .forEach((rental) => {
      const coords = AREA_COORDS[rental.area] || AREA_COORDS.Colomb;
      graph.push({
        '@type': 'Accommodation',
        '@id': `${BRAND.canonicalUrl}/#rental-${rental.id}`,
        name: isHe ? rental.titleHe : rental.titleEn,
        description: isHe ? rental.descriptionHe : rental.descriptionEn,
        image: rental.imageUrl,
        numberOfRooms: rental.bedrooms || 2,
        address: {
          '@type': 'PostalAddress',
          addressLocality: rental.area,
          addressRegion: 'Goa',
          addressCountry: 'IN',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: coords.lat,
          longitude: coords.lng,
        },
      });
    });

  // Community Businesses -> schema.org/LocalBusiness
  businesses.slice(0, 50).forEach((biz) => {
    const coords = AREA_COORDS[biz.area] || AREA_COORDS.Colomb;
    const sameAs = [biz.websiteUrl, biz.instagramHandle ? `https://instagram.com/${biz.instagramHandle.replace(/^@/, '')}` : ''].filter(Boolean);
    graph.push({
      '@type': 'LocalBusiness',
      '@id': `${BRAND.canonicalUrl}/#biz-${biz.id}`,
      url: `${BRAND.canonicalUrl}/?tab=businesses&biz=${encodeURIComponent(biz.id)}`,
      name: isHe ? biz.businessNameHe : biz.businessNameEn,
      description: isHe ? biz.bioHe : biz.bioEn,
      image: biz.imageUrl,
      telephone: biz.phone || undefined,
      ...(sameAs.length > 0 ? { sameAs } : {}),
      ...(biz.servicesMenu && biz.servicesMenu.length > 0
        ? {
            makesOffer: biz.servicesMenu.slice(0, 5).map((srv) => ({
              '@type': 'Offer',
              name: isHe ? srv.nameHe : srv.nameEn,
              price: srv.priceAmount || undefined,
              priceCurrency: srv.priceCurrency === 'INR' || srv.priceCurrency === 'ILS' || srv.priceCurrency === 'USD' ? srv.priceCurrency : undefined,
            })),
          }
        : {}),
      address: {
        '@type': 'PostalAddress',
        addressLocality: biz.area,
        addressRegion: 'Goa',
        addressCountry: 'IN',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: coords.lat,
        longitude: coords.lng,
      },
    });
  });

  // Bilingual Community FAQPage -> schema.org/FAQPage
  graph.push({
    '@type': 'FAQPage',
    '@id': `${BRAND.canonicalUrl}/#faq`,
    mainEntity: [
      {
        '@type': 'Question',
        name: isHe
          ? 'היכן למצוא דירות ווילות עם אינטרנט סיבים בדרום גואה?'
          : 'Where to find homes and villas with verified fiber WiFi in South Goa?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: isHe
            ? 'ב-WADO מרוכזות דירות ווילות מאומתות בפטנם, קולום, פאלולם ואגונדה עם חיבור סיבים אופטיים יציב.'
            : 'WADO lists verified homes and villas in Patnem, Colomb, Palolem, and Agonda with stable optical fiber internet.',
        },
      },
      {
        '@type': 'Question',
        name: isHe
          ? 'אילו פעילויות וחוגים קיימים לילדים ולנוער בקולום ופטנם?'
          : 'What youth and kids activities run in Colomb and Patnem?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: isHe
            ? 'מתנ"ס קולום פועל 4 ימים בשבוע ומציע חוגי תנועה, יצירה, נגרות ומרחב קהילתי לבני 11–15 ולמשפחות.'
            : 'Colomb Youth Center runs 4 days a week offering movement, arts, crafts, and a community space for ages 11–15 and families.',
        },
      },
      {
        '@type': 'Question',
        name: isHe
          ? 'מה קורה השבוע בבית בינ"ה בדרום גואה?'
          : 'What is happening this week at Beit BINA in South Goa?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: isHe
            ? 'בבית בינ"ה גואה מתקיימים טורנירי שחמט, אימוני תנועה, סדנאות לימוד וקבלת שבת ישראלית קהילתית.'
            : 'Beit BINA Goa hosts weekly chess mornings, movement workshops, study circles, and community Kabbalat Shabbat.',
        },
      },
    ],
  });

  // Inject into <script id="luz-dynamic-schema" type="application/ld+json">
  let scriptEl = document.getElementById('luz-dynamic-schema') as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'luz-dynamic-schema';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

function setMetaContent(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}
