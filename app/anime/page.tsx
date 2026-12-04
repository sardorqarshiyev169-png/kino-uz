'use client';

import React, { useState, useEffect, useMemo } from 'react';
import MovieCard from '@/components/MovieCard';
import { INITIAL_MOVIES, fetchFromTMDB, formatTmdbItem, resolveSearchQuery } from '@/lib/tmdb';
import { Sparkles, Search, Flame, RefreshCw, Loader2 } from 'lucide-react';
import { Movie } from '@/lib/types';

const ANIME_CATEGORIES = [
  'Barchasi',
  'Jangari & Shonen',
  'Fantastika',
  'Anime Filmlar',
  'Drama',
  'Komediya',
];

export default function AnimePage() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Barchasi');

  const [tmdbAnime, setTmdbAnime] = useState<Movie[]>([]);
  const [animeMovieIds, setAnimeMovieIds] = useState<Set<string>>(new Set());
  const [tmdbPage, setTmdbPage] = useState(4);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Live TMDB anime search
  const [searchTmdbAnime, setSearchTmdbAnime] = useState<Movie[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);

  // Fetch live anime from TMDB (4 pages popular anime TV + top rated anime + 2 pages anime movies)
  useEffect(() => {
    async function loadInitialTmdbAnime() {
      setIsInitialLoading(true);
      try {
        const [tv1, tv2, tv3, tv4, topTv, mov1, mov2] = await Promise.all([
          fetchFromTMDB('/discover/tv', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/tv', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '2',
          }),
          fetchFromTMDB('/discover/tv', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '3',
          }),
          fetchFromTMDB('/discover/tv', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '4',
          }),
          fetchFromTMDB('/discover/tv', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'vote_average.desc',
            'vote_count.gte': '200',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '2',
          }),
        ]);

        const movieItems = [
          ...(mov1?.results || []),
          ...(mov2?.results || []),
        ];
        const mIdSet = new Set<string>(movieItems.map((x: any) => String(x.id)));
        setAnimeMovieIds(mIdSet);

        const combinedRaw = [
          ...(tv1?.results || []),
          ...(tv2?.results || []),
          ...(tv3?.results || []),
          ...(tv4?.results || []),
          ...(topTv?.results || []),
          ...movieItems,
        ];

        const seen = new Set<string>();
        const uniqueList: any[] = [];
        for (const item of combinedRaw) {
          const sId = String(item.id);
          if (item.poster_path && !seen.has(sId)) {
            seen.add(sId);
            uniqueList.push(item);
          }
        }

        const formatted = uniqueList.map((item) =>
          formatTmdbItem(item, mIdSet.has(String(item.id)) ? 'movie' : 'anime')
        );
        // Keep anime badge/type consistent while remembering movie vs tv in animeMovieIds
        const normalized = formatted.map((m) => ({
          ...m,
          media_type: mIdSet.has(String(m.id)) ? ('movie' as const) : ('anime' as const),
        }));
        setTmdbAnime(normalized);
      } catch (err) {
        console.warn('Failed to load anime from TMDB:', err);
      } finally {
        setIsInitialLoading(false);
      }
    }

    loadInitialTmdbAnime();
  }, []);

  // Load targeted anime when category is selected
  useEffect(() => {
    if (selectedCategory === 'Barchasi') return;

    async function loadCategoryAnime() {
      try {
        let res1: any = null;
        let isMovieCategory = false;

        if (selectedCategory === 'Anime Filmlar') {
          isMovieCategory = true;
          res1 = await fetchFromTMDB('/discover/movie', {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '3',
          });
        } else {
          const genreMap: Record<string, string> = {
            'Jangari & Shonen': '16,10759',
            'Fantastika': '16,10765',
            'Drama': '16,18',
            'Komediya': '16,35',
          };
          const genres = genreMap[selectedCategory] || '16';
          res1 = await fetchFromTMDB('/discover/tv', {
            with_genres: genres,
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            page: '1',
          });
        }

        const results = (res1?.results || []).filter((x: any) => x.poster_path);
        if (results.length > 0) {
          if (isMovieCategory) {
            setAnimeMovieIds((prev) => {
              const next = new Set(prev);
              results.forEach((r: any) => next.add(String(r.id)));
              return next;
            });
          }
          const formatted = results.map((item: any) => ({
            ...formatTmdbItem(item, isMovieCategory ? 'movie' : 'anime'),
            media_type: isMovieCategory ? ('movie' as const) : ('anime' as const),
          }));
          setTmdbAnime((prev) => {
            const seen = new Set(prev.map((m) => String(m.id)));
            const newOnes = formatted.filter((m: Movie) => !seen.has(String(m.id)));
            return [...prev, ...newOnes];
          });
        }
      } catch (err) {
        console.warn('Failed to load category anime:', err);
      }
    }

    loadCategoryAnime();
  }, [selectedCategory]);

  // Live TMDB search for any anime (TV or Movie)
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setSearchTmdbAnime([]);
      setIsSearchingLive(false);
      return;
    }

    setIsSearchingLive(true);
    const timer = setTimeout(async () => {
      try {
        const resolved = resolveSearchQuery(q);
        const [tvRes, movRes] = await Promise.all([
          fetchFromTMDB('/search/tv', { query: resolved, include_adult: 'false' }),
          fetchFromTMDB('/search/movie', { query: resolved, include_adult: 'false' }),
        ]);

        const tvItems = (tvRes?.results || [])
          .filter((x: any) => x.poster_path && (x.genre_ids?.includes(16) || x.original_language === 'ja'))
          .map((x: any) => ({ ...formatTmdbItem(x, 'anime'), media_type: 'anime' as const }));

        const movItems = (movRes?.results || [])
          .filter((x: any) => x.poster_path && (x.genre_ids?.includes(16) || x.original_language === 'ja'))
          .map((x: any) => ({ ...formatTmdbItem(x, 'movie'), media_type: 'movie' as const }));

        const combined = [...tvItems, ...movItems];
        const seen = new Set<string>();
        const unique: Movie[] = [];
        for (const item of combined) {
          const sId = String(item.id);
          if (!seen.has(sId)) {
            seen.add(sId);
            unique.push(item);
          }
        }
        setSearchTmdbAnime(unique);
      } catch (err) {
        console.warn('Anime live search error:', err);
      } finally {
        setIsSearchingLive(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    const nextPage1 = tmdbPage + 1;
    const nextPage2 = tmdbPage + 2;
    const nextPage3 = tmdbPage + 3;
    try {
      const [d1, d2, d3, m1] = await Promise.all([
        fetchFromTMDB('/discover/tv', {
          with_genres: '16',
          with_original_language: 'ja',
          sort_by: 'popularity.desc',
          page: String(nextPage1),
        }),
        fetchFromTMDB('/discover/tv', {
          with_genres: '16',
          with_original_language: 'ja',
          sort_by: 'popularity.desc',
          page: String(nextPage2),
        }),
        fetchFromTMDB('/discover/tv', {
          with_genres: '16',
          with_original_language: 'ja',
          sort_by: 'popularity.desc',
          page: String(nextPage3),
        }),
        fetchFromTMDB('/discover/movie', {
          with_genres: '16',
          with_original_language: 'ja',
          sort_by: 'popularity.desc',
          page: String(Math.max(3, Math.ceil(nextPage1 / 2))),
        }),
      ]);

      const tvCombined = [
        ...(d1?.results || []),
        ...(d2?.results || []),
        ...(d3?.results || []),
      ]
        .filter((item: any) => item.poster_path)
        .map((item: any) => ({ ...formatTmdbItem(item, 'anime'), media_type: 'anime' as const }));

      const movCombined = (m1?.results || [])
        .filter((item: any) => item.poster_path)
        .map((item: any) => ({ ...formatTmdbItem(item, 'movie'), media_type: 'movie' as const }));

      if (movCombined.length > 0) {
        setAnimeMovieIds((prev) => {
          const next = new Set(prev);
          movCombined.forEach((m: Movie) => next.add(String(m.id)));
          return next;
        });
      }

      const formatted = [...tvCombined, ...movCombined];

      if (formatted.length > 0) {
        setTmdbAnime((prev) => {
          const seen = new Set(prev.map((m) => String(m.id)));
          const newOnes = formatted.filter((m) => !seen.has(String(m.id)));
          return [...prev, ...newOnes];
        });

        setTmdbPage(nextPage3);
      }
    } catch (err) {
      console.warn('Failed to load more anime:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const isSearchActive = search.trim().length >= 2;

  const allAnime = useMemo(() => {
    if (isSearchActive) {
      return searchTmdbAnime;
    }

    const local = INITIAL_MOVIES.filter((m) => m.media_type === 'anime');
    const combined = [...local];
    const seenIds = new Set<string>(local.map((m) => String(m.id)));

    for (const a of tmdbAnime) {
      const sId = String(a.id);
      if (!seenIds.has(sId)) {
        seenIds.add(sId);
        combined.push(a);
      }
    }
    return combined;
  }, [isSearchActive, searchTmdbAnime, tmdbAnime]);

  const filteredAnime = useMemo(() => {
    return allAnime.filter((anime) => {
      if (!isSearchActive && search.trim()) {
        const q = search.toLowerCase().trim();
        const matchesSearch =
          anime.title.toLowerCase().includes(q) ||
          (anime.original_title && anime.original_title.toLowerCase().includes(q)) ||
          (anime.uz_overview && anime.uz_overview.toLowerCase().includes(q));
        if (!matchesSearch) return false;
      }

      if (selectedCategory === 'Barchasi') return true;
      if (selectedCategory === 'Anime Filmlar') {
        return anime.media_type === 'movie' || animeMovieIds.has(String(anime.id));
      }

      const categoryKeywordMap: Record<string, string[]> = {
        'Jangari & Shonen': ['action', 'adventure'],
        'Fantastika': ['fantasy', 'sci-fi'],
        'Drama': ['drama'],
        'Komediya': ['comedy'],
      };
      const keywords = categoryKeywordMap[selectedCategory] || [selectedCategory.toLowerCase()];

      return anime.genres.some((g) => {
        const name = (typeof g === 'string' ? g : g.name).toLowerCase();
        return keywords.some((kw) => name.includes(kw));
      });
    });
  }, [allAnime, isSearchActive, search, selectedCategory, animeMovieIds]);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Anime Banner Header */}
      <div className="relative overflow-hidden rounded-3xl border border-kinodark-border bg-gradient-to-r from-purple-900/40 via-kinodark-card to-kinodark-card p-6 sm:p-10 mb-10 shadow-2xl flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-kinopurple-primary/20 px-3 py-1 text-xs font-bold text-kinopurple-secondary border border-kinopurple-primary/30 mb-3">
            <Flame className="h-3.5 w-3.5" />
            <span>Yapon Animatsiyasi • Jonli TMDB</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-5xl font-black text-white tracking-tight">
            Anime Olamiga Sayohat
          </h1>
          <p className="mt-3 text-sm text-kinotext-muted leading-relaxed">
            Klassik shonen durdonalari, Hayao Miyazaki afsonalari va yangi premyeralarni Full HD pleyerda tomosha qiling.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-kinotext-muted font-medium bg-kinodark-surface/80 px-3.5 py-2 rounded-xl border border-kinodark-border self-start">
          <Sparkles className="h-3.5 w-3.5 text-kinopurple-secondary" />
          <span>Mavjud animelar: <strong className="text-white font-bold">{filteredAnime.length}</strong></span>
        </div>
      </div>

      {/* Filter Categories and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto p-1">
          {ANIME_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                  : 'bg-kinodark-card text-kinotext-muted hover:text-white border border-kinodark-border'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-kinotext-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Anime qidirish (Naruto, One Piece...)..."
            className="w-full rounded-xl border border-kinodark-border bg-kinodark-card py-2 pl-9 pr-8 text-xs text-kinotext-main placeholder-kinotext-muted/60 focus:border-kinopurple-primary focus:outline-none"
          />
          {isSearchingLive && (
            <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-kinopurple-secondary animate-spin" />
          )}
        </div>
      </div>

      {/* Anime Grid */}
      {filteredAnime.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
          {filteredAnime.map((anime) => (
            <MovieCard key={anime.id} movie={anime} />
          ))}
        </div>
      ) : isInitialLoading || isSearchingLive ? (
        <div className="flex flex-col items-center justify-center p-16 text-center">
          <Loader2 className="h-8 w-8 text-kinopurple-primary animate-spin mb-3" />
          <p className="text-xs text-kinotext-muted">
            {isSearchingLive ? `"${search}" qidirilmoqda...` : 'Animelar bazadan yuklanmoqda...'}
          </p>
        </div>
      ) : (
        <div className="p-12 text-center text-kinotext-muted text-xs">
          Hech qanday anime topilmadi.
        </div>
      )}

      {/* Load More Button */}
      {!isSearchActive && (
        <div className="mt-12 text-center">
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="inline-flex items-center gap-2 rounded-2xl border border-kinopurple-primary/40 bg-kinopurple-primary/10 px-8 py-3.5 text-sm font-bold text-kinopurple-secondary hover:bg-kinopurple-primary/20 transition disabled:opacity-50"
          >
            {isLoadingMore ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Yangi animelar yuklanmoqda...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Yana ko'proq animelarni yuklash</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
