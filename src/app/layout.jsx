import './globals.css';
import { Dela_Gothic_One, Zen_Kaku_Gothic_New } from 'next/font/google';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { headers } from 'next/headers';
import { themeInitScript } from '@/lib/theme';

const delaGothic = Dela_Gothic_One({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-dela-gothic',
});

const zenKaku = Zen_Kaku_Gothic_New({
  weight: ['400', '500', '700'],
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-zen-kaku',
});

export const metadata = {
  title: 'ReadKomi — Ad-Free Manga, Manhwa & Manhua Reader',
  description:
    'A high-performance, ad-free reader for Manga, Manhwa, and Manhua powered by the MangaDex API with proxied image delivery and strict rate-limiting compliance.',
  metadataBase: new URL('http://localhost:3000'),
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e4e4df' },
    { media: '(prefers-color-scheme: dark)', color: '#17161b' },
  ],
};

export default async function RootLayout({ children }) {
  // Nonce from src/middleware.js so the inline theme script passes the CSP.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-type="software"
      className={`${delaGothic.variable} ${zenKaku.variable}`}
    >
      <head>
        <meta name="page-type" content="software" />
        <meta name="site-kind" content="software" />
        {/* Anti-FOUC inline script executed before first render */}
        {/* Browsers blank the nonce attribute after load (nonce hiding), so skip the hydration diff. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-canvas text-text-main min-h-screen flex flex-col antialiased">
        <a href="#main-content" className="skip-to-content">
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
