import {
  CatalogData,
  Category,
  SeriesEpisode,
  SeriesInfo,
  StreamFormat,
  StreamItem,
  XtreamCredentials,
  XtreamUserInfo,
} from '../types/iptv';
import { httpGetJson } from './http';

interface RawXtreamAuthResponse {
  user_info?: {
    username?: string;
    status?: string;
    exp_date?: string | number | null;
    is_trial?: string;
    active_cons?: string;
    max_connections?: string;
    created_at?: string;
    auth?: number | boolean | string;
    allowed_output_formats?: string[];
  };
  server_info?: {
    url?: string;
    port?: string;
    https_port?: string;
    server_protocol?: string;
  };
}

interface RawXtreamCategory {
  category_id: string | number;
  category_name: string;
}

interface RawXtreamLiveStream {
  num?: number;
  name?: string;
  stream_id: number | string;
  stream_icon?: string;
  epg_channel_id?: string;
  category_id?: string | number;
}

interface RawXtreamVodStream {
  num?: number;
  name?: string;
  stream_id: number | string;
  stream_icon?: string;
  rating?: string | number;
  category_id?: string | number;
  container_extension?: string;
}

interface RawXtreamSeries {
  num?: number;
  name?: string;
  series_id: number | string;
  cover?: string;
  plot?: string;
  cast?: string;
  director?: string;
  genre?: string;
  releaseDate?: string;
  rating?: string | number;
  category_id?: string | number;
}

interface RawXtreamSeriesInfoResponse {
  info?: {
    cover?: string;
    plot?: string;
    cast?: string;
    genre?: string;
    rating?: string | number;
  };
  episodes?: Record<
    string,
    Array<{
      id: string | number;
      episode_num?: number | string;
      title?: string;
      container_extension?: string;
      season?: number | string;
      info?: {
        plot?: string;
        duration?: string;
        movie_image?: string;
        rating?: number;
      };
    }>
  >;
}

export function normalizeServerUrl(rawUrl: string): string {
  let clean = rawUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(clean)) {
    clean = `http://${clean}`;
  }
  return clean;
}

function buildApiUrl(creds: XtreamCredentials, action?: string, extraParams = ''): string {
  const base = normalizeServerUrl(creds.serverUrl);
  const u = encodeURIComponent(creds.username.trim());
  const p = encodeURIComponent(creds.password.trim());
  const actionPart = action ? `&action=${encodeURIComponent(action)}` : '';
  return `${base}/player_api.php?username=${u}&password=${p}${actionPart}${extraParams}`;
}

