'use client';

import React, { useState, useEffect } from 'react';
import HeroBanner from '@/components/HeroBanner';
import MovieCarousel from '@/components/MovieCarousel';
import AiChatWidget from '@/components/AiChatWidget';
import Link from 'next/link';
import {
  INITIAL_MOVIES,
  getTrendingMovies,
  getPopularMovies,
  getTopRatedMovies,
  getRecentMovies,
  getTVSeries,
  getAnimeList,
  fetchFromTMDB,
  formatTmdbItem,
} from '@/lib/tmdb';
import { UZBEK_MOVIES } from '@/lib/uzbek-movies';
import {
  Flame,
  Star,
  Sparkles,
  TrendingUp,
  Clock,
  Tv,
  Film,
  Compass,
  ArrowRight,
  ShieldCheck,
  Zap,
  Award,
  Swords,
  Rocket,
  Smile,
  ShieldAlert,
  Globe,
} from 'lucide-react';

export default function HomePage() {
  const [trending, setTrending] = useState(getTrendingMovies);
  const [popular, setPopular] = useState(getPopularMovies);
  const [topRated, setTopRated] = useState(getTopRatedMovies);
  const [recent, setRecent] = useState(getRecentMovies);
  const [tvSeries, setTvSeries] = useState(getTVSeries);
  const [anime, setAnime] = useState(getAnimeList);
  const [uzbekMovies, setUzbekMovies] = useState(UZBEK_MOVIES);
  const [actionMovies, setActionMovies] = useState<any[]>([]);
  const [scifiMovies, setScifiMovies] = useState<any[]>([]);
  const [familyMovies, setFamilyMovies] = useState<any[]>([]);
  const [crimeMovies, setCrimeMovies] = useState<any[]>([]);
  const [koreanCinema, setKoreanCinema] = useState<any[]>([]);
  const [heroMovies, setHeroMovies] = useState(() =>
    INITIAL_MOVIES.filter((m) => m.isFeatured || m.isTrending)
  );

  // Fetch live weekly trending movies and latest releases from TMDB
  useEffect(() => {
    async function loadLiveWeeklyMovies() {
      try {
        const [
          trend1, trend2,
          pop1, pop2,
          top1, top2,
          now1, now2,
          tv1, tv2,
          anime1, anime2,
          act1, act2,
          sci1, sci2,
          fam1, fam2,
          crm1, crm2,
          kor1, kor2,
        ] = await Promise.all([
          fetchFromTMDB('/trending/movie/week', { page: '1' }),
          fetchFromTMDB('/trending/movie/week', { page: '2' }),
          fetchFromTMDB('/movie/popular', { page: '1' }),
          fetchFromTMDB('/movie/popular', { page: '2' }),
          fetchFromTMDB('/movie/top_rated', { page: '1' }),
          fetchFromTMDB('/movie/top_rated', { page: '2' }),
          fetchFromTMDB('/movie/now_playing', { page: '1' }),
          fetchFromTMDB('/movie/now_playing', { page: '2' }),
          fetchFromTMDB('/tv/popular', { page: '1' }),
          fetchFromTMDB('/tv/popular', { page: '2' }),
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
          fetchFromTMDB('/discover/movie', {
            with_genres: '28',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '28',
            sort_by: 'popularity.desc',
            page: '2',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '878,14',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '878,14',
            sort_by: 'popularity.desc',
            page: '2',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '10751,35',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '10751,35',
            sort_by: 'popularity.desc',
            page: '2',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '80,9648',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/movie', {
            with_genres: '80,9648',
            sort_by: 'popularity.desc',
            page: '2',
          }),
          fetchFromTMDB('/discover/tv', {
            with_original_language: 'ko',
            sort_by: 'popularity.desc',
            page: '1',
          }),
          fetchFromTMDB('/discover/tv', {
            with_original_language: 'ko',
            sort_by: 'popularity.desc',
            page: '2',
          }),
        ]);

        const combineAndFormat = (pages: any[], type: 'movie' | 'tv' | 'anime' = 'movie', limit = 36) => {
          const list: any[] = [];
          const seen = new Set<string>();
          for (const p of pages) {
            if (p?.results && Array.isArray(p.results)) {
              for (const item of p.results) {
                const sId = String(item.id);
                if (item.poster_path && !seen.has(sId)) {
                  seen.add(sId);
                  list.push(item);
                }
              }
            }
          }
          return list.slice(0, limit).map((x) => formatTmdbItem(x, type));
        };

        const trendingList = combineAndFormat([trend1, trend2], 'movie', 36);
        if (trendingList.length > 0) {
          setTrending(trendingList);
          setHeroMovies(trendingList.slice(0, 10));
        }

        const popularList = combineAndFormat([pop1, pop2], 'movie', 36);
        if (popularList.length > 0) setPopular(popularList);

        const topRatedList = combineAndFormat([top1, top2], 'movie', 36);
        if (topRatedList.length > 0) setTopRated(topRatedList);

        const recentList = combineAndFormat([now1, now2], 'movie', 36);
        if (recentList.length > 0) setRecent(recentList);

        const tvList = combineAndFormat([tv1, tv2], 'tv', 36);
        if (tvList.length > 0) setTvSeries(tvList);

        const animeList = combineAndFormat([anime1, anime2], 'anime', 36);
        if (animeList.length > 0) setAnime(animeList);

        const actionList = combineAndFormat([act1, act2], 'movie', 36);
        if (actionList.length > 0) setActionMovies(actionList);

        const scifiList = combineAndFormat([sci1, sci2], 'movie', 36);
        if (scifiList.length > 0) setScifiMovies(scifiList);

        const famList = combineAndFormat([fam1, fam2], 'movie', 36);
        if (famList.length > 0) setFamilyMovies(famList);

        const crimeList = combineAndFormat([crm1, crm2], 'movie', 36);
        if (crimeList.length > 0) setCrimeMovies(crimeList);

        const korList = combineAndFormat([kor1, kor2], 'tv', 36);
        if (korList.length > 0) setKoreanCinema(korList);
      } catch (err) {
        console.warn('Failed to load weekly live movies:', err);
      }
    }

    loadLiveWeeklyMovies();
  }, []);

  // Personalized recommendations (tailored for Uzbek cinephiles)
  const personalized = INITIAL_MOVIES.slice(0, 6);

  return (
    <div className="min-h-screen pb-16">
      {/* 1. Cinematic Hero Banner */}
      <HeroBanner movies={heroMovies} />

      {/* Highlights / Features Banner Bar */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-kinodark-border bg-kinodark-card/90 p-4 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center gap-3 p-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-kinopurple-primary/20 text-kinopurple-secondary border border-kinopurple-primary/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                AI Movie Assistant
              </h4>
              <p className="text-[11px] text-kinotext-muted">
                Smart recommendations & natural movie discovery
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-2 border-t sm:border-t-0 sm:border-l border-kinodark-border/60">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Star className="h-5 w-5 fill-current" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                TMDB & IMDb Ratings
              </h4>
              <p className="text-[11px] text-kinotext-muted">
                Verified critic scores & real audience ratings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-2 border-t sm:border-t-0 sm:border-l border-kinodark-border/60">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wide">
                Official Streaming
              </h4>
              <p className="text-[11px] text-kinotext-muted">
                Direct player streams & official streaming info
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Trending Movies ("Hozirda trendda") */}
      <MovieCarousel
        title="Trending Movies"
        subtitle="The most popular movies worldwide right now"
        movies={trending}
        viewAllLink="/movies?sort=popularity"
        icon={TrendingUp}
      />

      {/* 2.5. Dedicated Uzbek Cinema & Tarjima Section */}
      <MovieCarousel
        title="🇺🇿 O'zbek Filmlari & Tarjima Kinolar"
        subtitle="Super kelinchak, Shum bola, O'tkan kunlar, Cho'qintirgan ota (1, 2, 3), Forsaj 1 — barchasi 100% o'zbek tilida"
        movies={UZBEK_MOVIES}
        viewAllLink="/uzbek-movies"
        viewAllText="Barchasini ko'rish →"
        icon={Award}
      />

      {/* 3. Popular Movies */}
      <MovieCarousel
        title="Popular Movies"
        subtitle="Fan-favorite blockbusters and timeless cinema"
        movies={popular}
        viewAllLink="/movies?sort=popularity"
        icon={Flame}
      />

      {/* 3.5. Action & Marvel Superheroes */}
      {actionMovies.length > 0 && (
        <MovieCarousel
          title="Action & Superheroes"
          subtitle="Explosive stunts, Marvel & DC epics, and adrenaline blockbusters"
          movies={actionMovies}
          viewAllLink="/movies?genre=Action"
          icon={Swords}
        />
      )}

      {/* 4. Top Rated Movies */}
      <MovieCarousel
        title="Top Rated Movies"
        subtitle="All-time highest rated cinema masterpieces"
        movies={topRated}
        viewAllLink="/movies?sort=rating"
        icon={Star}
      />

      {/* 4.5. Sci-Fi & Fantasy Blockbusters */}
      {scifiMovies.length > 0 && (
        <MovieCarousel
          title="Sci-Fi & Fantasy"
          subtitle="Mind-bending adventures, space exploration, and mythical worlds"
          movies={scifiMovies}
          viewAllLink="/movies?genre=Sci-Fi"
          icon={Rocket}
        />
      )}

      {/* 5. Recently Released Movies */}
      <MovieCarousel
        title="New Releases (2024)"
        subtitle="The latest movie releases and fresh arrivals"
        movies={recent}
        viewAllLink="/movies?year=2024"
        icon={Clock}
      />

      {/* 5.5. Family & Animation Hits */}
      {familyMovies.length > 0 && (
        <MovieCarousel
          title="Family & Comedy Hits"
          subtitle="Heartwarming family stories, laugh-out-loud comedy, and universal favorites"
          movies={familyMovies}
          viewAllLink="/movies?genre=Comedy"
          icon={Smile}
        />
      )}

      {/* 5.8. Crime & Mystery Thrillers */}
      {crimeMovies.length > 0 && (
        <MovieCarousel
          title="Crime & Mystery Thrillers"
          subtitle="Intense investigations, underworld syndicates, and psychological plots"
          movies={crimeMovies}
          viewAllLink="/movies?genre=Crime"
          icon={ShieldAlert}
        />
      )}

      {/* 6. Popular TV Series */}
      <MovieCarousel
        title="Popular TV Series"
        subtitle="Trending TV series and binge-worthy shows"
        movies={tvSeries}
        viewAllLink="/tv"
        icon={Tv}
      />

      {/* 6.5. K-Drama & Asian Cinema */}
      {koreanCinema.length > 0 && (
        <MovieCarousel
          title="K-Drama & Asian Hits"
          subtitle="Acclaimed Korean dramas, emotional thrillers, and award-winning series"
          movies={koreanCinema}
          viewAllLink="/tv"
          icon={Globe}
        />
      )}

      {/* 7. Anime Recommendations */}
      <MovieCarousel
        title="Anime & Animation"
        subtitle="Top-rated anime series and cinematic stories"
        movies={anime}
        viewAllLink="/anime"
        icon={Sparkles}
      />

      {/* 8. Personalized Recommendations */}
      <MovieCarousel
        title="Recommended For You"
        subtitle="Curated picks tailored to your interests"
        movies={personalized}
        viewAllLink="/movies"
        icon={Compass}
      />

      {/* 9. Interactive AI Movie Assistant Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 my-14">
        <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-kinopurple-primary/20 px-3 py-1 text-xs font-bold text-kinopurple-secondary border border-kinopurple-primary/30 mb-2">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Movie Discovery
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-black text-white tracking-tight">
              Kino uz AI Assistant
            </h2>
            <p className="text-sm text-kinotext-muted mt-1 max-w-xl">
              Don't know what to watch? Tell the AI what kind of vibe, genre, or mood you want, and discover great movies instantly.
            </p>
          </div>

          <Link
            href="/ai-assistant"
            className="inline-flex items-center gap-2 rounded-xl border border-kinopurple-primary/50 bg-kinopurple-primary/10 px-4 py-2.5 text-xs font-bold text-kinopurple-secondary hover:bg-kinopurple-primary/20 transition self-start"
          >
            Open Fullscreen <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <AiChatWidget embedded={true} />
      </section>
    </div>
  );
}
