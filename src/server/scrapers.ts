import * as cheerio from 'cheerio';
import crypto from 'crypto';
import http from 'http';
import https from 'https';
import { ConcertEvent, ConcertSource } from '../types/concert';

/**
 * IPv4-first HTTP/HTTPS GET helper using Node built-in modules.
 * Avoids undici's default 10s IPv6/TLS connect stalls and handles redirects cleanly.
 */
function fetchTextHttp(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 15000,
  redirectCount = 0
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const client = parsed.protocol === 'https:' ? https : http;

    const req = client.get(
      url,
      {
        family: 4,
        headers,
        timeout: timeoutMs,
      },
      res => {
        const status = res.statusCode || 0;
        const location = res.headers.location;
        if ([301, 302, 303, 307, 308].includes(status) && location && redirectCount < 4) {
          res.resume();
          const nextUrl = new URL(location, url).href;
          fetchTextHttp(nextUrl, headers, timeoutMs, redirectCount + 1).then(resolve, reject);
          return;
        }

        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({ status, text: Buffer.concat(chunks).toString('utf8') });
        });
        res.on('error', reject);
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Timeout nach ${Math.round(timeoutMs / 1000)}s`));
    });
    req.on('error', reject);
  });
}

// Extract clean formatted Euro amount from numeric string (e.g. "24.5" -> "24,50 €")
function formatEuroAmount(val: number): string {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

function parseEuroNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = cleanText(raw).replace(/[^\d.,]/g, '');
  if (!cleaned) return null;
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  const num = parseFloat(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * Extract realistic ticket price from free text (ignores nonsense values like CSS or years).
 */
export function extractPriceFromText(text?: string | null): string | null {
  if (!text) return null;
  const t = cleanText(text);
  if (!t) return null;

  // Explicit VVK + AK pair
  const vvkAk = t.match(
    /\b(?:vvk|vorverkauf)[:\s]*(?:ab\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)\b[\s\/|·,-]+(?:ak|abendkasse)[:\s]*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)\b/i
  );
  if (vvkAk) {
    const v1 = parseEuroNumber(vvkAk[1]);
    const v2 = parseEuroNumber(vvkAk[2]);
    if (v1 && v2 && v1 >= 1 && v1 <= 500 && v2 >= 1 && v2 <= 500) {
      return `VVK ${formatEuroAmount(v1)} · AK ${formatEuroAmount(v2)}`;
    }
  }

  // Range like "12-15 €" or "12 - 15 EUR"
  const range = t.match(/\b(\d{1,3}(?:[.,]\d{1,2})?)\s*[-–]\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)\b/i);
  if (range) {
    const v1 = parseEuroNumber(range[1]);
    const v2 = parseEuroNumber(range[2]);
    if (v1 && v2 && v1 >= 1 && v2 <= 500 && v2 >= v1) {
      return `${formatEuroAmount(v1)} – ${formatEuroAmount(v2)}`;
    }
  }

  // Prefixed price like "ab 18,50 €", "VVK 15 €", "AK 20 €", "Eintritt: 12 €"
  const prefixed = t.match(
    /\b(ab|vvk|ak|eintritt|preis|kosten)[:\s]*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)\b/i
  );
  if (prefixed) {
    const v = parseEuroNumber(prefixed[2]);
    if (v && v >= 1 && v <= 500) {
      const label = prefixed[1].toLowerCase() === 'ab' ? 'ab ' : `${prefixed[1].toUpperCase()} `;
      if (/^(eintritt|preis|kosten)$/i.test(prefixed[1])) {
        return formatEuroAmount(v);
      }
      return `${label}${formatEuroAmount(v)}`;
    }
  }

  // Plain "15 €" / "24,90 €" / "EUR 18"
  const plain = t.match(/\b(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|eur)\b|\b(?:€|eur)\s*(\d{1,3}(?:[.,]\d{1,2})?)\b/i);
  if (plain) {
    const v = parseEuroNumber(plain[1] || plain[2]);
    if (v && v >= 1 && v <= 500) {
      return formatEuroAmount(v);
    }
  }

  if (/\b(eintritt\s*frei|umsonst|kostenlos|free\s*entry)\b/i.test(t)) {
    return 'Eintritt frei';
  }
  if (/\b(hutkasse|hutspende|spendenbasis|auf\s+spendenbasis|pay\s+what\s+you\s+can)\b/i.test(t)) {
    return 'Spende / Hutkasse';
  }

  return null;
}

/**
 * Extract realistic ticket price from an event detail HTML page
 * (supports Astra .prices blocks, Schema.org JSON-LD offers, and visible text fallback).
 */
export function extractPriceFromHtml(html: string): string | null {
  if (!html) return null;
  const $ = cheerio.load(html);

  // 1. Astra Kulturhaus structured price block
  const astraPrices: { label: string; value: number }[] = [];
  $('.prices .price').each((_, el) => {
    const v = parseEuroNumber($(el).find('.price__value').text());
    const lbl = cleanText($(el).find('.price__label').clone().children().remove().end().text());
    if (v && v >= 1 && v <= 500) {
      const shortLbl = /vorverkauf|vvk/i.test(lbl) ? 'VVK' : /abendkasse|ak/i.test(lbl) ? 'AK' : '';
      astraPrices.push({ label: shortLbl, value: v });
    }
  });
  if (astraPrices.length > 0) {
    astraPrices.sort((a, b) => a.value - b.value);
    const seen = new Set<string>();
    const formatted = astraPrices
      .filter(p => {
        const key = `${p.label}-${p.value}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(p => (p.label ? `${p.label} ${formatEuroAmount(p.value)}` : formatEuroAmount(p.value)));
    if (formatted.length > 0) return formatted.join(' · ');
  }

  // 2. Schema.org JSON-LD structured offers (TixForGigs, ticket shops, venues)
  const schemaLow = html.match(/"lowPrice"\s*:\s*"?(\d{1,3}(?:[.,]\d{1,2})?)"?/i);
  const schemaHigh = html.match(/"highPrice"\s*:\s*"?(\d{1,3}(?:[.,]\d{1,2})?)"?/i);
  const schemaSingle = html.match(/"price"\s*:\s*"?(\d{1,3}(?:[.,]\d{1,2})?)"?/i);

  const low = schemaLow ? parseEuroNumber(schemaLow[1]) : null;
  const high = schemaHigh ? parseEuroNumber(schemaHigh[1]) : null;
  const single = schemaSingle ? parseEuroNumber(schemaSingle[1]) : null;

  if (low && low >= 1 && low <= 500) {
    if (high && high > low && high <= 500) return `ab ${formatEuroAmount(low)}`;
    return formatEuroAmount(low);
  }
  if (single && single >= 1 && single <= 500) {
    return formatEuroAmount(single);
  }

  // 3. Visible text fallback (strip script/style first to avoid CSS/JS numbers)
  $('script, style, noscript, svg').remove();
  const bodyText = cleanText($('main, article, .event, .content, body').first().text());
  return extractPriceFromText(bodyText);
}

// In-memory cache for fetched detail page prices/metadata (avoids re-fetching unchanged pages)
const detailPriceCache = new Map<string, { price: string | null; ts: number }>();
const DETAIL_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

