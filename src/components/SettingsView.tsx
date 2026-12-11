import React from 'react';
import { Capacitor } from '@capacitor/core';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  Wifi,
} from 'lucide-react';
import { PlayerSettings, SavedProfile, StreamFormat } from '../types/iptv';
import { getOrCreateDeviceIdentity } from '../services/storage';

interface SettingsViewProps {
  activeProfile: SavedProfile;
  savedProfiles: SavedProfile[];
  settings: PlayerSettings;
  counts: { live: number; vod: number; series: number };
  isRefreshing: boolean;
  onRefreshCatalog: () => void;
  onSwitchProfile: (profile: SavedProfile) => void;
  onDeleteProfile: (profileId: string) => void;
  onOpenAddAccount: () => void;
  onUpdateSettings: (next: PlayerSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeProfile,
  savedProfiles,
  settings,
  counts,
  isRefreshing,
  onRefreshCatalog,
  onSwitchProfile,
  onDeleteProfile,
  onOpenAddAccount,
  onUpdateSettings,
}) => {
  const device = getOrCreateDeviceIdentity();
  const isNative = Capacitor.isNativePlatform();

  return (
    <div className="h-full overflow-y-auto pt-safe pb-28">
      <div className="mx-auto max-w-2xl px-4 py-4 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight text-white">
            Settings &amp; Accounts
          </h1>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={onRefreshCatalog}
            className="min-h-[38px] px-3 rounded-xl bg-slate-900 border border-white/10 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 active:scale-95 disabled:opacity-50 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Reload Playlist</span>
          </button>
        </div>

        {/* Active Account Status */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">{activeProfile.name}</p>
                <p className="text-[11px] text-slate-400 uppercase font-medium">
                  {activeProfile.type === 'active_code'
                    ? `Smart+ Code (${activeProfile.activeCode || 'Active'})`
                    : activeProfile.type === 'xtream'
                      ? 'Xtream Codes API'
                      : 'M3U Playlist'}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              {activeProfile.userInfo?.status || 'Active'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl bg-slate-950/80 border border-white/5 p-2.5 text-center">
              <p className="text-base font-bold text-white">{counts.live.toLocaleString()}</p>
              <p className="text-[10px] text-slate-400 uppercase">Live TV</p>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/5 p-2.5 text-center">
              <p className="text-base font-bold text-white">{counts.vod.toLocaleString()}</p>
              <p className="text-[10px] text-slate-400 uppercase">Movies</p>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/5 p-2.5 text-center">
              <p className="text-base font-bold text-white">{counts.series.toLocaleString()}</p>
              <p className="text-[10px] text-slate-400 uppercase">Series</p>
            </div>
          </div>

          {activeProfile.userInfo && (
            <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-white/10">
              <div>
                <span className="text-slate-500">Expires: </span>
                <span className="text-slate-200 font-medium">
                  {activeProfile.userInfo.expDate || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Connections: </span>
                <span className="text-slate-200 font-medium">
                  {activeProfile.userInfo.activeCons ?? '0'} /{' '}
                  {activeProfile.userInfo.maxConnections ?? '∞'}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Playback Settings */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex flex-col gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Playback Engine (iOS Optimized)
          </h2>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Xtream Live Stream Format</p>
              <p className="text-xs text-slate-400">
                <code className="text-cyan-300">.m3u8</code> works natively with iOS AVPlayer / HLS.
              </p>
            </div>
            <div className="flex rounded-xl bg-slate-950 border border-white/10 p-1">
              {(['m3u8', 'ts'] as StreamFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, preferredFormat: fmt })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                    settings.preferredFormat === fmt
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400'
                  }`}
                >
                  .{fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div>
              <p className="text-sm font-semibold text-white">Auto-Retry Dropped Streams</p>
              <p className="text-xs text-slate-400">
                Automatically reconnect up to 2 times on transient errors.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ ...settings, autoRetry: !settings.autoRetry })
              }
              className={`h-7 w-12 rounded-full p-1 transition ${
                settings.autoRetry ? 'bg-cyan-400' : 'bg-slate-700'
              }`}
              aria-label="Toggle auto-retry"
            >
              <div
                className={`h-5 w-5 rounded-full bg-slate-950 transition-transform ${
                  settings.autoRetry ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Saved Profiles */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Profiles ({savedProfiles.length})
            </h2>
            <button
              type="button"
              onClick={onOpenAddAccount}
              className="min-h-[34px] px-3 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-xs font-semibold text-cyan-300 flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Account / Code</span>
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {savedProfiles.map((p) => {
              const isCurrent = p.id === activeProfile.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                    isCurrent
                      ? 'bg-cyan-500/10 border-cyan-400/40'
                      : 'bg-slate-950/70 border-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCurrent) onSwitchProfile(p);
                    }}
                    className="flex-1 text-left flex items-center gap-2.5 min-w-0"
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        isCurrent ? 'text-cyan-400' : 'text-slate-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400 uppercase">
                        {p.type.replace('_', ' ')}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteProfile(p.id)}
                    className="h-9 w-9 shrink-0 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center"
                    aria-label={`Remove ${p.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Device & Capacitor Diagnostics */}
        <section className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex flex-col gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-slate-200 font-semibold mb-1">
            <Smartphone className="h-4 w-4 text-cyan-400" />
            <span>Device &amp; iOS Runtime</span>
          </div>
          <div className="flex justify-between">
            <span>App Bundle ID</span>
            <span className="font-mono text-slate-200">com.assahtout.smartiptv</span>
          </div>
          <div className="flex justify-between">
            <span>Device ID</span>
            <span className="font-mono text-slate-200">{device.deviceId}</span>
          </div>
          <div className="flex justify-between">
            <span>Virtual MAC</span>
            <span className="font-mono text-cyan-300">{device.macAddress}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="flex items-center gap-1">
              <Wifi className="h-3.5 w-3.5 text-slate-500" /> HTTP Transport
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isNative ? 'Native CapacitorHttp (CORS Bypass)' : 'Web Fetch Fallback'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
