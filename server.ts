import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import type { MatchItem, MatchStatusCategory, MatchesApiResponse, StreamChannel } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const API_URL =
  process.env.SOCCER_API_URL ||
  'https://api-soccer.thai-play.com/api/v4/iptv/livescore/tvstation-doodii?token=JF6pHMnpVCRUeEsSqAAjTWA4GbGhMrpD';

let cachedPayload: { data: MatchesApiResponse; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 15_000;

function classifyStatus(raw: string, score: string): { label: string; category: MatchStatusCategory } {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  const upper = cleaned.toUpperCase();

  if (upper === 'FT' || upper === 'AET' || upper === 'PEN' || upper === 'จบ') {
    return { label: upper, category: 'FT' };
  }

  // Kickoff time format like 23:30, 02:45
  if (/^\d{1,2}:\d{2}$/.test(cleaned)) {
    return { label: cleaned, category: 'UPCOMING' };
  }

  // Live indicators: "-", "LIVE", "HT", "45'", "90+2'", or active score without FT
  if (
    cleaned === '-' ||
    cleaned === '' ||
    upper === 'LIVE' ||
    upper === 'HT' ||
    cleaned.includes("'") ||
    (score !== 'VS' && score !== '-' && upper !== 'FT')
  ) {
    return { label: cleaned === '-' || cleaned === '' ? 'LIVE' : cleaned, category: 'LIVE' };
  }

  return { label: cleaned || 'LIVE', category: 'LIVE' };
}

function normalizeStreamUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(':443', '')
    .replace('/dooballfree-com/', '/do-ball.com/');
}

function parseLivescoreHtml(htmlText: string): MatchesApiResponse {
  const $ = cheerio.load(htmlText);
  const matches: MatchItem[] = [];
  const dateSet = new Set<string>();
  const leagueSet = new Set<string>();
  const matchMap = new Map<string, MatchItem>();

  let currentDate = 'วันนี้';

  const container = $('#livescore');
  const topRows = container.length > 0 ? container.children('div.row') : $('div.row');

  topRows.each((_idx, rowEl) => {
    const row = $(rowEl);

    // Date header row
    const dateNode = row.find('b.fs-4').first();
    if (dateNode.length > 0) {
      const dateText = dateNode.text().replace(/\s+/g, ' ').trim();
      if (dateText) {
        currentDate = dateText;
        dateSet.add(currentDate);
      }
      return;
    }

    // League block row
    const leagueStrong = row.find('strong.text-uppercase').first();
    const gyRow = row.find('div.row.gy-3').first();
    if (gyRow.length === 0) return;

    const leagueName = leagueStrong.length > 0
      ? leagueStrong.text().replace(/\s+/g, ' ').trim().replace('|', ':')
      : 'ฟุตบอลกระชับมิตร / ไม่ระบุลีก';

    const leagueLogoSrc = row.find('img.img-fluid').first().attr('src')?.trim() || '';
    leagueSet.add(leagueName);
    dateSet.add(currentDate);

    const blocks = gyRow.children('div').toArray();
    for (let i = 0; i + 2 < blocks.length; i += 3) {
      const statusBlock = $(blocks[i]);
      const infoBlock = $(blocks[i + 1]);
      const channelBlock = $(blocks[i + 2]);

      const rawStatus = statusBlock.text().replace(/\s+/g, ' ').trim() || '-';
      const homeEl = infoBlock.find('.text-end p').first();
      const awayEl = infoBlock.find('.text-start p').first();

      const homeTeam = homeEl.text().replace(/\s+/g, ' ').trim() || 'ทีมเหย้า';
      const awayTeam = awayEl.text().replace(/\s+/g, ' ').trim() || 'ทีมเยือน';

      const homeStyle = (homeEl.attr('style') || '').toLowerCase();
      const awayStyle = (awayEl.attr('style') || '').toLowerCase();
      const homeHighlight = homeStyle.includes('#6fa8dc') || homeStyle.includes('6fa8dc');
      const awayHighlight = awayStyle.includes('#6fa8dc') || awayStyle.includes('6fa8dc');

      const logos = infoBlock.find('img');
      const homeLogo = logos.eq(0).attr('src')?.trim() || '';
      const awayLogo = logos.eq(1).attr('src')?.trim() || '';

      const rawScore = infoBlock.find('.col-lg-2 p').first().text().replace(/\s+/g, ' ').trim();
      const score = rawScore || 'VS';

      const { label: statusRaw, category: statusCategory } = classifyStatus(rawStatus, score);

      const matchKey = `${currentDate}__${leagueName}__${homeTeam}__${awayTeam}`;
      let matchItem = matchMap.get(matchKey);

      if (!matchItem) {
        matchItem = {
          id: `match-${matches.length + 1}`,
          matchKey,
          date: currentDate,
          league: leagueName,
          leagueLogo: leagueLogoSrc,
          homeTeam,
          awayTeam,
          homeLogo,
          awayLogo,
          score,
          statusRaw,
          statusCategory,
          homeHighlight,
          awayHighlight,
          channels: [],
        };
        matchMap.set(matchKey, matchItem);
        matches.push(matchItem);
      }

      const seenChannelKeys = new Set(matchItem.channels.map((c) => `${c.channel}::${c.url}`));
      channelBlock.find('img.iam-list-tv').each((_cIdx, streamEl) => {
        const el = $(streamEl);
        const rawUrl = el.attr('data-url');
        if (!rawUrl) return;
        const cleanUrl = normalizeStreamUrl(rawUrl);
        const channelName = el.attr('alt')?.trim() || 'ช่องถ่ายทอดสด';
        const channelLogo = el.attr('src')?.trim() || '';
        const fixtureId = el.attr('data-fixture')?.trim() || '';

        const dedupKey = `${channelName}::${cleanUrl}`;
        if (!seenChannelKeys.has(dedupKey)) {
          seenChannelKeys.add(dedupKey);
          const ch: StreamChannel = {
            id: `${matchItem.id}-ch-${matchItem.channels.length + 1}`,
            channel: channelName,
            logo: channelLogo,
            url: cleanUrl,
            fixtureId,
          };
          matchItem.channels.push(ch);
        }
      });
    }
  });

  return {
    updatedAt: new Date().toISOString(),
    dates: Array.from(dateSet),
    leagues: Array.from(leagueSet),
    matches,
    sourceUrl: 'api-soccer.thai-play.com',
  };
}

