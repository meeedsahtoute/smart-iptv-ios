import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Star, X, Play, Film, Tv, Clapperboard } from 'lucide-react';
import { Category, MediaKind, StreamItem } from '../types/iptv';
import { ChannelLogo } from './ChannelLogo';

interface ChannelBrowserProps {
  title: string;
  kind: MediaKind | 'favorites';
  items: StreamItem[];
  categories: Category[];
  favoriteIds: Set<string>;
  onSelectItem: (item: StreamItem) => void;
  onToggleFavorite: (itemId: string) => void;
}

const PAGE_SIZE = 100;

export const ChannelBrowser: React.FC<ChannelBrowserProps> = ({
  title,
  kind,
  items,
  categories,
  favoriteIds,
  onSelectItem,
  onToggleFavorite,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset category & pagination when switching tabs
  useEffect(() => {
    setSelectedCategory('ALL');
    setSearchQuery('');
    setVisibleLimit(PAGE_SIZE);
  }, [kind]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [selectedCategory, searchQuery]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'ALL' && item.categoryId !== selectedCategory) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, selectedCategory, searchQuery]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleLimit),
    [filteredItems, visibleLimit]
  );

  // Infinite incremental reveal for huge IPTV lists (10k+ channels)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || visibleLimit >= filteredItems.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleLimit((prev) => prev + PAGE_SIZE);
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleLimit, filteredItems.length]);

  const isPosterGrid = kind === 'vod' || kind === 'series';

  const EmptyIcon =
    kind === 'vod' ? Film : kind === 'series' ? Clapperboard : kind === 'favorites' ? Star : Tv;

  return (
    <div className="flex flex-col h-full">
      {/* Sticky Search & Category Filter Header */}
      <div className="sticky top-0 z-20 bg-[#05070d]/95 backdrop-blur-xl border-b border-white/10 pt-safe">
        <div className="px-4 pt-3 pb-2.5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-tight text-white">{title}</h1>
            <span className="text-xs font-medium text-slate-400 bg-slate-900 border border-white/10 rounded-full px-2.5 py-1">
              {filteredItems.length.toLocaleString()} items
            </span>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}...`}
              className="w-full min-h-[42px] rounded-xl bg-slate-900/90 border border-white/10 pl-10 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition ${
                  selectedCategory === 'ALL'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm shadow-cyan-400/30'
                    : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition whitespace-nowrap ${
                    selectedCategory === cat.id
                      ? 'bg-cyan-400 text-slate-950 shadow-sm shadow-cyan-400/30'
                      : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Content List / Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-3 pb-28">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-6">
            <div className="h-14 w-14 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-center text-slate-500 mb-3">
              <EmptyIcon className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold text-slate-200">No {title} Found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              {kind === 'favorites'
                ? 'Tap the star icon on any channel, movie, or series to pin it here.'
                : searchQuery
                  ? 'Try clearing your search or selecting a different category.'
                  : 'This provider did not return items in this section.'}
            </p>
          </div>
        ) : isPosterGrid ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {visibleItems.map((item) => {
              const isFav = favoriteIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="group relative rounded-2xl bg-slate-900/75 border border-white/10 overflow-hidden flex flex-col active:scale-[0.98] transition"
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="relative aspect-[2/3] w-full bg-slate-950 overflow-hidden text-left"
                  >
                    {item.logo || item.cover ? (
                      <img
                        src={item.logo || item.cover}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/30" />

                    {item.rating && Number(item.rating) > 0 && (
                      <span className="absolute top-2 left-2 rounded-md bg-black/75 backdrop-blur px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-white/10">
                        ★ {item.rating}
                      </span>
                    )}

                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                      <div className="h-11 w-11 rounded-full bg-cyan-400/90 text-slate-950 flex items-center justify-center shadow-lg">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className="absolute top-2 right-2 h-8 w-8 rounded-full bg-black/70 backdrop-blur border border-white/10 flex items-center justify-center active:scale-90 transition"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        isFav ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="p-2.5 text-left"
                  >
                    <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                      {item.name}
                    </p>
                    {item.categoryName && (
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">
                        {item.categoryName}
                      </p>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleItems.map((item) => {
              const isFav = favoriteIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl bg-slate-900/70 border border-white/10 p-2.5 active:bg-slate-800/80 transition"
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="flex-1 flex items-center gap-3 min-w-0 text-left"
                  >
                    <ChannelLogo src={item.logo} name={item.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {item.streamNum !== undefined && (
                          <span className="text-[10px] font-mono text-cyan-400/90 bg-cyan-500/10 px-1.5 py-0.5 rounded">
                            {item.streamNum}
                          </span>
                        )}
                        <p className="text-sm font-semibold text-white truncate">
                          {item.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                        <span className="truncate">{item.categoryName || 'General'}</span>
                        {kind === 'favorites' && (
                          <span className="uppercase text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                            {item.kind}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-800 active:scale-90 transition"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        isFav ? 'fill-amber-400 text-amber-400' : 'text-slate-500'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {visibleLimit < filteredItems.length && (
          <div ref={sentinelRef} className="py-6 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
              className="rounded-xl bg-slate-900 border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300"
            >
              Load more ({filteredItems.length - visibleLimit} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
