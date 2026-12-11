import React, { useEffect, useState } from 'react';
import { Loader2, Play, X, Star } from 'lucide-react';
import { SeriesEpisode, SeriesInfo, StreamItem, XtreamCredentials } from '../types/iptv';
import { fetchSeriesInfo } from '../services/xtreamApi';

interface SeriesModalProps {
  series: StreamItem;
  xtreamCreds: XtreamCredentials;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onPlayEpisode: (episode: SeriesEpisode) => void;
  onClose: () => void;
}

export const SeriesModal: React.FC<SeriesModalProps> = ({
  series,
  xtreamCreds,
  isFavorite,
  onToggleFavorite,
  onPlayEpisode,
  onClose,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<SeriesInfo | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchSeriesInfo(xtreamCreds, series.streamId)
      .then((res) => {
        if (!active) return;
        setInfo(res);
        if (res.seasons.length > 0) {
          setSelectedSeason(res.seasons[0]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load series episodes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [xtreamCreds, series.streamId]);

  const episodes = info?.episodesBySeason[selectedSeason] ?? [];

  return (
    <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center pt-safe pb-safe">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#0a0f1c] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="relative p-4 border-b border-white/10 flex items-start gap-3.5">
          {(series.cover || series.logo || info?.cover) && (
            <img
              src={info?.cover || series.cover || series.logo}
              alt={series.name}
              className="h-24 w-16 rounded-xl object-cover shrink-0 bg-slate-900 border border-white/10"
            />
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-white leading-tight">{series.name}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
              {series.genre && <span>{series.genre}</span>}
              {(info?.rating || series.rating) && (
                <span className="text-amber-300 font-semibold">
                  ★ {info?.rating || series.rating}
                </span>
              )}
            </div>
            {(info?.plot || series.plot) && (
              <p className="text-xs text-slate-400 mt-1.5 line-clamp-3 leading-relaxed">
                {info?.plot || series.plot}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleFavorite}
              className="h-9 w-9 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center"
              aria-label="Toggle favorite"
            >
              <Star
                className={`h-4 w-4 ${
                  isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-slate-300"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Seasons & Episodes */}
        <div className="flex-1 overflow-y-auto p-4 thin-scrollbar">
          {loading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
              <span className="text-xs">Loading seasons &amp; episodes...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          ) : (
            <>
              {info && info.seasons.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3">
                  {info.seasons.map((seasonNum) => (
                    <button
                      key={seasonNum}
                      type="button"
                      onClick={() => setSelectedSeason(seasonNum)}
                      className={`shrink-0 min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition ${
                        selectedSeason === seasonNum
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-900 text-slate-300 border border-white/10'
                      }`}
                    >
                      Season {seasonNum}
                    </button>
                  ))}
                </div>
              )}

              {episodes.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No episodes found for Season {selectedSeason}.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {episodes.map((ep) => (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => onPlayEpisode(ep)}
                      className="w-full rounded-xl bg-slate-900/80 border border-white/10 p-3 flex items-center gap-3 text-left hover:bg-slate-800/80 active:scale-[0.99] transition"
                    >
                      <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                        <Play className="h-4 w-4 fill-current ml-0.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          E{ep.episodeNum} • {ep.title}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span className="uppercase">{ep.containerExtension}</span>
                          {ep.info?.duration && <span>• {ep.info.duration}</span>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
