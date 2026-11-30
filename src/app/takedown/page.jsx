import Link from 'next/link';
import { Mail, ArrowLeft, ExternalLink } from 'lucide-react';

export default function TakedownPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-main rounded-sm transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to home
      </Link>

      <div className="space-y-4">
        <h1 className="font-display text-3xl md:text-4xl leading-tight text-text-main">
          Takedowns and DMCA notices
        </h1>
        <p className="text-base text-text-muted leading-relaxed text-pretty max-w-[65ch]">
          ReadKomi is an ad-free, non-commercial interface built on the public MangaDex API. We
          do not host, re-encode, or store manga scans on our own servers. All content is proxied
          directly from MangaDex and MangaDex@Home volunteer nodes.
        </p>
      </div>

      <div className="space-y-6 text-base text-text-main leading-relaxed divide-y divide-subtle max-w-[65ch] border-t-2 border-ink">
        <section className="space-y-3 pt-6">
          <h2 className="font-display text-xl text-text-main">For Scanlation Groups</h2>
          <p className="text-text-muted text-pretty">
            We deeply respect scanlation groups and volunteer translators. If your scanlation group
            wishes to opt-out of having your releases displayed on this interface, we will
            immediately add your MangaDex Group UUID to our server-side blocklist (
            <code className="text-sm bg-surface border border-subtle px-1.5 py-0.5 text-text-main">
              config/blocklist.json
            </code>
            ). Once added, our proxy route handlers filter out and return HTTP 451 for any chapters
            attributed to your group.
          </p>
        </section>

        <section className="space-y-3 pt-6">
          <h2 className="font-display text-xl text-text-main">For Copyright Holders</h2>
          <p className="text-text-muted text-pretty">
            Because content is proxied upstream in real-time, the most effective way to remove content
            permanently from the network is to contact MangaDex directly per their DMCA policy at{' '}
            <a
              href="https://mangadex.org"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-brand font-bold underline underline-offset-4 hover:text-accent-hover inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-accent-brand rounded"
            >
              mangadex.org <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            .
          </p>
          <p className="text-text-muted text-pretty">
            However, we also honor direct removal requests for this specific application. Upon notice,
            we will add the requested Manga UUID to our server blocklist to completely prevent this
            service from serving metadata, covers, or chapter pages for that title.
          </p>
        </section>

        <section className="space-y-3 pt-6">
          <h2 className="font-display text-xl text-text-main">How to Submit a Removal Request</h2>
          <p className="text-text-muted">Please contact the site maintainer with the following information:</p>
          <ul className="list-disc pl-5 space-y-1 text-text-muted">
            <li>Your name, organization, or scanlation group name.</li>
            <li>The MangaDex Manga UUID or Scanlation Group UUID to be blocked.</li>
            <li>A brief statement identifying your rights or relationship to the release.</li>
          </ul>

          <div className="pt-3">
            <div className="flex items-center gap-3 p-4 border-2 border-ink bg-surface text-sm">
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-text-muted">
                Send requests as an issue on the{' '}
                <a
                  href="https://github.com/Mr-cmd-pip/readkomi/issues/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-brand font-bold underline underline-offset-4 hover:text-accent-hover"
                >
                  ReadKomi GitHub repository
                </a>
                .
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
