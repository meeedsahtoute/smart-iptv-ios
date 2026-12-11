import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  Server,
  ListMusic,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  Tv2,
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  ArrowLeft,
  PlayCircle,
} from 'lucide-react';
import { ActiveCodeMapping, ProfileType, SavedProfile } from '../types/iptv';
import {
  deleteCodeMapping,
  getCodeMappings,
  getOrCreateDeviceIdentity,
  getSavedActivationEndpoint,
  saveCodeMapping,
  setSavedActivationEndpoint,
} from '../services/storage';

const DEMO_M3U_SAMPLE = `#EXTM3U
#EXTINF:-1 tvg-id="MuxTest" tvg-logo="https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/240px-Cat03.jpg" group-title="Demo Streams",Big Buck Bunny (HLS)
https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8
#EXTINF:-1 tvg-id="Sintel" group-title="Demo Streams",Sintel 4K Test (HLS)
https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8
#EXTINF:-1 tvg-id="TearsOfSteel" group-title="Sci-Fi & Movies",Tears of Steel (HLS)
https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8
#EXTINF:-1 tvg-id="AppleBipBop" group-title="Test Feeds",Apple BipBop Multi-Audio
https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8
`;

export interface LoginSubmission {
  mode: ProfileType;
  profileName?: string;
  activeCode?: string;
  activationEndpoint?: string;
  serverUrl?: string;
  username?: string;
  password?: string;
  m3uMode?: 'url' | 'raw';
  m3uUrl?: string;
  m3uRaw?: string;
}

