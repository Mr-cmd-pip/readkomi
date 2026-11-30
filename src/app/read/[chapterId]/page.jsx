'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import ReaderView from '@/components/ReaderView';
import { getDisplayTitle, extractRelationships } from '@/lib/mangadex-api';
import { getChapterProgress } from '@/lib/storage';

const FEED_PAGE = 500;
const FEED_WINDOW = 10000; // MangaDex: offset + limit <= 10,000
const MAX_RATE_LIMIT_RETRIES = 3;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Seconds to wait after a 429, from Retry-After or MangaDex's X-RateLimit-Retry-After. */
function retryDelaySeconds(res, attempt) {
  const header = res.headers.get('Retry-After') || res.headers.get('X-RateLimit-Retry-After');
  const parsed = header ? parseInt(header, 10) : NaN;
  if (!Number.isNaN(parsed)) {
    // X-RateLimit-Retry-After is a unix timestamp; Retry-After is seconds.
    const seconds = parsed > 1e9 ? parsed - Math.floor(Date.now() / 1000) : parsed;
    return Math.min(30, Math.max(1, seconds));
  }
  return Math.min(30, 2 ** (attempt + 1)); // 2s, 4s, 8s
}

/**
 * One chapter per chapter number, so prev/next and the dropdown don't repeat a chapter
 * once per scanlation group. Prefers the group the reader is currently reading.
 */
function buildChapterList(feed, currentChapterId, currentGroupId) {
  const byNumber = new Map();
  for (const ch of feed) {
    const num = ch.attributes?.chapter ?? `oneshot-${ch.id}`;
    const groupId = ch.relationships?.find((r) => r.type === 'scanlation_group')?.id;
    const existing = byNumber.get(num);
    const score =
      (ch.id === currentChapterId ? 4 : 0) +
      (groupId && groupId === currentGroupId ? 2 : 0) +
      (ch.attributes?.externalUrl ? 0 : 1);
    if (!existing || score > existing.score) byNumber.set(num, { ch, score });
  }
  return Array.from(byNumber.values())
    .map(({ ch }) => ch)
    .sort((a, b) => (parseFloat(a.attributes?.chapter) || 0) - (parseFloat(b.attributes?.chapter) || 0))
    .map((ch) => ({
      id: ch.id,
      number: ch.attributes?.chapter || null,
      title: ch.attributes?.title || '',
      external: Boolean(ch.attributes?.externalUrl),
    }));
}

