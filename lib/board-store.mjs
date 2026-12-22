import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, getCategoryById, getTopWatchTags, scoreProduct } from './scoring.mjs';
import { fetchProductByCode } from './off-client.mjs';

const IS_VERCEL = Boolean(process.env.VERCEL);
const BOARD_PATH = IS_VERCEL
  ? path.join(os.tmpdir(), 'truelabel-board.json')
  : path.resolve(process.cwd(), 'data', 'board.json');
const SEED_PATH = fileURLToPath(new URL('../data/seed-products.json', import.meta.url));

const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const HAS_REDIS = Boolean(REDIS_URL && REDIS_TOKEN);
const REDIS_BOARD_KEY = 'truelabel:board:v1';

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 25;
const rateBuckets = new Map();
const dailyShares = new Set();
let memBoard = null;

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // Non-fatal on read-only environments
  }
}

function buildSeedBoard() {
  let seeds = [];
  try {
    seeds = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  } catch {
    seeds = [];
  }

  const shareCounts = {
    '8901058003017': 3,
    '8901063093522': 2,
    '8906010502508': 2,
    '8901058000290': 4,
    '8901491101837': 2,
    '8901030865282': 1,
    '8901058852429': 1,
    '8901233024115': 1,
    '8901595851218': 1,
    '8906131683155': 1,
  };

  const now = Date.now();
  const items = seeds
    .filter((p) => shareCounts[p.code])
    .map((p, idx) => {
      const report = scoreProduct(p);
      return {
        code: p.code,
        name: p.name,
        brand: p.brand || '',
        image: p.image || null,
        quantity: p.quantity || '',
        category: p.category || null,
        score: report.score,
        verdict: report.verdict,
        tags: getTopWatchTags(report, 3),
        shares: shareCounts[p.code],
        lastSharedAt: new Date(now - idx * 36 * 60 * 1000).toISOString(),
      };
    });

  return { items };
}

async function redisCommand(commandArgs) {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commandArgs),
  });
  if (!res.ok) throw new Error(`Upstash Redis error: ${res.status}`);
  const data = await res.json();
  return data.result;
}

async function loadBoard() {
  if (HAS_REDIS) {
    try {
      const raw = await redisCommand(['GET', REDIS_BOARD_KEY]);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.items)) return parsed;
      }
      const seed = buildSeedBoard();
      await redisCommand(['SET', REDIS_BOARD_KEY, JSON.stringify(seed)]);
      return seed;
    } catch (err) {
      console.error('Upstash Redis read failed, falling back to memory:', err);
    }
  }

  if (IS_VERCEL && memBoard) return memBoard;

  if (fs.existsSync(BOARD_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(BOARD_PATH, 'utf8'));
      if (Array.isArray(parsed?.items)) {
        memBoard = parsed;
        return parsed;
      }
    } catch {
      // Re-seed if corrupted
    }
  }

  const seed = buildSeedBoard();
  await saveBoard(seed);
  return seed;
}