interface LoginScreenProps {
  savedProfiles: SavedProfile[];
  isLoading: boolean;
  error: string | null;
  canCancel?: boolean;
  onCancel?: () => void;
  onSubmit: (payload: LoginSubmission) => void;
  onSelectSavedProfile: (profile: SavedProfile) => void;
  onDeleteSavedProfile: (profileId: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  savedProfiles,
  isLoading,
  error,
  canCancel,
  onCancel,
  onSubmit,
  onSelectSavedProfile,
  onDeleteSavedProfile,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileType>('active_code');
  const device = useMemo(() => getOrCreateDeviceIdentity(), []);
  const [copiedId, setCopiedId] = useState(false);

  // Active Code state
  const [activeCode, setActiveCode] = useState('');
  const [codeProfileName, setCodeProfileName] = useState('');
  const [showEndpointConfig, setShowEndpointConfig] = useState(false);
  const [activationEndpoint, setActivationEndpoint] = useState(() =>
    getSavedActivationEndpoint()
  );
  const [mappings, setMappings] = useState<ActiveCodeMapping[]>(() => getCodeMappings());

  // Manual code mapping form
  const [mapCode, setMapCode] = useState('');
  const [mapMode, setMapMode] = useState<'xtream' | 'm3u'>('xtream');
  const [mapLabel, setMapLabel] = useState('');
  const [mapServerUrl, setMapServerUrl] = useState('');
  const [mapUser, setMapUser] = useState('');
  const [mapPass, setMapPass] = useState('');
  const [mapM3uUrl, setMapM3uUrl] = useState('');

  // Xtream state
  const [xtreamLabel, setXtreamLabel] = useState('');
  const [xtreamUrl, setXtreamUrl] = useState('');
  const [xtreamUser, setXtreamUser] = useState('');
  const [xtreamPass, setXtreamPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // M3U state
  const [m3uLabel, setM3uLabel] = useState('');
  const [m3uMode, setM3uMode] = useState<'url' | 'raw'>('url');
  const [m3uUrl, setM3uUrl] = useState('');
  const [m3uRaw, setM3uRaw] = useState('');

  const handleCopyMac = async () => {
    try {
      await navigator.clipboard.writeText(device.macAddress);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveMapping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapCode.trim()) return;
    if (mapMode === 'xtream' && (!mapServerUrl.trim() || !mapUser.trim() || !mapPass.trim())) {
      return;
    }
    if (mapMode === 'm3u' && !mapM3uUrl.trim()) return;

    const updated = saveCodeMapping({
      code: mapCode.trim().toUpperCase(),
      label: mapLabel.trim() || undefined,
      mode: mapMode,
      serverUrl: mapMode === 'xtream' ? mapServerUrl.trim() : undefined,
      username: mapMode === 'xtream' ? mapUser.trim() : undefined,
      password: mapMode === 'xtream' ? mapPass.trim() : undefined,
      m3uUrl: mapMode === 'm3u' ? mapM3uUrl.trim() : undefined,
    });
    setMappings(updated);
    setActiveCode(mapCode.trim().toUpperCase());
    setMapCode('');
    setMapLabel('');
    setMapServerUrl('');
    setMapUser('');
    setMapPass('');
    setMapM3uUrl('');
  };

  const handleDeleteMapping = (code: string) => {
    setMappings(deleteCodeMapping(code));
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'active_code') {
      setSavedActivationEndpoint(activationEndpoint);
      onSubmit({
        mode: 'active_code',
        profileName: codeProfileName.trim() || undefined,
        activeCode: activeCode.trim(),
        activationEndpoint: activationEndpoint.trim(),
      });
    } else if (activeTab === 'xtream') {
      onSubmit({
        mode: 'xtream',
        profileName: xtreamLabel.trim() || undefined,
        serverUrl: xtreamUrl.trim(),
        username: xtreamUser.trim(),
        password: xtreamPass.trim(),
      });
    } else {
      onSubmit({
        mode: 'm3u',
        profileName: m3uLabel.trim() || undefined,
        m3uMode,
        m3uUrl: m3uUrl.trim(),
        m3uRaw: m3uRaw.trim(),
      });
    }
  };

  const handleLoadDemo = () => {
    setActiveTab('m3u');
    setM3uMode('raw');
    setM3uLabel('Demo Public HLS');
    setM3uRaw(DEMO_M3U_SAMPLE);
  };

  return (
    <div className="min-h-full w-full bg-[#05070d] text-slate-100 flex flex-col pt-safe pb-safe">
      {/* Ambient top glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-cyan-500/12 via-blue-600/5 to-transparent" />

      <div className="relative z-10 mx-auto w-full max-w-lg flex-1 px-4 py-6 flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="h-10 w-10 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-center text-slate-300 active:scale-95 transition"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Tv2 className="h-6 w-6 text-slate-950" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">SmartIPTV</h1>
              <p className="text-xs text-slate-400">iOS Hybrid HLS &amp; Xtream Player</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyMac}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-white/10 px-3 py-2 text-[11px] font-mono text-slate-300 active:scale-95 transition"
            title="Tap to copy MAC address"
          >
            <span className="text-slate-500">MAC</span>
            <span className="text-cyan-300">{device.macAddress}</span>
            {copiedId ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
        </div>

        {/* Saved Profiles Quick Switcher */}
        {savedProfiles.length > 0 && (
          <section className="rounded-2xl bg-slate-900/70 border border-white/10 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Saved Playlists &amp; Codes
              </span>
              <span className="text-[11px] text-slate-500">
                {savedProfiles.length} saved
              </span>
            </div>
            <div className="flex flex-col gap-2 max-h-44 overflow-y-auto thin-scrollbar">
              {savedProfiles.map((profile) => (
                <div
                  key={profile.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 border border-white/5 px-3 py-2.5"
                >
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => onSelectSavedProfile(profile)}
                    className="flex-1 text-left flex items-center gap-3 min-w-0 active:opacity-80"
                  >
                    <div className="h-9 w-9 shrink-0 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                      <PlayCircle className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {profile.name}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="uppercase font-medium text-cyan-400">
                          {profile.type === 'active_code'
                            ? 'Smart+ Code'
                            : profile.type === 'xtream'
                              ? 'Xtream'
                              : 'M3U'}
                        </span>
                        {profile.userInfo?.expDate && (
                          <span>• Exp: {profile.userInfo.expDate}</span>
                        )}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedProfile(profile.id)}
                    className="h-9 w-9 shrink-0 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition"
                    aria-label={`Delete ${profile.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3-Tab Mode Switcher */}
        <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-1.5 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('active_code')}
            className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'active_code'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>Active Code</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('xtream')}
            className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'xtream'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="h-4 w-4 shrink-0" />
            <span>Xtream API</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('m3u')}
            className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'm3u'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListMusic className="h-4 w-4 shrink-0" />
            <span>M3U / M3U8</span>
          </button>
        </div>

        {/* Main Form Card */}
        <form
          onSubmit={handleSubmitForm}
          className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 flex flex-col gap-4 shadow-xl"
        >
          {activeTab === 'active_code' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Smart+ / Smart X2 Active Code
                  </label>
                  <span className="text-[11px] text-cyan-400 font-mono">
                    ID: {device.deviceId}
                  </span>
                </div>
                <input
                  type="text"
                  value={activeCode}
                  onChange={(e) => setActiveCode(e.target.value.toUpperCase())}
                  placeholder="e.g. 8842-9910 or SMART2026"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full min-h-[52px] rounded-xl bg-slate-950 border border-white/15 px-4 text-center text-lg font-mono font-bold tracking-[0.18em] text-white placeholder:text-slate-600 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Profile Name (Optional)
                </label>
                <input
                  type="text"
                  value={codeProfileName}
                  onChange={(e) => setCodeProfileName(e.target.value)}
                  placeholder="Living Room TV"
                  className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              {/* Expandable Server / Activation Endpoint Configuration */}
              <div className="rounded-xl bg-slate-950/70 border border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowEndpointConfig((v) => !v)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-slate-300"
                >
                  <span>Server / Activation Endpoint &amp; Local Code Map</span>
                  {showEndpointConfig ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>

                {showEndpointConfig && (
                  <div className="border-t border-white/10 p-3.5 flex flex-col gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Activation API Endpoint URL
                      </label>
                      <input
                        type="url"
                        value={activationEndpoint}
                        onChange={(e) => setActivationEndpoint(e.target.value)}
                        placeholder="https://your-panel.com/api/activate"
                        autoCapitalize="none"
                        autoCorrect="off"
                        className="w-full min-h-[42px] rounded-lg bg-slate-900 border border-white/10 px-3 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Sends <code className="text-slate-300">{`{ code, mac, device_id }`}</code>{' '}
                        and resolves Xtream credentials or an M3U URL.
                      </p>
                    </div>

                    {/* Built-in Manual Code-to-Credentials Mapping */}
                    <div className="border-t border-white/10 pt-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                          Manual Code-to-Credentials Mapping
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {mappings.length} bound
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 rounded-xl bg-slate-900/70 p-2.5 border border-white/5">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={mapCode}
                            onChange={(e) => setMapCode(e.target.value.toUpperCase())}
                            placeholder="Code (e.g. PRO99)"
                            className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs font-mono text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                          />
                          <select
                            value={mapMode}
                            onChange={(e) => setMapMode(e.target.value as 'xtream' | 'm3u')}
                            className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                          >
                            <option value="xtream">Resolve to Xtream</option>
                            <option value="m3u">Resolve to M3U URL</option>
                          </select>
                        </div>

                        <input
                          type="text"
                          value={mapLabel}
                          onChange={(e) => setMapLabel(e.target.value)}
                          placeholder="Display Label (optional)"
                          className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                        />

                        {mapMode === 'xtream' ? (
                          <>
                            <input
                              type="url"
                              value={mapServerUrl}
                              onChange={(e) => setMapServerUrl(e.target.value)}
                              placeholder="http://server.example.com:8080"
                              className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={mapUser}
                                onChange={(e) => setMapUser(e.target.value)}
                                placeholder="Username"
                                className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                              />
                              <input
                                type="password"
                                value={mapPass}
                                onChange={(e) => setMapPass(e.target.value)}
                                placeholder="Password"
                                className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                              />
                            </div>
                          </>
                        ) : (
                          <input
                            type="url"
                            value={mapM3uUrl}
                            onChange={(e) => setMapM3uUrl(e.target.value)}
                            placeholder="http://example.com/playlist.m3u8"
                            className="min-h-[38px] rounded-lg bg-slate-950 border border-white/10 px-2.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                          />
                        )}

                        <button
                          type="button"
                          onClick={handleSaveMapping}
                          className="min-h-[38px] rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Save Local Code Mapping
                        </button>
                      </div>

                      {mappings.length > 0 && (
                        <div className="mt-2.5 flex flex-col gap-1.5">
                          {mappings.map((m) => (
                            <div
                              key={m.code}
                              className="flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-2 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => setActiveCode(m.code)}
                                className="text-left flex items-center gap-2 min-w-0"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                <span className="font-mono font-bold text-white">{m.code}</span>
                                <span className="text-slate-400 truncate">
                                  ({m.mode === 'xtream' ? m.serverUrl : 'M3U'})
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMapping(m.code)}
                                className="text-slate-500 hover:text-rose-400 p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'xtream' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Playlist Name (Optional)
                </label>
                <input
                  type="text"
                  value={xtreamLabel}
                  onChange={(e) => setXtreamLabel(e.target.value)}
                  placeholder="My Xtream Provider"
                  className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Server URL
                </label>
                <input
                  type="url"
                  value={xtreamUrl}
                  onChange={(e) => setXtreamUrl(e.target.value)}
                  placeholder="http://domain.com:8080"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    value={xtreamUser}
                    onChange={(e) => setXtreamUser(e.target.value)}
                    placeholder="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={xtreamPass}
                      onChange={(e) => setXtreamPass(e.target.value)}
                      placeholder="password"
                      required
                      className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 pl-3.5 pr-11 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-200"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'm3u' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Playlist Name (Optional)
                </label>
                <input
                  type="text"
                  value={m3uLabel}
                  onChange={(e) => setM3uLabel(e.target.value)}
                  placeholder="Sports & News M3U"
                  className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setM3uMode('url')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
                    m3uMode === 'url'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Remote M3U URL
                </button>
                <button
                  type="button"
                  onClick={() => setM3uMode('raw')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
                    m3uMode === 'raw'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Paste M3U Text
                </button>
              </div>

              {m3uMode === 'url' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    M3U / M3U8 Playlist URL
                  </label>
                  <input
                    type="url"
                    value={m3uUrl}
                    onChange={(e) => setM3uUrl(e.target.value)}
                    placeholder="https://example.com/playlist.m3u8"
                    autoCapitalize="none"
                    autoCorrect="off"
                    required
                    className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Raw #EXTM3U Content
                  </label>
                  <textarea
                    rows={5}
                    value={m3uRaw}
                    onChange={(e) => setM3uRaw(e.target.value)}
                    placeholder={`#EXTM3U\n#EXTINF:-1 group-title="News",Channel Name\nhttp://stream-url/live.m3u8`}
                    required
                    className="w-full rounded-xl bg-slate-950 border border-white/10 p-3 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              )}
            </>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="min-h-[48px] w-full rounded-xl bg-gradient-to-r from-cyan-400 via-cyan-500 to-blue-600 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 transition"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Connecting &amp; Loading Playlist...</span>
              </>
            ) : (
              <span>
                {activeTab === 'active_code'
                  ? 'Activate & Connect'
                  : activeTab === 'xtream'
                    ? 'Sign In with Xtream'
                    : 'Load M3U Playlist'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleLoadDemo}
            className="min-h-[40px] w-full rounded-xl bg-slate-800/70 border border-white/10 text-xs font-medium text-slate-300 flex items-center justify-center gap-1.5 hover:bg-slate-800 active:scale-[0.99] transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            <span>Prefill Public Test HLS Streams (Demo)</span>
          </button>
        </form>

        <p className="text-center text-[11px] text-slate-500 px-2 pb-2">
          Native <code className="text-slate-400">CapacitorHttp</code> enabled for iOS CORS bypass
          &amp; background audio support.
        </p>
      </div>
    </div>
  );
};