export default function ReaderPage({ params }) {
  const unwrappedParams = use(params);
  const chapterId = unwrappedParams.chapterId;

  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('Loading chapter…');
  const [error, setError] = useState(null);

  const [chapterData, setChapterData] = useState(null);
  const [atHomeData, setAtHomeData] = useState(null);
  const [mangaData, setMangaData] = useState(null);
  const [chapterList, setChapterList] = useState([]);
  const [initialPage, setInitialPage] = useState(0);

  useEffect(() => {
    let mounted = true;

    // fetch() that waits and retries when MangaDex (via our proxy) answers 429.
    async function fetchWithRateLimit(url, label) {
      for (let attempt = 0; ; attempt++) {
        const res = await fetch(url);
        if (res.status !== 429 || attempt >= MAX_RATE_LIMIT_RETRIES) return res;
        const seconds = retryDelaySeconds(res, attempt);
        if (mounted) setStatus(`MangaDex is limiting requests. Retrying ${label} in ${seconds}s…`);
        await wait(seconds * 1000);
        if (!mounted) return res;
      }
    }

    async function loadReader() {
      setLoading(true);
      setError(null);
      setStatus('Loading chapter…');
      setChapterList([]);

      try {
        const chapterRes = await fetchWithRateLimit(`/api/chapter/${chapterId}`, 'the chapter');
        if (!chapterRes.ok) {
          throw new Error(
            chapterRes.status === 451
              ? 'This chapter is unavailable due to a takedown request.'
              : chapterRes.status === 429
              ? 'MangaDex is limiting requests right now. Wait a minute, then reload.'
              : 'MangaDex couldn’t find this chapter.'
          );
        }
        const chapterJson = await chapterRes.json();
        const chapter = chapterJson.data;
        const externalUrl = chapter?.attributes?.externalUrl;

        // Page images come from the MangaDex@Home server for this chapter.
        let atHome = null;
        if (mounted) setStatus('Finding an image server…');
        const atHomeRes = await fetchWithRateLimit(`/api/at-home/server/${chapterId}`, 'the image server');
        if (atHomeRes.ok) {
          atHome = await atHomeRes.json();
        } else if (externalUrl) {
          // External-only releases have no hosted pages; the reader explains this.
          atHome = { baseUrl: '', chapter: { hash: '', data: [], dataSaver: [] } };
        } else {
          throw new Error(
            atHomeRes.status === 429
              ? 'MangaDex is limiting requests right now. Wait a minute, then reload.'
              : 'Couldn’t reach a MangaDex@Home image server.'
          );
        }

        if (!mounted) return;
        setChapterData(chapter);
        setAtHomeData(atHome);

        // Resume where the reader left off in this chapter.
        const saved = getChapterProgress(chapterId);
        setInitialPage(saved?.pageIndex > 0 ? saved.pageIndex : 0);
        setLoading(false);

        // Series details and the chapter list load after the pages are on screen.
        const mangaRel = chapter?.relationships?.find((r) => r.type === 'manga');
        if (!mangaRel) return;

        const mangaRes = await fetchWithRateLimit(`/api/manga/${mangaRel.id}`, 'the series');
        if (mangaRes.ok) {
          const mJson = await mangaRes.json();
          if (mounted) setMangaData(mJson.data);
        }

        const lang = chapter?.attributes?.translatedLanguage || 'en';
        const groupId = chapter?.relationships?.find((r) => r.type === 'scanlation_group')?.id;
        const feed = [];
        for (let offset = 0, total = Infinity; offset < total && offset + FEED_PAGE <= FEED_WINDOW; offset += FEED_PAGE) {
          const qs = new URLSearchParams({
            limit: String(FEED_PAGE),
            offset: String(offset),
            'translatedLanguage[]': lang,
            'order[chapter]': 'asc',
          });
          const feedRes = await fetchWithRateLimit(`/api/manga/${mangaRel.id}/feed?${qs}`, 'the chapter list');
          if (!feedRes.ok) break;
          const feedJson = await feedRes.json();
          feed.push(...(feedJson.data || []));
          total = typeof feedJson.total === 'number' ? feedJson.total : feed.length;
          if (!feedJson.data?.length) break;
        }
        if (mounted) setChapterList(buildChapterList(feed, chapterId, groupId));
      } catch (err) {
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      }
    }

    loadReader();
    return () => {
      mounted = false;
    };
  }, [chapterId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-reader-bg flex flex-col items-center justify-center text-text-muted space-y-4 px-6 text-center">
        <div className="w-8 h-8 border-2 border-accent-brand border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        <p className="text-sm" role="status">{status}</p>
      </div>
    );
  }

  if (error || !chapterData || !atHomeData) {
    return (
      <div className="min-h-screen bg-reader-bg flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h1 className="font-display text-2xl text-text-main">This chapter didn’t load</h1>
        <p className="text-sm text-text-muted max-w-md">{error || 'Go back and open the chapter again.'}</p>
        <Link
          href="/browse"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border-2 border-ink text-text-main text-sm font-bold hover:bg-ink hover:text-on-ink transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to browse
        </Link>
      </div>
    );
  }

  const mangaId = mangaData?.id || chapterData?.relationships?.find((r) => r.type === 'manga')?.id;
  const mangaTitle = mangaData ? getDisplayTitle(mangaData) : '';
  const rels = mangaData ? extractRelationships(mangaData) : {};

  const currentIndex = chapterList.findIndex((c) => c.id === chapterId);
  const prevChapterId = currentIndex > 0 ? chapterList[currentIndex - 1].id : null;
  const nextChapterId =
    currentIndex >= 0 && currentIndex < chapterList.length - 1 ? chapterList[currentIndex + 1].id : null;

  return (
    <ReaderView
      key={chapterId}
      chapterId={chapterId}
      chapterData={chapterData}
      atHomeData={atHomeData}
      prevChapterId={prevChapterId}
      nextChapterId={nextChapterId}
      chapterList={chapterList}
      initialPage={initialPage}
      mangaId={mangaId}
      mangaTitle={mangaTitle}
      coverFileName={rels.coverFileName}
    />
  );
}
