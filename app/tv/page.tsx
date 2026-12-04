'use client';

import React, { useState, useEffect, useMemo } from 'react';
import MovieCard from '@/components/MovieCard';
import { INITIAL_MOVIES, fetchFromTMDB, formatTmdbItem, resolveSearchQuery } from '@/lib/tmdb';
import { Tv, Search, Layers, Play, RefreshCw, Loader2, Sparkles, X } from 'lucide-react';
import { Movie } from '@/lib/types';
import { useStore } from '@/lib/store';

export default function TVSeriesPage() {
  const { openTrailer } = useStore();
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'popular' | 'trending' | 'topRated'>('all');
  const [selectedSeries, setSelectedSeries] = useState<Movie | null>(null);

  const [tmdbSeries, setTmdbSeries] = useState<Movie[]>([]);
  const [tmdbPage, setTmdbPage] = useState(4);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Live search state
  const [searchTmdbSeries, setSearchTmdbSeries] = useState<Movie[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);

  // Live search from TMDB for TV series
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setSearchTmdbSeries([]);
      setIsSearchingLive(false);
      return;
    }

    setIsSearchingLive(true);
    const timer = setTimeout(async () => {
      try {
        const resolved = resolveSearchQuery(q);
        const data = await fetchFromTMDB('/search/tv', {
          query: resolved,
          include_adult: 'false',
        });

        if (data?.results && Array.isArray(data.results)) {
          const formatted = (data.results as any[])
            .filter((item) => item.poster_path)
            .map((item) => formatTmdbItem(item, 'tv'));
          setSearchTmdbSeries(formatted);
        } else {
          setSearchTmdbSeries([]);
        }
      } catch (err) {
        console.warn('Failed to search TMDB TV series:', err);
      } finally {
        setIsSearchingLive(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [search]);

  // Initial load: fetch multiple pages of TV series from TMDB
  useEffect(() => {
    async function loadInitialTmdbSeries() {
      setIsInitialLoading(true);
      try {
        const [pop1, pop2, pop3, pop4, trend1, top1, top2, air1] = await Promise.all([
          fetchFromTMDB('/tv/popular', { page: '1' }),
          fetchFromTMDB('/tv/popular', { page: '2' }),
          fetchFromTMDB('/tv/popular', { page: '3' }),
          fetchFromTMDB('/tv/popular', { page: '4' }),
          fetchFromTMDB('/trending/tv/week', { page: '1' }),
          fetchFromTMDB('/tv/top_rated', { page: '1' }),
          fetchFromTMDB('/tv/top_rated', { page: '2' }),
          fetchFromTMDB('/tv/on_the_air', { page: '1' }),
        ]);

        const combinedRaw = [
          ...(pop1?.results || []),
          ...(pop2?.results || []),
          ...(pop3?.results || []),
          ...(pop4?.results || []),
          ...(trend1?.results || []),
          ...(top1?.results || []),
          ...(top2?.results || []),
          ...(air1?.results || []),
        ];

        const seenIds = new Set<string>();
        const uniqueRaw: any[] = [];
        for (const item of combinedRaw) {
          const sId = String(item.id);
          if (item.poster_path && !seenIds.has(sId)) {
            seenIds.add(sId);
            uniqueRaw.push(item);
          }
        }

        const formatted = uniqueRaw.map((item) => formatTmdbItem(item, 'tv'));
        setTmdbSeries(formatted);
      } catch (err) {
        console.warn('Failed to fetch TMDB TV series:', err);
      } finally {
        setIsInitialLoading(false);
      }
    }

    loadInitialTmdbSeries();
  }, []);

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    const nextPage1 = tmdbPage + 1;
    const nextPage2 = tmdbPage + 2;
    const nextPage3 = tmdbPage + 3;
    try {
      const [d1, d2, d3] = await Promise.all([
        fetchFromTMDB('/tv/popular', { page: String(nextPage1) }),
        fetchFromTMDB('/tv/popular', { page: String(nextPage2) }),
        fetchFromTMDB('/tv/popular', { page: String(nextPage3) }),
      ]);
      const combined = [
        ...(d1?.results || []),
        ...(d2?.results || []),
        ...(d3?.results || []),
      ];

      if (combined.length > 0) {
        const formatted = combined
          .filter((item) => item.poster_path)
          .map((item) => formatTmdbItem(item, 'tv'));

        setTmdbSeries((prev) => {
          const seen = new Set(prev.map((m) => String(m.id)));
          const newOnes = formatted.filter((m) => !seen.has(String(m.id)));
          return [...prev, ...newOnes];
        });

        setTmdbPage(nextPage3);
      }
    } catch (err) {
      console.warn('Failed to load more TV series:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const isSearchActive = search.trim().length >= 2;

  const allSeries = useMemo(() => {
    if (isSearchActive) {
      return searchTmdbSeries;
    }

    const local = INITIAL_MOVIES.filter((m) => m.media_type === 'tv');
    const combined = [...local];
    const seenIds = new Set<string>(local.map((m) => String(m.id)));

    for (const s of tmdbSeries) {
      const sId = String(s.id);
      if (!seenIds.has(sId)) {
        seenIds.add(sId);
        combined.push(s);
      }
    }
    return combined;
  }, [isSearchActive, searchTmdbSeries, tmdbSeries]);

  const filteredSeries = useMemo(() => {
    return allSeries.filter((series) => {
      if (!isSearchActive && search.trim()) {
        const q = search.toLowerCase().trim();
        const matchesSearch =
          series.title.toLowerCase().includes(q) ||
          (series.uz_overview && series.uz_overview.toLowerCase().includes(q));
        if (!matchesSearch) return false;
      }

      if (filterTab === 'popular') return series.isPopular || series.vote_average >= 8.0;
      if (filterTab === 'trending') return series.isTrending || (series.vote_count || 0) > 1000;
      if (filterTab === 'topRated') return series.vote_average >= 8.5;
      return true;
    });
  }, [allSeries, isSearchActive, search, filterTab]);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-kinopurple-primary text-xs font-bold uppercase tracking-wider mb-1">
            <Tv className="h-4 w-4" />
            <span>Seriallar olami • Jonli TMDB Baza</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-black text-white tracking-tight">
            Ommabop Seriallar
          </h1>
          <p className="text-sm text-kinotext-muted mt-1">
            Mavsumlar, epizodlar va unutilmas ko'p qismli jahon shohlari
          </p>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-1.5 rounded-2xl border border-kinodark-border bg-kinodark-card p-1 self-start">
          <button
            onClick={() => setFilterTab('all')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filterTab === 'all'
                ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                : 'text-kinotext-muted hover:text-white'
            }`}
          >
            All ({allSeries.length})
          </button>
          <button
            onClick={() => setFilterTab('trending')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filterTab === 'trending'
                ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                : 'text-kinotext-muted hover:text-white'
            }`}
          >
            Trending
          </button>
          <button
            onClick={() => setFilterTab('topRated')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filterTab === 'topRated'
                ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                : 'text-kinotext-muted hover:text-white'
            }`}
          >
            Top Rated
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative mb-8 max-w-md">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-kinotext-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search TV series by title (e.g. Breaking Bad, Squid Game)..."
          className="w-full rounded-xl border border-kinodark-border bg-kinodark-card py-2.5 pl-10 pr-10 text-sm text-kinotext-main placeholder-kinotext-muted/60 focus:border-kinopurple-primary focus:outline-none"
        />
        {isSearchingLive ? (
          <Loader2 className="absolute right-3.5 top-3 h-4 w-4 text-kinopurple-secondary animate-spin" />
        ) : search ? (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3.5 top-2.5 h-5 w-5 rounded-full bg-kinodark-surface text-kinotext-muted hover:text-white flex items-center justify-center text-xs"
            title="Clear"
          >
            ✕
          </button>
        ) : null}
      </div>

      {/* Live Search Status Pill */}
      {isSearchActive && (
        <div className="mb-6 flex items-center justify-between text-xs text-kinotext-muted bg-kinopurple-primary/10 border border-kinopurple-primary/20 px-3.5 py-2 rounded-xl max-w-md">
          <div className="flex items-center gap-2">
            {isSearchingLive ? (
              <>
                <Loader2 className="h-3.5 w-3.5 text-kinopurple-secondary animate-spin" />
                <span>Searching TMDB for &quot;<strong className="text-white">{search}</strong>&quot;...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-kinopurple-secondary" />
                <span>Found <strong className="text-white">{filteredSeries.length}</strong> series for &quot;<strong className="text-white">{search}</strong>&quot;</span>
              </>
            )}
          </div>
          <button
            onClick={() => setSearch('')}
            className="text-kinopurple-secondary hover:text-white font-semibold underline text-xs"
          >
            Clear
          </button>
        </div>
      )}

      {/* TV Series Grid */}
      {filteredSeries.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
          {filteredSeries.map((series) => (
            <div key={series.id} className="relative group">
              <MovieCard movie={series} />
              {series.seasons && (
                <button
                  onClick={() => setSelectedSeries(series)}
                  className="w-full mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-kinodark-border bg-kinodark-surface py-1.5 text-[11px] font-semibold text-kinopurple-secondary hover:border-kinopurple-primary/50 transition"
                >
                  <Layers className="h-3 w-3" />
                  Seasons & Episodes ({series.seasons.length})
                </button>
              )}
            </div>
          ))}
        </div>
      ) : isInitialLoading || isSearchingLive ? (
        <div className="flex flex-col items-center justify-center p-16 text-center">
          <Loader2 className="h-8 w-8 text-kinopurple-primary animate-spin mb-3" />
          <p className="text-xs text-kinotext-muted">
            {isSearchingLive ? `Searching TMDB database for "${search}"...` : 'Loading series from database...'}
          </p>
        </div>
      ) : (
        <div className="p-12 text-center text-kinotext-muted text-xs">
          No TV series found for &quot;{search}&quot;.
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
                <span>Loading more series...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Load More Series</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Seasons & Episodes Modal / Drawer */}
      {selectedSeries && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="absolute inset-0" onClick={() => setSelectedSeries(null)} />

          <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-kinodark-border bg-kinodark-card p-6 shadow-2xl z-10 max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between border-b border-kinodark-border/80 pb-4 mb-4">
              <div>
                <span className="text-[10px] uppercase font-bold text-kinopurple-secondary tracking-wider">
                  Mavsumlar va qismlar katalogi
                </span>
                <h3 className="font-heading text-xl font-bold text-white">
                  {selectedSeries.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedSeries(null)}
                className="rounded-lg p-1 text-kinotext-muted hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto space-y-6 flex-1 pr-2">
              {selectedSeries.seasons?.map((season) => (
                <div
                  key={season.season_number}
                  className="rounded-xl border border-kinodark-border bg-kinodark-surface/60 p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-heading text-sm font-bold text-white flex items-center gap-2">
                      <Layers className="h-4 w-4 text-kinopurple-primary" />
                      {season.name} ({season.episode_count} ta qism)
                    </h4>
                  </div>
                  {season.overview && (
                    <p className="text-xs text-kinotext-muted mb-4">{season.overview}</p>
                  )}

                  {season.episodes && season.episodes.length > 0 && (
                    <div className="space-y-2">
                      {season.episodes.map((ep) => (
                        <div
                          key={ep.episode_number}
                          className="flex items-center justify-between rounded-lg border border-kinodark-border/50 bg-kinodark-card p-3 text-xs"
                        >
                          <div>
                            <span className="font-bold text-kinopurple-secondary mr-2">
                              {ep.episode_number}-qism:
                            </span>
                            <span className="text-white font-medium">{ep.name}</span>
                            <p className="text-kinotext-muted text-[11px] mt-0.5">{ep.overview}</p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                            {ep.runtime && (
                              <span className="text-kinotext-muted text-[11px]">
                                {ep.runtime} daq
                              </span>
                            )}
                            <button
                              onClick={() => {
                                if (selectedSeries.trailer_key) {
                                  openTrailer(selectedSeries.trailer_key);
                                }
                              }}
                              className="flex items-center gap-1 rounded-lg bg-kinopurple-primary/20 px-2.5 py-1 text-[11px] font-semibold text-kinopurple-secondary hover:bg-kinopurple-primary/30"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              Tomosha
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