async function fetchCachedHtmlPrice(url: string, timeoutMs = 7000): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const cached = detailPriceCache.get(url);
  if (cached && Date.now() - cached.ts < DETAIL_CACHE_TTL_MS) {
    return cached.price;
  }

  try {
    const res = await fetchTextHttp(
      url,
      {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,*/*',
        'Accept-Language': 'de-DE,de;q=0.9',
      },
      timeoutMs
    );
    if (res.status >= 200 && res.status < 300) {
      const price = extractPriceFromHtml(res.text);
      detailPriceCache.set(url, { price, ts: Date.now() });
      return price;
    }
  } catch {
    // ignore transient error
  }

  detailPriceCache.set(url, { price: null, ts: Date.now() - DETAIL_CACHE_TTL_MS + 10 * 60 * 1000 });
  return null;
}

/**
 * Check if a concert price string is missing an actual numeric/free value.
 */
export function isPlaceholderPrice(price?: string | null): boolean {
  if (!price) return true;
  const p = price.trim();
  if (!p) return true;
  if (/\d/.test(p) && !/^0([.,]0+)?\s*€?$/.test(p)) return false;
  if (/eintritt\s*frei|kostenlos|spende|hutkasse/i.test(p)) return false;
  return true;
}

/**
 * Enrich a single event on demand with real ticket price (and exact club/venue for Knox).
 */
export async function enrichConcertDetails(ev: ConcertEvent): Promise<Partial<ConcertEvent>> {
  const updates: Partial<ConcertEvent> = {};
  if (!ev.sourceUrl || !/^https?:\/\//i.test(ev.sourceUrl)) return updates;

  // Special handling for Knox DB detail pages (via reader relay when direct times out)
  if (ev.sourceId === 'knox' && /knox\.p-u-n-k\.de\/db\/index\.php\?id=\d+/i.test(ev.sourceUrl)) {
    let html = '';
    try {
      const direct = await fetchTextHttp(
        ev.sourceUrl,
        { 'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)', 'Accept': 'text/html,*/*' },
        5000
      );
      if (direct.status >= 200 && direct.status < 300) html = direct.text;
    } catch {
      html = '';
    }
    if (!html) {
      try {
        const relay = await fetchTextHttp(
          `https://r.jina.ai/${ev.sourceUrl}`,
          {
            'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
            'X-Return-Format': 'html',
            'Accept': 'text/html,*/*',
          },
          15000
        );
        if (relay.status >= 200 && relay.status < 300) html = relay.text;
      } catch {
        html = '';
      }
    }

    if (html) {
      const $ = cheerio.load(html);
      const getDetailField = (label: string): string => {
        let value = '';
        $('tr').each((_, tr) => {
          const k = cleanText($(tr).find('td').eq(0).text()).replace(/:$/, '').toLowerCase();
          if (k === label.toLowerCase()) {
            value = cleanText($(tr).find('td').eq(1).text());
          }
        });
        if (!value) {
          const text = $('body').text().replace(/\s+/g, ' ');
          const m = text.match(new RegExp(`${label}:\\s*([^\\n]+?)(?:\\s+(?:Datum|Ort|Wo|Preis|Telefon|Email|Webseite|Sonstiges|Bluesky):|$)`, 'i'));
          if (m) value = cleanText(m[1]);
        }
        return value;
      };

      const wo = getDetailField('Wo');
      const ort = getDetailField('Ort');
      const preis = getDetailField('Preis');
      const sonstiges = getDetailField('Sonstiges');
      const website = getDetailField('Webseite');

      if (wo && (!ev.venue || ev.venue === ev.address)) updates.venue = wo;
      if (ort && ort.length > (ev.address?.length || 0)) updates.address = ort;
      if (preis) {
        const parsed = extractPriceFromText(preis) || preis;
        if (!isPlaceholderPrice(parsed)) updates.price = parsed;
      }
      if (sonstiges && isPlaceholderPrice(updates.price || ev.price)) {
        const parsedFromDesc = extractPriceFromText(sonstiges);
        if (parsedFromDesc) updates.price = parsedFromDesc;
      }
      if (sonstiges && (!ev.description || ev.description.length < sonstiges.length)) {
        updates.description = sonstiges;
      }

      // If Knox itself has no price, try the club's linked event website as a bonus
      if (isPlaceholderPrice(updates.price || ev.price) && website && /^https?:\/\//i.test(website)) {
        const webPrice = await fetchCachedHtmlPrice(website, 6000);
        if (webPrice) updates.price = webPrice;
      }
    }
    return updates;
  }

  // Generic HTML/Schema.org price extraction for other concert/ticket links
  if (isPlaceholderPrice(ev.price)) {
    const htmlPrice = await fetchCachedHtmlPrice(ev.sourceUrl, 7000);
    if (htmlPrice) {
      updates.price = htmlPrice;
    }
  }

  return updates;
}

// Helper to sanitize text & decode common HTML entities (including German umlauts)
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

// Genre detector based on common punk/metal/hardcore subgenres
export function detectGenres(text: string, existingTags: string[] = []): string[] {
  const combined = (text + ' ' + existingTags.join(' ')).toLowerCase();
  const genres = new Set<string>();

  // Add existing tags that match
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
    if (pattern.test(combined)) {
      genres.add(label);
    }
  }

  if (genres.size === 0) {
    genres.add('Punk / Underground');
  }

  return Array.from(genres);
}

// Extract bands from a title string (e.g. "BAND A + BAND B + BAND C" or "BAND A / BAND B")
export function parseBands(title: string): string[] {
  let cleaned = title
    .replace(/^\d{2}\.\d{2}\.\d{4}:?\s*/, '')
    .replace(/^(konzert:|gig:|live:)/i, '')
    .trim();

  // Split on +, /, vs., comma, or 'mit'
  const parts = cleaned.split(/\s*(?:\+|\/|vs\.?|,\s+|\s+&\s+|\s+mit\s+)\s*/i);
  return parts
    .map(p => cleanText(p))
    .filter(p => p.length > 1 && !p.toLowerCase().startsWith('soli') && !p.toLowerCase().startsWith('eintritt'));
}

/**
 * 1. Scrape Ask A Punk Berlin
 */
export async function scrapeAskAPunk(): Promise<ConcertEvent[]> {
  const url = 'https://berlin.askapunk.de/api/events';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'KonziHub/1.0 (Mozilla/5.0; DIY Concert Finder)',
      'Accept': 'application/json',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`Ask A Punk returned HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  const now = new Date();
  const events: ConcertEvent[] = [];

  for (const item of data) {
    try {
      const startMs = (item.start_datetime || 0) * 1000;
      if (!startMs) continue;
      const startDate = new Date(startMs);

      // Format ISO YYYY-MM-DD
      const dateStr = startDate.toISOString().split('T')[0];
      const hours = String(startDate.getHours()).padStart(2, '0');
      const mins = String(startDate.getMinutes()).padStart(2, '0');
      const timeStr = `${hours}:${mins}`;

      const flyer = item.media?.[0]?.url
        ? `https://berlin.askapunk.de/media/${item.media[0].url}`
        : undefined;

      const title = cleanText(item.title);
      const bands = parseBands(title);
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const genres = detectGenres(title, tags);

      const venueName = cleanText(item.place?.name) || 'DIY Venue Berlin';
      const address = cleanText(item.place?.address) || 'Berlin';

      let price = 'Soli / DIY';
      if (tags.some((t: string) => t.toLowerCase().includes('free'))) {
        price = 'Kostenlos / Spende';
      }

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
        price,
        sourceId: 'askapunk',
        sourceName: 'Ask A Punk Berlin',
        sourceUrl: item.slug ? `https://berlin.askapunk.de/events/${item.slug}` : 'https://berlin.askapunk.de/',
        flyerUrl: flyer,
        description: `DIY Punk/Hardcore Konzert in ${venueName}. Tags: ${tags.join(', ')}`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch (e) {
      // skip corrupted individual item
    }
  }

  return events;
}

/**
 * Parse Knox DB HTML search table (index.php?action=suche) into ConcertEvents.
 * Used as a live fallback when direct RSS feed access is blocked/timed out.
 */
function parseKnoxHtmlTable(html: string, minDateIso: string): ConcertEvent[] {
  const $ = cheerio.load(html);
  const events: ConcertEvent[] = [];
  const seenIds = new Set<string>();

  $('tr').each((_, el) => {
    try {
      const tds = $(el).find('td');
      if (tds.length < 3) return;

      const dateText = cleanText(tds.eq(2).text());
      const dateMatch = dateText.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      if (!dateMatch) return;
      const dateIso = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
      if (dateIso < minDateIso) return;

      const rawTitleHtml = tds.eq(0).html() || '';
      const rawLines = rawTitleHtml
        .split(/<br\s*\/?>/i)
        .map(line =>
          cleanText(line)
            .replace(/[\u{2600}-\u{27BF}\u{1F300}-\u{1FAFF}\uFE0E\uFE0F]/gu, '')
            .replace(/\s+/g, ' ')
            .trim()
        )
        .filter(Boolean);

      if (rawLines.length === 0) return;
      const fullText = rawLines.join(' ');
      const title = rawLines[0];
      if (!title || title.length < 2) return;

      const ortRaw = cleanText(tds.eq(1).text()) || 'Deutschland';
      let city = ortRaw;
      const zipMatch = ortRaw.match(/\d{4,5}\s+([A-Za-zÄÖÜäöüß\-]+(?:\s+am\s+[A-Za-zÄÖÜäöüß\-]+)?)/);
      if (zipMatch) {
        city = zipMatch[1].trim();
      } else {
        city = ortRaw.split(/\s+/)[0] || 'Deutschland';
      }

      const detailsHref =
        tds.eq(3).find('a[href*="id="]').last().attr('href') ||
        tds.eq(3).find('a').last().attr('href') ||
        '';
      const idMatch = detailsHref.match(/id=(\d+)/);
      const id = idMatch
        ? `knox-${idMatch[1]}`
        : `knox-${Math.abs(hashString(title + dateIso + ortRaw))}`;
      if (seenIds.has(id)) return;
      seenIds.add(id);

      const sourceUrl = idMatch
        ? `https://knox.p-u-n-k.de/db/index.php?id=${idMatch[1]}`
        : 'https://knox.p-u-n-k.de/db/';

      const bandSet = new Set<string>();
      for (const b of parseBands(title)) {
        if (b.length > 1) bandSet.add(b);
      }
      for (const extraLine of rawLines.slice(1, 8)) {
        if (
          /^(line\s*up|infos?|einlass|beginn|vvk|ak|eintritt|preis|ausverkauft|sold\s*out|abgesagt|cancelled|verlegt|support|plus|mit|zum\s+ersten|ist\s+eine)/i.test(
            extraLine
          )
        ) {
          continue;
        }
        if (/^(punk|punkrock|hardcore|ska|oi!?|metal|emo|rock|post-punk|grindcore)$/i.test(extraLine)) {
          continue;
        }
        if (extraLine.length >= 2 && extraLine.length <= 42) {
          for (const b of parseBands(extraLine)) {
            if (b.length > 1 && b.length <= 42) bandSet.add(b);
          }
        }
      }

      const bands = Array.from(bandSet).slice(0, 10);
      const genres = detectGenres(fullText);

      let status: ConcertEvent['status'] = 'confirmed';
      if (/abgesagt|cancelled/i.test(fullText)) {
        status = 'cancelled';
      } else if (/ausverkauft|sold\s*out/i.test(fullText)) {
        status = 'sold_out';
      }

      const extraDesc = rawLines.slice(1).join(' · ');
      const secondLine = rawLines[1] || '';
      const appendSecondLine =
        secondLine.length >= 2 &&
        secondLine.length <= 40 &&
        !/^(line\s*up|infos?|einlass|beginn|vvk|ak|eintritt|preis|ausverkauft|sold\s*out|abgesagt|cancelled|verlegt|zum\s+ersten|ist\s+eine)\b/i.test(
          secondLine
        ) &&
        !secondLine.endsWith(':');

      events.push({
        id,
        title: appendSecondLine ? `${title} – ${secondLine}` : title,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: '20:00',
        venue: ortRaw,
        city,
        address: ortRaw,
        genres,
        price: extractPriceFromText(fullText) || 'Siehe Details (Knox)',
        sourceId: 'knox',
        sourceName: 'Knox Punk/Hardcore DB',
        sourceUrl,
        description: extraDesc || `Punk/Hardcore Konzert in ${ortRaw}`,
        firstSeenAt: new Date().toISOString(),
        status,
      });
    } catch {
      // ignore corrupted row
    }
  });

  return events;
}

/**
 * 2. Scrape Knox Punk & Hardcore Kalender (direct RSS primary, live HTML reader fallback)
 */
export async function scrapeKnox(): Promise<ConcertEvent[]> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  // Attempt 1: Direct RSS feed (fastest & includes venue/price directly)
  let rssError: Error | null = null;
  try {
    const url = 'https://knox.p-u-n-k.de/db/feed.php';
    const res = await fetchTextHttp(
      url,
      {
        'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
        'Accept': 'application/rss+xml, application/xml, text/xml',
      },
      6000
    );

    if (res.status >= 200 && res.status < 300 && res.text.includes('<item')) {
      const xml = res.text;
      const $ = cheerio.load(xml, { xmlMode: true });
      const events: ConcertEvent[] = [];

      $('item').each((_, el) => {
        try {
          const itemTitle = cleanText($(el).find('title').text());
          const guid = cleanText($(el).find('guid').text());
          const link = cleanText($(el).find('link').text()) || guid;
          const descHtml = $(el).find('description').text();

          const getField = (label: string): string => {
            const regex = new RegExp(`<b>${label}:<\\/b>\\s*([\\s\\S]*?)(?:<br\\s*\\/?>|$)`, 'i');
            const match = descHtml.match(regex);
            return match ? cleanText(match[1]) : '';
          };

          const bandsRaw = getField('Band\\(s\\)') || itemTitle.replace(/^\d{2}\.\d{2}\.\d{4}:?\s*/, '');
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
            const titleDateMatch = itemTitle.match(/(\d{2})\.(\d{2})\.(\d{4})/);
            if (titleDateMatch) {
              dateIso = `${titleDateMatch[3]}-${titleDateMatch[2]}-${titleDateMatch[1]}`;
            }
          }
          if (!dateIso || dateIso < minDateIso) return;

          const bands = parseBands(bandsRaw);
          const genres = detectGenres(`${bandsRaw} ${sonstigesRaw} ${woRaw}`);

          let city = ortRaw;
          const zipMatch = ortRaw.match(/\d{4,5}\s+([A-Za-zÄÖÜäöüß\-]+(?:\s+am\s+[A-Za-zÄÖÜäöüß\-]+)?)/);
          if (zipMatch) city = zipMatch[1].trim();

          const idMatch = guid.match(/id=(\d+)/) || link.match(/id=(\d+)/);
          const id = idMatch ? `knox-${idMatch[1]}` : `knox-${Math.abs(hashString(bandsRaw + dateIso + woRaw))}`;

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
            description: sonstigesRaw ? `${sonstigesRaw}` : `Punk/Hardcore Konzert in ${woRaw} (${ortRaw})`,
            firstSeenAt: new Date().toISOString(),
            status: 'confirmed',
          });
        } catch {
          // ignore individual parse error
        }
      });

      if (events.length > 0) return events;
    }
  } catch (err: any) {
    rssError = err;
  }

  // Attempt 2: Live Knox DB HTML Komplettliste via reader relay (bypasses datacenter IP blocks on All-Inkl)
  const relayUrl = 'https://r.jina.ai/https://knox.p-u-n-k.de/db/index.php?action=suche';
  const relayRes = await fetchTextHttp(
    relayUrl,
    {
      'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
      'X-Return-Format': 'html',
      'Accept': 'text/html,*/*',
    },
    35000
  );

  if (relayRes.status < 200 || relayRes.status >= 300) {
    throw new Error(
      `Knox DB nicht erreichbar (Direkt: ${rssError?.message || 'Timeout'}, Relay: HTTP ${relayRes.status})`
    );
  }

  const htmlEvents = parseKnoxHtmlTable(relayRes.text, minDateIso);
  if (htmlEvents.length === 0) {
    throw new Error('Knox HTML-Liste enthielt keine auslesbaren Termine.');
  }

  return htmlEvents;
}

