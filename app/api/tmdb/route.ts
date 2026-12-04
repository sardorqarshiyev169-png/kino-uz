import { NextRequest, NextResponse } from 'next/server';
import https from 'node:https';

const ALLOWED_PREFIXES = [
  '/movie',
  '/tv',
  '/search',
  '/discover',
  '/trending',
  '/genre',
  '/person',
];

let cachedTmdbIp: { ip: string; expiresAt: number } | null = null;
const responseCache = new Map<string, { data: any; expiresAt: number }>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

async function resolveTmdbIpViaDoH(): Promise<string | null> {
  if (cachedTmdbIp && Date.now() < cachedTmdbIp.expiresAt) {
    return cachedTmdbIp.ip;
  }

  const dohUrls = [
    'https://dns.google/resolve?name=api.themoviedb.org&type=A',
    'https://cloudflare-dns.com/dns-query?name=api.themoviedb.org&type=A',
  ];

  for (const dohUrl of dohUrls) {
    try {
      const res = await fetch(dohUrl, {
        headers: { Accept: 'application/dns-json' },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const answer = Array.isArray(json.Answer)
        ? json.Answer.find((a: any) => a.type === 1 && a.data && a.data !== '127.0.0.1')
        : null;
      if (answer?.data) {
        cachedTmdbIp = { ip: answer.data, expiresAt: Date.now() + 1000 * 60 * 15 };
        return answer.data;
      }
    } catch {
      // Try next DoH provider
    }
  }
  return null;
}

function fetchViaResolvedIp(ip: string, pathWithQuery: string): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: ip,
        port: 443,
        path: pathWithQuery,
        method: 'GET',
        servername: 'api.themoviedb.org',
        headers: {
          Host: 'api.themoviedb.org',
          Accept: 'application/json',
          'User-Agent': 'KinoUz/1.0',
        },
        timeout: 10000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode || 200, data: JSON.parse(body) });
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('TMDB request timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const endpoint = searchParams.get('endpoint') || '';

  if (!endpoint || !ALLOWED_PREFIXES.some((prefix) => endpoint.startsWith(prefix))) {
    return NextResponse.json({ error: 'Invalid TMDB endpoint' }, { status: 400 });
  }

  const apiKey =
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    'c1efa7c793177690f73f07f30cc507fd';

  const forwardParams = new URLSearchParams({
    api_key: apiKey,
    language: 'en-US',
  });

  searchParams.forEach((value, key) => {
    if (key !== 'endpoint' && key !== 'api_key') {
      forwardParams.set(key, value);
    }
  });

  const pathWithQuery = `/3${endpoint}?${forwardParams.toString()}`;
  const fullUrl = `https://api.themoviedb.org${pathWithQuery}`;

  const cached = responseCache.get(pathWithQuery);
  if (cached && Date.now() < cached.expiresAt) {
    return NextResponse.json(cached.data, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  }

  // 1. Standard direct fetch (fast path on Vercel / unrestricted DNS)
  try {
    const res = await fetch(fullUrl, { next: { revalidate: 3600 } });
    if (res.ok) {
      const data = await res.json();
      responseCache.set(pathWithQuery, { data, expiresAt: Date.now() + CACHE_TTL_MS });
      return NextResponse.json(data, {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      });
    }
  } catch {
    // Fall back to DoH IP resolution if local ISP DNS blocks api.themoviedb.org
  }

  // 2. Fallback via DNS-over-HTTPS (bypasses ISP DNS poisoning to 127.0.0.1)
  try {
    const ip = await resolveTmdbIpViaDoH();
    if (!ip) {
      return NextResponse.json({ error: 'Unable to resolve TMDB API' }, { status: 502 });
    }
    const { status, data } = await fetchViaResolvedIp(ip, pathWithQuery);
    if (status >= 200 && status < 300) {
      responseCache.set(pathWithQuery, { data, expiresAt: Date.now() + CACHE_TTL_MS });
      return NextResponse.json(data, {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      });
    }
    return NextResponse.json(data, { status });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'TMDB proxy error' }, { status: 502 });
  }
}