export function formatUnixTimestamp(ts?: string | number | null): string | undefined {
  if (ts === undefined || ts === null || ts === '' || ts === 'null') return undefined;
  const num = Number(ts);
  if (Number.isNaN(num) || num <= 0) return 'Unlimited';
  const date = new Date(num * 1000);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export async function authenticateXtream(creds: XtreamCredentials): Promise<XtreamUserInfo> {
  const normalizedCreds = {
    ...creds,
    serverUrl: normalizeServerUrl(creds.serverUrl),
  };
  const data = await httpGetJson<RawXtreamAuthResponse>(buildApiUrl(normalizedCreds));

  if (!data || !data.user_info) {
    throw new Error('Invalid Xtream server response. Check URL and credentials.');
  }

  const authFlag = data.user_info.auth;
  if (authFlag === 0 || authFlag === false || authFlag === '0') {
    throw new Error('Authentication rejected by server (invalid username or password).');
  }

  return {
    username: data.user_info.username || creds.username,
    status: data.user_info.status || 'Active',
    expDate: formatUnixTimestamp(data.user_info.exp_date),
    isTrial: data.user_info.is_trial,
    activeCons: data.user_info.active_cons,
    maxConnections: data.user_info.max_connections,
    createdAt: formatUnixTimestamp(data.user_info.created_at),
    allowedOutputFormats: data.user_info.allowed_output_formats,
  };
}

function mapCategories(raw: RawXtreamCategory[] | null | undefined): Category[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((c) => ({
    id: String(c.category_id),
    name: c.category_name || 'Uncategorized',
  }));
}

export async function fetchXtreamCatalog(creds: XtreamCredentials): Promise<CatalogData> {
  const normalized: XtreamCredentials = {
    ...creds,
    serverUrl: normalizeServerUrl(creds.serverUrl),
  };

  const [
    liveCatsRes,
    liveStreamsRes,
    vodCatsRes,
    vodStreamsRes,
    seriesCatsRes,
    seriesRes,
  ] = await Promise.allSettled([
    httpGetJson<RawXtreamCategory[]>(buildApiUrl(normalized, 'get_live_categories')),
    httpGetJson<RawXtreamLiveStream[]>(buildApiUrl(normalized, 'get_live_streams')),
    httpGetJson<RawXtreamCategory[]>(buildApiUrl(normalized, 'get_vod_categories')),
    httpGetJson<RawXtreamVodStream[]>(buildApiUrl(normalized, 'get_vod_streams')),
    httpGetJson<RawXtreamCategory[]>(buildApiUrl(normalized, 'get_series_categories')),
    httpGetJson<RawXtreamSeries[]>(buildApiUrl(normalized, 'get_series')),
  ]);

  const liveCategories =
    liveCatsRes.status === 'fulfilled' ? mapCategories(liveCatsRes.value) : [];
  const vodCategories =
    vodCatsRes.status === 'fulfilled' ? mapCategories(vodCatsRes.value) : [];
  const seriesCategories =
    seriesCatsRes.status === 'fulfilled' ? mapCategories(seriesCatsRes.value) : [];

  const liveCatNameMap = new Map(liveCategories.map((c) => [c.id, c.name]));
  const vodCatNameMap = new Map(vodCategories.map((c) => [c.id, c.name]));
  const seriesCatNameMap = new Map(seriesCategories.map((c) => [c.id, c.name]));

  const liveStreams: StreamItem[] =
    liveStreamsRes.status === 'fulfilled' && Array.isArray(liveStreamsRes.value)
      ? liveStreamsRes.value.map((s) => {
          const catId = String(s.category_id ?? '');
          return {
            id: `live_${s.stream_id}`,
            streamId: s.stream_id,
            name: s.name || `Channel ${s.stream_id}`,
            logo: s.stream_icon || undefined,
            categoryId: catId,
            categoryName: liveCatNameMap.get(catId),
            kind: 'live',
            epgChannelId: s.epg_channel_id || undefined,
            streamNum: s.num,
          };
        })
      : [];

  const vodStreams: StreamItem[] =
    vodStreamsRes.status === 'fulfilled' && Array.isArray(vodStreamsRes.value)
      ? vodStreamsRes.value.map((v) => {
          const catId = String(v.category_id ?? '');
          return {
            id: `vod_${v.stream_id}`,
            streamId: v.stream_id,
            name: v.name || `Movie ${v.stream_id}`,
            logo: v.stream_icon || undefined,
            categoryId: catId,
            categoryName: vodCatNameMap.get(catId),
            kind: 'vod',
            containerExtension: v.container_extension || 'mp4',
            rating: v.rating !== undefined ? String(v.rating) : undefined,
            streamNum: v.num,
          };
        })
      : [];

  const seriesStreams: StreamItem[] =
    seriesRes.status === 'fulfilled' && Array.isArray(seriesRes.value)
      ? seriesRes.value.map((sr) => {
          const catId = String(sr.category_id ?? '');
          return {
            id: `series_${sr.series_id}`,
            streamId: sr.series_id,
            name: sr.name || `Series ${sr.series_id}`,
            logo: sr.cover || undefined,
            cover: sr.cover || undefined,
            categoryId: catId,
            categoryName: seriesCatNameMap.get(catId),
            kind: 'series',
            plot: sr.plot,
            cast: sr.cast,
            director: sr.director,
            genre: sr.genre,
            releaseDate: sr.releaseDate,
            rating: sr.rating !== undefined ? String(sr.rating) : undefined,
            streamNum: sr.num,
          };
        })
      : [];

  return {
    liveCategories,
    liveStreams,
    vodCategories,
    vodStreams,
    seriesCategories,
    seriesStreams,
  };
}

export async function fetchSeriesInfo(
  creds: XtreamCredentials,
  seriesId: string | number
): Promise<SeriesInfo> {
  const normalized: XtreamCredentials = {
    ...creds,
    serverUrl: normalizeServerUrl(creds.serverUrl),
  };
  const data = await httpGetJson<RawXtreamSeriesInfoResponse>(
    buildApiUrl(normalized, 'get_series_info', `&series_id=${encodeURIComponent(String(seriesId))}`)
  );

  const episodesBySeason: Record<number, SeriesEpisode[]> = {};
  const seasonSet = new Set<number>();

  if (data.episodes && typeof data.episodes === 'object') {
    for (const [seasonKey, list] of Object.entries(data.episodes)) {
      const seasonNum = Number(seasonKey) || 1;
      if (!Array.isArray(list)) continue;
      seasonSet.add(seasonNum);
      episodesBySeason[seasonNum] = list.map((ep, idx) => ({
        id: String(ep.id),
        episodeNum: Number(ep.episode_num ?? idx + 1),
        season: Number(ep.season ?? seasonNum),
        title: ep.title || `Episode ${ep.episode_num ?? idx + 1}`,
        containerExtension: ep.container_extension || 'mp4',
        info: ep.info
          ? {
              plot: ep.info.plot,
              duration: ep.info.duration,
              movieImage: ep.info.movie_image,
              rating: ep.info.rating,
            }
          : undefined,
      }));
    }
  }

  return {
    seasons: Array.from(seasonSet).sort((a, b) => a - b),
    episodesBySeason,
    cover: data.info?.cover,
    plot: data.info?.plot,
    cast: data.info?.cast,
    genre: data.info?.genre,
    rating: data.info?.rating !== undefined ? String(data.info.rating) : undefined,
  };
}

export function buildXtreamStreamUrl(
  creds: XtreamCredentials,
  item: StreamItem,
  format: StreamFormat = 'm3u8'
): string {
  const base = normalizeServerUrl(creds.serverUrl);
  const u = encodeURIComponent(creds.username.trim());
  const p = encodeURIComponent(creds.password.trim());

  if (item.kind === 'vod') {
    const ext = item.containerExtension || 'mp4';
    return `${base}/movie/${u}/${p}/${item.streamId}.${ext}`;
  }

  return `${base}/live/${u}/${p}/${item.streamId}.${format}`;
}

export function buildXtreamEpisodeUrl(
  creds: XtreamCredentials,
  episode: SeriesEpisode
): string {
  const base = normalizeServerUrl(creds.serverUrl);
  const u = encodeURIComponent(creds.username.trim());
  const p = encodeURIComponent(creds.password.trim());
  const ext = episode.containerExtension || 'mp4';
  return `${base}/series/${u}/${p}/${episode.id}.${ext}`;
}