/**
 * 3. Scrape Stressfaktor Berlin (termine & morgen)
 */
export async function scrapeStressfaktor(): Promise<ConcertEvent[]> {
  const urls = [
    'https://stressfaktor.squat.net/termine',
    'https://stressfaktor.squat.net/termine/morgen',
  ];

  const events: ConcertEvent[] = [];
  const seenIds = new Set<string>();
  let okPages = 0;

  for (const pageUrl of urls) {
    try {
      // Use a non-browser User-Agent so Anubis bot-check doesn't return an HTML challenge page
      const res = await fetchTextHttp(
        pageUrl,
        {
          'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
          'Accept': 'text/html,application/xhtml+xml,*/*',
        },
        18000
      );

      if (res.status < 200 || res.status >= 300) continue;
      const html = res.text;
      if (html.includes('anubis') && !html.includes('views-row')) continue;
      okPages++;
      const $ = cheerio.load(html);

      $('.views-row').each((_, el) => {
        try {
          const titleEl = $(el).find('.views-field-title h4 a');
          const title = cleanText(titleEl.text() || $(el).find('.views-field-title').text());
          if (!title) return;

          const relativeUrl = titleEl.attr('href') || '';
          const sourceUrl = relativeUrl.startsWith('http')
            ? relativeUrl
            : `https://stressfaktor.squat.net${relativeUrl}`;

          const category = cleanText($(el).find('.views-field-field-category').text());
          const timeText = cleanText($(el).find('.views-field-field-date-time').text());
          const venue = cleanText($(el).find('.views-field-nothing .organization').text()) || 'Squat / DIY Space';
          const address = cleanText($(el).find('.views-field-nothing .address-line1').text());
          const body = cleanText($(el).find('.views-field-body').text());

          // Get ISO date from time tag datetime attribute if available
          let dateIso = '';
          const timeAttr = $(el).find('time[datetime]').first().attr('datetime');
          if (timeAttr) {
            dateIso = timeAttr.split('T')[0];
          }

          // Fallback to today/tomorrow based on page
          if (!dateIso) {
            const d = new Date();
            if (pageUrl.includes('/morgen')) {
              d.setDate(d.getDate() + 1);
            }
            dateIso = d.toISOString().split('T')[0];
          }

          const domId = $(el).attr('id');
          const rowId = domId || `sf-${Math.abs(hashString(`${title}|${dateIso}|${venue}`))}`;
          if (seenIds.has(rowId)) return;
          seenIds.add(rowId);

          const genres = detectGenres(`${title} ${category} ${body}`);
          const bands = parseBands(title);

          let price = 'Soli / Spende';
          const priceMatch = body.match(/(\d+(?:,\d+)?\s*€|solipreis:[^,\n]+)/i);
          if (priceMatch) {
            price = cleanText(priceMatch[0]);
          }

          events.push({
            id: rowId,
            title,
            bands: bands.length > 0 ? bands : [title],
            date: dateIso,
            time: timeText || '19:00',
            venue: venue || 'DIY Space Berlin',
            city: 'Berlin',
            address: address ? `${address}, Berlin` : 'Berlin',
            genres,
            price,
            sourceId: 'stressfaktor',
            sourceName: 'Stressfaktor Squat',
            sourceUrl,
            description: body || `${category} - ${venue}`,
            firstSeenAt: new Date().toISOString(),
            status: 'confirmed',
          });
        } catch {
          // ignore row error
        }
      });
    } catch {
      // ignore single page error and try remaining days
    }
  }

  if (okPages === 0) {
    throw new Error('Stressfaktor konnte nicht geladen werden (Timeout / Bot-Schutz).');
  }

  return events;
}

