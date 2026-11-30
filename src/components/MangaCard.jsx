'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getProxiedCoverUrl, getDisplayTitle, extractRelationships } from '@/lib/mangadex-api';

// Format names only: the cover art carries the colour, so the tag stays in ink.
const TYPE_LABELS = {
  ja: 'Manga',
  ko: 'Manhwa',
  zh: 'Manhua',
  'zh-hk': 'Manhua',
};

export default function MangaCard({ manga }) {
  const [imageError, setImageError] = useState(false);

  if (!manga) return null;

  const id = manga.id;
  const title = getDisplayTitle(manga);
  const rels = extractRelationships(manga);
  const coverFileName = rels.coverFileName;
  const coverUrl = coverFileName ? getProxiedCoverUrl(id, coverFileName, '512') : '';

  const origLang = manga.attributes?.originalLanguage || 'ja';
  const typeLabel = TYPE_LABELS[origLang] || origLang.toUpperCase();

  const status = manga.attributes?.status; // ongoing, completed, hiatus, cancelled

  return (
    <Link href={`/manga/${id}`} className="group flex flex-col gap-2.5 rounded-sm">
      {/* Cover as a panel (2:3) */}
      <div className="panel relative aspect-[2/3] w-full overflow-hidden transition-colors group-hover:border-accent-brand">
        {coverUrl && !imageError ? (
          <img
            src={coverUrl}
            alt={`Cover artwork for ${title}`}
            width={256}
            height={384}
            loading="lazy"
            decoding="async"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="tone w-full h-full flex items-end p-3">
            <span className="font-display text-sm leading-snug text-text-main line-clamp-4">{title}</span>
          </div>
        )}

        {/* Format and status tags, set in ink at the panel's foot */}
        <div className="absolute left-0 bottom-0 flex pointer-events-none" aria-hidden="true">
          <span className="text-[11px] font-bold leading-none px-2 py-1.5 bg-ink text-on-ink">
            {typeLabel}
          </span>
          {status && status !== 'ongoing' && (
            <span className="text-[11px] font-medium leading-none px-2 py-1.5 bg-surface text-text-main capitalize">
              {status}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-0.5">
        <h3 className="text-sm font-bold leading-snug text-text-main line-clamp-2 group-hover:underline decoration-accent-brand decoration-2 underline-offset-2">
          {title}
        </h3>
        {rels.authors.length > 0 && (
          <p className="text-xs text-text-muted truncate">{rels.authors.join(', ')}</p>
        )}
      </div>
    </Link>
  );
}