async function saveBoard(board) {
  memBoard = board;
  if (HAS_REDIS) {
    try {
      await redisCommand(['SET', REDIS_BOARD_KEY, JSON.stringify(board)]);
      return;
    } catch (err) {
      console.error('Upstash Redis write failed:', err);
    }
  }

  try {
    ensureDir(path.dirname(BOARD_PATH));
    const tmpPath = `${BOARD_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(board, null, 2), 'utf8');
    fs.renameSync(tmpPath, BOARD_PATH);
  } catch (err) {
    if (!IS_VERCEL) {
      console.error('Failed to persist board JSON:', err);
    }
  }
}

function getStorageKind() {
  if (HAS_REDIS) return 'upstash-redis';
  if (IS_VERCEL) return 'ephemeral';
  return 'local-json';
}

async function isRateLimited(ip) {
  if (HAS_REDIS) {
    try {
      const bucketKey = `truelabel:rl:${ip}:${Math.floor(Date.now() / RATE_WINDOW_MS)}`;
      const count = await redisCommand(['INCR', bucketKey]);
      if (count === 1) {
        await redisCommand(['EXPIRE', bucketKey, String(Math.ceil(RATE_WINDOW_MS / 1000))]);
      }
      return Number(count) > RATE_LIMIT_MAX;
    } catch {
      // Fall back to in-memory limiter
    }
  }
  const now = Date.now();
  const prev = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  return false;
}

export async function shareToBoard(rawCode, clientIp = 'local') {
  const code = String(rawCode || '').replace(/\D/g, '');
  if (code.length < 6 || code.length > 14) {
    return { invalid: true };
  }

  if (await isRateLimited(clientIp)) {
    return { rateLimited: true };
  }

  const today = new Date().toISOString().slice(0, 10);
  const dedupKey = `${clientIp}|${code}|${today}`;
  const board = await loadBoard();
  const existing = board.items.find((x) => x.code === code);

  if (HAS_REDIS && existing) {
    try {
      const redisDedup = `truelabel:dup:${dedupKey}`;
      const seen = await redisCommand(['GET', redisDedup]);
      if (seen) return { status: 'already', shares: existing.shares };
    } catch {
      // Continue safely
    }
  } else if (dailyShares.has(dedupKey) && existing) {
    return { status: 'already', shares: existing.shares };
  }

  const product = await fetchProductByCode(code);
  if (!product) {
    return { notFound: true };
  }

  const report = scoreProduct(product);
  const nowIso = new Date().toISOString();
  let newShares;

  if (existing) {
    existing.name = product.name;
    existing.brand = product.brand || '';
    existing.image = product.image || existing.image || null;
    existing.quantity = product.quantity || '';
    existing.category = product.category || existing.category || null;
    existing.score = report.score;
    existing.verdict = report.verdict;
    existing.tags = getTopWatchTags(report, 3);
    existing.shares = (existing.shares || 0) + 1;
    existing.lastSharedAt = nowIso;
    newShares = existing.shares;
  } else {
    board.items.push({
      code: product.code,
      name: product.name,
      brand: product.brand || '',
      image: product.image || null,
      quantity: product.quantity || '',
      category: product.category || null,
      score: report.score,
      verdict: report.verdict,
      tags: getTopWatchTags(report, 3),
      shares: 1,
      lastSharedAt: nowIso,
    });
    newShares = 1;
  }

  await saveBoard(board);
  dailyShares.add(dedupKey);
  if (HAS_REDIS) {
    try {
      await redisCommand(['SET', `truelabel:dup:${dedupKey}`, '1', 'EX', '86400']);
    } catch {
      // Non-fatal
    }
  }
  return { status: 'shared', shares: newShares };
}

export async function getBoardSummary() {
  const board = await loadBoard();
  const items = board.items || [];
  const productCount = items.length;
  const totalShares = items.reduce((sum, x) => sum + (x.shares || 1), 0);
  const avoidCount = items.filter((x) => x.verdict === 'avoid').length;
  const avoidPercent = productCount > 0 ? Math.round((avoidCount / productCount) * 100) : 0;

  const lowestScores = [...items]
    .sort((a, b) => a.score - b.score || (b.shares || 0) - (a.shares || 0))
    .slice(0, 10);

  const recentlyShared = [...items]
    .sort((a, b) => String(b.lastSharedAt || '').localeCompare(String(a.lastSharedAt || '')))
    .slice(0, 8);

  const byCategory = new Map();
  for (const item of items) {
    if (!item.category) continue;
    if (!byCategory.has(item.category)) byCategory.set(item.category, []);
    byCategory.get(item.category).push(item);
  }

  const categoryComparisons = [];
  for (const [catId, list] of byCategory.entries()) {
    const cat = getCategoryById(catId);
    if (!cat || list.length < 1) continue;
    const sorted = [...list].sort((a, b) => a.score - b.score);
    const worst = sorted[0];
    const best = sorted[sorted.length - 1];
    categoryComparisons.push({
      category: { id: cat.id, label: cat.label },
      worst,
      better: best && best.code !== worst.code && best.score > worst.score ? best : null,
    });
  }
  categoryComparisons.sort((a, b) => a.worst.score - b.worst.score);

  const brandMap = new Map();
  for (const item of items) {
    const brand = String(item.brand || '').trim();
    if (!brand) continue;
    if (!brandMap.has(brand)) {
      brandMap.set(brand, { brand, totalScore: 0, count: 0, avoidCount: 0, shares: 0 });
    }
    const b = brandMap.get(brand);
    b.totalScore += item.score;
    b.count += 1;
    if (item.verdict === 'avoid') b.avoidCount += 1;
    b.shares += item.shares || 1;
  }
  const brandsToWatch = [...brandMap.values()]
    .map((b) => ({
      brand: b.brand,
      avgScore: Math.round(b.totalScore / b.count),
      count: b.count,
      avoidCount: b.avoidCount,
      shares: b.shares,
    }))
    .sort((a, b) => a.avgScore - b.avgScore || b.shares - a.shares)
    .slice(0, 8);

  const flagMap = new Map();
  for (const item of items) {
    for (const tag of item.tags || []) {
      flagMap.set(tag, (flagMap.get(tag) || 0) + 1);
    }
  }
  const mostFlagged = [...flagMap.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);

  return {
    storage: getStorageKind(),
    stats: {
      productCount,
      totalShares,
      avoidPercent,
    },
    lowestScores,
    categoryComparisons: categoryComparisons.slice(0, 6),
    brandsToWatch,
    mostFlagged,
    recentlyShared,
    categories: CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
  };
}