/**
 * 4. Scrape Radar Squat API (Germany Music Concerts across Berlin, Leipzig, Hamburg, etc.)
 */
export async function scrapeRadarSquat(): Promise<ConcertEvent[]> {
  const url =
    'https://radar.squat.net/api/1.2/search/events.json?facets[country][]=DE&facets[category][]=music-concert&limit=30';
  const res = await fetchTextHttp(
    url,
    {
      'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
      'Accept': 'application/json',
    },
    15000
  );

  if (res.status < 200 || res.status >= 300) throw new Error(`Radar Squat returned HTTP ${res.status}`);
  const data = JSON.parse(res.text);
  const rawEvents = data.result;
  if (!rawEvents || typeof rawEvents !== 'object') return [];

  const events: ConcertEvent[] = [];
  const entries = Object.values(rawEvents) as any[];

  for (const item of entries) {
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

      // Try extracting city token before "Deutschland" / "Germany"
      let city = 'Berlin';
      const cityMatch = offlineTitle.match(/\s+([A-ZÄÖÜ][a-zäöüß-]+(?:\s+am\s+[A-ZÄÖÜ][a-zäöüß-]+)?)\s+(?:Deutschland|Germany)\s*$/i);
      if (cityMatch && cityMatch[1]) {
        city = cityMatch[1].trim();
      } else if (/\bberlin\b/i.test(offlineTitle)) {
        city = 'Berlin';
      } else if (/\bhamburg\b/i.test(offlineTitle)) {
        city = 'Hamburg';
      } else if (/\bleipzig\b/i.test(offlineTitle)) {
        city = 'Leipzig';
      } else if (/\bköln\b/i.test(offlineTitle)) {
        city = 'Köln';
      }

      const venueClean = offlineTitle
        .replace(/\s+(?:Deutschland|Germany)\s*$/i, '')
        .replace(new RegExp(`\\s+${city}$`, 'i'), '')
        .trim();

      const bodyVal = cleanText(item.body?.value || item.body?.summary);
      const categories = Array.isArray(item.category)
        ? item.category.map((c: any) => c.name || '')
        : [];

      const genres = detectGenres(`${title} ${categories.join(' ')} ${bodyVal}`);
      const bands = parseBands(title);

      const flyer = item.image?.file?.uri || undefined;

      events.push({
        id: `radar-${item.uuid || item.id || Math.random()}`,
        title,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: timeStr,
        venue: venueClean || offlineTitle,
        city,
        address: offlineTitle,
        genres,
        price: cleanText(item.price) || extractPriceFromText(`${title} ${bodyVal}`) || 'Soli / Spende',
        sourceId: 'radar_squat',
        sourceName: 'Radar Squat DIY',
        sourceUrl: item.url || (item.link?.[0]?.url) || 'https://radar.squat.net',
        flyerUrl: flyer,
        description: bodyVal.slice(0, 300),
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip
    }
  }

  return events;
}

/**
 * 5. Scrape Custom RSS / Atom Feed
 */
export async function scrapeCustomRss(feedUrl: string, sourceName: string): Promise<ConcertEvent[]> {
  const res = await fetch(feedUrl, {
    headers: {
      'User-Agent': 'KonziHub/1.0 (Mozilla/5.0; DIY Concert Finder)',
      'Accept': 'application/rss+xml, application/xml, text/xml, application/atom+xml',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`Custom Feed error: HTTP ${res.status}`);
  const xml = await res.text();
  const $ = cheerio.load(xml, { xmlMode: true });

  const events: ConcertEvent[] = [];
  $('item, entry').slice(0, 50).each((_, el) => {
    try {
      const title = cleanText($(el).find('title').text());
      const link = cleanText($(el).find('link').text() || $(el).find('link').attr('href'));
      const desc = cleanText($(el).find('description, content, summary').text());
      const pubDate = cleanText($(el).find('pubDate, published, updated').text());

      let dateIso = new Date().toISOString().split('T')[0];
      if (pubDate) {
        const parsed = new Date(pubDate);
        if (!isNaN(parsed.getTime())) {
          dateIso = parsed.toISOString().split('T')[0];
        }
      }

      // Check if date is mentioned in title DD.MM.YYYY
      const dateInTitle = title.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      if (dateInTitle) {
        dateIso = `${dateInTitle[3]}-${dateInTitle[2]}-${dateInTitle[1]}`;
      }

      const bands = parseBands(title);
      const genres = detectGenres(`${title} ${desc}`);

      events.push({
        id: `custom-${Math.abs(hashString(title + link))}`,
        title,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: '20:00',
        venue: sourceName,
        city: 'Berlin',
        address: 'Siehe Veranstalter-Seite',
        genres,
        price: 'Siehe Link',
        sourceId: `custom-${Math.abs(hashString(feedUrl))}`,
        sourceName,
        sourceUrl: link || feedUrl,
        description: desc.slice(0, 300),
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch (e) {
      // skip
    }
  });

  return events;
}

// Simple deterministic string hash for stable IDs
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash;
}

/**
 * 6. Scrape Metal.de (https://www.metal.de/konzerte/)
 */
export async function scrapeMetalDe(): Promise<ConcertEvent[]> {
  const url = 'https://www.metal.de/konzerte/';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`Metal.de returned HTTP ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const events: ConcertEvent[] = [];

  $('tr[itemscope]').each((_, el) => {
    try {
      const startDate = $(el).find('[itemprop="startDate"]').attr('content') || $(el).find('.concert-date').text().trim();
      const nameEl = $(el).find('a[itemprop="name"]');
      const title = cleanText(nameEl.text() || $(el).find('td:nth-child(2)').text());
      const link = nameEl.attr('href') || url;
      const locEl = $(el).find('[itemprop="location"] [itemprop="name"]');
      const locRaw = cleanText(locEl.text());
      const address = cleanText($(el).find('meta[itemprop="address"]').attr('content')) || locRaw;

      let dateIso = '';
      if (startDate) {
        dateIso = startDate.split('T')[0];
      }

      if (!title || !dateIso) return;

      // Extract venue & city from locRaw (e.g. "Stadthalle Offenbach, Offenbach am Main")
      let venue = locRaw;
      let city = 'Berlin';
      if (locRaw.includes(',')) {
        const parts = locRaw.split(',');
        venue = parts[0].trim();
        city = parts[1].trim();
      }

      const bands = parseBands(title);
      const genres = detectGenres(`${title} metal heavy thrash death`);

      events.push({
        id: `metalde-${Math.abs(hashString(title + dateIso + venue))}`,
        title,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: '19:30',
        venue: venue || 'Metal Venue',
        city: city || 'Deutschland',
        address: address || locRaw,
        genres,
        price: 'Vvk / Tickets auf Metal.de',
        sourceId: 'metal_de',
        sourceName: 'Metal.de Konzerte',
        sourceUrl: link,
        description: `Offizieller Metal.de Konzerttermin: ${title} in ${venue} (${city}).`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip
    }
  });

  return events;
}

/**
 * 7. Scrape M.A.D. Tourbooking (https://mad-tourbooking.de/dates/)
 */
export async function scrapeMadTourbooking(): Promise<ConcertEvent[]> {
  const url = 'https://mad-tourbooking.de/dates/';
  let html = '';

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchTextHttp(
        url,
        {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
        },
        15000
      );
      if (res.status < 200 || res.status >= 300) throw new Error(`M.A.D. Tourbooking returned HTTP ${res.status}`);
      html = res.text;
      break;
    } catch (err) {
      if (attempt === 2) throw err;
    }
  }

  const $ = cheerio.load(html);
  const events: ConcertEvent[] = [];

  $('table tr').slice(1).each((_, el) => {
    try {
      const dateText = cleanText($(el).find('.date').text()); // DD.MM.YYYY
      const artist = cleanText($(el).find('.artist').text());
      const city = cleanText($(el).find('.city').text());
      const venue = cleanText($(el).find('.location').text());
      const country = cleanText($(el).find('.country').text());
      const rawTicketHref = $(el).find('.ticket a').attr('href') || url;
      const ticketLink = rawTicketHref.startsWith('http') ? rawTicketHref : new URL(rawTicketHref, url).href;

      if (!artist || !dateText) return;

      const parts = dateText.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      let dateIso = '';
      if (parts) {
        dateIso = `${parts[3]}-${parts[2]}-${parts[1]}`;
      } else {
        return;
      }

      const genres = detectGenres(`${artist} Hardcore Punk`);

      events.push({
        id: `mad-${Math.abs(hashString(artist + dateIso + city))}`,
        title: `${artist} Live`,
        bands: [artist],
        date: dateIso,
        time: '20:00',
        venue: venue || 'Club / Halle',
        city: city || 'Berlin',
        address: [venue, city, country].filter(Boolean).join(', '),
        genres,
        price: 'Tickets via M.A.D.',
        sourceId: 'mad_tourbooking',
        sourceName: 'M.A.D. Tourbooking',
        sourceUrl: ticketLink || url,
        description: `M.A.D. Tourbooking Hardcore/Punk Tour: ${artist} in ${city} (${venue}, ${country}).`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip
    }
  });

  return events;
}

/**
 * 8. Scrape Core Tex Records Konzerttickets (https://coretexrecords.com/Konzerttickets)
 * Uses built-in Proof-of-Work solver to bypass the bot challenge cleanly
 */
export async function scrapeCoreTex(): Promise<ConcertEvent[]> {
  const baseUrl = 'https://coretexrecords.com/Konzerttickets';

  // Step 1: Request Challenge
  const challengeRes = await fetch(`${baseUrl}?create_challenge`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!challengeRes.ok) throw new Error(`Core Tex challenge returned HTTP ${challengeRes.status}`);
  const challenge = await challengeRes.json();
  const { salt, verify, expire, algo = 'sha256', max_number = 100000, challenge: targetHash } = challenge;

  // Step 2: Solve Proof-of-Work locally in ms
  let number: number | null = null;
  for (let i = 1; i <= max_number; i++) {
    const hash = crypto.createHash(algo).update(`${i}${salt}${expire}`).digest('hex');
    if (hash === targetHash) {
      number = i;
      break;
    }
  }

  if (!number) throw new Error('Core Tex PoW challenge konnte nicht gelöst werden');

  // Step 3: Verify and get session cookie
  const verifyRes = await fetch(`${baseUrl}?verify_challenge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({ number, verify, salt, expire, algo }),
    signal: AbortSignal.timeout(8000),
  });

  if (!verifyRes.ok) throw new Error('Core Tex Verifizierung fehlgeschlagen');
  const verifyCookie = verifyRes.headers.get('set-cookie')?.split(';')[0];

  // Step 4: Fetch Tickets Page
  const pageRes = await fetch(baseUrl, {
    headers: {
      Cookie: verifyCookie || '',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!pageRes.ok) throw new Error(`Core Tex Tickets returned HTTP ${pageRes.status}`);
  const html = await pageRes.text();
  const $ = cheerio.load(html);

  const events: ConcertEvent[] = [];

  $('.productbox').each((_, el) => {
    try {
      const inner = cleanText($(el).find('.productbox-inner').text());
      const titleLink = $(el).find('a[href*="coretexrecords.com"]').first();
      let rawTitle = cleanText(titleLink.text()) || inner;

      // Extract price like "29,00 €"
      const priceMatch = inner.match(/(\d+(?:,\d+)?\s*€)/);
      const price = priceMatch ? priceMatch[1] : 'Tickets im Core Tex Shop';

      // Clean title from price
      rawTitle = rawTitle.replace(/\d+(?:,\d+)?\s*€.*$/, '').trim();

      // Extract date like 17.11.2026
      const dateMatch = rawTitle.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      let dateIso = '';
      if (dateMatch) {
        dateIso = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
      } else {
        return;
      }

      // Band name without date
      const bandName = rawTitle.replace(/[-–]?\s*\d{2}\.\d{2}\.\d{4}/, '').trim();
      const bands = parseBands(bandName);
      const link = titleLink.attr('href') || baseUrl;
      const img = $(el).find('img').attr('src') || $(el).find('img').attr('data-src');

      const genres = detectGenres(`${bandName} Hardcore Punk`);

      events.push({
        id: `coretex-${Math.abs(hashString(bandName + dateIso))}`,
        title: bandName || rawTitle,
        bands: bands.length > 0 ? bands : [bandName],
        date: dateIso,
        time: '20:00',
        venue: 'Berlin (Core Tex Vorverkauf)',
        city: 'Berlin',
        address: 'Heinrichplatz / Oranienstraße, 10999 Berlin Kreuzberg',
        genres,
        price,
        sourceId: 'coretex',
        sourceName: 'Core Tex Records',
        sourceUrl: link,
        flyerUrl: img ? (img.startsWith('http') ? img : `https://coretexrecords.com${img}`) : undefined,
        description: `Original Konzertticket im Core Tex Kreuzberg: ${rawTitle}. Preis: ${price}`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip
    }
  });

  return events;
}

/**
 * 9. Scrape TixForGigs (https://www.tixforgigs.com/)
 */
export async function scrapeTixForGigs(): Promise<ConcertEvent[]> {
  const url = 'https://www.tixforgigs.com/de-DE/Data/GetFeatures';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`TixForGigs returned HTTP ${res.status}`);
  const data = await res.json();
  const allFeatures = [
    ...(data.highPriority || []),
    ...(data.mediumPriority || []),
    ...(data.lowPriority || []),
  ];

  const events: ConcertEvent[] = [];

  for (const item of allFeatures) {
    try {
      const title = cleanText(item.caption);
      if (!title) continue;

      let dateIso = '';
      if (item.beginsAt) {
        dateIso = item.beginsAt.split('T')[0];
      } else {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        dateIso = d.toISOString().split('T')[0];
      }

      const venue = cleanText(item.location) || 'Club / Open Air';
      const city = cleanText(item.city) || 'Deutschland';
      const bands = parseBands(title);
      const desc = cleanText(item.description);
      const genres = detectGenres(`${title} ${desc} Punk Rock`);
      const textPrice = extractPriceFromText(`${title} ${desc}`);

      events.push({
        id: `tixforgigs-${item.eventId || Math.abs(hashString(title + (item.linkUrl || '')))}`,
        title,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: item.beginsAt ? item.beginsAt.split('T')[1]?.slice(0, 5) : '20:00',
        venue,
        city,
        address: `${venue}, ${city}`,
        genres,
        price: textPrice || 'Tickets auf TixForGigs',
        sourceId: 'tixforgigs',
        sourceName: 'TixForGigs',
        sourceUrl: item.linkUrl || 'https://www.tixforgigs.com/',
        flyerUrl: item.imageUrl || undefined,
        description: desc || `TixForGigs Event: ${title} in ${venue} (${city})`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip
    }
  }

  // Enrich /Event/ pages in small parallel batches to pull exact Schema.org prices
  const toEnrich = events.filter(ev => isPlaceholderPrice(ev.price) && /\/event\//i.test(ev.sourceUrl)).slice(0, 30);
  const batchSize = 6;
  for (let i = 0; i < toEnrich.length; i += batchSize) {
    const chunk = toEnrich.slice(i, i + batchSize);
    await Promise.all(
      chunk.map(async ev => {
        const realPrice = await fetchCachedHtmlPrice(ev.sourceUrl, 6000);
        if (realPrice) ev.price = realPrice;
      })
    );
  }

  return events;
}

/**
 * 10. Scrape Eventim Hard & Heavy via Eventim public exploration API
 * Returns individual concert events with real dates, venues, cities, and direct /event/ ticket links
 * (never overview pages like "Alle 9 Events anzeigen").
 */
interface EventimApiProduct {
  productId?: string;
  name?: string;
  link?: string;
  url?: { domain?: string; path?: string };
  type?: string;
  status?: string;
  inStock?: boolean;
  price?: number;
  currency?: string;
  description?: string;
  imageUrl?: string;
  attractions?: { name?: string }[];
  typeAttributes?: {
    liveEntertainment?: {
      startDate?: string;
      endDate?: string;
      location?: {
        name?: string;
        city?: string;
        postalCode?: string;
      };
    };
  };
}

function isEventimOverviewTitle(title: string): boolean {
  const t = title.trim().toLowerCase();
  if (!t || t.length < 2) return true;
  if (/^alle\s+\d*\s*(eventim\s+)?(events?|konzerte?|termine?)/i.test(t)) return true;
  if (/events?\s+anzeigen/i.test(t)) return true;
  if (/tickets?\s+ab\s+€|jetzt\s+tickets/i.test(t)) return true;
  if (/(geschenk)?gutschein|voucher|vip[\s-]*package[\s-]*upgrade|parkticket|shuttle/i.test(t)) return true;
  return false;
}

export async function scrapeEventimHardHeavy(): Promise<ConcertEvent[]> {
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'application/json',
    'Accept-Language': 'de-DE,de;q=0.9',
    Origin: 'https://www.eventim.de',
    Referer: 'https://www.eventim.de/',
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const seenIds = new Set<string>();
  const events: ConcertEvent[] = [];

  let cursorDate = todayIso;
  let okBatches = 0;

  // Step through date windows because Eventim's public API ignores page>1 on v1/products
  for (let batch = 0; batch < 8; batch++) {
    let products: EventimApiProduct[] = [];
    try {
      const apiUrl = `https://public-api.eventim.com/websearch/search/api/exploration/v1/products?webId=web__eventim-de&language=de&categories=Konzerte%7CHard+%26+Heavy&date_from=${cursorDate}&sort=DateAsc&top=50`;
      const res = await fetch(apiUrl, { headers, signal: AbortSignal.timeout(10000) });
      if (!res.ok) continue;
      const text = await res.text();
      if (!text.trim().startsWith('{')) continue;
      const data = JSON.parse(text);
      if (Array.isArray(data?.products)) {
        products = data.products as EventimApiProduct[];
        okBatches++;
      }
    } catch {
      continue;
    }

    if (products.length === 0) break;

    let maxDateInBatch = cursorDate;
    let addedInBatch = 0;

    for (const p of products) {
      if (p.type && p.type !== 'LiveEntertainment') continue;

      const rawTitle = cleanText(p.name);
      if (isEventimOverviewTitle(rawTitle)) continue;

      const live = p.typeAttributes?.liveEntertainment;
      const rawStart = live?.startDate || '';
      const dateMatch = rawStart.match(/^(\d{4}-\d{2}-\d{2})/);
      if (!dateMatch) continue;
      const dateIso = dateMatch[1];
      if (dateIso > maxDateInBatch) maxDateInBatch = dateIso;

      // Skip already-past events (keep today and future, or ongoing multi-day festivals)
      const endDateMatch = (live?.endDate || '').match(/^(\d{4}-\d{2}-\d{2})/);
      const effectiveEnd = endDateMatch ? endDateMatch[1] : dateIso;
      if (effectiveEnd < todayIso) continue;

      // Require an actual direct event ticket URL (reject /artist/ overview pages)
      const rawLink = p.link || (p.url?.domain && p.url?.path ? `${p.url.domain}${p.url.path}` : '');
      if (!rawLink || !rawLink.includes('/event/')) continue;

      const productId = p.productId || `${Math.abs(hashString(`${rawTitle}_${dateIso}`))}`;
      const evId = `eventim-ev-${productId}`;
      if (seenIds.has(evId)) continue;
      seenIds.add(evId);

      const timeMatch = rawStart.match(/T(\d{2}:\d{2})/);
      const rawTime = timeMatch && timeMatch[1] !== '00:00' ? timeMatch[1] : '20:00';

      const venue = cleanText(live?.location?.name) || 'Eventim Location';
      const city = cleanText(live?.location?.city) || 'Deutschland';
      const postalCode = cleanText(live?.location?.postalCode);
      const address = [postalCode, city].filter(Boolean).join(' ') || city;

      const attractionBands = Array.isArray(p.attractions)
        ? p.attractions.map(a => cleanText(a.name)).filter(name => name.length > 1 && !isEventimOverviewTitle(name))
        : [];
      const bands = attractionBands.length > 0 ? attractionBands : parseBands(rawTitle);

      let price = 'Tickets auf Eventim';
      if (typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0) {
        price = `ab ${p.price.toFixed(2).replace('.', ',')} €`;
      }

      const rawStatus = (p.status || '').toLowerCase();
      let status: ConcertEvent['status'] = 'confirmed';
      if (rawStatus.includes('cancel') || rawStatus.includes('abgesagt')) {
        status = 'cancelled';
      } else if (rawStatus.includes('sold') || rawStatus.includes('ausverkauft')) {
        status = 'sold_out';
      }

      const flyerUrl =
        typeof p.imageUrl === 'string' && /^https?:\/\//.test(p.imageUrl) ? p.imageUrl : undefined;

      const descParts = [
        cleanText(p.description),
        `${rawTitle} live in ${venue} (${city}).`,
      ].filter(Boolean);

      events.push({
        id: evId,
        title: rawTitle,
        bands,
        date: dateIso,
        endDate: endDateMatch && endDateMatch[1] > dateIso ? endDateMatch[1] : undefined,
        time: rawTime,
        venue,
        city,
        address,
        genres: detectGenres(`${rawTitle} ${bands.join(' ')} ${p.description || ''} Metal Hard Heavy`),
        price,
        sourceId: 'eventim_hard_heavy',
        sourceName: 'Eventim Hard & Heavy',
        sourceUrl: rawLink,
        flyerUrl,
        description: descParts[0],
        firstSeenAt: new Date().toISOString(),
        status,
      });
      addedInBatch++;
    }

    if (addedInBatch === 0 || maxDateInBatch <= cursorDate) {
      const next = new Date(`${cursorDate}T12:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      cursorDate = next.toISOString().slice(0, 10);
    } else {
      cursorDate = maxDateInBatch;
    }
  }

  if (okBatches === 0 || events.length === 0) {
    throw new Error('Eventim API lieferte keine einzelnen Konzerttermine.');
  }

  return events;
}

/**
 * 11. Scrape SO36 Berlin (https://www.so36.com/tickets -> /tickets.json)
 */
export async function scrapeSO36(): Promise<ConcertEvent[]> {
  const jsonUrl = 'https://www.so36.com/tickets.json';
  const res = await fetch(jsonUrl, {
    headers: {
      'User-Agent': 'KonziHub/1.0 (Mozilla/5.0; DIY Concert Finder)',
      'Accept': 'application/json',
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) throw new Error(`SO36 returned HTTP ${res.status}`);
  const data = await res.json();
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
      const bands = parseBands(bandSeed);
      const genres = detectGenres(`${title} ${subtitle} ${supertitle} Punk`, tagNames);

      const soldOutText = `${item.sold_out_status || ''} ${item.sold_out_status_text || ''}`;
      const status: ConcertEvent['status'] = /sold|ausverkauft/i.test(soldOutText) ? 'sold_out' : 'confirmed';

      const bestRaw = cleanText(item.best_price);
      const maxRaw = cleanText(item.max_price);
      const bestNum = parseEuroNumber(bestRaw);
      const maxNum = parseEuroNumber(maxRaw);
      let price = 'VVK via SO36';
      if (bestNum && bestNum > 0) {
        price = formatEuroAmount(bestNum);
      } else if (maxNum && maxNum > 0) {
        price = `ab ${formatEuroAmount(maxNum)}`;
      } else if (status === 'sold_out') {
        price = 'Ausverkauft';
      } else {
        price = 'Eintritt frei / Soli';
      }
      const rawImg = item.image?.large?.url || item.image?.url || item.hero_image?.url;
      const flyerUrl = rawImg ? (rawImg.startsWith('http') ? rawImg : `https://www.so36.com${rawImg}`) : undefined;
      const sourceUrl = item.url
        ? item.url.startsWith('http')
          ? item.url
          : `https://www.so36.com${item.url}`
        : 'https://www.so36.com/tickets';

      events.push({
        id: `so36-${item.id || Math.abs(hashString(title + dateIso))}`,
        title: fullDisplayTitle,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: cleanText(item.time_begin) || cleanText(item.time_open) || '20:00',
        venue: 'SO36',
        city: 'Berlin',
        address: 'Oranienstraße 190, 10999 Berlin Kreuzberg',
        genres,
        price,
        sourceId: 'so36',
        sourceName: 'SO36 Berlin',
        sourceUrl,
        flyerUrl,
        description: [supertitle, subtitle, item.time_open ? `Einlass: ${item.time_open} Uhr` : '']
          .filter(Boolean)
          .join(' · ') || `Live im SO36 Kreuzberg: ${title}`,
        firstSeenAt: new Date().toISOString(),
        status,
      });
    } catch {
      // skip corrupted item
    }
  }

  return events;
}

/**
 * 12. Scrape Cassiopeia Berlin (https://cassiopeia-berlin.de/club)
 */
export async function scrapeCassiopeia(): Promise<ConcertEvent[]> {
  const baseUrl = 'https://cassiopeia-berlin.de/club';
  const events: ConcertEvent[] = [];
  const seenUrls = new Set<string>();

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  let nextPageQuery: string | null = '';
  let pageCount = 0;

  while (nextPageQuery !== null && pageCount < 8) {
    pageCount++;
    const pageUrl = nextPageQuery ? `${baseUrl}${nextPageQuery}` : baseUrl;

    const res = await fetch(pageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      if (pageCount === 1) throw new Error(`Cassiopeia returned HTTP ${res.status}`);
      break;
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    $('.event-item.w-dyn-item').each((_, el) => {
      try {
        const linkEl = $(el).find('a.event-wrapper').first();
        const relHref = linkEl.attr('href') || '';
        const sourceUrl = relHref.startsWith('http')
          ? relHref
          : relHref
          ? `https://cassiopeia-berlin.de${relHref}`
          : baseUrl;

        if (seenUrls.has(sourceUrl) && relHref) return;

        const title = cleanText($(el).find('[fs-cmsfilter-field="title"]').text() || $(el).find('.subheading.event').text());
        if (!title || /\b(quiz|kneipenquiz|bingo|flohmarkt)\b/i.test(title)) return;

        const category = cleanText($(el).find('[fs-cmsfilter-field="category"]').text());
        const genreText = cleanText($(el).find('[fs-cmsfilter-field="genre"]').text());

        // Skip pure non-concert club nights unless punk/hardcore/metal related
        if (
          category &&
          /party|clubnacht|quiz/i.test(category) &&
          !/\b(punk|hardcore|metal|emo|ska|rock)\b/i.test(`${title} ${genreText}`)
        ) {
          return;
        }

        // Date parts: first two numeric .event-date elements are DD and MM; faker has "Dezember 2026"
        const dateTexts = $(el)
          .find('.event-date-wrapper .event-date')
          .map((__, dEl) => cleanText($(dEl).text()))
          .get();
        const dayMatch = dateTexts.find(t => /^\d{2}$/.test(t));
        const numericDates = dateTexts.filter(t => /^\d{2}$/.test(t));
        const day = numericDates[0] || dayMatch;
        const month = numericDates[1];
        const fakerText = cleanText($(el).find('[fs-cmsfilter-field="date"]').text());
        const yearMatch = fakerText.match(/(20\d{2})/);
        const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());

        if (!day || !month) return;
        const dateIso = `${year}-${month}-${day}`;
        if (dateIso < minDateIso) return;

        const dedupKey = `${dateIso}_${title.toLowerCase()}`;
        if (seenUrls.has(dedupKey)) return;
        if (relHref) seenUrls.add(sourceUrl);
        seenUrls.add(dedupKey);

        const timeBegin = cleanText($(el).find('.event-details._8').text()) ||
          cleanText($(el).find('.event-detail .event-text').eq(1).text()) ||
          '20:00';
        const timeDoors = cleanText($(el).find('.event-details._5').text());

        const styleAttr = $(el).find('.event-image-wrapper').attr('style') || '';
        const imgMatch = styleAttr.match(/url\(["']?([^"')]+)["']?\)/i);
        const flyerUrl = imgMatch?.[1];

        const visibleFlags = cleanText($(el).find('.flag-wrapper .event-detail:not(.w-condition-invisible)').text());
        let status: ConcertEvent['status'] = 'confirmed';
        if (/cancel/i.test(visibleFlags)) status = 'cancelled';
        else if (/sold/i.test(visibleFlags)) status = 'sold_out';

        const genreParts = genreText ? genreText.split(',').map(g => g.trim()).filter(Boolean) : [];
        const genres = detectGenres(`${title} ${genreText}`, genreParts);
        const bands = parseBands(title);

        events.push({
          id: `cassiopeia-${Math.abs(hashString(title + dateIso + relHref))}`,
          title,
          bands: bands.length > 0 ? bands : [title],
          date: dateIso,
          time: /^\d{2}:\d{2}$/.test(timeBegin) ? timeBegin : '20:00',
          venue: 'Cassiopeia',
          city: 'Berlin',
          address: 'Revaler Straße 99, 10245 Berlin Friedrichshain',
          genres,
          price: 'VVK / AK',
          sourceId: 'cassiopeia',
          sourceName: 'Cassiopeia Berlin',
          sourceUrl,
          flyerUrl,
          description: [category, genreText, timeDoors ? `Einlass: ${timeDoors} Uhr` : '']
            .filter(Boolean)
            .join(' · ') || `Live im Cassiopeia Berlin: ${title}`,
          firstSeenAt: new Date().toISOString(),
          status,
        });
      } catch {
        // skip row
      }
    });

    const nextHref = $('.w-pagination-next').attr('href');
    nextPageQuery = nextHref && nextHref.startsWith('?') ? nextHref : null;
  }

  return events;
}

/**
 * 13. Scrape Astra Kulturhaus Berlin (https://www.astra-berlin.de/)
 */
export async function scrapeAstra(): Promise<ConcertEvent[]> {
  const url = 'https://www.astra-berlin.de/';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`Astra Berlin returned HTTP ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];

  $('article.event').each((_, el) => {
    try {
      const kind = cleanText($(el).find('.event__kind .event__label').text());
      if (/^(?:party|kneipenquiz)$/i.test(kind)) return;

      const title = cleanText($(el).find('.event__title-link').text() || $(el).find('.event__title').text());
      if (!title) return;

      const dateRaw = cleanText($(el).find('.event__date--full').text()); // e.g. "02.12.26"
      const dateMatch = dateRaw.match(/(\d{2})\.(\d{2})\.(\d{2,4})/);
      if (!dateMatch) return;
      const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
      const dateIso = `${year}-${dateMatch[2]}-${dateMatch[1]}`;
      if (dateIso < minDateIso) return;

      const startTime = cleanText($(el).find('.event__time--start .event__time-value').text());
      const doorsTime = cleanText($(el).find('.event__time--doors .event__time-value').text());
      const subtitle = cleanText($(el).find('.event__subtitle').text());

      const relHref = $(el).find('.event__title-link').attr('href') || '';
      const sourceUrl = relHref.startsWith('http')
        ? relHref
        : relHref
        ? `https://www.astra-berlin.de${relHref}`
        : url;

      const flyerUrl = $(el).find('img.image__src').attr('src') || undefined;

      // If subtitle lists bands (e.g. "feat. FRANK TURNER + CHUCK RAGAN..."), extract those too
      const displayTitle = subtitle && /\+|feat\.|mit|support/i.test(subtitle) ? `${title} – ${subtitle}` : title;
      const bandSeed = /\+|feat\.|support/i.test(subtitle)
        ? subtitle.replace(/^(?:feat\.?|mit|support:?)\s*/i, '')
        : title;
      const bands = parseBands(bandSeed);
      const genres = detectGenres(`${title} ${subtitle} ${kind}`);

      const isSoldOut = $(el).hasClass('event--sold-out') || /ausverkauft|sold out/i.test($(el).text());

      events.push({
        id: `astra-${Math.abs(hashString(title + dateIso + relHref))}`,
        title: displayTitle,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time: /^\d{2}:\d{2}$/.test(startTime) ? startTime : /^\d{2}:\d{2}$/.test(doorsTime) ? doorsTime : '20:00',
        venue: 'Astra Kulturhaus',
        city: 'Berlin',
        address: 'Revaler Straße 99, 10245 Berlin Friedrichshain',
        genres,
        price: 'VVK via Astra Berlin',
        sourceId: 'astra',
        sourceName: 'Astra Kulturhaus',
        sourceUrl,
        flyerUrl,
        description: [kind, subtitle, doorsTime ? `Einlass: ${doorsTime} Uhr` : ''].filter(Boolean).join(' · ') ||
          `Konzert im Astra Kulturhaus Berlin: ${title}`,
        firstSeenAt: new Date().toISOString(),
        status: isSoldOut ? 'sold_out' : 'confirmed',
      });
    } catch {
      // skip row
    }
  });

  // Fetch exact VVK / AK prices from Astra detail pages in parallel batches (cached in memory)
  const batchSize = 6;
  for (let i = 0; i < events.length; i += batchSize) {
    const chunk = events.slice(i, i + batchSize);
    await Promise.all(
      chunk.map(async ev => {
        if (!ev.sourceUrl.includes('/events/')) return;
        const realPrice = await fetchCachedHtmlPrice(ev.sourceUrl, 6000);
        if (realPrice) ev.price = realPrice;
      })
    );
  }

  return events;
}

/**
 * 14. Scrape Punkrock-Konzerte.de (https://www.punkrock-konzerte.de/backend/getData.php)
 */
export async function scrapePunkrockKonzerte(): Promise<ConcertEvent[]> {
  const apiUrl = 'https://www.punkrock-konzerte.de/backend/getData.php';
  let data: any = null;

  try {
    const res = await fetchTextHttp(
      apiUrl,
      {
        'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
        'Accept': 'application/json',
      },
      6000
    );
    if (res.status >= 200 && res.status < 300) {
      data = JSON.parse(res.text);
    }
  } catch {
    data = null;
  }

  // Fallback via reader relay when All-Inkl blocks datacenter IP egress
  if (!data) {
    const relayRes = await fetchTextHttp(
      `https://r.jina.ai/${apiUrl}`,
      {
        'User-Agent': 'KonziHub/1.0 (DIY Concert Finder)',
        'X-Return-Format': 'html',
        'Accept': 'text/html,*/*',
      },
      20000
    );
    if (relayRes.status < 200 || relayRes.status >= 300) {
      throw new Error(`Punkrock-Konzerte.de returned HTTP ${relayRes.status}`);
    }
    const $ = cheerio.load(relayRes.text);
    const jsonText = $('pre').text().trim() || relayRes.text.trim();
    data = JSON.parse(jsonText);
  }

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
      const flyerUrl = rawFlyer && /\.(?:jpg|jpeg|png|webp|gif)(?:\?.*)?$/i.test(rawFlyer) ? rawFlyer : undefined;

      const bands = parseBands(title);
      const genres = detectGenres(`${title} Punk Punkrock`);

      events.push({
        id: `prk-${gig.id || Math.abs(hashString(title + dateIso + venue))}`,
        title,
        bands: bands.length > 0 ? bands : [title],
        date: dateIso,
        time,
        venue,
        city,
        address: `${venue}, ${city}`,
        genres,
        price: extractPriceFromText(title) || 'VVK / AK',
        sourceId: 'punkrock_konzerte',
        sourceName: 'Punkrock-Konzerte.de',
        sourceUrl: sourceUrl.startsWith('http') ? sourceUrl : `https://${sourceUrl}`,
        flyerUrl,
        description: `Punkrock-Konzerte.de Termin: ${title} in ${venue} (${city}).`,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip item
    }
  }

  return events;
}

/**
 * 15. Scrape Punkstelle Köln/Bonn (https://www.punkstelle.de/)
 */
export async function scrapePunkstelle(): Promise<ConcertEvent[]> {
  const url = 'https://www.punkstelle.de/';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'KonziHub/1.0 (Mozilla/5.0; DIY Concert Finder)',
      'Accept': 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`Punkstelle returned HTTP ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const minDateIso = yesterday.toISOString().split('T')[0];

  const events: ConcertEvent[] = [];

  $('.row.event').each((_, el) => {
    try {
      const dateRaw = cleanText($(el).find('.date').text());
      const bodyRaw = cleanText($(el).find('.concert-title').text());
      if (!dateRaw || !bodyRaw) return;

      const dateMatch = dateRaw.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      if (!dateMatch) return;
      const dateIso = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
      if (dateIso < minDateIso) return;

      // Extract optional time like "ab 19:30", "ab 21.30 Uhr", "ab 20 Uhr"
      let time = '20:00';
      const timeMatch = bodyRaw.match(/\bab\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:Uhr)?/i);
      if (timeMatch) {
        const hh = timeMatch[1].padStart(2, '0');
        const mm = timeMatch[2] || '00';
        time = `${hh}:${mm}`;
      }

      // Extract trailing "/ City."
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

      // Split bands/title part from "ab HH Uhr im/auf dem VENUE (Street)"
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

      // Remove parenthetical genre annotations for clean band splitting while feeding them to detectGenres
      const genreHints: string[] = [];
      const titleWithoutGenres = titlePart
        .replace(/\(([^)]+)\)/g, (__, inner) => {
          genreHints.push(inner);
          return '';
        })
        .replace(/\s+/g, ' ')
        .trim();

      const bands = parseBands(titleWithoutGenres || titlePart);
      const genres = detectGenres(`${titlePart} ${genreHints.join(' ')} Punk`);
      const linkHref = $(el).find('.concert-title a').attr('href');
      const sourceUrl = linkHref
        ? linkHref.startsWith('http')
          ? linkHref
          : new URL(linkHref, url).href
        : url;

      events.push({
        id: `punkstelle-${Math.abs(hashString(titlePart + dateIso + venue))}`,
        title: titleWithoutGenres || titlePart,
        bands: bands.length > 0 ? bands : [titleWithoutGenres || titlePart],
        date: dateIso,
        time,
        venue: venue || 'Club / DIY Space',
        city,
        address: [street, rawCity].filter(Boolean).join(', '),
        genres,
        price: extractPriceFromText(bodyRaw) || 'VVK / AK',
        sourceId: 'punkstelle',
        sourceName: 'Punkstelle (Köln/Bonn)',
        sourceUrl,
        description: bodyRaw,
        firstSeenAt: new Date().toISOString(),
        status: 'confirmed',
      });
    } catch {
      // skip row
    }
  });

  return events;
}
