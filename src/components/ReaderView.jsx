'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  RotateCw,
  ExternalLink,
  Users,
} from 'lucide-react';
import { getProxiedPageUrl } from '@/lib/mangadex-api';
import {
  getPreferences,
  updatePreference,
  recordReadingProgress,
} from '@/lib/storage';

const PRELOAD_AHEAD = 3; // pages fetched ahead of the one on screen
const SERVER_REFRESH_COOLDOWN_MS = 30000; // at-home allows ~40 req/min; don't ask for a new server per image

function chapterLabel(ch) {
  if (!ch) return '';
  const base = ch.number ? `Chapter ${ch.number}` : 'Oneshot';
  const withTitle = ch.title ? `${base}: ${ch.title}` : base;
  return ch.external ? `${withTitle} (external)` : withTitle;
}

export default function ReaderView({
  chapterId,
  chapterData,
  atHomeData,
  prevChapterId,
  nextChapterId,
  chapterList = [],
  initialPage = 0,
  mangaId,
  mangaTitle,
  coverFileName,
}) {
  const router = useRouter();

  // At-Home state (refreshed when a server stops answering)
  const [baseUrl, setBaseUrl] = useState(atHomeData?.baseUrl || '');
  const [hash, setHash] = useState(atHomeData?.chapter?.hash || '');
  const [dataFiles, setDataFiles] = useState(atHomeData?.chapter?.data || []);
  const [dataSaverFiles, setDataSaverFiles] = useState(atHomeData?.chapter?.dataSaver || []);

  // Preferences
  const [readingMode, setReadingMode] = useState('webtoon'); // 'webtoon' | 'paged-rtl' | 'paged-ltr'
  const [quality, setQuality] = useState('data-saver'); // 'data' | 'data-saver'
  const [currentPage, setCurrentPage] = useState(initialPage);

  // UI state
  const [menuVisible, setMenuVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [failedPages, setFailedPages] = useState(new Set());
  const [retryCounts, setRetryCounts] = useState({});
  const [isRefreshingServer, setIsRefreshingServer] = useState(false);
  const [serverError, setServerError] = useState(null);

  const pageRefs = useRef([]);
  const lastRefreshRef = useRef(0);
  const restoringRef = useRef(initialPage > 0); // ignore scroll tracking until the saved page is in view

  const pages = quality === 'data-saver' ? dataSaverFiles : dataFiles;
  const totalPages = pages.length;
  const isPaged = readingMode !== 'webtoon';
  const externalUrl = chapterData?.attributes?.externalUrl;
  const chapterNumber = chapterData?.attributes?.chapter;

  const scanGroup = chapterData?.relationships?.find((r) => r.type === 'scanlation_group');
  const groupName = scanGroup?.attributes?.name || 'the publisher';

  const pageUrl = useCallback(
    (index) => {
      const url = getProxiedPageUrl({ baseUrl, quality, hash, filename: pages[index] });
      const retry = retryCounts[index];
      return url && retry ? `${url}&retry=${retry}` : url;
    },
    [baseUrl, quality, hash, pages, retryCounts]
  );

  useEffect(() => {
    const prefs = getPreferences();
    setReadingMode(prefs.readingMode || 'webtoon');
    setQuality(prefs.dataSaver ? 'data-saver' : 'data');
  }, []);

  // Keep the page index valid if the page list changes (e.g. after a server refresh)
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages - 1) setCurrentPage(totalPages - 1);
  }, [totalPages, currentPage]);

  // Save progress (chapter + page) so the reader can resume here
  useEffect(() => {
    if (chapterId && mangaId && totalPages > 0) {
      recordReadingProgress({
        mangaId,
        mangaTitle: mangaTitle || 'Untitled',
        coverFileName,
        chapterId,
        chapterNumber: chapterNumber || '—',
        chapterTitle: chapterData?.attributes?.title || '',
        pageIndex: Math.min(currentPage, totalPages - 1),
        totalPages,
      });
    }
  }, [chapterId, mangaId, mangaTitle, coverFileName, chapterData, chapterNumber, currentPage, totalPages]);

  // Preload the next few pages
  useEffect(() => {
    if (!baseUrl || !hash || totalPages === 0) return;
    for (let i = currentPage + 1; i <= Math.min(totalPages - 1, currentPage + PRELOAD_AHEAD); i++) {
      if (failedPages.has(i)) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = pageUrl(i);
    }
  }, [baseUrl, hash, totalPages, currentPage, pageUrl, failedPages]);

  // Webtoon: track which page is in the middle of the screen
  useEffect(() => {
    if (isPaged || totalPages === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (restoringRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const index = Number(entry.target.dataset.index);
            if (!Number.isNaN(index)) setCurrentPage(index);
          }
        }
      },
      { rootMargin: '-50% 0px -50% 0px' }
    );
    pageRefs.current.slice(0, totalPages).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [isPaged, totalPages]);

  // Webtoon: jump to the saved page once on open
  useEffect(() => {
    if (isPaged || !restoringRef.current) return;
    const el = pageRefs.current[initialPage];
    if (el) el.scrollIntoView({ block: 'start' });
    const t = setTimeout(() => {
      restoringRef.current = false;
    }, 800);
    return () => clearTimeout(t);
  }, [isPaged, initialPage, totalPages]);

  // Paged: start each page at the top
  useEffect(() => {
    if (isPaged) window.scrollTo({ top: 0 });
  }, [isPaged, currentPage]);

  // Ask MangaDex for a fresh image server, at most once per cooldown window
  const refreshAtHomeServer = useCallback(
    async ({ force = false } = {}) => {
      if (isRefreshingServer) return;
      if (!force && Date.now() - lastRefreshRef.current < SERVER_REFRESH_COOLDOWN_MS) return;
      lastRefreshRef.current = Date.now();
      setIsRefreshingServer(true);
      setServerError(null);
      try {
        const res = await fetch(`/api/at-home/server/${chapterId}?force=true`);
        if (res.status === 429) {
          setServerError('MangaDex is limiting requests. Wait a few seconds, then retry.');
          return;
        }
        if (!res.ok) {
          setServerError('Couldn’t reach a new image server. Retry in a moment.');
          return;
        }
        const json = await res.json();
        if (json.baseUrl) {
          setBaseUrl(json.baseUrl);
          setHash(json.chapter?.hash || hash);
          if (json.chapter?.data) setDataFiles(json.chapter.data);
          if (json.chapter?.dataSaver) setDataSaverFiles(json.chapter.dataSaver);
          setFailedPages(new Set());
        }
      } catch (err) {
        console.error('[At-Home Server Refresh Error]', err);
        setServerError('Couldn’t reach a new image server. Check your connection and retry.');
      } finally {
        setIsRefreshingServer(false);
      }
    },
    [chapterId, hash, isRefreshingServer]
  );

  const handleImageError = useCallback(
    (index) => {
      setFailedPages((prev) => new Set([...prev, index]));
      refreshAtHomeServer();
    },
    [refreshAtHomeServer]
  );

  const retryPage = useCallback(
    (index) => {
      setRetryCounts((prev) => ({ ...prev, [index]: (prev[index] || 0) + 1 }));
      setFailedPages((prev) => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
      refreshAtHomeServer();
    },
    [refreshAtHomeServer]
  );

  const goToChapter = useCallback((id) => id && router.push(`/read/${id}`), [router]);

  const scrollToPage = useCallback((index) => {
    const el = pageRefs.current[index];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Forward/back in reading order; past either end moves to the adjacent chapter
  const goForward = useCallback(() => {
    if (currentPage < totalPages - 1) {
      if (isPaged) setCurrentPage((p) => p + 1);
      else scrollToPage(currentPage + 1);
    } else if (nextChapterId) {
      goToChapter(nextChapterId);
    }
  }, [currentPage, totalPages, isPaged, scrollToPage, nextChapterId, goToChapter]);

  const goBack = useCallback(() => {
    if (currentPage > 0) {
      if (isPaged) setCurrentPage((p) => p - 1);
      else scrollToPage(currentPage - 1);
    } else if (prevChapterId) {
      goToChapter(prevChapterId);
    }
  }, [currentPage, isPaged, scrollToPage, prevChapterId, goToChapter]);

  const toggleQuality = useCallback(() => {
    const nextQ = quality === 'data' ? 'data-saver' : 'data';
    setQuality(nextQ);
    setFailedPages(new Set());
    updatePreference('dataSaver', nextQ === 'data-saver');
  }, [quality]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard: arrows turn pages (direction follows the reading mode), F fullscreen,
  // M menu, D image quality
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const rtl = readingMode === 'paged-rtl';

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        rtl ? goBack() : goForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        rtl ? goForward() : goBack();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'm') {
        setMenuVisible((v) => !v);
      } else if (e.key.toLowerCase() === 'd') {
        toggleQuality();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingMode, goForward, goBack, toggleFullscreen, toggleQuality]);

  // Paged: tap the left or right third to turn the page, the middle to show/hide controls
  const handleViewportClick = (e) => {
    if (!isPaged || totalPages === 0) {
      setMenuVisible((v) => !v);
      return;
    }
    const x = e.clientX / window.innerWidth;
    const rtl = readingMode === 'paged-rtl';
    if (x < 0.3) rtl ? goForward() : goBack();
    else if (x > 0.7) rtl ? goBack() : goForward();
    else setMenuVisible((v) => !v);
  };

  const progress = totalPages > 0 ? ((Math.min(currentPage, totalPages - 1) + 1) / totalPages) * 100 : 0;
  const currentChapterEntry = chapterList.find((c) => c.id === chapterId);

  const failedPanel = (index, compact) => (
    <div className={`${compact ? 'p-8' : 'p-10'} text-center space-y-3 text-sm`}>
      <p className="text-danger">Page {index + 1} didn’t load.</p>
      {serverError && <p className="text-text-muted text-xs">{serverError}</p>}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          retryPage(index);
        }}
        disabled={isRefreshingServer}
        className="px-4 py-2 rounded-sm bg-surface text-text-main border border-strong hover:border-ink flex items-center gap-1.5 mx-auto disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accent-brand"
      >
        <RotateCw className={`w-3.5 h-3.5 ${isRefreshingServer ? 'animate-spin' : ''}`} aria-hidden="true" />
        {isRefreshingServer ? 'Finding a server…' : 'Retry page'}
      </button>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-reader-bg text-text-main select-none overflow-x-hidden transition-colors">
      {/* Reading progress, always visible */}
      {totalPages > 0 && (
        <div
          className="fixed top-0 left-0 right-0 h-1 z-[60] bg-transparent"
          role="progressbar"
          aria-label="Chapter progress"
          aria-valuemin={1}
          aria-valuemax={totalPages}
          aria-valuenow={Math.min(currentPage, totalPages - 1) + 1}
        >
          <div className="h-full bg-accent-brand transition-[width] duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Top bar */}
      <div
        className={`fixed top-0 left-0 right-0 z-50 bg-reader-bar backdrop-blur-md border-b border-subtle transition-transform duration-200 ${
          menuVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href={mangaId ? `/manga/${mangaId}` : '/browse'}
              className="p-1.5 rounded-sm text-text-muted hover:text-text-main hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent-brand transition-colors shrink-0"
              title="Back to series"
              aria-label="Back to series"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </Link>

            <div className="min-w-0">
              <h1 className="text-sm font-bold text-text-main truncate">
                {mangaTitle || 'Reader'}
                <span className="sr-only">,</span>{' '}
                <span className="text-text-muted font-normal">Chapter {chapterNumber || '—'}</span>
              </h1>
              {scanGroup && (
                <a
                  href={`https://mangadex.org/group/${scanGroup.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 text-xs text-text-muted hover:text-accent-brand focus-visible:ring-2 focus-visible:ring-accent-brand transition-colors truncate"
                  title="Scanlation group on MangaDex"
                >
                  <Users className="w-3 h-3" aria-hidden="true" />
                  <span>{groupName}</span>
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleQuality}
              className="px-2 sm:px-2.5 py-1 text-xs rounded-sm font-medium border border-strong text-text-muted hover:text-text-main hover:border-ink focus-visible:ring-2 focus-visible:ring-accent-brand transition-colors"
              title="Switch image quality (D)"
              aria-label={quality === 'data' ? 'Image quality: high. Switch to data saver' : 'Image quality: data saver. Switch to high quality'}
            >
              {quality === 'data' ? 'High quality' : 'Data saver'}
            </button>

            <select
              value={readingMode}
              onChange={(e) => {
                setReadingMode(e.target.value);
                updatePreference('readingMode', e.target.value);
                restoringRef.current = false;
                if (e.target.value === 'webtoon') {
                  const target = currentPage;
                  requestAnimationFrame(() => pageRefs.current[target]?.scrollIntoView({ block: 'start' }));
                }
              }}
              className="max-w-[7.5rem] sm:max-w-none px-2 sm:px-2.5 py-1 text-xs rounded-sm bg-surface border border-strong text-text-main focus:outline-none focus:border-accent-brand focus-visible:ring-2 focus-visible:ring-accent-brand"
              aria-label="Reading mode"
            >
              <option value="webtoon">Vertical scroll</option>
              <option value="paged-rtl">Pages, right to left</option>
              <option value="paged-ltr">Pages, left to right</option>
            </select>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="hidden sm:block p-1.5 rounded-sm text-text-muted hover:text-text-main hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent-brand transition-colors"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize className="w-4 h-4" aria-hidden="true" /> : <Maximize className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Reading viewport */}
      <main
        onClick={handleViewportClick}
        className="w-full flex flex-col items-center justify-center min-h-screen pt-14 pb-36 cursor-pointer"
      >
        {totalPages === 0 ? (
          <div className="text-center p-8 space-y-4 max-w-md cursor-default" onClick={(e) => e.stopPropagation()}>
            {externalUrl ? (
              <div className="space-y-3">
                <p className="font-display text-xl text-text-main">This chapter isn’t hosted on MangaDex</p>
                <p className="text-sm text-text-muted">
                  {groupName === 'the publisher' ? 'The publisher' : groupName} only releases it on their own
                  site, so there are no pages to show here. Use the chapter list below to keep reading, or open
                  it on their site.
                </p>
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-accent-brand hover:bg-accent-hover text-on-accent font-bold text-sm transition-colors"
                >
                  <span>Open on {groupName === 'the publisher' ? 'the publisher’s site' : groupName}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-text-main">MangaDex returned no pages for this chapter. Ask for a different image server and try again.</p>
                {serverError && <p className="text-xs text-text-muted">{serverError}</p>}
                <button
                  type="button"
                  onClick={() => refreshAtHomeServer({ force: true })}
                  disabled={isRefreshingServer}
                  className="px-4 py-2 text-sm rounded-sm bg-accent-brand hover:bg-accent-hover text-on-accent font-bold flex items-center gap-1.5 mx-auto disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accent-brand"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${isRefreshingServer ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {isRefreshingServer ? 'Finding a server…' : 'Try another server'}
                </button>
              </div>
            )}
          </div>
        ) : !isPaged ? (
          /* Vertical scroll: pages stacked with no gaps */
          <div className="w-full max-w-3xl flex flex-col items-center">
            {pages.map((filename, index) => (
              <div
                key={`${filename}-${index}`}
                ref={(el) => (pageRefs.current[index] = el)}
                data-index={index}
                className="w-full relative min-h-[400px] flex items-center justify-center bg-reader-bg"
              >
                {failedPages.has(index) ? (
                  failedPanel(index, true)
                ) : (
                  <img
                    src={pageUrl(index)}
                    alt={`Page ${index + 1}`}
                    loading={Math.abs(index - initialPage) <= 1 ? 'eager' : 'lazy'}
                    decoding="async"
                    onError={() => handleImageError(index)}
                    className="w-full h-auto block select-none"
                  />
                )}
              </div>
            ))}

            {/* End of chapter */}
            <div className="w-full py-12 px-4 text-center space-y-4 cursor-default" onClick={(e) => e.stopPropagation()}>
              <p className="font-display text-lg text-text-main">End of chapter {chapterNumber || ''}</p>
              {nextChapterId ? (
                <button
                  type="button"
                  onClick={() => goToChapter(nextChapterId)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-accent-brand hover:bg-accent-hover text-on-accent font-bold text-sm"
                >
                  Next chapter
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <p className="text-sm text-text-muted">This is the latest chapter in this language.</p>
              )}
            </div>
          </div>
        ) : (
          /* Paged: one page at a time */
          <div className="relative max-w-4xl max-h-[90vh] flex items-center justify-center">
            {failedPages.has(currentPage) ? (
              failedPanel(currentPage, false)
            ) : (
              <img
                key={currentPage}
                src={pageUrl(currentPage)}
                alt={`Page ${currentPage + 1}`}
                decoding="async"
                onError={() => handleImageError(currentPage)}
                className="max-h-[85vh] max-w-full object-contain select-none"
              />
            )}
          </div>
        )}
      </main>

      {/* Bottom bar */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 bg-reader-bar backdrop-blur-md border-t border-subtle transition-transform duration-200 ${
          menuVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-3 space-y-2.5">
          {isPaged && totalPages > 1 && (
            <div className="flex items-center gap-3" dir={readingMode === 'paged-rtl' ? 'rtl' : 'ltr'}>
              <span className="text-xs tabular-nums text-text-muted">1</span>
              <input
                type="range"
                name="page_slider"
                min="0"
                max={totalPages - 1}
                value={Math.min(currentPage, totalPages - 1)}
                aria-label={`Jump to page (current: ${currentPage + 1} of ${totalPages})`}
                onChange={(e) => setCurrentPage(parseInt(e.target.value, 10))}
                className="flex-1 h-1.5 bg-surface-hover rounded-sm appearance-none cursor-pointer accent-accent-brand focus-visible:ring-2 focus-visible:ring-accent-brand"
              />
              <span className="text-xs tabular-nums text-text-muted">{totalPages}</span>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => goToChapter(prevChapterId)}
              disabled={!prevChapterId}
              aria-label="Previous chapter"
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-sm border border-strong text-text-main hover:border-ink hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-accent-brand shrink-0"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Previous chapter</span>
            </button>

            <select
              value={chapterId}
              onChange={(e) => goToChapter(e.target.value)}
              disabled={chapterList.length <= 1}
              aria-label="Go to chapter"
              className="flex-1 min-w-0 px-2 py-1.5 text-xs rounded-sm bg-surface border border-strong text-text-main truncate focus:outline-none focus:border-accent-brand disabled:opacity-70"
            >
              {!currentChapterEntry && (
                <option value={chapterId}>
                  {chapterNumber ? `Chapter ${chapterNumber}` : 'This chapter'}
                  {chapterList.length === 0 ? ' (loading chapters…)' : ''}
                </option>
              )}
              {chapterList.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {chapterLabel(ch)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => goToChapter(nextChapterId)}
              disabled={!nextChapterId}
              aria-label="Next chapter"
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-sm border border-strong text-text-main hover:border-ink hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-accent-brand shrink-0"
            >
              <span className="hidden sm:inline">Next chapter</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 text-[11px] text-text-muted">
            <span className="tabular-nums">
              {totalPages > 0 ? (
                <>
                  Page <strong className="text-text-main">{Math.min(currentPage, totalPages - 1) + 1}</strong> of {totalPages}
                </>
              ) : (
                'No hosted pages'
              )}
            </span>
            <span className="truncate">
              {scanGroup ? `Translated by ${groupName}. ` : ''}Served by{' '}
              <a
                href="https://mangadex.org"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-text-main underline decoration-accent-brand underline-offset-2"
              >
                MangaDex
              </a>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
