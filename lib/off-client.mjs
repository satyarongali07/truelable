import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectCategory,
  getCategoryById,
  getTopWatchTags,
  isFullLabel,
  scoreProduct,
} from './scoring.mjs';

const IS_VERCEL = Boolean(process.env.VERCEL);
const CACHE_BASE_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'truelabel-cache')
  : path.resolve(process.cwd(), 'data', 'cache');
const CACHE_PRODUCTS_DIR = path.join(CACHE_BASE_DIR, 'products');
const CACHE_CATEGORIES_DIR = path.join(CACHE_BASE_DIR, 'categories');
const SEED_PATH = fileURLToPath(new URL('../data/seed-products.json', import.meta.url));

const PRODUCT_TTL_MS = 24 * 60 * 60 * 1000;
const CATEGORY_TTL_MS = 12 * 60 * 60 * 1000;
const USER_AGENT = 'TrueLabel/1.0 (https://github.com/truelabel)';

const memProducts = new Map();
const memCategories = new Map();
let cachedSeedProducts = null;

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // Non-fatal in read-only or restricted environments
  }
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonSafe(filePath, data) {
  try {
    ensureDir(path.dirname(filePath));
    fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
  } catch {
    // Non-fatal cache write error
  }
}

function loadSeedProducts() {
  if (cachedSeedProducts) return cachedSeedProducts;
  const list = readJsonSafe(SEED_PATH);
  cachedSeedProducts = Array.isArray(list) ? list : [];
  return cachedSeedProducts;
}

