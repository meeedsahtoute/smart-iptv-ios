export type ProfileType = 'active_code' | 'xtream' | 'm3u';

export type MediaKind = 'live' | 'vod' | 'series';

export type AppTab = 'live' | 'vod' | 'series' | 'favorites' | 'settings';

export type StreamFormat = 'm3u8' | 'ts';

export interface XtreamCredentials {
  serverUrl: string;
  username: string;
  password: string;
}

export interface XtreamUserInfo {
  username: string;
  status: string;
  expDate?: string;
  isTrial?: string;
  activeCons?: string;
  maxConnections?: string;
  createdAt?: string;
  allowedOutputFormats?: string[];
}

export interface SavedProfile {
  id: string;
  name: string;
  type: ProfileType;
  activeCode?: string;
  activationEndpoint?: string;
  deviceId?: string;
  macAddress?: string;
  xtream?: XtreamCredentials;
  userInfo?: XtreamUserInfo;
  m3uUrl?: string;
  m3uRaw?: string;
  preferredFormat?: StreamFormat;
  createdAt: number;
  lastUsedAt: number;
}

export interface Category {
  id: string;
  name: string;
}

export interface StreamItem {
  id: string;
  streamId: string | number;
  name: string;
  logo?: string;
  categoryId: string;
  categoryName?: string;
  kind: MediaKind;
  streamUrl?: string;
  containerExtension?: string;
  rating?: string;
  epgChannelId?: string;
  streamNum?: number;
  plot?: string;
  cast?: string;
  director?: string;
  genre?: string;
  releaseDate?: string;
  cover?: string;
}

export interface SeriesEpisode {
  id: string;
  episodeNum: number;
  season: number;
  title: string;
  containerExtension: string;
  info?: {
    plot?: string;
    duration?: string;
    movieImage?: string;
    rating?: number;
  };
}

export interface SeriesInfo {
  seasons: number[];
  episodesBySeason: Record<number, SeriesEpisode[]>;
  cover?: string;
  plot?: string;
  cast?: string;
  genre?: string;
  rating?: string;
}

export interface CatalogData {
  liveCategories: Category[];
  liveStreams: StreamItem[];
  vodCategories: Category[];
  vodStreams: StreamItem[];
  seriesCategories: Category[];
  seriesStreams: StreamItem[];
}

export interface ActiveCodeMapping {
  code: string;
  label?: string;
  mode: 'xtream' | 'm3u';
  serverUrl?: string;
  username?: string;
  password?: string;
  m3uUrl?: string;
}

export interface DeviceIdentity {
  deviceId: string;
  macAddress: string;
}

export interface PlayerSettings {
  preferredFormat: StreamFormat;
  autoRetry: boolean;
  defaultBufferMode: 'lowLatency' | 'balanced';
}

export interface PlayableMedia {
  item: StreamItem;
  url: string;
  title: string;
  subtitle?: string;
  supportsFormatSwitch: boolean;
  episode?: SeriesEpisode;
}
