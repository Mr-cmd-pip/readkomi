'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Search, Menu, X } from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import Logo from './Logo';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/browse', label: 'Browse' },
  { href: '/library', label: 'Library' },
];

function isActive(pathname, href) {
  if (href === '/') return pathname === '/';
  return pathname?.startsWith(href);
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/browse?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b-2 border-ink bg-canvas/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Wordmark */}
        <Link
          href="/"
          className="text-text-main shrink-0 rounded-sm"
          aria-label="ReadKomi home"
        >
          <Logo />
        </Link>

        {/* Search bar (Desktop) */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden md:flex flex-1 max-w-md relative items-center"
          role="search"
        >
          <Search className="w-4 h-4 text-text-muted absolute left-3 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            name="search"
            autoComplete="off"
            spellCheck={false}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search manga, manhwa, manhua…"
            className="w-full pl-9 pr-4 py-2 text-sm rounded-sm bg-surface border border-strong text-text-main placeholder:text-text-faint focus:outline-none focus:border-ink transition-colors"
            aria-label="Search manga catalog"
          />
        </form>

        {/* Navigation links (Desktop) */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-medium" aria-label="Main">
          {NAV_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`py-1 border-b-[3px] transition-colors ${
                  active
                    ? 'border-accent-brand text-text-main'
                    : 'border-transparent text-text-muted hover:text-text-main'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/takedown"
            aria-current={isActive(pathname, '/takedown') ? 'page' : undefined}
            className="py-1 text-xs text-text-faint hover:text-text-main transition-colors"
          >
            DMCA
          </Link>
          <div className="pl-4 border-l border-strong">
            <ThemeToggle />
          </div>
        </nav>

        {/* Mobile menu toggle */}
        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-sm text-text-main hover:bg-surface-hover"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-subtle bg-canvas px-4 pt-3 pb-5 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative" role="search">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-3 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              name="search_mobile"
              autoComplete="off"
              spellCheck={false}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search manga, manhwa, manhua…"
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-sm bg-surface border border-strong text-text-main placeholder:text-text-faint focus:outline-none focus:border-ink"
              aria-label="Search catalog"
            />
          </form>
          <nav className="flex flex-col text-base font-medium" aria-label="Main">
            {NAV_LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-2.5 pl-3 border-l-[3px] ${
                    active
                      ? 'border-accent-brand text-text-main'
                      : 'border-transparent text-text-muted hover:text-text-main'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/takedown"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 pl-3 border-l-[3px] border-transparent text-sm text-text-faint hover:text-text-main"
            >
              Takedowns and DMCA
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
