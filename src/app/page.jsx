'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import MangaGrid from '@/components/MangaGrid';
import { getReadingHistory } from '@/lib/storage';
import {
  getProxiedCoverUrl,
  getDisplayTitle,
  getDisplayDescription,
  extractRelationships,
} from '@/lib/mangadex-api';

const TABS = [
  { id: 'popular', label: 'Popular', short: 'Popular' },
  { id: 'latest', label: 'Latest updates', short: 'Updated' },
  { id: 'new', label: 'Recently added', short: 'New' },
];

const BUTTON_PRIMARY =
  'inline-flex items-center justify-center px-5 py-2.5 rounded-sm bg-accent-brand hover:bg-accent-hover text-on-accent font-bold text-sm transition-colors';
const BUTTON_SECONDARY =
  'inline-flex items-center justify-center px-5 py-2.5 rounded-sm border-2 border-ink text-text-main font-bold text-sm hover:bg-ink hover:text-on-ink transition-colors';

/* The home spread: cover on the left page, title on the right, screentone behind. */
function FeaturedSpread({ manga, loading }) {
  if (loading) {
    return (
      <section className="relative border-2 border-ink bg-surface overflow-hidden" aria-busy="true">
        <div className="tone tone-fade absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative grid grid-cols-[7rem_1fr] sm:grid-cols-[11rem_1fr] md:grid-cols-[15rem_1fr] gap-5 md:gap-10 p-5 md:p-10">
          <div className="panel tone aspect-[2/3] border-subtle" />
          <div className="flex flex-col justify-end gap-3 md:border-l-2 md:border-ink md:pl-10">
            <div className="h-4 w-40 bg-skeleton-bg" />
            <div className="h-10 md:h-14 w-4/5 bg-skeleton-bg" />
            <div className="h-4 w-1/3 bg-skeleton-bg" />
          </div>
        </div>
      </section>
    );
  }

  if (!manga) {
    return (
      <section className="relative border-2 border-ink bg-surface overflow-hidden">
        <div className="tone tone-fade absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative p-6 md:p-10 max-w-2xl space-y-5">
          <h2 className="font-display text-3xl md:text-5xl leading-[1.08] text-text-main text-balance">
            Manga, manhwa and manhua, without ads.
          </h2>
          <p className="text-base text-text-muted max-w-[55ch]">
            The featured title couldn’t load. You can still search and browse the full MangaDex catalog.
          </p>
          <Link href="/browse" className={BUTTON_PRIMARY}>
            Browse all titles
          </Link>
        </div>
      </section>
    );
  }

  const title = getDisplayTitle(manga);
  // MangaDex descriptions often end with a markdown "---" block of links; the teaser shows only the story.
  const synopsis = getDisplayDescription(manga).split(/\n\s*---/)[0].trim();
  const rels = extractRelationships(manga);
  const coverUrl = rels.coverFileName ? getProxiedCoverUrl(manga.id, rels.coverFileName, '512') : '';
  const people = Array.from(new Set([...(rels.authors || []), ...(rels.artists || [])]));

  return (
    <section
      className="relative border-2 border-ink bg-surface overflow-hidden"
      aria-labelledby="featured-title"
    >
      <div className="tone tone-fade absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="relative grid grid-cols-[7rem_1fr] sm:grid-cols-[11rem_1fr] md:grid-cols-[15rem_1fr] gap-5 md:gap-10 p-5 md:p-10">
        {/* Left page: the cover */}
        <Link
          href={`/manga/${manga.id}`}
          className="panel block aspect-[2/3] overflow-hidden self-start"
          tabIndex={-1}
          aria-hidden="true"
        >
          {coverUrl ? (
            <img
              src={coverUrl}
              alt=""
              width={256}
              height={384}
              loading="eager"
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="tone w-full h-full" />
          )}
        </Link>

        {/* Right page: title and actions, across the fold */}
        <div className="flex flex-col justify-end gap-4 min-w-0 md:border-l-2 md:border-ink md:pl-10">
          <p className="text-sm font-medium text-text-muted">Most followed on MangaDex</p>
          <h2
            id="featured-title"
            className="font-display text-2xl sm:text-4xl lg:text-6xl leading-[1.06] text-text-main text-balance break-words"
          >
            {title}
          </h2>
          {people.length > 0 && <p className="text-sm text-text-muted truncate">{people.join(', ')}</p>}
          {synopsis && (
            <div className="hidden sm:block max-w-[60ch]">
              <p className="text-base leading-relaxed text-text-main line-clamp-3 text-pretty">{synopsis}</p>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link href={`/manga/${manga.id}`} className={BUTTON_PRIMARY}>
              View chapters
            </Link>
            <Link href="/browse" className={BUTTON_SECONDARY}>
              Browse all titles
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('popular');
  const [mangaData, setMangaData] = useState({
    popular: [],
    latest: [],
    recentlyAdded: [],
  });
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const hist = getReadingHistory();
    setHistory(hist);

    const onStorage = () => setHistory(getReadingHistory());
    window.addEventListener('mangaverse_storage_change', onStorage);
    return () => window.removeEventListener('mangaverse_storage_change', onStorage);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadCollections() {
      setLoading(true);
      try {
        const [popRes, latestRes, newRes] = await Promise.all([
          fetch('/api/manga?limit=12&order[followedCount]=desc'),
          fetch('/api/manga?limit=12&order[latestUploadedChapter]=desc'),
          fetch('/api/manga?limit=12&order[createdAt]=desc'),
        ]);

        const [popJson, latestJson, newJson] = await Promise.all([
          popRes.ok ? popRes.json() : { data: [] },
          latestRes.ok ? latestRes.json() : { data: [] },
          newRes.ok ? newRes.json() : { data: [] },
        ]);

        if (mounted) {
          setMangaData({
            popular: popJson.data || [],
            latest: latestJson.data || [],
            recentlyAdded: newJson.data || [],
          });
        }
      } catch (err) {
        console.error('[Home Load Error]', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadCollections();
    return () => {
      mounted = false;
    };
  }, []);

  const featured = mangaData.popular[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-14">
      <h1 className="sr-only">ReadKomi: read manga, manhwa and manhua</h1>

      <FeaturedSpread manga={featured} loading={loading} />

      {/* Continue Reading Shelf (Conditional) */}
      {history.length > 0 && (
        <section className="space-y-5" aria-labelledby="continue-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="continue-heading" className="font-display text-2xl text-text-main">
              Continue reading
            </h2>
            <Link
              href="/library"
              className="text-sm font-bold text-accent-brand hover:text-accent-hover underline-offset-4 hover:underline"
            >
              Full history
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
            {history.slice(0, 4).map((entry) => {
              const coverUrl = entry.coverFileName
                ? getProxiedCoverUrl(entry.mangaId, entry.coverFileName, '256')
                : '';
              const progress =
                entry.totalPages > 0 ? Math.min(100, ((entry.pageIndex + 1) / entry.totalPages) * 100) : 0;

              return (
                <Link
                  key={entry.chapterId}
                  href={`/read/${entry.chapterId}`}
                  className="group flex items-stretch gap-3 rounded-sm"
                >
                  <div className="panel w-14 aspect-[2/3] overflow-hidden shrink-0 group-hover:border-accent-brand transition-colors">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt=""
                        width={56}
                        height={84}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="tone w-full h-full" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                    <h3 className="text-sm font-bold text-text-main truncate group-hover:underline decoration-accent-brand decoration-2 underline-offset-2">
                      {entry.mangaTitle}
                    </h3>
                    <p className="text-xs text-text-muted truncate">
                      Chapter {entry.chapterNumber || '—'}
                      {entry.chapterTitle && <span className="text-text-faint">, {entry.chapterTitle}</span>}
                    </p>
                    <div
                      className="h-1 bg-skeleton-bg mt-1"
                      role="progressbar"
                      aria-label={`Page ${entry.pageIndex + 1} of ${entry.totalPages}`}
                      aria-valuemin={0}
                      aria-valuemax={entry.totalPages || 0}
                      aria-valuenow={entry.pageIndex + 1}
                    >
                      <div className="h-full bg-ink" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="text-xs text-text-faint">
                      Page {entry.pageIndex + 1} of {entry.totalPages}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Catalog Tabs */}
      <section className="space-y-6" aria-label="Catalog">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b-2 border-ink">
          <div className="flex items-end gap-5 sm:gap-6 -mb-0.5">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-pressed={active}
                  className={`pb-2.5 pt-1 border-b-4 whitespace-nowrap transition-colors ${
                    active
                      ? 'font-display text-lg sm:text-xl border-accent-brand text-text-main'
                      : 'font-display text-lg sm:text-xl border-transparent text-text-faint hover:text-text-main'
                  }`}
                >
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/browse"
            className="hidden sm:inline-block pb-3 text-sm font-bold text-accent-brand hover:text-accent-hover underline-offset-4 hover:underline"
          >
            Browse with filters
          </Link>
        </div>

        {/* Catalog Grid */}
        <MangaGrid
          mangaList={
            activeTab === 'popular'
              ? mangaData.popular
              : activeTab === 'latest'
              ? mangaData.latest
              : mangaData.recentlyAdded
          }
          loading={loading}
          count={12}
        />

        <Link
          href="/browse"
          className="sm:hidden inline-block text-sm font-bold text-accent-brand hover:text-accent-hover underline underline-offset-4"
        >
          Browse with filters
        </Link>
      </section>
    </div>
  );
}
