import MangaCard from './MangaCard';

const GRID = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8';

export default function MangaGrid({ mangaList = [], loading = false, count = 12 }) {
  if (loading) {
    return (
      <div className={GRID} aria-busy="true" aria-label="Loading titles">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2.5">
            <div className="panel tone aspect-[2/3] w-full border-subtle" />
            <div className="space-y-1.5">
              <div className="h-3.5 bg-skeleton-bg w-5/6" />
              <div className="h-3 bg-skeleton-bg w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!mangaList || mangaList.length === 0) {
    return (
      <div className="py-16 px-6 border-2 border-dashed border-strong">
        <p className="font-display text-lg text-text-main">No titles match</p>
        <p className="text-sm text-text-muted mt-2">
          Remove a filter or try a shorter search to see more titles.
        </p>
      </div>
    );
  }

  return (
    <div className={GRID}>
      {mangaList.map((manga) => (
        <MangaCard key={manga.id} manga={manga} />
      ))}
    </div>
  );
}
