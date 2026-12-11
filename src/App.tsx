import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clapperboard, Film, Loader2, Settings, Star, Tv } from 'lucide-react';
import {
  AppTab,
  CatalogData,
  PlayableMedia,
  PlayerSettings,
  SavedProfile,
  SeriesEpisode,
  StreamFormat,
  StreamItem,
} from './types/iptv';
import {
  deleteProfile,
  getActiveProfileId,
  getPlayerSettings,
  getProfileFavorites,
  getSavedProfiles,
  pushProfileRecent,
  savePlayerSettings,
  saveProfile,
  setActiveProfileId,
  toggleProfileFavorite,
} from './services/storage';
import {
  authenticateXtream,
  buildXtreamEpisodeUrl,
  buildXtreamStreamUrl,
  fetchXtreamCatalog,
  normalizeServerUrl,
} from './services/xtreamApi';
import { parseM3uPlaylist } from './services/m3uParser';
import { httpGetText } from './services/http';
import { normalizeActiveCode, resolveActiveCode } from './services/activeCode';
import { LoginScreen, LoginSubmission } from './components/LoginScreen';
import { ChannelBrowser } from './components/ChannelBrowser';
import { SeriesModal } from './components/SeriesModal';
import { VideoPlayer } from './components/VideoPlayer';
import { SettingsView } from './components/SettingsView';

const EMPTY_CATALOG: CatalogData = {
  liveCategories: [],
  liveStreams: [],
  vodCategories: [],
  vodStreams: [],
  seriesCategories: [],
  seriesStreams: [],
};