function rewriteM3u8Content(content: string, baseUrl: string, referer: string): string {
  const base = new URL(baseUrl);
  const proxyPrefix = (target: string) =>
    `/api/stream-proxy?url=${encodeURIComponent(target)}&referer=${encodeURIComponent(referer)}`;

  const resolveUri = (uri: string): string => {
    try {
      return new URL(uri, base).toString();
    } catch {
      return uri;
    }
  };

  return content
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      // Rewrite URI="..." attributes inside HLS tags (like #EXT-X-KEY, #EXT-X-MAP, #EXT-X-MEDIA)
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_m, uriValue: string) => {
          const resolved = resolveUri(uriValue);
          return `URI="${proxyPrefix(resolved)}"`;
        });
      }

      // Media segment or variant playlist URI line
      const resolved = resolveUri(trimmed);
      return proxyPrefix(resolved);
    })
    .join('\n');
}

async function createServer() {
  const app = express();

  app.get('/api/matches', async (req, res) => {
    try {
      const forceRefresh = req.query.force === '1';
      const now = Date.now();

      if (!forceRefresh && cachedPayload && now - cachedPayload.fetchedAt < CACHE_TTL_MS) {
        res.json(cachedPayload.data);
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);

      const upstream = await fetch(API_URL, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        throw new Error(`Upstream API returned status ${upstream.status}`);
      }

      const htmlText = await upstream.text();
      const parsed = parseLivescoreHtml(htmlText);

      cachedPayload = { data: parsed, fetchedAt: now };
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch live soccer schedule';
      if (cachedPayload) {
        res.json({ ...cachedPayload.data, stale: true });
        return;
      }
      res.status(502).json({ error: 'ไม่สามารถดึงตารางการแข่งขันจาก API ได้ในขณะนี้', details: message });
    }
  });

  app.get('/api/stream-proxy', async (req, res) => {
    const rawTarget = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const referer =
      typeof req.query.referer === 'string' && req.query.referer.trim()
        ? req.query.referer.trim()
        : 'https://doodii.me/';

    if (!rawTarget) {
      res.status(400).json({ error: 'Missing stream url parameter' });
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(rawTarget);
      if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
        res.status(400).json({ error: 'Unsupported URL protocol' });
        return;
      }
    } catch {
      res.status(400).json({ error: 'Invalid stream URL' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);

      const upstream = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: {
          Referer: referer,
          Origin: new URL(referer).origin,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: '*/*',
        },
      });
      clearTimeout(timeout);

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

      if (!upstream.ok) {
        res.status(upstream.status).send(`Upstream stream returned ${upstream.status}`);
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const isPlaylist =
        targetUrl.pathname.toLowerCase().includes('.m3u8') ||
        contentType.includes('mpegurl') ||
        contentType.includes('m3u');

      if (isPlaylist) {
        const text = await upstream.text();
        if (text.trimStart().startsWith('#EXTM3U')) {
          const rewritten = rewriteM3u8Content(text, upstream.url || targetUrl.toString(), referer);
          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(rewritten);
          return;
        }
        res.setHeader('Content-Type', contentType || 'text/plain; charset=utf-8');
        res.send(text);
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      if (contentType) {
        res.setHeader('Content-Type', contentType);
      } else {
        res.setHeader('Content-Type', 'video/mp2t');
      }
      res.setHeader('Cache-Control', 'public, max-age=10');
      res.send(Buffer.from(arrayBuffer));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Stream proxy error';
      res.status(502).json({ error: 'Stream proxy request failed', details: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
