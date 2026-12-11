import { CatalogData, Category, MediaKind, StreamItem } from '../types/iptv';

const ATTR_REGEX = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]*))/g;

function inferM3uKind(url: string, groupTitle: string): MediaKind {
  const lowerUrl = url.toLowerCase();
  const lowerGroup = groupTitle.toLowerCase();

  if (
    lowerUrl.includes('/series/') ||
    lowerGroup.includes('series') ||
    lowerGroup.includes('tv show')
  ) {
    return 'series';
  }

  if (
    lowerUrl.includes('/movie/') ||
    /\.(mp4|mkv|avi|mov|wmv|flv)(\?.*)?$/i.test(lowerUrl) ||
    lowerGroup.includes('vod') ||
    lowerGroup.includes('movie')
  ) {
    return 'vod';
  }

  return 'live';
}

function parseExtInfAttributes(metaPart: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_REGEX.exec(metaPart)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = value.trim();
  }
  return attrs;
}

export function parseM3uPlaylist(rawText: string): CatalogData {
  const lines = rawText.split(/\r?\n/);

  const liveStreams: StreamItem[] = [];
  const vodStreams: StreamItem[] = [];
  const seriesStreams: StreamItem[] = [];

  const liveCatMap = new Map<string, string>();
  const vodCatMap = new Map<string, string>();
  const seriesCatMap = new Map<string, string>();

  let pendingInfo: {
    name: string;
    logo?: string;
    group: string;
    epgId?: string;
    chno?: number;
  } | null = null;

  let index = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      // Find the comma separating attributes from channel display name
      let inQuotes = false;
      let quoteChar = '';
      let commaIdx = -1;

      for (let c = 8; c < line.length; c++) {
        const ch = line[c];
        if ((ch === '"' || ch === "'") && line[c - 1] !== '\\') {
          if (!inQuotes) {
            inQuotes = true;
            quoteChar = ch;
          } else if (quoteChar === ch) {
            inQuotes = false;
          }
        } else if (ch === ',' && !inQuotes) {
          commaIdx = c;
          break;
        }
      }

      const metaPart = commaIdx >= 0 ? line.slice(8, commaIdx) : line.slice(8);
      const displayName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
      const attrs = parseExtInfAttributes(metaPart);

      const group = attrs['group-title'] || 'General';
      const logo = attrs['tvg-logo'] || attrs['logo'] || undefined;
      const epgId = attrs['tvg-id'] || undefined;
      const chnoRaw = attrs['tvg-chno'] || attrs['channel-id'];
      const chno = chnoRaw && !Number.isNaN(Number(chnoRaw)) ? Number(chnoRaw) : undefined;
      const name = displayName || attrs['tvg-name'] || `Channel ${index + 1}`;

      pendingInfo = { name, logo, group, epgId, chno };
      continue;
    }

    if (line.startsWith('#EXTGRP:') && pendingInfo) {
      const grp = line.slice(8).trim();
      if (grp && pendingInfo.group === 'General') {
        pendingInfo.group = grp;
      }
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    // Stream URL line
    if (/^(https?|rtmp|rtsp|udp|mms):\/\//i.test(line)) {
      index += 1;
      const info = pendingInfo ?? {
        name: `Stream ${index}`,
        group: 'General',
      };
      pendingInfo = null;

      const kind = inferM3uKind(line, info.group);
      const categoryId = `${kind}:${info.group}`;
      const item: StreamItem = {
        id: `m3u_${kind}_${index}`,
        streamId: index,
        name: info.name,
        logo: info.logo,
        categoryId,
        categoryName: info.group,
        kind,
        streamUrl: line,
        epgChannelId: info.epgId,
        streamNum: info.chno ?? index,
      };

      if (kind === 'vod') {
        vodCatMap.set(categoryId, info.group);
        vodStreams.push(item);
      } else if (kind === 'series') {
        seriesCatMap.set(categoryId, info.group);
        seriesStreams.push(item);
      } else {
        liveCatMap.set(categoryId, info.group);
        liveStreams.push(item);
      }
    } else {
      pendingInfo = null;
    }
  }

  const toCategories = (map: Map<string, string>): Category[] =>
    Array.from(map.entries()).map(([id, name]) => ({ id, name }));

  return {
    liveCategories: toCategories(liveCatMap),
    liveStreams,
    vodCategories: toCategories(vodCatMap),
    vodStreams,
    seriesCategories: toCategories(seriesCatMap),
    seriesStreams,
  };
}