export default function App() {
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>(() =>
    getSavedProfiles()
  );
  const [activeProfile, setActiveProfile] = useState<SavedProfile | null>(null);
  const [catalog, setCatalog] = useState<CatalogData>(EMPTY_CATALOG);
  const [activeTab, setActiveTab] = useState<AppTab>('live');
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [settings, setSettings] = useState<PlayerSettings>(() => getPlayerSettings());

  const [selectedSeries, setSelectedSeries] = useState<StreamItem | null>(null);
  const [playingMedia, setPlayingMedia] = useState<PlayableMedia | null>(null);

  const loadCatalogForProfile = useCallback(async (profile: SavedProfile) => {
    let nextProfile = { ...profile, lastUsedAt: Date.now() };
    let nextCatalog: CatalogData = EMPTY_CATALOG;

    if (profile.xtream) {
      const userInfo = await authenticateXtream(profile.xtream);
      nextProfile = { ...nextProfile, userInfo };
      nextCatalog = await fetchXtreamCatalog(profile.xtream);
    } else if (profile.m3uUrl) {
      const raw = await httpGetText(profile.m3uUrl);
      nextCatalog = parseM3uPlaylist(raw);
    } else if (profile.m3uRaw) {
      nextCatalog = parseM3uPlaylist(profile.m3uRaw);
    } else {
      throw new Error('Saved profile is missing connection details.');
    }

    const updatedProfiles = saveProfile(nextProfile);
    setSavedProfiles(updatedProfiles);
    setActiveProfile(nextProfile);
    setCatalog(nextCatalog);
    setFavoriteIds(getProfileFavorites(nextProfile.id));

    // Automatically land on a populated tab if Live TV is empty (e.g. VOD-only M3U)
    if (nextCatalog.liveStreams.length > 0) {
      setActiveTab('live');
    } else if (nextCatalog.vodStreams.length > 0) {
      setActiveTab('vod');
    } else if (nextCatalog.seriesStreams.length > 0) {
      setActiveTab('series');
    } else {
      setActiveTab('live');
    }
  }, []);

  // Bootstrap last active profile if available
  useEffect(() => {
    const activeId = getActiveProfileId();
    const initialProfiles = getSavedProfiles();
    const match = initialProfiles.find((p) => p.id === activeId) ?? null;

    if (!match) {
      setIsBootstrapping(false);
      return;
    }

    loadCatalogForProfile(match)
      .catch((err) => {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to reconnect to your saved playlist.'
        );
        setActiveProfile(null);
      })
      .finally(() => {
        setIsBootstrapping(false);
      });
  }, [loadCatalogForProfile]);

  const handleLoginSubmit = async (payload: LoginSubmission) => {
    setIsLoading(true);
    setAuthError(null);

    try {
      const now = Date.now();
      let profile: SavedProfile;

      if (payload.mode === 'active_code') {
        const normalizedCode = normalizeActiveCode(payload.activeCode || '');
        const resolved = await resolveActiveCode(
          normalizedCode,
          payload.activationEndpoint
        );
        profile = {
          id: `prof_${now}`,
          name:
            payload.profileName ||
            resolved.label ||
            `Smart+ ${normalizedCode}`,
          type: 'active_code',
          activeCode: normalizedCode,
          activationEndpoint: payload.activationEndpoint,
          deviceId: resolved.device.deviceId,
          macAddress: resolved.device.macAddress,
          xtream: resolved.xtream,
          m3uUrl: resolved.m3uUrl,
          createdAt: now,
          lastUsedAt: now,
        };
      } else if (payload.mode === 'xtream') {
        if (!payload.serverUrl || !payload.username || !payload.password) {
          throw new Error('Please fill in Server URL, Username, and Password.');
        }
        const normalizedUrl = normalizeServerUrl(payload.serverUrl);
        profile = {
          id: `prof_${now}`,
          name: payload.profileName || new URL(normalizedUrl).hostname,
          type: 'xtream',
          xtream: {
            serverUrl: normalizedUrl,
            username: payload.username,
            password: payload.password,
          },
          createdAt: now,
          lastUsedAt: now,
        };
      } else {
        if (payload.m3uMode === 'url') {
          if (!payload.m3uUrl) {
            throw new Error('Please provide a valid M3U / M3U8 URL.');
          }
          profile = {
            id: `prof_${now}`,
            name: payload.profileName || 'M3U Playlist',
            type: 'm3u',
            m3uUrl: payload.m3uUrl,
            createdAt: now,
            lastUsedAt: now,
          };
        } else {
          if (!payload.m3uRaw) {
            throw new Error('Please paste your M3U playlist content.');
          }
          profile = {
            id: `prof_${now}`,
            name: payload.profileName || 'Custom M3U List',
            type: 'm3u',
            m3uRaw: payload.m3uRaw,
            createdAt: now,
            lastUsedAt: now,
          };
        }
      }

      await loadCatalogForProfile(profile);
      setShowLoginModal(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to connect.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectSavedProfile = async (profile: SavedProfile) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      await loadCatalogForProfile(profile);
      setShowLoginModal(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load playlist.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteProfile = (profileId: string) => {
    const remaining = deleteProfile(profileId);
    setSavedProfiles(remaining);
    if (activeProfile?.id === profileId) {
      setActiveProfile(null);
      setCatalog(EMPTY_CATALOG);
      setActiveProfileId(null);
      setShowLoginModal(false);
    }
  };

  const handleToggleFavorite = (itemId: string) => {
    if (!activeProfile) return;
    const updated = toggleProfileFavorite(activeProfile.id, itemId);
    setFavoriteIds(updated);
  };

  const handleUpdateSettings = (next: PlayerSettings) => {
    setSettings(next);
    savePlayerSettings(next);
  };

  const playStreamItem = useCallback(
    (item: StreamItem, formatOverride?: StreamFormat) => {
      if (!activeProfile) return;

      if (item.kind === 'series' && activeProfile.xtream && !item.streamUrl) {
        setSelectedSeries(item);
        return;
      }

      const fmt = formatOverride ?? settings.preferredFormat;
      let url = item.streamUrl || '';
      let supportsFormatSwitch = false;

      if (!url && activeProfile.xtream) {
        url = buildXtreamStreamUrl(activeProfile.xtream, item, fmt);
        supportsFormatSwitch = item.kind === 'live';
      }

      if (!url) return;

      pushProfileRecent(activeProfile.id, item.id);
      setPlayingMedia({
        item,
        url,
        title: item.name,
        subtitle: item.categoryName,
        supportsFormatSwitch,
      });
    },
    [activeProfile, settings.preferredFormat]
  );

  const handlePlaySeriesEpisode = (episode: SeriesEpisode) => {
    if (!activeProfile?.xtream || !selectedSeries) return;
    const url = buildXtreamEpisodeUrl(activeProfile.xtream, episode);
    pushProfileRecent(activeProfile.id, selectedSeries.id);
    setPlayingMedia({
      item: selectedSeries,
      url,
      title: `${selectedSeries.name} • S${episode.season}E${episode.episodeNum}`,
      subtitle: episode.title,
      supportsFormatSwitch: false,
      episode,
    });
    setSelectedSeries(null);
  };

  const handleChangePlayerFormat = (fmt: StreamFormat) => {
    const nextSettings = { ...settings, preferredFormat: fmt };
    handleUpdateSettings(nextSettings);

    if (playingMedia && activeProfile?.xtream && playingMedia.supportsFormatSwitch) {
      const nextUrl = buildXtreamStreamUrl(activeProfile.xtream, playingMedia.item, fmt);
      setPlayingMedia({
        ...playingMedia,
        url: nextUrl,
      });
    }
  };

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const allItems = useMemo(
    () => [
      ...catalog.liveStreams,
      ...catalog.vodStreams,
      ...catalog.seriesStreams,
    ],
    [catalog]
  );

  const favoriteItems = useMemo(
    () => allItems.filter((item) => favoriteSet.has(item.id)),
    [allItems, favoriteSet]
  );

  if (isBootstrapping) {
    return (
      <div className="h-full w-full bg-[#05070d] flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
        <p className="text-xs font-medium tracking-wide text-slate-400">
          Restoring SmartIPTV session...
        </p>
      </div>
    );
  }

  if (!activeProfile || showLoginModal) {
    return (
      <LoginScreen
        savedProfiles={savedProfiles}
        isLoading={isLoading}
        error={authError}
        canCancel={Boolean(activeProfile)}
        onCancel={() => {
          setAuthError(null);
          setShowLoginModal(false);
        }}
        onSubmit={handleLoginSubmit}
        onSelectSavedProfile={handleSelectSavedProfile}
        onDeleteSavedProfile={handleDeleteProfile}
      />
    );
  }

  return (
    <div className="h-full w-full bg-[#05070d] text-slate-100 flex flex-col overflow-hidden">
      {/* Active View */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'live' && (
          <ChannelBrowser
            title="Live TV"
            kind="live"
            items={catalog.liveStreams}
            categories={catalog.liveCategories}
            favoriteIds={favoriteSet}
            onSelectItem={(item) => playStreamItem(item)}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'vod' && (
          <ChannelBrowser
            title="Movies (VOD)"
            kind="vod"
            items={catalog.vodStreams}
            categories={catalog.vodCategories}
            favoriteIds={favoriteSet}
            onSelectItem={(item) => playStreamItem(item)}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'series' && (
          <ChannelBrowser
            title="Series"
            kind="series"
            items={catalog.seriesStreams}
            categories={catalog.seriesCategories}
            favoriteIds={favoriteSet}
            onSelectItem={(item) => playStreamItem(item)}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'favorites' && (
          <ChannelBrowser
            title="Favorites"
            kind="favorites"
            items={favoriteItems}
            categories={[]}
            favoriteIds={favoriteSet}
            onSelectItem={(item) => playStreamItem(item)}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            activeProfile={activeProfile}
            savedProfiles={savedProfiles}
            settings={settings}
            counts={{
              live: catalog.liveStreams.length,
              vod: catalog.vodStreams.length,
              series: catalog.seriesStreams.length,
            }}
            isRefreshing={isLoading}
            onRefreshCatalog={() => {
              setIsLoading(true);
              loadCatalogForProfile(activeProfile)
                .catch((err) =>
                  setAuthError(err instanceof Error ? err.message : 'Refresh failed')
                )
                .finally(() => setIsLoading(false));
            }}
            onSwitchProfile={handleSelectSavedProfile}
            onDeleteProfile={handleDeleteProfile}
            onOpenAddAccount={() => {
              setAuthError(null);
              setShowLoginModal(true);
            }}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
      </main>

      {/* Bottom Tab Bar with iOS Safe Area */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-0 inset-x-0 z-30 bg-[#070b14]/92 backdrop-blur-xl border-t border-white/10 pb-safe"
      >
        <div className="mx-auto max-w-2xl grid grid-cols-5 h-16 px-1">
          {(
            [
              { id: 'live', label: 'Live TV', Icon: Tv },
              { id: 'vod', label: 'Movies', Icon: Film },
              { id: 'series', label: 'Series', Icon: Clapperboard },
              { id: 'favorites', label: 'Favorites', Icon: Star },
              { id: 'settings', label: 'Settings', Icon: Settings },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl transition active:scale-95 ${
                  isActive ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    isActive && id === 'favorites' ? 'fill-cyan-400' : ''
                  }`}
                />
                <span className="text-[10px] font-semibold tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Series Seasons & Episodes Modal */}
      {selectedSeries && activeProfile.xtream && (
        <SeriesModal
          series={selectedSeries}
          xtreamCreds={activeProfile.xtream}
          isFavorite={favoriteSet.has(selectedSeries.id)}
          onToggleFavorite={() => handleToggleFavorite(selectedSeries.id)}
          onPlayEpisode={handlePlaySeriesEpisode}
          onClose={() => setSelectedSeries(null)}
        />
      )}

      {/* Fullscreen Hybrid Video Player */}
      {playingMedia && (
        <VideoPlayer
          media={playingMedia}
          streamFormat={settings.preferredFormat}
          autoRetry={settings.autoRetry}
          channels={catalog.liveStreams}
          favoriteIds={favoriteSet}
          onChangeFormat={handleChangePlayerFormat}
          onSelectChannel={(item) => playStreamItem(item)}
          onToggleFavorite={handleToggleFavorite}
          onClose={() => setPlayingMedia(null)}
        />
      )}
    </div>
  );
}
