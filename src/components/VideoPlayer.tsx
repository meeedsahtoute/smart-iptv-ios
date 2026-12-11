import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertTriangle,
  ArrowLeft,
  List,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PlayableMedia, StreamFormat, StreamItem } from '../types/iptv';
import { ChannelLogo } from './ChannelLogo';

interface VideoPlayerProps {
  media: PlayableMedia;
  streamFormat: StreamFormat;
  autoRetry: boolean;
  channels: StreamItem[];
  favoriteIds: Set<string>;
  onChangeFormat: (format: StreamFormat) => void;
  onSelectChannel: (item: StreamItem) => void;
  onToggleFavorite: (itemId: string) => void;
  onClose: () => void;
}

type EngineKind = 'native-hls' | 'hls.js' | 'direct';

interface WebKitVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
  webkitSupportsFullscreen?: boolean;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function looksLikeHls(url: string): boolean {
  const clean = url.split('?')[0].toLowerCase();
  return clean.endsWith('.m3u8') || clean.includes('.m3u8');
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  media,
  streamFormat,
  autoRetry,
  channels,
  favoriteIds,
  onChangeFormat,
  onSelectChannel,
  onToggleFavorite,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<WebKitVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const autoRetryTimerRef = useRef<number | null>(null);

  const [engine, setEngine] = useState<EngineKind>('native-hls');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);

  const resetHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    setControlsVisible(true);
    if (!drawerOpen) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 4200);
    }
  }, [drawerOpen]);

  useEffect(() => {
    resetHideTimer();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (autoRetryTimerRef.current) window.clearTimeout(autoRetryTimerRef.current);
    };
  }, [resetHideTimer]);

  const handleManualRetry = useCallback(() => {
    setErrorMsg(null);
    setIsBuffering(true);
    setRetryCount(0);
    setReloadNonce((n) => n + 1);
  }, []);

  // Initialize playback engine whenever URL or reloadNonce changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    setErrorMsg(null);
    setIsBuffering(true);
    setCurrentTime(0);
    setDuration(0);

    const url = media.url;
    const isHlsStream = looksLikeHls(url);
    const canPlayNativeHls = Boolean(
      video.canPlayType('application/vnd.apple.mpegurl') ||
        video.canPlayType('application/x-mpegURL')
    );

    const triggerRetryOrError = (message: string) => {
      if (autoRetry && retryCount < 2) {
        setRetryCount((c) => c + 1);
        autoRetryTimerRef.current = window.setTimeout(() => {
          setReloadNonce((n) => n + 1);
        }, 1500);
        return;
      }
      setIsBuffering(false);
      setErrorMsg(message);
    };

    const attachHlsJs = () => {
      setEngine('hls.js');
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: media.item.kind === 'live',
        backBufferLength: 30,
        maxBufferLength: 30,
        manifestLoadingTimeOut: 15000,
        fragLoadingTimeOut: 20000,
      });
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {
          setIsBuffering(false);
        });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
          triggerRetryOrError(
            'Network error loading stream. Check your connection or switch format (.m3u8 / .ts).'
          );
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          hls.destroy();
          triggerRetryOrError(
            'Stream codec or format unsupported in MSE. Try switching format or retrying.'
          );
        }
      });
    };

    // Native iOS HLS first when supported, otherwise hls.js fallback for HLS streams
    if (isHlsStream) {
      if (canPlayNativeHls) {
        setEngine('native-hls');
        video.src = url;
        video.load();
        video.play().catch(() => {
          setIsBuffering(false);
        });
      } else if (Hls.isSupported()) {
        attachHlsJs();
      } else {
        setEngine('direct');
        video.src = url;
        video.load();
      }
    } else {
      // Direct MP4 / MKV / TS stream
      setEngine('direct');
      video.src = url;
      video.load();
      video.play().catch(() => {
        setIsBuffering(false);
      });
    }

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      setErrorMsg(null);
    };
    const onCanPlay = () => setIsBuffering(false);
    const onTimeUpdate = () => setCurrentTime(video.currentTime || 0);
    const onDurationChange = () => {
      if (Number.isFinite(video.duration)) {
        setDuration(video.duration);
      }
    };
    const onError = () => {
      // If native HLS failed and hls.js is supported, fall back cleanly
      if (isHlsStream && canPlayNativeHls && Hls.isSupported() && !hlsRef.current) {
        attachHlsJs();
        return;
      }
      triggerRetryOrError(
        streamFormat === 'ts' && media.supportsFormatSwitch
          ? 'Unable to play .ts stream natively on iOS. Try switching to .m3u8 (HLS).'
          : 'Unable to play this stream. The channel may be offline or temporarily unreachable.'
      );
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('durationchange', onDurationChange);
    video.addEventListener('error', onError);

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('durationchange', onDurationChange);
      video.removeEventListener('error', onError);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
    };
  }, [media.url, reloadNonce, autoRetry, retryCount, media.item.kind, media.supportsFormatSwitch, streamFormat]);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => undefined);
    } else {
      video.pause();
    }
    resetHideTimer();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
    resetHideTimer();
  };

  const seekBy = (delta: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + delta));
    resetHideTimer();
  };

  const handleSeekBar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const target = Number(e.target.value);
    video.currentTime = target;
    setCurrentTime(target);
    resetHideTimer();
  };

  const handleFullscreen = async () => {
    const video = videoRef.current;
    const container = containerRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } catch {
      if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    }
    resetHideTimer();
  };

  const drawerChannels = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    const filtered = q
      ? channels.filter((c) => c.name.toLowerCase().includes(q))
      : channels;
    return filtered.slice(0, 120);
  }, [channels, drawerSearch]);

  const isLive = media.item.kind === 'live';
  const isFav = favoriteIds.has(media.item.id);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black flex flex-col justify-between select-none"
      onClick={() => {
        if (!drawerOpen) resetHideTimer();
      }}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        playsInline
        {...({ 'webkit-playsinline': 'true' } as React.VideoHTMLAttributes<HTMLVideoElement>)}
        autoPlay
        preload="auto"
        className="h-full w-full object-contain bg-black"
      />

      {/* Gradient Overlays when controls visible */}
      <div
        className={`pointer-events-none fixed inset-0 bg-gradient-to-b from-black/80 via-transparent to-black/85 transition-opacity duration-300 ${
          controlsVisible || errorMsg ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top Overlay Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`fixed top-0 inset-x-0 z-20 pt-safe px-4 py-3 flex items-center justify-between gap-2 transition-all duration-300 ${
          controlsVisible || errorMsg
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 shrink-0 rounded-xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center text-white active:scale-95 transition"
            aria-label="Close player"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <ChannelLogo src={media.item.logo} name={media.title} size="sm" />

          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{media.title}</p>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
              <span className="uppercase font-semibold text-cyan-300">{engine}</span>
              {media.subtitle && (
                <>
                  <span>•</span>
                  <span className="truncate">{media.subtitle}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Stream Format Switcher (.m3u8 vs .ts) for Xtream Live */}
          {media.supportsFormatSwitch && (
            <div className="flex items-center rounded-xl bg-black/60 backdrop-blur border border-white/15 p-0.5">
              {(['m3u8', 'ts'] as StreamFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    onChangeFormat(fmt);
                    resetHideTimer();
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase transition ${
                    streamFormat === fmt
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  .{fmt}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onToggleFavorite(media.item.id)}
            className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center"
            aria-label="Toggle favorite"
          >
            <Star
              className={`h-4 w-4 ${isFav ? 'fill-amber-400 text-amber-400' : 'text-white'}`}
            />
          </button>

          {channels.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(true);
                setControlsVisible(true);
              }}
              className="h-10 px-3 rounded-xl bg-white/10 backdrop-blur border border-white/15 flex items-center gap-1.5 text-xs font-semibold text-white active:scale-95 transition"
            >
              <List className="h-4 w-4" />
              <span className="hidden sm:inline">Channels</span>
            </button>
          )}
        </div>
      </div>

      {/* Center Status / Error / Playback Controls */}
      <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center px-6">
        {errorMsg ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto max-w-sm w-full rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-rose-500/30 p-5 text-center shadow-2xl"
          >
            <div className="mx-auto h-11 w-11 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-3">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-white">Playback Error</p>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{errorMsg}</p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleManualRetry}
                className="min-h-[42px] w-full rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Retry Stream</span>
              </button>

              {media.supportsFormatSwitch && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeFormat(streamFormat === 'm3u8' ? 'ts' : 'm3u8');
                    setErrorMsg(null);
                  }}
                  className="min-h-[40px] w-full rounded-xl bg-slate-800 border border-white/10 text-slate-200 font-semibold text-xs"
                >
                  Switch to .{streamFormat === 'm3u8' ? 'ts' : 'm3u8'} format
                </button>
              )}
            </div>
          </div>
        ) : isBuffering ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-black/55 backdrop-blur px-5 py-4 border border-white/10">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
            <span className="text-xs font-medium text-slate-200">
              {retryCount > 0 ? `Reconnecting (${retryCount}/2)...` : 'Buffering stream...'}
            </span>
          </div>
        ) : (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`pointer-events-auto flex items-center gap-6 transition-opacity duration-200 ${
              controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {!isLive && (
              <button
                type="button"
                onClick={() => seekBy(-10)}
                className="h-12 w-12 rounded-full bg-black/55 backdrop-blur border border-white/15 flex items-center justify-center text-white active:scale-90 transition"
                aria-label="Rewind 10 seconds"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
            )}

            <button
              type="button"
              onClick={togglePlayPause}
              className="h-16 w-16 rounded-full bg-cyan-400/95 text-slate-950 flex items-center justify-center shadow-xl shadow-cyan-500/25 active:scale-90 transition"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current ml-0.5" />
              )}
            </button>

            {!isLive && (
              <button
                type="button"
                onClick={() => seekBy(10)}
                className="h-12 w-12 rounded-full bg-black/55 backdrop-blur border border-white/15 flex items-center justify-center text-white active:scale-90 transition"
                aria-label="Forward 10 seconds"
              >
                <RotateCw className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`fixed bottom-0 inset-x-0 z-20 pb-safe px-4 py-3 flex flex-col gap-2.5 transition-all duration-300 ${
          controlsVisible || errorMsg
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        {!isLive && duration > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-slate-300 w-12 text-right">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration}
              step={1}
              value={Math.min(currentTime, duration)}
              onChange={handleSeekBar}
              className="flex-1 accent-cyan-400 h-1.5 bg-white/20 rounded-full cursor-pointer"
            />
            <span className="text-[11px] font-mono text-slate-300 w-12">
              {formatDuration(duration)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-1 text-[11px] font-bold text-rose-300">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                LIVE
              </span>
            ) : (
              <span className="text-xs font-medium text-slate-300 uppercase">
                {media.item.kind}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualRetry}
              className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center text-white"
              aria-label="Reload stream"
              title="Reload stream"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center text-white"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleFullscreen}
              className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center text-white"
              aria-label="Fullscreen"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Overlay Channel Switcher Drawer */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-80 max-w-[85vw] h-full bg-[#080d1a]/95 border-l border-white/15 pt-safe pb-safe flex flex-col shadow-2xl"
          >
            <div className="p-3.5 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-bold text-white">Switch Channel</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="h-9 w-9 rounded-lg bg-slate-900 flex items-center justify-center text-slate-300"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 border-b border-white/10">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={drawerSearch}
                  onChange={(e) => setDrawerSearch(e.target.value)}
                  placeholder="Filter channels..."
                  className="w-full min-h-[38px] rounded-xl bg-slate-950 border border-white/10 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-1.5 thin-scrollbar">
              {drawerChannels.map((ch) => {
                const isCurrent = ch.id === media.item.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      onSelectChannel(ch);
                      setDrawerOpen(false);
                    }}
                    className={`w-full rounded-xl p-2 flex items-center gap-2.5 text-left transition ${
                      isCurrent
                        ? 'bg-cyan-500/20 border border-cyan-400/50'
                        : 'bg-slate-900/60 border border-transparent hover:bg-slate-800/80'
                    }`}
                  >
                    <ChannelLogo src={ch.logo} name={ch.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">{ch.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {ch.categoryName || 'Channel'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
