/**
 * imageSearchService.js — Targeted Educational Image Search via Wikimedia Commons
 *
 * Provides:
 *   - Free, open, keyless academic diagram & illustration search via Wikimedia Commons API
 *   - Strictly non-blocking: fast timeout (4.5s) with persistent in-memory and disk cache
 *   - Extracts high-resolution diagram URL, thumbnail, author/artist attribution, and license
 *   - Sanitizes titles and strips HTML formatting
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smartq-data')
  : path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'image_cache.json');
const memoryCache = new Map();

// Load persistent disk cache if present
try {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
  if (fs.existsSync(CACHE_FILE)) {
    const raw = fs.readFileSync(CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    for (const [k, v] of Object.entries(parsed)) {
      memoryCache.set(k, v);
    }
  }
} catch {
  // Gracefully continue with in-memory cache
}

function saveCacheToDisk() {
  try {
    const obj = {};
    for (const [k, v] of memoryCache.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch {
    // Disk write is best-effort
  }
}

function stripHtml(html = '') {
  if (typeof html !== 'string') return '';
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function isUsableImageExtension(filename = '') {
  const lower = filename.toLowerCase();
  return lower.endsWith('.png') || lower.endsWith('.svg') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp');
}

/**
 * Search Wikimedia Commons for educational diagrams matching topic and subject.
 */
async function searchEducationalImage(topicTitle = '', subjectName = '') {
  const cleanTopic = topicTitle
    .replace(/^(?:\d+\.)+\d*\s*/, '')
    .replace(/[\(\)\[\]\{\}]/g, ' ')
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanTopic || cleanTopic.length < 3) {
    return null;
  }

  const cacheKey = `${cleanTopic.toLowerCase()}|${(subjectName || '').toLowerCase()}`;
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  const queries = [
    `${cleanTopic} ${subjectName || ''} diagram`,
    `${cleanTopic} diagram`,
    `${cleanTopic} architecture`,
  ];

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=4&prop=imageinfo&iiprop=url|size|extmetadata&format=json&origin=*`;

      const resp = await fetch(endpoint, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'SmartQEducationalAssistant/1.0 (academic; open-source-education; contact@smartq.edu)',
          'Accept': 'application/json',
        },
      });

      clearTimeout(timeoutId);

      if (!resp.ok) continue;

      const data = await resp.json();
      const pages = Object.values(data?.query?.pages || {});

      for (const page of pages) {
        const info = page?.imageinfo?.[0];
        if (!info || !info.url) continue;

        const filename = page.title || info.url;
        if (!isUsableImageExtension(filename)) continue;

        // Ensure reasonable image dimensions
        const width = info.width || 800;
        const height = info.height || 600;
        if (width < 120 || height < 120) continue;

        const meta = info.extmetadata || {};
        const artist = stripHtml(meta.Artist?.value || meta.Credit?.value || 'Wikimedia Commons Contributor');
        const license = meta.LicenseShortName?.value || meta.UsageTerms?.value || 'Creative Commons';
        const description = stripHtml(meta.ImageDescription?.value || cleanTopic);

        const result = {
          title: cleanTopic,
          source: 'Wikimedia Commons',
          url: info.url,
          thumbUrl: info.thumburl || info.url,
          width,
          height,
          artist: artist.slice(0, 80),
          license: license.slice(0, 40),
          description: description.slice(0, 200),
          caption: `Educational diagram for ${cleanTopic} (${license})`,
        };

        memoryCache.set(cacheKey, result);
        saveCacheToDisk();
        return result;
      }
    } catch {
      // Try next query variant
      continue;
    }
  }

  // If no image found, cache null so we don't spam Wikimedia repeatedly
  memoryCache.set(cacheKey, null);
  saveCacheToDisk();
  return null;
}

/**
 * Batch search images for an array of topics.
 */
async function searchImagesForTopics(topics = [], subjectName = '') {
  if (!Array.isArray(topics) || topics.length === 0) return {};
  const results = {};

  // Process in small parallel chunks
  const promises = topics.map(async (t) => {
    const topicId = t.topicId || t;
    const title = t.topicTitle || t.title || t;
    try {
      const img = await searchEducationalImage(title, subjectName);
      if (img) {
        results[topicId] = img;
      }
    } catch {
      // best-effort
    }
  });

  await Promise.all(promises);
  return results;
}

module.exports = {
  searchEducationalImage,
  searchImagesForTopics,
};
