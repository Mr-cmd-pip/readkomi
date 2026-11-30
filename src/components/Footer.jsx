import Link from 'next/link';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="mt-auto border-t-2 border-ink bg-canvas text-text-muted py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-8 text-sm">
        <div className="space-y-2 max-w-md">
          <p className="text-text-main">
            <Logo markClassName="w-6 h-6" textClassName="text-lg" />
          </p>
          <p className="text-xs leading-relaxed text-text-muted text-pretty">
            A reader for manga, manhwa and manhua. Scanlation groups are credited on every chapter,
            and your bookmarks and history stay in this browser.
          </p>
        </div>

        {/* Required MangaDex Attribution */}
        <div className="flex flex-col md:items-end gap-3 text-xs">
          <p>
            Data and images from{' '}
            <a
              href="https://mangadex.org"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-text-main underline decoration-accent-brand decoration-2 underline-offset-4 hover:text-accent-brand transition-colors"
            >
              MangaDex
            </a>
          </p>

          <div className="flex items-center gap-5">
            <Link href="/browse" className="hover:text-text-main transition-colors">
              Browse
            </Link>
            <Link href="/library" className="hover:text-text-main transition-colors">
              Library
            </Link>
            <Link href="/takedown" className="hover:text-text-main transition-colors">
              DMCA and takedown policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
