'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Trash2, BookOpen } from 'lucide-react';
import {
  getBookmarks,
  toggleBookmark,
  getReadingHistory,
  clearReadingHistory,
} from '@/lib/storage';
import { getProxiedCoverUrl } from '@/lib/mangadex-api';

export default function LibraryPage() {
  const [activeTab, setActiveTab] = useState('bookmarks'); // 'bookmarks' | 'history'
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    setBookmarks(getBookmarks());
    setHistory(getReadingHistory());

    const onStorage = () => {
      setBookmarks(getBookmarks());
      setHistory(getReadingHistory());
    };

    window.addEventListener('mangaverse_storage_change', onStorage);
    return () => window.removeEventListener('mangaverse_storage_change', onStorage);
  }, []);

  const handleRemoveBookmark = (mangaId) => {
    toggleBookmark({ id: mangaId });
  };

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to clear your reading history?')) {
      clearReadingHistory();
    }
  };

  const PRIMARY =
    'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-accent-brand hover:bg-accent-hover text-on-accent text-sm font-bold transition-colors';
  const SECONDARY =
    'inline-flex items-center gap-2 px-4 py-2 rounded-sm border-2 border-ink text-text-main text-sm font-bold hover:bg-ink hover:text-on-ink transition-colors';

  const TABS = [
    { id: 'bookmarks', label: 'Bookmarks', count: bookmarks.length },
    { id: 'history', label: 'History', count: history.length },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-8">
      {/* Page Header */}
      <div className="space-y-2">
        <h1 className="font-display text-3xl md:text-4xl text-text-main">Library</h1>
        <p className="text-sm text-text-muted">
          Saved in this browser only. Clearing your browser data removes it.
        </p>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-end gap-6 border-b-2 border-ink">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={active}
              className={`-mb-0.5 pb-2.5 pt-1 border-b-4 font-display text-lg sm:text-xl transition-colors ${
                active
                  ? 'border-accent-brand text-text-main'
                  : 'border-transparent text-text-faint hover:text-text-main'
              }`}
            >
              {tab.label} <span className="font-sans text-sm font-medium tabular-nums">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Bookmarks Tab */}
      {activeTab === 'bookmarks' && (
        <section className="space-y-6" aria-label="Bookmarks">
          {bookmarks.length === 0 ? (
            <div className="py-16 px-6 border-2 border-dashed border-strong space-y-3">
              <p className="font-display text-xl text-text-main">No bookmarks yet</p>
              <p className="text-sm text-text-muted max-w-md">
                Open a series and choose Bookmark to keep it here.
              </p>
              <Link href="/browse" className={SECONDARY}>
                Browse titles
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8">
              {bookmarks.map((b) => {
                const coverUrl = b.coverFileName
                  ? getProxiedCoverUrl(b.id, b.coverFileName, '512')
                  : '';

                return (
                  <div key={b.id} className="group flex flex-col gap-2.5">
                    <Link
                      href={`/manga/${b.id}`}
                      className="panel relative aspect-[2/3] w-full overflow-hidden group-hover:border-accent-brand transition-colors"
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          alt=""
                          width={256}
                          height={384}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="tone w-full h-full" />
                      )}
                    </Link>

                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/manga/${b.id}`}
                        className="text-sm font-bold leading-snug text-text-main line-clamp-2 hover:underline decoration-accent-brand decoration-2 underline-offset-2 rounded-sm"
                      >
                        {b.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveBookmark(b.id)}
                        className="text-text-faint hover:text-danger p-1 -mt-1 rounded-sm transition-colors shrink-0"
                        title="Remove bookmark"
                        aria-label={`Remove ${b.title} from bookmarks`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <section className="space-y-4" aria-label="Reading history">
          {history.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClearHistory}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-danger text-sm font-medium text-danger hover:bg-danger-bg transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Clear history
              </button>
            </div>
          )}

          {history.length === 0 ? (
            <div className="py-16 px-6 border-2 border-dashed border-strong space-y-3">
              <p className="font-display text-xl text-text-main">Nothing read yet</p>
              <p className="text-sm text-text-muted max-w-md">
                Chapters you open appear here with the page you stopped on.
              </p>
              <Link href="/browse" className={SECONDARY}>
                Find something to read
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-subtle border-y border-subtle">
              {history.map((entry) => {
                const coverUrl = entry.coverFileName
                  ? getProxiedCoverUrl(entry.mangaId, entry.coverFileName, '256')
                  : '';
                const progressPct =
                  entry.totalPages > 0
                    ? Math.round(((entry.pageIndex + 1) / entry.totalPages) * 100)
                    : 0;

                const dateStr = entry.updatedAt
                  ? new Date(entry.updatedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';

                return (
                  <li
                    key={entry.chapterId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between py-4 gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="panel w-12 aspect-[2/3] overflow-hidden shrink-0">
                        {coverUrl ? (
                          <img
                            src={coverUrl}
                            alt=""
                            width={48}
                            height={72}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="tone w-full h-full" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/manga/${entry.mangaId}`}
                          className="text-sm font-bold text-text-main hover:underline decoration-accent-brand decoration-2 underline-offset-2 truncate block rounded-sm"
                        >
                          {entry.mangaTitle}
                        </Link>
                        <p className="text-sm text-text-muted truncate">
                          Chapter {entry.chapterNumber || '—'}
                          {entry.chapterTitle && <span className="text-text-faint">, {entry.chapterTitle}</span>}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-faint">
                          <span className="tabular-nums">
                            Page {entry.pageIndex + 1} of {entry.totalPages} ({progressPct}%)
                          </span>
                          {dateStr && <span>{dateStr}</span>}
                        </div>
                      </div>
                    </div>

                    <Link href={`/read/${entry.chapterId}`} className={`${PRIMARY} shrink-0`}>
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                      Resume
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
