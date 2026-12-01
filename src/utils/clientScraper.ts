import { ConcertEvent, ConcertSource, ScanResult } from '../types/concert';

// Helpers to sanitize and parse
function cleanText(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&nbsp;|&#x202[fF];|&#8239;/g, ' ')
    .replace(/&ndash;|&#8211;/g, '–')
    .replace(/&mdash;|&#8212;/g, '—')
    .replace(/&auml;/g, 'ä')
    .replace(/&ouml;/g, 'ö')
    .replace(/&uuml;/g, 'ü')
    .replace(/&Auml;/g, 'Ä')
    .replace(/&Ouml;/g, 'Ö')
    .replace(/&Uuml;/g, 'Ü')
    .replace(/&szlig;/g, 'ß')
    .replace(/&eacute;/g, 'é')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/[\uFE0E\uFE0F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBands(title: string): string[] {
  let cleaned = title
    .replace(/^\d{2}\.\d{2}\.\d{4}:?\s*/, '')
    .replace(/^(konzert:|gig:|live:)/i, '')
    .trim();

  const parts = cleaned.split(/\s*(?:\+|\/|vs\.?|,\s+|\s+&\s+|\s+mit\s+)\s*/i);
  return parts
    .map(p => cleanText(p))
    .filter(p => p.length > 1 && !p.toLowerCase().startsWith('soli') && !p.toLowerCase().startsWith('eintritt'));
}

function detectGenres(text: string, existingTags: string[] = []): string[] {
  const combined = (text + ' ' + existingTags.join(' ')).toLowerCase();
  const genres = new Set<string>();

  for (const tag of existingTags) {
    if (tag.trim()) genres.add(tag.trim());
  }

  const rules: [RegExp, string][] = [
    [/\b(hardcore|hxc|beatdown|youth crew|nyhc)\b/i, 'Hardcore'],
    [/\b(crust|d-beat|dbeat|stenchcore)\b/i, 'Crust / D-Beat'],
    [/\b(grindcore|grind|powerviolence|goregrind)\b/i, 'Grindcore'],
    [/\b(punk|punkrock|anarcho-punk|deutschpunk|garage punk)\b/i, 'Punk'],
    [/\b(post-punk|coldwave|darkwave|goth)\b/i, 'Post-Punk'],
    [/\b(oi!?|streetpunk|bovver)\b/i, 'Oi! / Streetpunk'],
    [/\b(doom|sludge|stoner)\b/i, 'Doom / Sludge'],
    [/\b(black metal|death metal|thrash metal|death metal|heavy metal|metal)\b/i, 'Metal'],
    [/\b(screamo|midwest emo|skramz|emo)\b/i, 'Emo / Screamo'],
    [/\b(ska|ska-punk|skacore)\b/i, 'Ska-Punk'],
    [/\b(soli|solikonzert|diy|benefit)\b/i, 'DIY / Soli'],
    [/\b(noise|industrial|ambient)\b/i, 'Noise / Experimental'],
  ];

  for (const [pattern, label] of rules) {
    if (pattern.test(combined)) genres.add(label);
  }

  if (genres.size === 0) genres.add('Punk / Underground');
  return Array.from(genres);
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Robust CORS proxy fetcher with fallbacks
 */
async function fetchWithCorsProxy(targetUrl: string, isJson = false): Promise<string> {
  const proxies = [
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
  ];

  for (const proxyUrl of proxies) {
    try {
      const res = await fetch(proxyUrl, {
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        return await res.text();
      }
    } catch {
      // try next proxy
    }
  }

  throw new Error(`Konnte ${targetUrl} weder direkt noch per CORS-Proxy erreichen.`);
}

/**
 * Client-Side Ask A Punk Berlin Scraper
 */
async function scrapeAskAPunkClient(): Promise<ConcertEvent[]> {
  const text = await fetchWithCorsProxy('https://berlin.askapunk.de/api/events', true);
  const data = JSON.parse(text);
  if (!Array.isArray(data)) return [];

  const events: ConcertEvent[] = [];
  for (const item of data) {
    try {
      const startMs = (item.start_datetime || 0) * 1000;
      if (!startMs) continue;
      const startDate = new Date(startMs);
      const dateStr = startDate.toISOString().split('T')[0];
      const hours = String(startDate.getHours()).padStart(2, '0');
      const mins = String(startDate.getMinutes()).padStart(2, '0');
      const timeStr = `${hours}:${mins}`;

      const title = cleanText(item.title);
      const bands = parseBands(title);
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const genres = detectGenres(title, tags);
      const venueName = cleanText(item.place?.name) || 'DIY Venue Berlin';
      const address = cleanText(item.place?.address) || 'Berlin';

      events.push({
        id: `askapunk-${item.id || item.slug || Math.random()}`,
        title,
        bands: bands.length > 0 ? bands : [title],
        date: dateStr,
        time: timeStr,
        venue: venueName,
        city: 'Berlin',
        address,
        genres,
        price: tags.some((t: string) => t.toLowerCase().includes('free')) ? 'Kostenlos / Spende' : 'Soli / DIY',
        sourceId: 'askapunk',
        sourceName: 'Ask A Punk Berlin',
        sourceUrl: item.slug ? `https://berlin.askapunk.de/events/${item.slug}` : 'https://berlin.askapunk.de/',
        flyerUrl: item.media?.[0]?.url ? `https://berlin.askapunk.de/media/${item.media[0].url}` : undefined,
        description: `DIY Punk/Hardcore Konzert in ${venueName}. Tags: ${tags.join(', ')}`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }
  return events;
}

/**
 * Client-Side Knox DB Scraper (RSS XML)
 */
async function scrapeKnoxClient(): Promise<ConcertEvent[]> {
  const xmlText = await fetchWithCorsProxy('https://knox.p-u-n-k.de/db/feed.php');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
  const items = Array.from(xmlDoc.querySelectorAll('item'));

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];
  for (const item of items) {
    try {
      const title = cleanText(item.querySelector('title')?.textContent);
      const guid = cleanText(item.querySelector('guid')?.textContent);
      const link = cleanText(item.querySelector('link')?.textContent) || guid;
      const desc = item.querySelector('description')?.textContent || '';

      const getField = (label: string): string => {
        const regex = new RegExp(`<b>${label}:<\\/b>\\s*([\\s\\S]*?)(?:<br\\s*\\/?>|$)`, 'i');
        const match = desc.match(regex);
        return match ? cleanText(match[1]) : '';
      };

      const bandsRaw = getField('Band\\(s\\)') || title.replace(/^\d{2}\.\d{2}\.\d{4}:?\s*/, '');
      const datumRaw = getField('Datum');
      const ortRaw = getField('Ort') || 'Berlin';
      const woRaw = getField('Wo') || 'Club / DIY Space';
      const preisRaw = getField('Preis');
      const sonstigesRaw = getField('Sonstiges');

      let dateIso = '';
      if (datumRaw) {
        const parts = datumRaw.match(/(\d{2})\.(\d{2})\.(\d{4})/);
        if (parts) dateIso = `${parts[3]}-${parts[2]}-${parts[1]}`;
      }
      if (!dateIso) {
        const match = title.match(/(\d{2})\.(\d{2})\.(\d{4})/);
        if (match) dateIso = `${match[3]}-${match[2]}-${match[1]}`;
      }
      if (!dateIso || dateIso < minDateIso) continue;

      const bands = parseBands(bandsRaw);
      const genres = detectGenres(`${bandsRaw} ${sonstigesRaw} ${woRaw}`);
      let city = ortRaw;
      const zipMatch = ortRaw.match(/\d{4,5}\s+([^,]+)/);
      if (zipMatch) city = zipMatch[1].trim();

      const idMatch = guid.match(/id=(\d+)/) || link.match(/id=(\d+)/);
      const id = idMatch ? `knox-${idMatch[1]}` : `knox-${hashString(bandsRaw + dateIso + woRaw)}`;

      events.push({
        id,
        title: bandsRaw,
        bands: bands.length > 0 ? bands : [bandsRaw],
        date: dateIso,
        time: '20:00',
        venue: woRaw,
        city: city || 'Berlin',
        address: ortRaw,
        genres,
        price: preisRaw || 'Vvk / Ak',
        sourceId: 'knox',
        sourceName: 'Knox Punk/Hardcore DB',
        sourceUrl: link || guid || 'https://knox.p-u-n-k.de/db/',
        description: sonstigesRaw || `Punk/Hardcore Konzert in ${woRaw} (${ortRaw})`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }
  return events;
}

/**
 * Client-Side M.A.D. Tourbooking Scraper
 */
async function scrapeMadClient(): Promise<ConcertEvent[]> {
  const html = await fetchWithCorsProxy('https://mad-tourbooking.de/dates/');
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const rows = Array.from(doc.querySelectorAll('table tr')).slice(1);

  const events: ConcertEvent[] = [];
  for (const row of rows) {
    try {
      const dateText = cleanText(row.querySelector('.date')?.textContent);
      const artist = cleanText(row.querySelector('.artist')?.textContent);
      const city = cleanText(row.querySelector('.city')?.textContent);
      const venue = cleanText(row.querySelector('.location')?.textContent);
      const country = cleanText(row.querySelector('.country')?.textContent);
      const rawTicketHref = row.querySelector('.ticket a')?.getAttribute('href') || 'https://mad-tourbooking.de/dates/';
      const ticketLink = rawTicketHref.startsWith('http')
        ? rawTicketHref
        : new URL(rawTicketHref, 'https://mad-tourbooking.de/dates/').href;

      if (!artist || !dateText) continue;
      const parts = dateText.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      if (!parts) continue;
      const dateIso = `${parts[3]}-${parts[2]}-${parts[1]}`;

      events.push({
        id: `mad-${hashString(artist + dateIso + city)}`,
        title: `${artist} Live`,
        bands: [artist],
        date: dateIso,
        time: '20:00',
        venue: venue || 'Club / Halle',
        city: city || 'Berlin',
        address: [venue, city, country].filter(Boolean).join(', '),
        genres: detectGenres(`${artist} Hardcore Punk`),
        price: 'Tickets via M.A.D.',
        sourceId: 'mad_tourbooking',
        sourceName: 'M.A.D. Tourbooking',
        sourceUrl: ticketLink,
        description: `M.A.D. Tourbooking Hardcore/Punk Tour: ${artist} in ${city} (${venue}, ${country}).`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }
  return events;
}

/**
 * Client-Side Metal.de Scraper
 */
async function scrapeMetalDeClient(): Promise<ConcertEvent[]> {
  const html = await fetchWithCorsProxy('https://www.metal.de/konzerte/');
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const rows = Array.from(doc.querySelectorAll('tr[itemscope]'));

  const events: ConcertEvent[] = [];
  for (const row of rows) {
    try {
      const startDate = row.querySelector('[itemprop="startDate"]')?.getAttribute('content') || cleanText(row.querySelector('.concert-date')?.textContent);
      const nameEl = row.querySelector('a[itemprop="name"]');
      const title = cleanText(nameEl?.textContent || row.querySelector('td:nth-child(2)')?.textContent);
      const rawHref = nameEl?.getAttribute('href') || 'https://www.metal.de/konzerte/';
      const link = rawHref.startsWith('http') ? rawHref : new URL(rawHref, 'https://www.metal.de/konzerte/').href;
      const locEl = row.querySelector('[itemprop="location"] [itemprop="name"]');
      const locRaw = cleanText(locEl?.textContent);
      const address = cleanText(row.querySelector('meta[itemprop="address"]')?.getAttribute('content')) || locRaw;

      if (!title || !startDate) continue;
      const dateIso = startDate.split('T')[0];

      let venue = locRaw;
      let city = 'Berlin';
      if (locRaw.includes(',')) {
        const parts = locRaw.split(',');
        venue = parts[0].trim();
        city = parts[1].trim();
      }

      events.push({
        id: `metalde-${hashString(title + dateIso + venue)}`,
        title,
        bands: parseBands(title),
        date: dateIso,
        time: '19:30',
        venue: venue || 'Metal Venue',
        city: city || 'Deutschland',
        address: address || locRaw,
        genres: detectGenres(`${title} metal heavy thrash death`),
        price: 'Vvk / Tickets auf Metal.de',
        sourceId: 'metal_de',
        sourceName: 'Metal.de Konzerte',
        sourceUrl: link,
        description: `Offizieller Metal.de Konzerttermin: ${title} in ${venue} (${city}).`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }
  return events;
}

/**
 * Client-Side Radar Squat DE Scraper
 */
async function scrapeRadarSquatClient(): Promise<ConcertEvent[]> {
  const text = await fetchWithCorsProxy(
    'https://radar.squat.net/api/1.2/search/events.json?facets[country][]=DE&facets[category][]=music-concert&limit=30',
    true
  );
  const data = JSON.parse(text);
  const rawEvents = data.result;
  if (!rawEvents || typeof rawEvents !== 'object') return [];

  const events: ConcertEvent[] = [];
  for (const item of Object.values(rawEvents) as any[]) {
    try {
      const title = cleanText(item.title);
      if (!title) continue;
      const dateObj = item.date_time?.[0];
      let dateIso = '';
      let timeStr = '20:00';
      if (dateObj?.time_start) {
        dateIso = dateObj.time_start.split('T')[0];
        const t = dateObj.time_start.split('T')[1];
        if (t) timeStr = t.slice(0, 5);
      } else if (dateObj?.value) {
        const d = new Date(parseInt(dateObj.value, 10) * 1000);
        dateIso = d.toISOString().split('T')[0];
        timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
      if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) continue;

      const offlineTitle = cleanText(item.offline?.[0]?.title) || 'Autonomes Zentrum / Squat';
      let city = 'Berlin';
      const cityMatch = offlineTitle.match(/\s+([A-ZÄÖÜ][a-zäöüß-]+)\s+(?:Deutschland|Germany)\s*$/i);
      if (cityMatch && cityMatch[1]) city = cityMatch[1].trim();
      const bodyVal = cleanText(item.body?.value || item.body?.summary);

      events.push({
        id: `radar-${item.uuid || item.id || Math.random()}`,
        title,
        bands: parseBands(title),
        date: dateIso,
        time: timeStr,
        venue: offlineTitle.replace(/\s+(?:Deutschland|Germany)\s*$/i, '').trim(),
        city,
        address: offlineTitle,
        genres: detectGenres(`${title} ${bodyVal}`),
        price: cleanText(item.price) || 'Soli / Spende',
        sourceId: 'radar_squat',
        sourceName: 'Radar Squat DIY',
        sourceUrl: item.url || item.link?.[0]?.url || 'https://radar.squat.net',
        flyerUrl: item.image?.file?.uri || undefined,
        description: bodyVal.slice(0, 300),
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }
  return events;
}

/**
 * Client-Side SO36 Scraper
 */
async function scrapeSO36Client(): Promise<ConcertEvent[]> {
  const text = await fetchWithCorsProxy('https://www.so36.com/tickets.json', true);
  const data = JSON.parse(text);
  const products = Array.isArray(data?.products) ? data.products : [];

  const tagMap = new Map<number, string>();
  if (Array.isArray(data?.tags)) {
    for (const t of data.tags) {
      if (t?.id && t?.title) tagMap.set(t.id, String(t.title));
    }
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];
  const skipTitles = /\b(kiezbingo|talk ohne gast|kennen sie kino|kneipenquiz|flohmarkt)\b/i;

  for (const item of products) {
    try {
      if (item.type && item.type !== 'Ticket') continue;
      const title = cleanText(item.title);
      if (!title || skipTitles.test(title)) continue;

      const dateIso = typeof item.valid_start_on === 'string' ? item.valid_start_on.split('T')[0] : '';
      if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || dateIso < minDateIso) continue;

      const subtitle = cleanText(item.subtitle);
      const supertitle = cleanText(item.supertitle);
      if (/^(?:lesung|kino)$/i.test(supertitle) && !/\b(punk|hardcore|metal|rock|live)\b/i.test(`${title} ${subtitle}`)) {
        continue;
      }

      const tagNames = Array.isArray(item.tag_ids)
        ? item.tag_ids.map((id: number) => tagMap.get(id) || '').filter(Boolean)
        : [];
      const fullDisplayTitle = subtitle ? `${title} (${subtitle})` : title;
      const hasSupportInSub = /\b(?:support|special\s+guests?|guests?|feat\.?|mit)\b|[+&]/i.test(subtitle);
      const bandSeed = hasSupportInSub
        ? `${title} + ${subtitle.replace(/^(?:\+?\s*)?(?:special\s+guests?|guests?|support|feat\.?|mit):?\s*/i, '')}`
        : title;

      const rawImg = item.image?.large?.url || item.image?.url || item.hero_image?.url;
      const flyerUrl = rawImg ? (rawImg.startsWith('http') ? rawImg : `https://www.so36.com${rawImg}`) : undefined;
      const sourceUrl = item.url
        ? item.url.startsWith('http')
          ? item.url
          : `https://www.so36.com${item.url}`
        : 'https://www.so36.com/tickets';
      const soldOutText = `${item.sold_out_status || ''} ${item.sold_out_status_text || ''}`;

      events.push({
        id: `so36-${item.id || hashString(title + dateIso)}`,
        title: fullDisplayTitle,
        bands: parseBands(bandSeed),
        date: dateIso,
        time: cleanText(item.time_begin) || cleanText(item.time_open) || '20:00',
        venue: 'SO36',
        city: 'Berlin',
        address: 'Oranienstraße 190, 10999 Berlin Kreuzberg',
        genres: detectGenres(`${title} ${subtitle} ${supertitle} Punk`, tagNames),
        price: cleanText(item.best_price || item.max_price) || 'VVK via SO36',
        sourceId: 'so36',
        sourceName: 'SO36 Berlin',
        sourceUrl,
        flyerUrl,
        description: [supertitle, subtitle, item.time_open ? `Einlass: ${item.time_open} Uhr` : '']
          .filter(Boolean)
          .join(' · ') || `Live im SO36 Kreuzberg: ${title}`,
        firstSeenAt: new Date().toISOString(),
        status: /sold|ausverkauft/i.test(soldOutText) ? 'sold_out' : 'confirmed',
      });
    } catch {}
  }

  return events;
}

/**
 * Client-Side Cassiopeia Berlin Scraper
 */
async function scrapeCassiopeiaClient(): Promise<ConcertEvent[]> {
  const baseUrl = 'https://cassiopeia-berlin.de/club';
  const parser = new DOMParser();
  const events: ConcertEvent[] = [];
  const seenKeys = new Set<string>();

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  let nextPageQuery: string | null = '';
  let pageCount = 0;

  while (nextPageQuery !== null && pageCount < 6) {
    pageCount++;
    const pageUrl = nextPageQuery ? `${baseUrl}${nextPageQuery}` : baseUrl;
    const html = await fetchWithCorsProxy(pageUrl);
    const doc = parser.parseFromString(html, 'text/html');
    const items = Array.from(doc.querySelectorAll('.event-item.w-dyn-item'));

    for (const el of items) {
      try {
        const linkEl = el.querySelector('a.event-wrapper');
        const relHref = linkEl?.getAttribute('href') || '';
        const sourceUrl = relHref.startsWith('http')
          ? relHref
          : relHref
          ? `https://cassiopeia-berlin.de${relHref}`
          : baseUrl;

        const title = cleanText(
          el.querySelector('[fs-cmsfilter-field="title"]')?.textContent ||
            el.querySelector('.subheading.event')?.textContent
        );
        if (!title || /\b(quiz|kneipenquiz|bingo|flohmarkt)\b/i.test(title)) continue;

        const category = cleanText(el.querySelector('[fs-cmsfilter-field="category"]')?.textContent);
        const genreText = cleanText(el.querySelector('[fs-cmsfilter-field="genre"]')?.textContent);
        if (
          category &&
          /party|clubnacht|quiz/i.test(category) &&
          !/\b(punk|hardcore|metal|emo|ska|rock)\b/i.test(`${title} ${genreText}`)
        ) {
          continue;
        }

        const numericDates = Array.from(el.querySelectorAll('.event-date-wrapper .event-date'))
          .map(d => cleanText(d.textContent))
          .filter(t => /^\d{2}$/.test(t));
        const day = numericDates[0];
        const month = numericDates[1];
        const fakerText = cleanText(el.querySelector('[fs-cmsfilter-field="date"]')?.textContent);
        const yearMatch = fakerText.match(/(20\d{2})/);
        const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
        if (!day || !month) continue;
        const dateIso = `${year}-${month}-${day}`;
        if (dateIso < minDateIso) continue;

        const dedupKey = `${dateIso}_${title.toLowerCase()}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);

        const timeBegin = cleanText(el.querySelector('.event-details._8')?.textContent) || '20:00';
        const styleAttr = el.querySelector('.event-image-wrapper')?.getAttribute('style') || '';
        const imgMatch = styleAttr.match(/url\(["']?([^"')]+)["']?\)/i);
        const genreParts = genreText ? genreText.split(',').map(g => g.trim()).filter(Boolean) : [];

        events.push({
          id: `cassiopeia-${hashString(title + dateIso + relHref)}`,
          title,
          bands: parseBands(title),
          date: dateIso,
          time: /^\d{2}:\d{2}$/.test(timeBegin) ? timeBegin : '20:00',
          venue: 'Cassiopeia',
          city: 'Berlin',
          address: 'Revaler Straße 99, 10245 Berlin Friedrichshain',
          genres: detectGenres(`${title} ${genreText}`, genreParts),
          price: 'VVK / AK',
          sourceId: 'cassiopeia',
          sourceName: 'Cassiopeia Berlin',
          sourceUrl,
          flyerUrl: imgMatch?.[1],
          description: [category, genreText].filter(Boolean).join(' · ') || `Live im Cassiopeia Berlin: ${title}`,
          firstSeenAt: new Date().toISOString(),
          status: 'confirmed',
        });
      } catch {}
    }

    const nextHref = doc.querySelector('.w-pagination-next')?.getAttribute('href');
    nextPageQuery = nextHref && nextHref.startsWith('?') ? nextHref : null;
  }

  return events;
}

/**
 * Client-Side Astra Kulturhaus Scraper
 */
async function scrapeAstraClient(): Promise<ConcertEvent[]> {
  const url = 'https://www.astra-berlin.de/';
  const html = await fetchWithCorsProxy(url);
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];
  for (const el of Array.from(doc.querySelectorAll('article.event'))) {
    try {
      const kind = cleanText(el.querySelector('.event__kind .event__label')?.textContent);
      if (/^(?:party|kneipenquiz)$/i.test(kind)) continue;

      const title = cleanText(
        el.querySelector('.event__title-link')?.textContent || el.querySelector('.event__title')?.textContent
      );
      if (!title) continue;

      const dateRaw = cleanText(el.querySelector('.event__date--full')?.textContent);
      const dateMatch = dateRaw.match(/(\d{2})\.(\d{2})\.(\d{2,4})/);
      if (!dateMatch) continue;
      const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
      const dateIso = `${year}-${dateMatch[2]}-${dateMatch[1]}`;
      if (dateIso < minDateIso) continue;

      const startTime = cleanText(el.querySelector('.event__time--start .event__time-value')?.textContent);
      const doorsTime = cleanText(el.querySelector('.event__time--doors .event__time-value')?.textContent);
      const subtitle = cleanText(el.querySelector('.event__subtitle')?.textContent);
      const relHref = el.querySelector('.event__title-link')?.getAttribute('href') || '';
      const sourceUrl = relHref.startsWith('http')
        ? relHref
        : relHref
        ? `https://www.astra-berlin.de${relHref}`
        : url;

      const displayTitle = subtitle && /\+|feat\.|mit|support/i.test(subtitle) ? `${title} – ${subtitle}` : title;
      const bandSeed = /\+|feat\.|support/i.test(subtitle)
        ? subtitle.replace(/^(?:feat\.?|mit|support:?)\s*/i, '')
        : title;

      events.push({
        id: `astra-${hashString(title + dateIso + relHref)}`,
        title: displayTitle,
        bands: parseBands(bandSeed),
        date: dateIso,
        time: /^\d{2}:\d{2}$/.test(startTime) ? startTime : /^\d{2}:\d{2}$/.test(doorsTime) ? doorsTime : '20:00',
        venue: 'Astra Kulturhaus',
        city: 'Berlin',
        address: 'Revaler Straße 99, 10245 Berlin Friedrichshain',
        genres: detectGenres(`${title} ${subtitle} ${kind}`),
        price: 'VVK via Astra Berlin',
        sourceId: 'astra',
        sourceName: 'Astra Kulturhaus',
        sourceUrl,
        flyerUrl: el.querySelector('img.image__src')?.getAttribute('src') || undefined,
        description: [kind, subtitle, doorsTime ? `Einlass: ${doorsTime} Uhr` : ''].filter(Boolean).join(' · ') ||
          `Konzert im Astra Kulturhaus Berlin: ${title}`,
        firstSeenAt: new Date().toISOString(),
        status: el.classList.contains('event--sold-out') ? 'sold_out' : 'confirmed',
      });
    } catch {}
  }

  return events;
}

/**
 * Client-Side Punkrock-Konzerte.de Scraper
 */
async function scrapePunkrockKonzerteClient(): Promise<ConcertEvent[]> {
  const text = await fetchWithCorsProxy('https://www.punkrock-konzerte.de/backend/getData.php', true);
  const data = JSON.parse(text);
  const gigs = Array.isArray(data?.gigs) ? data.gigs : [];

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];
  for (const gig of gigs) {
    try {
      const title = cleanText(gig.descr);
      const dateIso = typeof gig.date === 'string' ? gig.date.trim() : '';
      if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || dateIso < minDateIso) continue;

      const venue = cleanText(gig.location) || 'Club / DIY Space';
      const city = cleanText(gig.city) || 'Berlin';
      const rawTime = typeof gig.time === 'string' ? gig.time.trim() : '';
      const time = rawTime && rawTime !== '00:00:00' ? rawTime.slice(0, 5) : '20:00';
      const sourceUrl =
        cleanText(gig.info) || cleanText(gig.fb) || 'https://www.punkrock-konzerte.de/gigs-termine-berlin/';
      const rawFlyer = cleanText(gig.flyer);

      events.push({
        id: `prk-${gig.id || hashString(title + dateIso + venue)}`,
        title,
        bands: parseBands(title),
        date: dateIso,
        time,
        venue,
        city,
        address: `${venue}, ${city}`,
        genres: detectGenres(`${title} Punk Punkrock`),
        price: 'VVK / AK',
        sourceId: 'punkrock_konzerte',
        sourceName: 'Punkrock-Konzerte.de',
        sourceUrl: sourceUrl.startsWith('http') ? sourceUrl : `https://${sourceUrl}`,
        flyerUrl: rawFlyer && /\.(?:jpg|jpeg|png|webp|gif)(?:\?.*)?$/i.test(rawFlyer) ? rawFlyer : undefined,
        description: `Punkrock-Konzerte.de Termin: ${title} in ${venue} (${city}).`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }

  return events;
}

/**
 * Client-Side Punkstelle Köln/Bonn Scraper
 */
async function scrapePunkstelleClient(): Promise<ConcertEvent[]> {
  const url = 'https://www.punkstelle.de/';
  const html = await fetchWithCorsProxy(url);
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];
  for (const el of Array.from(doc.querySelectorAll('.row.event'))) {
    try {
      const dateRaw = cleanText(el.querySelector('.date')?.textContent);
      const bodyRaw = cleanText(el.querySelector('.concert-title')?.textContent);
      if (!dateRaw || !bodyRaw) continue;

      const dateMatch = dateRaw.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      if (!dateMatch) continue;
      const dateIso = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
      if (dateIso < minDateIso) continue;

      let time = '20:00';
      const timeMatch = bodyRaw.match(/\bab\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:Uhr)?/i);
      if (timeMatch) {
        time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2] || '00'}`;
      }

      let rawCity = 'Köln';
      let withoutCity = bodyRaw;
      const citySplit = bodyRaw.match(/^(.*)\s+\/\s+([^/]+?)\.?\s*$/);
      if (citySplit) {
        withoutCity = citySplit[1].trim();
        rawCity = citySplit[2].trim();
      }
      let city = rawCity;
      if (/^köln\b/i.test(rawCity)) city = 'Köln';
      else if (/^bonn\b/i.test(rawCity)) city = 'Bonn';

      const locSplit = withoutCity.match(
        /^(.*?)(?:\s+ab\s+\d{1,2}(?:[:.]\d{2})?\s*(?:Uhr)?\s*|\s+)(?:im|in\s+der|in\s+den|auf\s+dem|auf\s+der|am)\s+(.+)$/i
      );
      let titlePart = withoutCity;
      let venue = 'Club / DIY Space';
      let street = '';
      if (locSplit) {
        titlePart = locSplit[1].trim();
        const locPart = locSplit[2].trim();
        const streetMatch = locPart.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
        if (streetMatch) {
          venue = streetMatch[1].trim();
          street = streetMatch[2].trim();
        } else {
          venue = locPart;
        }
      }

      const genreHints: string[] = [];
      const titleWithoutGenres = titlePart
        .replace(/\(([^)]+)\)/g, (__, inner) => {
          genreHints.push(inner);
          return '';
        })
        .replace(/\s+/g, ' ')
        .trim();

      const linkHref = el.querySelector('.concert-title a')?.getAttribute('href');
      const sourceUrl = linkHref
        ? linkHref.startsWith('http')
          ? linkHref
          : new URL(linkHref, url).href
        : url;

      events.push({
        id: `punkstelle-${hashString(titlePart + dateIso + venue)}`,
        title: titleWithoutGenres || titlePart,
        bands: parseBands(titleWithoutGenres || titlePart),
        date: dateIso,
        time,
        venue: venue || 'Club / DIY Space',
        city,
        address: [street, rawCity].filter(Boolean).join(', '),
        genres: detectGenres(`${titlePart} ${genreHints.join(' ')} Punk`),
        price: 'VVK / AK',
        sourceId: 'punkstelle',
        sourceName: 'Punkstelle (Köln/Bonn)',
        sourceUrl,
        description: bodyRaw,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {}
  }

  return events;
}

/**
 * Full Client-Side Scan Engine
 * Executes directly in the user's browser without requiring a Node.js backend!
 */
export async function runClientSideScan(
  sources: ConcertSource[],
  currentEvents: ConcertEvent[]
): Promise<{ scanResult: ScanResult; updatedEvents: ConcertEvent[]; updatedSources: ConcertSource[] }> {
  const sourceStats: ScanResult['sourceStats'] = [];
  const scannedEvents: ConcertEvent[] = [];

  const sourceRunners: Record<string, () => Promise<ConcertEvent[]>> = {
    askapunk: scrapeAskAPunkClient,
    knox: scrapeKnoxClient,
    mad_tourbooking: scrapeMadClient,
    metal_de: scrapeMetalDeClient,
    radar_squat: scrapeRadarSquatClient,
    so36: scrapeSO36Client,
    cassiopeia: scrapeCassiopeiaClient,
    astra: scrapeAstraClient,
    punkrock_konzerte: scrapePunkrockKonzerteClient,
    punkstelle: scrapePunkstelleClient,
  };

  const updatedSources = sources.map(s => ({ ...s }));

  await Promise.all(
    updatedSources.map(async src => {
      if (!src.enabled) return;
      const runner = sourceRunners[src.id];
      const sStart = Date.now();

      if (runner) {
        try {
          const evs = await runner();
          src.status = 'online';
          src.eventCount = evs.length;
          src.lastScanned = new Date().toISOString();
          src.errorMessage = undefined;
          sourceStats.push({
            sourceId: src.id,
            sourceName: src.name,
            count: evs.length,
            status: 'ok',
            durationMs: Date.now() - sStart,
          });
          scannedEvents.push(...evs);
        } catch (err: any) {
          const preserved = currentEvents.filter(e => e.sourceId === src.id);
          scannedEvents.push(...preserved);
          src.status = preserved.length > 0 ? 'online' : 'error';
          src.errorMessage = err.message;
          sourceStats.push({
            sourceId: src.id,
            sourceName: src.name,
            count: preserved.length,
            status: preserved.length > 0 ? 'ok' : 'error',
            durationMs: Date.now() - sStart,
            error: err.message,
          });
        }
      } else {
        const existingForSource = currentEvents.filter(e => e.sourceId === src.id);
        scannedEvents.push(...existingForSource);
        src.status = 'online';
        src.eventCount = existingForSource.length;
        sourceStats.push({
          sourceId: src.id,
          sourceName: src.name,
          count: existingForSource.length,
          status: 'ok',
          durationMs: 50,
        });
      }
    })
  );

  // Deduplicate and merge with current events
  const map = new Map<string, ConcertEvent>();
  for (const e of [...scannedEvents, ...currentEvents]) {
    const key = `${e.date}_${e.venue.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15)}_${e.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15)}`;
    if (!map.has(key)) {
      map.set(key, e);
    }
  }

  const updatedEvents = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));

  const scanResult: ScanResult = {
    timestamp: new Date().toISOString(),
    totalEvents: updatedEvents.length,
    newEventsCount: Math.max(0, updatedEvents.length - currentEvents.length),
    sourcesScanned: sourceStats.length,
    sourceStats,
  };

  return { scanResult, updatedEvents, updatedSources };
}
