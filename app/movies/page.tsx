'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import MovieCard from '@/components/MovieCard';
import { INITIAL_MOVIES, GENRES, fetchFromTMDB, formatTmdbItem, resolveSearchQuery } from '@/lib/tmdb';
import { UZBEK_MOVIES } from '@/lib/uzbek-movies';
import { Movie } from '@/lib/types';
import { Search, Film, Loader2, Sparkles, RefreshCw, X } from 'lucide-react';

function MoviesCatalogContent() {
  const searchParams = useSearchParams();
  const initialGenre = searchParams?.get('genre') || 'all';
  const initialYear = searchParams?.get('year') || 'all';
  const initialSort = (searchParams?.get('sort') as 'popularity' | 'rating' | 'newest' | 'title') || 'popularity';

  const [search, setSearch] = useState('');
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState<'popularity' | 'rating' | 'newest' | 'title'>(initialSort);

  // Live TMDB catalog state
  const [tmdbMovies, setTmdbMovies] = useState<Movie[]>([]);
  const [tmdbPage, setTmdbPage] = useState(4);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Sync URL query params if user navigates via Home links
  useEffect(() => {
    const g = searchParams?.get('genre');
    const y = searchParams?.get('year');
    const s = searchParams?.get('sort') as 'popularity' | 'rating' | 'newest' | 'title' | null;
    if (g) setSelectedGenre(g);
    if (y) setSelectedYear(y);
    if (s) setSortBy(s);
  }, [searchParams]);

  // Live TMDB search state
  const [searchTmdbMovies, setSearchTmdbMovies] = useState<Movie[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);

  // Initial load: fetch multiple pages from TMDB (popular, top-rated, now-playing, trending)
  useEffect(() => {
    async function loadInitialTmdbMovies() {
      setIsInitialLoading(true);
      try {
        const [pop1, pop2, pop3, pop4, top1, top2, now1, now2, trend1] = await Promise.all([
          fetchFromTMDB('/movie/popular', { page: '1' }),
          fetchFromTMDB('/movie/popular', { page: '2' }),
          fetchFromTMDB('/movie/popular', { page: '3' }),
          fetchFromTMDB('/movie/popular', { page: '4' }),
          fetchFromTMDB('/movie/top_rated', { page: '1' }),
          fetchFromTMDB('/movie/top_rated', { page: '2' }),
          fetchFromTMDB('/movie/now_playing', { page: '1' }),
          fetchFromTMDB('/movie/now_playing', { page: '2' }),
          fetchFromTMDB('/trending/movie/week', { page: '1' }),
        ]);

        const combinedRaw = [
          ...(pop1?.results || []),
          ...(pop2?.results || []),
          ...(pop3?.results || []),
          ...(pop4?.results || []),
          ...(trend1?.results || []),
          ...(top1?.results || []),
          ...(top2?.results || []),
          ...(now1?.results || []),
          ...(now2?.results || []),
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

        const formatted = uniqueRaw.map((item) => formatTmdbItem(item, 'movie'));
        setTmdbMovies(formatted);
      } catch (err) {
        console.warn('Failed to fetch initial TMDB movies:', err);
      } finally {
        setIsInitialLoading(false);
      }
    }

    loadInitialTmdbMovies();
  }, []);

  // When a specific genre is selected, fetch targeted discover movies from TMDB
  useEffect(() => {
    if (selectedGenre === 'all') return;

    const matchedGenre = GENRES.find(
      (g) =>
        g.name.toLowerCase() === selectedGenre.toLowerCase() ||
        (g.uzName && g.uzName.toLowerCase() === selectedGenre.toLowerCase())
    );

    if (!matchedGenre) return;

    const genreId = matchedGenre.id;

    async function loadGenreMovies() {
      try {
        const [page1Data, page2Data] = await Promise.all([
          fetchFromTMDB('/discover/movie', {
            with_genres: String(genreId),
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: String(genreId),
            sort_by: 'popularity.desc',
            page: '2',
          }),
        ]);

        const combined = [
          ...(page1Data?.results || []),
          ...(page2Data?.results || []),
        ];

        const formatted = combined
          .filter((item) => item.poster_path)
          .map((item) => formatTmdbItem(item, 'movie'));

        setTmdbMovies((prev) => {
          const seen = new Set(prev.map((m) => String(m.id)));
          const newOnes = formatted.filter((m) => !seen.has(String(m.id)));
          return [...prev, ...newOnes];
        });
      } catch (err) {
        console.warn('Failed to load genre movies:', err);
      }
    }

    loadGenreMovies();
  }, [selectedGenre]);

  // Load more movies button handler (fetches next 3 pages from TMDB)
  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    const nextPage1 = tmdbPage + 1;
    const nextPage2 = tmdbPage + 2;
    const nextPage3 = tmdbPage + 3;

    try {
      const [d1, d2, d3] = await Promise.all([
        fetchFromTMDB('/movie/popular', { page: String(nextPage1) }),
        fetchFromTMDB('/movie/popular', { page: String(nextPage2) }),
        fetchFromTMDB('/movie/popular', { page: String(nextPage3) }),
      ]);

      const combined = [
        ...(d1?.results || []),
        ...(d2?.results || []),
        ...(d3?.results || []),
      ];

      if (combined.length > 0) {
        const formatted = combined
          .filter((item) => item.poster_path)
          .map((item) => formatTmdbItem(item, 'movie'));

        setTmdbMovies((prev) => {
          const seen = new Set(prev.map((m) => String(m.id)));
          const newOnes = formatted.filter((m) => !seen.has(String(m.id)));
          return [...prev, ...newOnes];
        });

        setTmdbPage(nextPage3);
      }
    } catch (err) {
      console.warn('Failed to load more movies:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Live search from TMDB across 900,000+ movies whenever user types in the search box
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setSearchTmdbMovies([]);
      setIsSearchingLive(false);
      return;
    }

    setIsSearchingLive(true);
    const timer = setTimeout(async () => {
      try {
        const resolved = resolveSearchQuery(q);
        const [data1, data2] = await Promise.all([
          fetchFromTMDB('/search/movie', {
            query: resolved,
            include_adult: 'false',
            page: '1',
          }),
          fetchFromTMDB('/search/movie', {
            query: resolved,
            include_adult: 'false',
            page: '2',
          }),
        ]);

        const rawResults = [
          ...(data1?.results || []),
          ...(data2?.results || []),
        ];

        if (rawResults.length > 0 || data1?.results) {
          const formatted = (rawResults as any[])
            .filter((item) => item.poster_path)
            .map((item) => formatTmdbItem(item, 'movie'));

          // Also check Uzbek movies
          const uzMatches = UZBEK_MOVIES.filter(
            (m) =>
              m.title.toLowerCase().includes(q.toLowerCase()) ||
              (m.original_title && m.original_title.toLowerCase().includes(q.toLowerCase()))
          );

          const seen = new Set<string>();
          const combined: Movie[] = [];
          for (const m of [...uzMatches, ...formatted]) {
            const sId = String(m.id);
            if (!seen.has(sId)) {
              seen.add(sId);
              combined.push(m);
            }
          }

          setSearchTmdbMovies(combined);
        } else {
          setSearchTmdbMovies([]);
        }
      } catch (err) {
        console.warn('Failed to search TMDB movies:', err);
      } finally {
        setIsSearchingLive(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [search]);

  // Determine whether search is active
  const isSearchActive = search.trim().length >= 2;

  // Combine initial curated movies + live TMDB movies avoiding duplicates
  const baseMovies = useMemo(() => {
    if (isSearchActive) {
      return searchTmdbMovies;
    }

    const local = [...INITIAL_MOVIES.filter((m) => m.media_type === 'movie'), ...UZBEK_MOVIES];
    const combined = [...local];
    const seenIds = new Set<string>(local.map((m) => String(m.id)));

    for (const m of tmdbMovies) {
      const sId = String(m.id);
      if (!seenIds.has(sId)) {
        seenIds.add(sId);
        combined.push(m);
      }
    }

    return combined;
  }, [isSearchActive, searchTmdbMovies, tmdbMovies]);

  // Filter movies
  const filteredMovies = useMemo(() => {
    return baseMovies.filter((movie) => {
      // Local fallback search for single-character input
      if (!isSearchActive && search.trim()) {
        const q = search.toLowerCase().trim();
        const matchesSearch =
          movie.title.toLowerCase().includes(q) ||
          (movie.original_title && movie.original_title.toLowerCase().includes(q)) ||
          (movie.uz_overview && movie.uz_overview.toLowerCase().includes(q));
        if (!matchesSearch) return false;
      }

      // Genre
      const matchesGenre =
        selectedGenre === 'all' ||
        movie.genres.some((g) => {
          const name = typeof g === 'string' ? g : g.name;
          return name.toLowerCase().includes(selectedGenre.toLowerCase());
        });

      // Year
      const year = (movie.release_date || '').substring(0, 4);
      const matchesYear =
        selectedYear === 'all' ||
        (selectedYear === '2024' && year === '2024') ||
        (selectedYear === '2023' && year === '2023') ||
        (selectedYear === '2020s' && parseInt(year) >= 2020) ||
        (selectedYear === '2010s' && parseInt(year) >= 2010 && parseInt(year) < 2020) ||
        (selectedYear === 'classic' && parseInt(year) < 2010);

      // Rating
      const matchesRating = movie.vote_average >= minRating;

      return matchesGenre && matchesYear && matchesRating;
    });
  }, [baseMovies, isSearchActive, search, selectedGenre, selectedYear, minRating]);

  // Sort
  const sortedMovies = useMemo(() => {
    const list = [...filteredMovies];
    if (sortBy === 'rating') {
      list.sort((a, b) => b.vote_average - a.vote_average);
    } else if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.release_date).getTime() - new Date(a.release_date).getTime());
    } else if (sortBy === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [filteredMovies, sortBy]);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Page Title */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-kinopurple-primary text-xs font-bold uppercase tracking-wider mb-1">
            <Film className="h-4 w-4" />
            <span>Catalog • Live TMDB Database</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-black text-white tracking-tight">
            Movies Catalog
          </h1>
          <p className="text-sm text-kinotext-muted mt-1">
            Explore thousands of top-rated movies, new arrivals, and all-time classics worldwide
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-kinotext-muted font-medium bg-kinodark-surface/60 px-3.5 py-2 rounded-xl border border-kinodark-border self-start">
          <Sparkles className="h-3.5 w-3.5 text-kinopurple-secondary" />
          <span>Available movies: <strong className="text-white font-bold">{sortedMovies.length}</strong></span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-kinodark-border bg-kinodark-card p-4 sm:p-6 mb-8 shadow-card space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Box */}
          <div className="md:col-span-5 relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-kinotext-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 900,000+ movies (e.g. The Maze Runner)..."
              className="w-full rounded-xl border border-kinodark-border bg-kinodark-surface py-2.5 pl-10 pr-10 text-sm text-kinotext-main placeholder-kinotext-muted/60 focus:border-kinopurple-primary focus:outline-none"
            />
            {isSearchingLive ? (
              <Loader2 className="absolute right-3.5 top-3 h-4 w-4 text-kinopurple-secondary animate-spin" />
            ) : search ? (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3.5 top-2.5 h-5 w-5 rounded-full bg-kinodark-card text-kinotext-muted hover:text-white flex items-center justify-center text-xs"
                title="Clear"
              >
                ✕
              </button>
            ) : null}
          </div>

          {/* Year Filter */}
          <div className="md:col-span-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full rounded-xl border border-kinodark-border bg-kinodark-surface py-2.5 px-3 text-sm text-kinotext-main focus:border-kinopurple-primary focus:outline-none"
            >
              <option value="all">All Years</option>
              <option value="2024">Year 2024</option>
              <option value="2023">Year 2023</option>
              <option value="2020s">2020s</option>
              <option value="2010s">2010s</option>
              <option value="classic">Classics (&lt;2010)</option>
            </select>
          </div>

          {/* Rating Filter */}
          <div className="md:col-span-2">
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="w-full rounded-xl border border-kinodark-border bg-kinodark-surface py-2.5 px-3 text-sm text-kinotext-main focus:border-kinopurple-primary focus:outline-none"
            >
              <option value={0}>All Ratings</option>
              <option value={8.5}>⭐ 8.5+ Rating</option>
              <option value={8.0}>⭐ 8.0+ Rating</option>
              <option value={7.5}>⭐ 7.5+ Rating</option>
              <option value={7.0}>⭐ 7.0+ Rating</option>
            </select>
          </div>

          {/* Sorting */}
          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full rounded-xl border border-kinodark-border bg-kinodark-surface py-2.5 px-3 text-sm text-kinotext-main focus:border-kinopurple-primary focus:outline-none"
            >
              <option value="popularity">Most Popular</option>
              <option value="rating">Highest Rated</option>
              <option value="newest">Release Date (Newest)</option>
              <option value="title">Alphabetical (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Live Search Status Pill */}
        {isSearchActive && (
          <div className="flex items-center justify-between text-xs text-kinotext-muted bg-kinopurple-primary/10 border border-kinopurple-primary/20 px-3.5 py-2 rounded-xl">
            <div className="flex items-center gap-2">
              {isSearchingLive ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 text-kinopurple-secondary animate-spin" />
                  <span>Searching TMDB 900,000+ movie database for &quot;<strong className="text-white">{search}</strong>&quot;...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-kinopurple-secondary" />
                  <span>Found <strong className="text-white">{sortedMovies.length}</strong> movies for &quot;<strong className="text-white">{search}</strong>&quot;</span>
                </>
              )}
            </div>
            <button
              onClick={() => setSearch('')}
              className="text-kinopurple-secondary hover:text-white font-semibold underline text-xs"
            >
              Clear search
            </button>
          </div>
        )}

        {/* Genre Pill Buttons */}
        <div className="pt-2 border-t border-kinodark-border/60">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            <button
              onClick={() => setSelectedGenre('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                selectedGenre === 'all'
                  ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                  : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
              }`}
            >
              All Genres
            </button>
            {GENRES.map((g) => (
              <button
                key={g.id}
                onClick={() => setSelectedGenre(g.name)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  selectedGenre === g.name
                    ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                    : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Movies Grid */}
      {sortedMovies.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
          {sortedMovies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      ) : isInitialLoading || isSearchingLive ? (
        <div className="flex flex-col items-center justify-center p-16 text-center">
          <Loader2 className="h-8 w-8 text-kinopurple-primary animate-spin mb-3" />
          <p className="text-xs text-kinotext-muted">
            {isSearchingLive ? `Searching TMDB database for "${search}"...` : 'Loading movies from database...'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-kinodark-border bg-kinodark-card p-12 text-center">
          <Film className="h-12 w-12 text-kinotext-muted mb-3" />
          <h3 className="font-heading text-lg font-bold text-white">No movies found</h3>
          <p className="text-xs text-kinotext-muted mt-1 max-w-sm">
            {isSearchActive
              ? `We couldn't find any movie matching "${search}". Try checking the spelling or search another title.`
              : 'Try adjusting your search or filters to find what you\'re looking for.'}
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedGenre('all');
              setSelectedYear('all');
              setMinRating(0);
            }}
            className="mt-4 rounded-xl bg-kinopurple-primary px-4 py-2 text-xs font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Infinite Load More Button (shown when not searching) */}
      {!isSearchActive && (
        <div className="mt-12 text-center">
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="inline-flex items-center gap-2 rounded-2xl border border-kinopurple-primary/40 bg-kinopurple-primary/10 px-8 py-3.5 text-sm font-bold text-kinopurple-secondary hover:bg-kinopurple-primary/20 hover:scale-105 active:scale-95 transition disabled:opacity-50 shadow-lg shadow-kinopurple-primary/10"
          >
            {isLoadingMore ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading more movies...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Load More Movies</span>
              </>
            )}
          </button>
          <p className="text-[11px] text-kinotext-muted mt-2">
            Connected to the global TMDB database — fresh movies added continuously
          </p>
        </div>
      )}
    </div>
  );
}

export default function MoviesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen py-24 text-center text-xs text-kinotext-muted">Loading catalog...</div>}>
      <MoviesCatalogContent />
    </Suspense>
  );
}