function toNum(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export function normalizeOffProduct(code, raw) {
  const name = (raw.product_name_en || raw.product_name || raw.generic_name || 'Unknown product').trim();
  const brand = String(raw.brands || '')
    .split(',')[0]
    .trim();
  const image = raw.image_front_small_url || raw.image_front_url || raw.image_url || null;
  const quantity = raw.quantity ? String(raw.quantity).trim() : '';
  const ingredientsText = String(raw.ingredients_text_en || raw.ingredients_text || '').trim();

  const additives = Array.isArray(raw.additives_tags)
    ? [...new Set(raw.additives_tags.map((t) => String(t).replace(/^en:e?/i, '').toLowerCase()).filter(Boolean))]
    : [];

  const allergens = Array.isArray(raw.allergens_tags)
    ? [...new Set(raw.allergens_tags.map((t) => String(t).replace(/^en:/i, '').toLowerCase()).filter(Boolean))]
    : [];

  const n = raw.nutriments || {};
  const sodium = toNum(n.sodium_100g);
  const rawSalt = toNum(n.salt_100g);
  const nutrients = {};
  const maybeSet = (key, val) => {
    const num = toNum(val);
    if (num !== undefined && num >= 0) nutrients[key] = num;
  };
  maybeSet('sugars', n.sugars_100g);
  maybeSet('salt', rawSalt !== undefined ? rawSalt : sodium !== undefined ? sodium * 2.5 : undefined);
  maybeSet('fat', n.fat_100g);
  maybeSet('saturatedFat', n['saturated-fat_100g']);
  maybeSet('proteins', n.proteins_100g);
  maybeSet('fiber', n.fiber_100g);
  maybeSet('energyKcal', n['energy-kcal_100g']);

  const tags = Array.isArray(raw.categories_tags) ? raw.categories_tags.map((t) => String(t).toLowerCase()) : [];
  const category = detectCategory(tags, name);
  const novaRaw = toNum(raw.nova_group);
  const novaGroup = novaRaw && novaRaw >= 1 && novaRaw <= 4 ? Math.round(novaRaw) : undefined;

  const isDrinkCategory = ['soft-drinks', 'juices'].includes(category);
  const isSolidCategory = [
    'instant-noodles',
    'chips',
    'namkeen',
    'biscuits',
    'chocolates',
    'cereals',
    'sauces',
    'spreads',
    'bread',
    'ice-cream',
  ].includes(category);
  const hasDrinkTag = tags.some((t) => /beverage|drink|soda|juice|nectar|milk-drink/.test(t));
  const qtyMl = /(^|\d|\s)(ml|l|ltr)$/i.test(quantity);
  const isDrink = Boolean(isDrinkCategory || (!isSolidCategory && category !== 'health-drinks' && (hasDrinkTag || qtyMl)));

  return {
    code: String(code),
    name,
    brand,
    image,
    quantity,
    ingredientsText,
    additives,
    allergens,
    nutrients,
    novaGroup,
    category,
    isDrink,
    source: 'openfoodfacts',
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

const PRODUCT_FIELDS =
  'code,product_name,product_name_en,generic_name,brands,image_front_small_url,image_front_url,image_url,quantity,ingredients_text,ingredients_text_en,additives_tags,allergens_tags,nutriments,nova_group,categories_tags';

export async function fetchProductByCode(rawCode) {
  const code = String(rawCode || '').replace(/\D/g, '');
  if (code.length < 6 || code.length > 14) return null;

  const now = Date.now();
  const mem = memProducts.get(code);
  if (mem && now - mem.ts < PRODUCT_TTL_MS) {
    return mem.product;
  }

  const cacheFile = path.join(CACHE_PRODUCTS_DIR, `${code}.json`);
  const disk = readJsonSafe(cacheFile);
  if (disk && disk.ts && now - disk.ts < PRODUCT_TTL_MS) {
    memProducts.set(code, disk);
    return disk.product;
  }

  const urls = [
    `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${PRODUCT_FIELDS}`,
    `https://in.openfoodfacts.org/api/v2/product/${code}.json?fields=${PRODUCT_FIELDS}`,
  ];

  let networkFailed = false;
  for (const url of urls) {
    try {
      const resp = await fetchJsonWithTimeout(url, 8000);
      if (!resp.ok) {
        if (resp.status === 404) {
          return null;
        }
        networkFailed = true;
        continue;
      }
      if (!resp.data || resp.data.status !== 1 || !resp.data.product) {
        return null;
      }
      const normalized = normalizeOffProduct(code, resp.data.product);
      const entry = { ts: now, product: normalized };
      memProducts.set(code, entry);
      writeJsonSafe(cacheFile, entry);
      return normalized;
    } catch {
      networkFailed = true;
    }
  }

  if (networkFailed) {
    const seed = loadSeedProducts().find((p) => p.code === code);
    if (seed) return seed;
  }
  return null;
}

export async function fetchCategoryRankings(categoryId) {
  const cat = getCategoryById(categoryId);
  if (!cat) return null;

  const now = Date.now();
  const mem = memCategories.get(cat.id);
  if (mem && now - mem.ts < CATEGORY_TTL_MS) return mem.data;

  const cacheFile = path.join(CACHE_CATEGORIES_DIR, `${cat.id}.json`);
  const disk = readJsonSafe(cacheFile);
  if (disk && disk.ts && now - disk.ts < CATEGORY_TTL_MS && disk.data?.items?.length) {
    memCategories.set(cat.id, disk);
    return disk.data;
  }

  const url =
    `https://world.openfoodfacts.org/api/v2/search?categories_tags_en=${encodeURIComponent(cat.off)}` +
    `&countries_tags_en=india&page_size=60&sort_by=unique_scans_n&fields=${PRODUCT_FIELDS}`;

  let items = [];
  try {
    const resp = await fetchJsonWithTimeout(url, 10000);
    if (resp.ok && Array.isArray(resp.data?.products)) {
      const seen = new Set();
      for (const raw of resp.data.products) {
        const code = String(raw.code || '').replace(/\D/g, '');
        if (!code || seen.has(code)) continue;
        const normalized = normalizeOffProduct(code, raw);
        if (!isFullLabel(normalized)) continue;
        seen.add(code);
        const report = scoreProduct(normalized);
        items.push({
          code: normalized.code,
          name: normalized.name,
          brand: normalized.brand,
          image: normalized.image,
          quantity: normalized.quantity,
          score: report.score,
          verdict: report.verdict,
          tags: getTopWatchTags(report, 3),
        });
      }
    }
  } catch {
    // Fall back to seed items below
  }

  if (items.length < 3) {
    const seedMatches = loadSeedProducts()
      .filter((p) => p.category === cat.id && isFullLabel(p))
      .map((p) => {
        const report = scoreProduct(p);
        return {
          code: p.code,
          name: p.name,
          brand: p.brand,
          image: p.image,
          quantity: p.quantity,
          score: report.score,
          verdict: report.verdict,
          tags: getTopWatchTags(report, 3),
        };
      });
    const seen = new Set(items.map((x) => x.code));
    for (const s of seedMatches) {
      if (!seen.has(s.code)) {
        seen.add(s.code);
        items.push(s);
      }
    }
  }

  items.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const total = items.length;
  const average = total > 0 ? Math.round(items.reduce((sum, x) => sum + x.score, 0) / total) : 0;
  const data = {
    category: { id: cat.id, label: cat.label },
    total,
    average,
    items,
  };

  if (total > 0) {
    const entry = { ts: now, data };
    memCategories.set(cat.id, entry);
    writeJsonSafe(cacheFile, entry);
  }
  return data;
}

export async function computeSwaps({ categoryId, score, code, name, full }) {
  const rankings = await fetchCategoryRankings(categoryId);
  if (!rankings) return null;

  const normName = String(name || '').trim().toLowerCase();
  const candidates = rankings.items.filter(
    (item) => item.code !== String(code || '') && item.name.trim().toLowerCase() !== normName
  );

  const numericScore = Number.isFinite(Number(score)) ? Number(score) : 0;
  const betterItems = candidates.filter((item) => item.score > numericScore);
  const picks = (betterItems.length ? betterItems : candidates.filter((item) => item.score >= 40)).slice(0, 3);

  return {
    category: rankings.category,
    betterCount: full ? betterItems.length : null,
    total: rankings.total,
    average: rankings.average,
    swaps: picks.map((p) => ({
      code: p.code,
      name: p.name,
      brand: p.brand,
      image: p.image,
      score: p.score,
      verdict: p.verdict,
      tags: p.tags,
    })),
  };
}
