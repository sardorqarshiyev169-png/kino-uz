'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { getMovieById, INITIAL_MOVIES, fetchFromTMDB, formatTmdbItem } from '@/lib/tmdb';
import { KNOWN_UZBEK_VIDEO_KEYS } from '@/lib/uzbek-movies';
import { useStore } from '@/lib/store';
import WhereToWatch from '@/components/WhereToWatch';
import MovieCarousel from '@/components/MovieCarousel';
import { Movie } from '@/lib/types';
import {
  Play,
  Film,
  Star,
  Calendar,
  Clock,
  Heart,
  Bookmark,
  ArrowLeft,
  Users,
  MessageSquare,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Server,
  CheckCircle2,
  Tv,
  Info,
  Maximize,
  Minimize,
} from 'lucide-react';

function MovieDetailsContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const movieId = params.id as string;
  const typeParam = searchParams?.get('type');

  const [movie, setMovie] = useState<Movie | null>(() => getMovieById(movieId) || null);
  const [isPlayingOnline, setIsPlayingOnline] = useState(true);
  const [selectedServer, setSelectedServer] = useState<'server1' | 'server2' | 'server3' | 'server4' | 'server5'>('server1');
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Fullscreen change listener
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const handleFullscreen = () => {
    const iframe = document.getElementById('cinema-player-iframe') as HTMLIFrameElement;
    const box = document.getElementById('cinema-player-box');
    const target = iframe || box;

    if (!document.fullscreenElement) {
      if (target?.requestFullscreen) {
        target.requestFullscreen().catch(() => {
          box?.requestFullscreen().catch(() => {});
        });
      } else if ((target as any)?.webkitRequestFullscreen) {
        (target as any).webkitRequestFullscreen();
      } else if ((target as any)?.mozRequestFullScreen) {
        (target as any).mozRequestFullScreen();
      } else if ((target as any)?.msRequestFullscreen) {
        (target as any).msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      }
    }
  };

  // Auto-scroll to player when opened via ?play=1
  useEffect(() => {
    if (searchParams?.get('play') === '1') {
      setIsPlayingOnline(true);
      const timer = setTimeout(() => {
        document.getElementById('cinema-player')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const {
    openTrailer,
    toggleFavorite,
    isFavorite,
    toggleWatchlist,
    isWatchlist,
    reviews,
    addReview,
    recordView,
  } = useStore();

  const [userRating, setUserRating] = useState(10);
  const [commentText, setCommentText] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  // If movie not in local dataset, fetch live from TMDB API
  useEffect(() => {
    let current = getMovieById(movieId);
    if (current && (!typeParam || current.media_type === typeParam)) {
      setMovie(current);
      recordView(current);
      return;
    }

    async function loadTmdbMovie() {
      try {
        let data: any = null;
        let isTv = typeParam === 'tv' || typeParam === 'anime';

        if (isTv) {
          // If explicitly requested as TV series or anime, query /tv endpoint!
          data = await fetchFromTMDB(`/tv/${movieId}`);
          if (!data || !data.id) {
            data = await fetchFromTMDB(`/movie/${movieId}`);
            isTv = false;
          }
        } else if (typeParam === 'movie') {
          // If explicitly requested as movie, query /movie endpoint!
          data = await fetchFromTMDB(`/movie/${movieId}`);
          isTv = false;
          if (!data || !data.id) {
            data = await fetchFromTMDB(`/tv/${movieId}`);
            if (data && data.id) isTv = true;
          }
        } else {
          // No type specified: query both /movie and /tv concurrently to avoid ID collisions
          const [movieRes, tvRes] = await Promise.all([
            fetchFromTMDB(`/movie/${movieId}`),
            fetchFromTMDB(`/tv/${movieId}`),
          ]);
          if (movieRes?.id && tvRes?.id) {
            // Both exist! If TV series has much higher popularity/votes, prefer TV
            if ((tvRes.vote_count || 0) > (movieRes.vote_count || 0) * 1.5) {
              data = tvRes;
              isTv = true;
            } else {
              data = movieRes;
              isTv = false;
            }
          } else if (tvRes?.id && !movieRes?.id) {
            data = tvRes;
            isTv = true;
          } else if (movieRes?.id) {
            data = movieRes;
            isTv = false;
          }
        }

        if (data && data.id) {
          const formatted = formatTmdbItem(data, isTv ? 'tv' : 'movie');
          if (
            data.original_language === 'uz' ||
            (Array.isArray(data.origin_country) && data.origin_country.includes('UZ'))
          ) {
            formatted.isUzbek = true;
          }
          if (isTv && data.seasons) {
            formatted.seasons = data.seasons;
          }
          setMovie(formatted);
          recordView(formatted);
        } else {
          setMovie(INITIAL_MOVIES[0]);
        }
      } catch (err) {
        setMovie(INITIAL_MOVIES[0]);
      }
    }
    loadTmdbMovie();
  }, [movieId, typeParam]);

  if (!movie) {
    return (
      <div className="min-h-screen py-24 text-center text-xs text-kinotext-muted">
        Film ma'lumotlari yuklanmoqda...
      </div>
    );
  }

  const isFav = isFavorite(movie.id);
  const isSaved = isWatchlist(movie.id);

  // Similar movies
  const similarMovies = INITIAL_MOVIES.filter(
    (m) => String(m.id) !== String(movie.id)
  );

  const movieReviews = reviews.filter((r) => String(r.movie_id) === String(movie.id));

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addReview(movie.id, userRating, commentText);
    setCommentText('');
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 3000);
  };

  const isTvShow = movie.media_type === 'tv' || movie.media_type === 'anime';

  const isNationalUzbek = Boolean(movie.isUzbek && !movie.isTarjima);
  const nationalKey = isNationalUzbek ? (movie.trailer_key || KNOWN_UZBEK_VIDEO_KEYS[String(movie.id)]) : undefined;

  // Real full movie stream URLs: National Uzbek cinema uses verified Full HD feeds; Foreign & Tarjima movies use multiple top-tier cinema servers
  const getVideoSrc = () => {
    // 1. Direct Uzbek embed URL (e.g. Mover.uz with 100% full Uzbek dubbing)
    if (movie.embed_url) {
      return movie.embed_url;
    }

    // 2. National Uzbek movies (Super Kelinchak, Shum bola, O'tkan kunlar, etc.)
    if (nationalKey) {
      return `https://www.youtube-nocookie.com/embed/${nationalKey}?autoplay=1&rel=0`;
    }

    // 3. Foreign Global Movies (The Maze Runner, Dune, Interstellar, Avatar, Marvel, etc.)
    if (selectedServer === 'server1') {
      // Server 1: VidPrime Player (Ultra Fast 1-Click Full HD, Highest Availability)
      return isTvShow
        ? `https://vidsrc.pm/embed/tv/${movie.id}/${selectedSeason}/${selectedEpisode}`
        : `https://vidsrc.pm/embed/movie/${movie.id}`;
    }
    if (selectedServer === 'server2') {
      // Server 2: MultiEmbed Cinema (Multiple internal server streams & subtitles)
      return isTvShow
        ? `https://multiembed.mov/?video_id=${movie.id}&tmdb=1&s=${selectedSeason}&e=${selectedEpisode}`
        : `https://multiembed.mov/?video_id=${movie.id}&tmdb=1`;
    }
    if (selectedServer === 'server3') {
      // Server 3: AutoEmbed Cinema
      return isTvShow
        ? `https://autoembed.co/tv/tmdb/${movie.id}-${selectedSeason}-${selectedEpisode}`
        : `https://autoembed.co/movie/tmdb/${movie.id}`;
    }
    if (selectedServer === 'server4') {
      // Server 4: 2Embed Player
      return isTvShow
        ? `https://www.2embed.cc/embedtv/${movie.id}&s=${selectedSeason}&e=${selectedEpisode}`
        : `https://www.2embed.cc/embed/${movie.id}`;
    }
    if (selectedServer === 'server5') {
      // Server 5: VidSrc Cinema
      return isTvShow
        ? `https://vidsrc.me/embed/tv?tmdb=${movie.id}&season=${selectedSeason}&episode=${selectedEpisode}`
        : `https://vidsrc.me/embed/movie?tmdb=${movie.id}`;
    }
    return isTvShow
      ? `https://vidsrc.pm/embed/tv/${movie.id}/${selectedSeason}/${selectedEpisode}`
      : `https://vidsrc.pm/embed/movie/${movie.id}`;
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Top Backdrop Banner with Atmosphere */}
      <div className="relative w-full h-[420px] md:h-[520px] lg:h-[600px] overflow-hidden select-none">
        <img
          src={movie.backdrop_path}
          alt={movie.title}
          className="h-full w-full object-cover object-center filter brightness-[0.7] scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0912] via-[#0B0912]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0912] via-[#0B0912]/80 to-transparent w-full md:w-2/3" />

        {/* Back button */}
        <div className="absolute top-6 left-4 sm:left-8 z-20">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 rounded-xl border border-kinodark-border bg-kinodark-card/80 px-3.5 py-2 text-xs font-semibold text-kinotext-main hover:bg-kinodark-surface backdrop-blur-md transition"
          >
            <ArrowLeft className="h-4 w-4" />
            {movie.isUzbek ? 'Orqaga' : 'Back'}
          </button>
        </div>
      </div>

      {/* Main Details Body */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-40 md:-mt-52 relative z-20">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
          {/* Left: Poster & Action Buttons */}
          <div className="w-full md:w-72 lg:w-80 flex-shrink-0">
            <div className="overflow-hidden rounded-2xl border-2 border-kinodark-border bg-kinodark-card shadow-2xl shadow-kinopurple-primary/20">
              <img
                src={movie.poster_path}
                alt={movie.title}
                className="w-full aspect-[2/3] object-cover"
              />
            </div>

            {/* Actions */}
            <div className="mt-4 space-y-2.5">
              {/* Online Cinema Full Movie Player Trigger */}
              <button
                onClick={() => {
                  setIsPlayingOnline(true);
                  setSelectedServer('server1');
                  const el = document.getElementById('cinema-player');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                }}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-kinopurple-primary to-[#7C3AED] py-3.5 text-sm font-bold text-white shadow-lg shadow-kinopurple-primary/30 hover:brightness-110 transition cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                {movie.isUzbek
                  ? `Kinoni Ko'rish (${movie.embed_url ? "O'zbek tilida" : "To'liq Film HD"})`
                  : 'Watch Movie (Full HD)'}
              </button>

              {/* Fullscreen Trigger Button */}
              <button
                onClick={() => {
                  setIsPlayingOnline(true);
                  handleFullscreen();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-kinopurple-primary/50 bg-kinopurple-primary/10 py-2.5 text-xs font-bold text-kinopurple-secondary hover:bg-kinopurple-primary hover:text-white transition cursor-pointer"
              >
                <Maximize className="h-4 w-4" />
                {movie.isUzbek ? "To'liq ekranda tomosha qilish" : "Watch in Fullscreen"}
              </button>

              {movie.external_watch_url && (
                <a
                  href={movie.external_watch_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 py-2.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition"
                >
                  <ExternalLink className="h-4 w-4 text-sky-400" />
                  Mover.uz'da ochish (O'zbek tilida)
                </a>
              )}

              {movie.trailer_key && (
                <button
                  onClick={() => openTrailer(movie.trailer_key!)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-kinodark-border bg-kinodark-surface/80 py-2.5 text-xs font-semibold text-kinotext-main hover:bg-kinodark-surface transition"
                >
                  <Film className="h-4 w-4 text-kinopurple-secondary" />
                  {movie.isUzbek ? "Treylerni ko'rish (YouTube)" : 'Watch Trailer'}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => toggleFavorite(movie.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                    isFav
                      ? 'border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/30'
                      : 'border-kinodark-border bg-kinodark-card text-kinotext-muted hover:text-rose-400'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  {movie.isUzbek
                    ? (isFav ? 'Sevimlilarda' : 'Sevimlilar')
                    : (isFav ? 'Favorited' : 'Favorites')}
                </button>

                <button
                  onClick={() => toggleWatchlist(movie.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                    isSaved
                      ? 'border-kinopurple-primary bg-kinopurple-primary text-white shadow-glow-purple'
                      : 'border-kinodark-border bg-kinodark-card text-kinotext-muted hover:text-white'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                  {movie.isUzbek
                    ? (isSaved ? "Ro'yxatda" : "Keyin ko'rish")
                    : (isSaved ? 'In Watchlist' : 'Watchlist')}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Detailed Information */}
          <div className="flex-1 space-y-6">
            <div>
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-3 text-xs mb-3">
                <span className="flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 font-bold text-amber-400 border border-amber-500/30">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {movie.vote_average.toFixed(1)} / 10 ({movie.vote_count?.toLocaleString()} {movie.isUzbek ? 'baho' : 'votes'})
                </span>

                <span className="flex items-center gap-1 rounded-full bg-kinodark-card px-3 py-1 text-kinotext-main border border-kinodark-border">
                  <Calendar className="h-3.5 w-3.5 text-kinopurple-secondary" />
                  {movie.release_date}
                </span>

                {movie.runtime && (
                  <span className="flex items-center gap-1 rounded-full bg-kinodark-card px-3 py-1 text-kinotext-main border border-kinodark-border">
                    <Clock className="h-3.5 w-3.5 text-kinopurple-secondary" />
                    {movie.runtime} {movie.isUzbek ? 'daqiqa' : 'min'}
                  </span>
                )}

                <span className="rounded-full bg-kinopurple-primary/20 px-3 py-1 text-[11px] font-bold text-kinopurple-secondary border border-kinopurple-primary/40 uppercase tracking-wider">
                  {movie.media_type === 'tv'
                    ? (movie.isUzbek ? 'Serial' : 'TV Series')
                    : movie.media_type === 'anime'
                    ? 'Anime'
                    : (movie.isUzbek ? 'Film' : 'Movie')}
                </span>
              </div>

              {/* Title & Original Title */}
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                {movie.title}
              </h1>
              {movie.original_title && movie.original_title !== movie.title && (
                <p className="text-sm text-kinotext-muted italic mt-1">
                  {movie.isUzbek ? 'Asl nomi:' : 'Original title:'} {movie.original_title}
                </p>
              )}

              {/* Tagline */}
              {movie.tagline && (
                <p className="text-sm font-medium text-kinopurple-secondary mt-2">
                  "{movie.tagline}"
                </p>
              )}
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-2">
              {movie.genres.map((g, idx) => {
                const name = typeof g === 'string' ? g : g.name;
                return (
                  <span
                    key={idx}
                    className="rounded-xl border border-kinodark-border bg-kinodark-surface px-3 py-1 text-xs font-semibold text-kinotext-muted"
                  >
                    {name}
                  </span>
                );
              })}
            </div>

            {/* Full Movie Online Cinema Player */}
            {isPlayingOnline && (
              <div id="cinema-player" className="rounded-3xl border border-kinopurple-primary bg-kinodark-card overflow-hidden shadow-2xl shadow-kinopurple-primary/40 p-3 sm:p-5 animate-fadeIn scroll-mt-24">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-kinodark-border pb-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-kinopurple-primary text-white shadow-glow-purple">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {movie.title} — {movie.isUzbek ? "To'liq film" : "Full Movie"}
                      </h4>
                      <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {
                          movie.embed_url
                            ? "O'zbek tilida to'liq film (Mover HD)"
                            : nationalKey
                              ? "O'zbek tilida to'liq film (Uzbekkino Rasmiy HD)"
                              : (movie.isUzbek ? "To'liq film pleyeri (Server 1 Full HD)" : "Full Movie Player (Server 1 Full HD)")
                        }
                      </p>
                    </div>
                  </div>

                  {/* Server & Season Buttons */}
                  <div className="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
                    {isTvShow && (
                      <div className="flex items-center gap-1.5 bg-kinodark-surface p-1 rounded-xl border border-kinodark-border mr-1">
                        <select
                          value={selectedSeason}
                          onChange={(e) => setSelectedSeason(Number(e.target.value))}
                          className="bg-kinodark-card text-white text-xs font-semibold rounded-lg px-2 py-1 border border-kinodark-border focus:outline-none focus:border-kinopurple-primary"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                            <option key={s} value={s}>
                              {movie.isUzbek ? `${s}-Mavsum` : `Season ${s}`}
                            </option>
                          ))}
                        </select>
                        <select
                          value={selectedEpisode}
                          onChange={(e) => setSelectedEpisode(Number(e.target.value))}
                          className="bg-kinodark-card text-white text-xs font-semibold rounded-lg px-2 py-1 border border-kinodark-border focus:outline-none focus:border-kinopurple-primary"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((ep) => (
                            <option key={ep} value={ep}>
                              {movie.isUzbek ? `${ep}-Qism` : `Episode ${ep}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    {movie.embed_url ? (
                      <button
                        onClick={() => setSelectedServer('server1')}
                        className="rounded-xl px-3.5 py-1.5 text-xs font-bold transition bg-kinopurple-primary text-white shadow-glow-purple"
                      >
                        🇺🇿 O'zbek tilida (Mover HD)
                      </button>
                    ) : nationalKey ? (
                      <button
                        onClick={() => setSelectedServer('server1')}
                        className="rounded-xl px-3.5 py-1.5 text-xs font-bold transition bg-kinopurple-primary text-white shadow-glow-purple"
                      >
                        🇺🇿 O'zbek tilida (YouTube HD)
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => setSelectedServer('server1')}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            selectedServer === 'server1'
                              ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                              : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
                          }`}
                        >
                          Server 1 (Asosiy HD)
                        </button>
                        <button
                          onClick={() => setSelectedServer('server2')}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            selectedServer === 'server2'
                              ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                              : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
                          }`}
                        >
                          Server 2 (Zaxira HD)
                        </button>
                        <button
                          onClick={() => setSelectedServer('server3')}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            selectedServer === 'server3'
                              ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                              : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
                          }`}
                        >
                          Server 3 (Auto HD)
                        </button>
                        <button
                          onClick={() => setSelectedServer('server4')}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            selectedServer === 'server4'
                              ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                              : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
                          }`}
                        >
                          Server 4 (2Embed)
                        </button>
                        <button
                          onClick={() => setSelectedServer('server5')}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            selectedServer === 'server5'
                              ? 'bg-kinopurple-primary text-white shadow-glow-purple'
                              : 'bg-kinodark-surface text-kinotext-muted hover:text-white'
                          }`}
                        >
                          Server 5 (VIP)
                        </button>
                      </>
                    )}

                    {/* Fullscreen Toolbar Button */}
                    <button
                      onClick={handleFullscreen}
                      className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-kinopurple-primary to-[#7C3AED] px-3.5 py-1.5 text-xs font-bold text-white shadow-lg shadow-kinopurple-primary/30 hover:brightness-110 transition cursor-pointer"
                      title={movie.isUzbek ? "To'liq ekran rejimi" : "Toggle Fullscreen"}
                    >
                      {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
                      <span>{isFullscreen ? (movie.isUzbek ? "Kichraytirish" : "Exit Fullscreen") : (movie.isUzbek ? "To'liq ekran" : "Fullscreen")}</span>
                    </button>

                    <button
                      onClick={() => setIsPlayingOnline(false)}
                      className="rounded-xl bg-kinodark-surface border border-kinodark-border px-2.5 py-1.5 text-xs font-semibold text-kinotext-muted hover:text-white ml-1 cursor-pointer"
                    >
                      {movie.isUzbek ? '✕ Yopish' : '✕ Close'}
                    </button>
                  </div>
                </div>

                {/* Real Movie Video Frame */}
                <div 
                  id="cinema-player-box"
                  className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black shadow-inner border border-kinodark-border group/player"
                >
                  <iframe
                    id="cinema-player-iframe"
                    key={`${selectedServer}-${selectedSeason}-${selectedEpisode}`}
                    src={getVideoSrc()}
                    title={movie.title}
                    className="absolute inset-0 h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen *; display-capture"
                    allowFullScreen={true}
                  />

                  {/* Floating Quick Fullscreen Overlay Button on Video */}
                  <button
                    onClick={handleFullscreen}
                    className="absolute top-3 right-3 z-30 flex items-center gap-1.5 rounded-xl bg-black/80 hover:bg-kinopurple-primary text-white px-3 py-1.5 text-xs font-bold backdrop-blur-md border border-white/20 shadow-xl transition cursor-pointer"
                    title={movie.isUzbek ? "To'liq ekranda tomosha qilish" : "Watch in Fullscreen"}
                  >
                    {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
                    <span>{isFullscreen ? (movie.isUzbek ? "Kichraytirish" : "Exit") : (movie.isUzbek ? "To'liq ekran" : "Fullscreen")}</span>
                  </button>
                </div>

                {/* Server Notice & Official Trailer Button */}
                <div className="mt-3 rounded-xl bg-kinodark-surface/80 border border-kinodark-border/80 p-3 text-xs text-kinotext-muted flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                    <span>
                      {movie.isUzbek
                        ? "1-Server avtomatik ravishda eng tezkor va yuqori sifatda (Full HD) ochiladi. Boshqa zaxira yoki subtitrli oqimlar kerak bo'lsa, 2, 3 yoki 4-Serverni tanlashingiz mumkin."
                        : "Server 1 streams immediately in Ultra Full HD. For alternative mirrors or subtitles, choose Server 2, 3, or 4 above."}
                    </span>
                  </div>

                  {movie.trailer_key && (
                    <button
                      onClick={() => openTrailer(movie.trailer_key!)}
                      className="flex items-center gap-1.5 rounded-lg bg-kinopurple-primary/20 px-3 py-1.5 text-xs font-semibold text-kinopurple-secondary hover:bg-kinopurple-primary/30 transition flex-shrink-0"
                    >
                      <Film className="h-3.5 w-3.5" />
                      {movie.isUzbek ? "Rasmiy Treyler (YouTube HD)" : "Watch Official Trailer"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Overview / Storyline */}
            <div className="rounded-2xl border border-kinodark-border bg-kinodark-card p-6 space-y-3">
              <h3 className="font-heading text-base font-bold text-white">
                {movie.isUzbek ? 'Syujet (Mazmuni)' : 'Storyline (Overview)'}
              </h3>
              <p className="text-sm text-kinotext-main leading-relaxed">
                {movie.isUzbek ? (movie.uz_overview || movie.overview) : (movie.overview || movie.uz_overview)}
              </p>
            </div>

            {/* Cast & Crew Section */}
            {movie.cast && movie.cast.length > 0 && (
              <div className="rounded-2xl border border-kinodark-border bg-kinodark-card p-6">
                <h3 className="font-heading text-base font-bold text-white flex items-center gap-2 mb-4">
                  <Users className="h-4 w-4 text-kinopurple-primary" />
                  {movie.isUzbek ? 'Bosh rollarda (Aktyorlar)' : 'Cast & Crew'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {movie.cast.map((actor) => (
                    <div
                      key={actor.id}
                      className="flex items-center gap-3 rounded-xl border border-kinodark-border/60 bg-kinodark-surface/60 p-2.5"
                    >
                      <img
                        src={actor.profile_path || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=128&q=80'}
                        alt={actor.name}
                        className="h-12 w-12 rounded-full object-cover flex-shrink-0 ring-1 ring-kinopurple-primary/40"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{actor.name}</div>
                        <div className="text-[11px] text-kinotext-muted truncate">
                          {actor.character}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Where to Watch Section */}
            <WhereToWatch providers={movie.where_to_watch} movieTitle={movie.title} />

            {/* Reviews Section */}
            <div className="rounded-2xl border border-kinodark-border bg-kinodark-card p-6">
              <div className="flex items-center justify-between border-b border-kinodark-border/60 pb-4 mb-6">
                <h3 className="font-heading text-lg font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-kinopurple-primary" />
                  {movie.isUzbek
                    ? `Tomoshabinlar fikrlari (${movieReviews.length})`
                    : `Audience Reviews (${movieReviews.length})`}
                </h3>
              </div>

              {/* Review Input Form */}
              <form onSubmit={handleReviewSubmit} className="mb-8 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-kinotext-muted">
                    {movie.isUzbek ? 'Baholang:' : 'Rate:'}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setUserRating(star)}
                        className={`text-sm transition ${
                          star <= userRating ? 'text-amber-400' : 'text-kinodark-border'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-bold text-amber-400">
                      {userRating} / 10
                    </span>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={
                      movie.isUzbek
                        ? "Film haqidagi fikringizni yozing..."
                        : "Write your review..."
                    }
                    className="w-full rounded-xl border border-kinodark-border bg-kinodark-surface p-3 text-sm text-kinotext-main placeholder-kinotext-muted/60 focus:border-kinopurple-primary focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  {reviewSubmitted && (
                    <span className="text-xs font-semibold text-emerald-400">
                      {movie.isUzbek
                        ? "Rahmat! Fikringiz qabul qilindi."
                        : "Thank you! Your review has been submitted."}
                    </span>
                  )}
                  <button
                    type="submit"
                    className="ml-auto rounded-xl bg-kinopurple-primary px-5 py-2 text-xs font-bold text-white shadow-md shadow-kinopurple-primary/30 hover:brightness-110 transition"
                  >
                    {movie.isUzbek ? "Fikr qoldirish" : "Submit Review"}
                  </button>
                </div>
              </form>

              {/* Review List */}
              <div className="space-y-4">
                {movieReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-kinodark-border/50 bg-kinodark-surface/40 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={rev.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=128&q=80'}
                          alt={rev.username}
                          className="h-8 w-8 rounded-full object-cover ring-1 ring-kinodark-border"
                        />
                        <div>
                          <div className="text-xs font-bold text-white">{rev.username}</div>
                          <div className="text-[10px] text-kinotext-muted">
                            {new Date(rev.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-400">
                        <Star className="h-3 w-3 fill-current" />
                        {rev.rating} / 10
                      </span>
                    </div>
                    <p className="text-xs text-kinotext-main leading-relaxed pl-10">
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Similar Movies Carousel */}
      <div className="mt-16">
        <MovieCarousel
          title={movie.isUzbek ? "O'xshash filmlar" : "Similar Movies"}
          subtitle={
            movie.isUzbek
              ? "Ushbu kartina muxlislari uchun maxsus tavsiyalar"
              : "More titles you might enjoy"
          }
          movies={similarMovies}
        />
      </div>
    </div>
  );
}

export default function MovieDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen py-24 text-center text-xs text-kinotext-muted flex items-center justify-center">
          Film ma'lumotlari yuklanmoqda...
        </div>
      }
    >
      <MovieDetailsContent />
    </Suspense>
  );
}
