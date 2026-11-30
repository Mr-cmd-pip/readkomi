'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowDownUp, Check, Calendar, Users, Eye } from 'lucide-react';
import { extractRelationships, getLanguageName } from '@/lib/mangadex-api';

export default function ChapterList({
  chapters = [],
  mangaId,
  readingHistory = [],
  languages = [],
  language = 'en',
  onLanguageChange = () => {},
  loading = false,
  error = null,
}) {
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'

  // English first, then the rest alphabetically by their English names.
  const languageOptions = useMemo(() => {
    const codes = Array.from(new Set([...(languages || []), ...(language ? [language] : [])]));
    return codes
      .map((code) => ({ code, name: getLanguageName(code) }))
      .sort((a, b) => (a.code === 'en' ? -1 : b.code === 'en' ? 1 : a.name.localeCompare(b.name)));
  }, [languages, language]);

  // Chapters arrive already filtered to the selected language; this only sorts them.
  const filteredChapters = useMemo(() => {
    return [...chapters].sort((a, b) => {
      const numA = parseFloat(a.attributes?.chapter) || 0;
      const numB = parseFloat(b.attributes?.chapter) || 0;
      return sortOrder === 'asc' ? numA - numB : numB - numA;
    });
  }, [chapters, sortOrder]);

  const groupedByVolume = useMemo(() => {
    const groups = new Map();

    filteredChapters.forEach((chapter) => {
      const vol = chapter.attributes?.volume;
      const volKey = vol ? `Volume ${vol}` : 'No Volume';

      if (!groups.has(volKey)) {
        groups.set(volKey, []);
      }
      groups.get(volKey).push(chapter);
    });

    return Array.from(groups.entries());
  }, [filteredChapters]);

  const readChapterIds = useMemo(() => {
    return new Set(readingHistory.map((h) => h.chapterId));
  }, [readingHistory]);

  const languageName = getLanguageName(language);

  return (
    <div className="space-y-8">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label htmlFor="lang_select" className="font-bold text-text-main">
            Language
          </label>
          <select
            id="lang_select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            disabled={languageOptions.length <= 1}
            className="px-2.5 py-1.5 text-sm rounded-sm bg-surface border border-strong text-text-main focus:outline-none focus:border-ink disabled:opacity-60"
          >
            {languageOptions.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <span className="text-text-muted" aria-live="polite">
            {loading
              ? `Loading ${languageName} chapters…`
              : `${filteredChapters.length} ${filteredChapters.length === 1 ? 'chapter' : 'chapters'}`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-sm border border-strong text-text-main hover:border-ink transition-colors"
        >
          <ArrowDownUp className="w-4 h-4" aria-hidden="true" />
          <span>{sortOrder === 'asc' ? 'Oldest first' : 'Newest first'}</span>
        </button>
      </div>

      {error && (
        <p className="text-sm text-danger" role="alert">
          {error} Showing the chapters that loaded; pick the language again to retry.
        </p>
      )}

      {loading && chapters.length === 0 ? (
        <ul className="space-y-3" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="h-5 bg-skeleton-bg" style={{ width: `${70 - i * 6}%` }} />
          ))}
        </ul>
      ) : chapters.length === 0 ? (
        <div className="py-12 px-6 border-2 border-dashed border-strong">
          <p className="font-display text-lg text-text-main">
            {languages.length === 0 ? 'No chapters yet' : `No ${languageName} chapters yet`}
          </p>
          <p className="text-sm text-text-muted mt-2">
            {languages.length > 1
              ? 'Pick another language above, or bookmark this series to check back later.'
              : 'No group has published a translation of this series on MangaDex. Bookmark it to find it again later.'}
          </p>
        </div>
      ) : (
      /* Volume groups */
      <div className="space-y-10">
        {groupedByVolume.map(([volumeName, volChapters]) => (
          <div key={volumeName} className="space-y-1">
            <h3 className="font-display text-lg text-text-main pb-2 border-b-2 border-ink">
              {volumeName}
            </h3>

            <ul className="divide-y divide-subtle">
              {volChapters.map((chapter) => {
                const chapterId = chapter.id;
                const chapterNum = chapter.attributes?.chapter;
                const chapterTitle = chapter.attributes?.title;
                const isRead = readChapterIds.has(chapterId);
                const externalUrl = chapter.attributes?.externalUrl;

                const rels = extractRelationships(chapter);
                const scanGroup = rels.scanlationGroups[0];
                const publishDate = chapter.attributes?.publishAt
                  ? new Date(chapter.attributes.publishAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : '';

                const heading = (
                  <span className="flex items-baseline gap-2 flex-wrap min-w-0">
                    <span
                      className={`text-sm font-bold transition-colors group-hover:text-accent-brand ${
                        isRead ? 'text-text-muted' : 'text-text-main'
                      }`}
                    >
                      Chapter {chapterNum || '—'}
                    </span>
                    {chapterTitle && (
                      <span className="text-sm text-text-muted truncate max-w-xs md:max-w-md">{chapterTitle}</span>
                    )}
                  </span>
                );

                return (
                  <li
                    key={chapterId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between py-3 px-1 gap-2 hover:bg-surface-hover transition-colors"
                  >
                    {/* Every chapter opens in the site's reader; external-only releases explain themselves there. */}
                    <Link
                      href={`/read/${chapterId}`}
                      className="flex-1 min-w-0 group flex items-center gap-3 rounded-sm"
                    >
                      {isRead ? (
                        <Check className="w-4 h-4 shrink-0 text-success" aria-label="Read" />
                      ) : (
                        <Eye className="w-4 h-4 shrink-0 text-text-faint group-hover:text-accent-brand transition-colors" aria-hidden="true" />
                      )}
                      {heading}
                      {externalUrl && (
                        <span className="text-xs px-1.5 py-0.5 border border-strong text-text-muted shrink-0">
                          Not hosted on MangaDex
                        </span>
                      )}
                    </Link>

                    {/* Attribution & Meta */}
                    <div className="flex items-center gap-5 text-xs text-text-muted shrink-0 pl-7 sm:pl-0">
                      {scanGroup ? (
                        <a
                          href={`https://mangadex.org/group/${scanGroup.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-text-muted hover:text-accent-brand transition-colors rounded-sm"
                          title={`Scanlation group: ${scanGroup.name}`}
                        >
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="max-w-[140px] truncate">{scanGroup.name}</span>
                        </a>
                      ) : (
                        <span className="flex items-center gap-1.5 text-text-faint">
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>No group</span>
                        </span>
                      )}

                      {publishDate && (
                        <span className="flex items-center gap-1.5 text-text-faint">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{publishDate}</span>
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
