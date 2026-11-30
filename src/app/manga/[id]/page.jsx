'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
} from 'lucide-react';
import {
  getProxiedCoverUrl,
  getDisplayTitle,
  getDisplayDescription,
  extractRelationships,
  pickDefaultLanguage,
} from '@/lib/mangadex-api';
import ChapterList from '@/components/ChapterList';
import {
  isBookmarked,
  toggleBookmark,
  getReadingHistory,
  getPreferences,
  updatePreference,
} from '@/lib/storage';

export default function MangaDetailPage({ params }) {
  const unwrappedParams = use(params);
  const mangaId = unwrappedParams.id;

  const [manga, setManga] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Chapter language: English by default, or the reader's last pick if this series has it.
  const [language, setLanguage] = useState(null);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chaptersError, setChaptersError] = useState(null);

  const [bookmarked, setBookmarked] = useState(false);
  const [history, setHistory] = useState([]);
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    setBookmarked(isBookmarked(mangaId));
    setHistory(getReadingHistory());

    const onStorage = () => {
      setBookmarked(isBookmarked(mangaId));
      setHistory(getReadingHistory());
    };
    window.addEventListener('mangaverse_storage_change', onStorage);
    return () => window.removeEventListener('mangaverse_storage_change', onStorage);
  }, [mangaId]);

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      setLoading(true);
      setError(null);
      setLanguage(null);
      setChapters([]);
      try {
        const mangaRes = await fetch(`/api/manga/${mangaId}`);

        if (!mangaRes.ok) {
          throw new Error(
            mangaRes.status === 451
              ? 'This title is not available due to a takedown request.'
              : 'Failed to load manga details'
          );
        }

        const mangaJson = await mangaRes.json();

        if (mounted) {
          const data = mangaJson.data;
          setManga(data);
          const available = data?.attributes?.availableTranslatedLanguages || [];
          setLanguage(pickDefaultLanguage(available, getPreferences().chapterLanguage));
        }
      } catch (err) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      mounted = false;
    };
  }, [mangaId]);

  // Load every chapter in the selected language, page by page (MangaDex caps a page at 500
  // and offset + limit at 10,000).
  useEffect(() => {
    if (!language) return;
    let mounted = true;

    async function loadChapters() {
      setChaptersLoading(true);
      setChaptersError(null);
      const PAGE = 500;
      const MAX_WINDOW = 10000;
      const collected = [];
      try {
        let offset = 0;
        let total = Infinity;
        while (offset < total && offset + PAGE <= MAX_WINDOW) {
          const params = new URLSearchParams({
            limit: String(PAGE),
            offset: String(offset),
            'order[chapter]': 'desc',
            'translatedLanguage[]': language,
          });
          const res = await fetch(`/api/manga/${mangaId}/feed?${params.toString()}`);
          if (!res.ok) throw new Error('Chapters failed to load.');
          const json = await res.json();
          collected.push(...(json.data || []));
          total = typeof json.total === 'number' ? json.total : collected.length;
          if (!json.data || json.data.length === 0) break;
          offset += PAGE;
        }
        if (mounted) setChapters(collected);
      } catch (err) {
        if (mounted) {
          setChapters(collected);
          setChaptersError(err.message);
        }
      } finally {
        if (mounted) setChaptersLoading(false);
      }
    }

    loadChapters();
    return () => {
      mounted = false;
    };
  }, [mangaId, language]);

  const handleLanguageChange = (next) => {
    setLanguage(next);
    updatePreference('chapterLanguage', next);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10" aria-busy="true">
        <div className="flex flex-col md:flex-row gap-8 md:gap-12">
          <div className="panel tone w-48 sm:w-60 md:w-72 aspect-[2/3] shrink-0 border-subtle mx-auto md:mx-0" />
          <div className="flex-1 space-y-4 pt-2">
            <div className="h-4 bg-skeleton-bg w-32" />
            <div className="h-12 bg-skeleton-bg w-2/3" />
            <div className="h-4 bg-skeleton-bg w-1/3" />
            <div className="h-24 bg-skeleton-bg w-full max-w-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !manga) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 space-y-4">
        <h1 className="font-display text-3xl text-text-main">This title isn’t available</h1>
        <p className="text-base text-text-muted">{error || 'MangaDex has no title with this ID.'}</p>
        <Link
          href="/browse"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm border-2 border-ink text-text-main text-sm font-bold hover:bg-ink hover:text-on-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to browse
        </Link>
      </div>
    );
  }

  const title = getDisplayTitle(manga);
  const description = getDisplayDescription(manga);
  const rels = extractRelationships(manga);
  const coverFileName = rels.coverFileName;
  const coverUrl = coverFileName ? getProxiedCoverUrl(mangaId, coverFileName, '512') : '';

  const status = manga.attributes?.status;
  const year = manga.attributes?.year;
  const demographic = manga.attributes?.publicationDemographic;
  const contentRating = manga.attributes?.contentRating;
  const tags = (manga.attributes?.tags || []).map((t) => t.attributes?.name?.en).filter(Boolean);

  const lastReadChapter = history.find((h) => h.mangaId === mangaId);

  const sortedAscChapters = [...chapters]
    .filter((c) => !c.attributes?.externalUrl)
    .sort((a, b) => {
      const numA = parseFloat(a.attributes?.chapter) || 0;
      const numB = parseFloat(b.attributes?.chapter) || 0;
      return numA - numB;
    });
  const firstChapter = sortedAscChapters[0];

  const handleBookmarkToggle = () => {
    const nextState = toggleBookmark({
      id: mangaId,
      title,
      coverFileName,
    });
    setBookmarked(nextState);
  };

  const PRIMARY =
    'inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-accent-brand hover:bg-accent-hover text-on-accent font-bold text-sm transition-colors';
  const people = Array.from(new Set([...rels.authors, ...rels.artists]));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-14">
      {/* Series Hero Header */}
      <section className="flex flex-col md:flex-row gap-8 md:gap-12 items-start">
        {/* Cover as panel */}
        <div className="panel w-48 sm:w-60 md:w-72 aspect-[2/3] overflow-hidden shrink-0 mx-auto md:mx-0">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={`Cover artwork for ${title}`}
              width={256}
              height={384}
              className="w-full h-full object-cover"
              loading="eager"
            />
          ) : (
            <div className="tone w-full h-full" />
          )}
        </div>

        {/* Series Info */}
        <div className="flex-1 min-w-0 space-y-6">
          <div className="space-y-3">
            {(status || demographic || (contentRating && contentRating !== 'safe')) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {status && (
                  <span className="font-bold px-2 py-1 bg-ink text-on-ink capitalize">{status}</span>
                )}
                {demographic && (
                  <span className="font-medium px-2 py-1 border border-strong text-text-main capitalize">
                    {demographic}
                  </span>
                )}
                {contentRating && contentRating !== 'safe' && (
                  <span className="font-bold px-2 py-1 border border-accent-brand text-accent-brand capitalize">
                    {contentRating}
                  </span>
                )}
              </div>
            )}

            <h1 className="font-display text-3xl sm:text-5xl leading-[1.08] text-text-main text-balance break-words">
              {title}
            </h1>

            {(people.length > 0 || year) && (
              <p className="text-sm text-text-muted">
                {people.length > 0 && <span className="text-text-main font-medium">{people.join(', ')}</span>}
                {people.length > 0 && year ? ', ' : ''}
                {year ? <span>{year}</span> : null}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {lastReadChapter ? (
              <Link href={`/read/${lastReadChapter.chapterId}`} className={PRIMARY}>
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                Continue chapter {lastReadChapter.chapterNumber || '—'}
              </Link>
            ) : firstChapter ? (
              <Link href={`/read/${firstChapter.id}`} className={PRIMARY}>
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                Start with chapter {firstChapter.attributes?.chapter || '1'}
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handleBookmarkToggle}
              aria-pressed={bookmarked}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-sm border-2 text-sm font-bold transition-colors ${
                bookmarked
                  ? 'bg-ink text-on-ink border-ink'
                  : 'border-ink text-text-main hover:bg-surface-hover'
              }`}
            >
              {bookmarked ? (
                <>
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                  Bookmarked
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                  Bookmark
                </>
              )}
            </button>
          </div>

          {/* Synopsis */}
          {description && (
            <div className="space-y-2 max-w-[68ch]">
              <h2 className="text-sm font-bold text-text-main">Synopsis</h2>
              <p
                className={`${showFullDesc ? '' : 'line-clamp-4'} text-base leading-relaxed text-text-main text-pretty whitespace-pre-line`}
              >
                {description}
              </p>
              {description.length > 240 && (
                <button
                  type="button"
                  onClick={() => setShowFullDesc(!showFullDesc)}
                  aria-expanded={showFullDesc}
                  className="text-sm font-bold text-accent-brand hover:text-accent-hover flex items-center gap-1 rounded-sm"
                >
                  {showFullDesc ? (
                    <>
                      Show less <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Read full synopsis <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Genres and themes">
              {tags.map((tag) => (
                <li key={tag} className="text-xs px-2 py-1 border border-subtle bg-surface text-text-muted">
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Chapter List Feed Section */}
      <section className="space-y-6 pt-8 border-t-2 border-ink" aria-labelledby="chapters-heading">
        <h2 id="chapters-heading" className="font-display text-2xl sm:text-3xl text-text-main">
          Chapters
        </h2>

        <ChapterList
          chapters={chapters}
          mangaId={mangaId}
          readingHistory={history}
          languages={manga.attributes?.availableTranslatedLanguages || []}
          language={language}
          onLanguageChange={handleLanguageChange}
          loading={chaptersLoading}
          error={chaptersError}
        />
      </section>
    </div>
  );
}
