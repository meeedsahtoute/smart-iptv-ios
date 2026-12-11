import { ActiveCodeMapping, DeviceIdentity, XtreamCredentials } from '../types/iptv';
import { httpGetJson, httpPostJson } from './http';
import { getCodeMappings, getOrCreateDeviceIdentity } from './storage';
import { normalizeServerUrl } from './xtreamApi';

export interface ActiveCodeResolution {
  source: 'local_mapping' | 'remote_endpoint';
  mode: 'xtream' | 'm3u';
  label?: string;
  xtream?: XtreamCredentials;
  m3uUrl?: string;
  device: DeviceIdentity;
}

interface RawActivationResponse {
  status?: string | number | boolean;
  message?: string;
  error?: string;
  data?: RawActivationResponse;
  result?: RawActivationResponse;
  response?: RawActivationResponse;
  payload?: RawActivationResponse;
  credentials?: RawActivationResponse;
  xtream?: RawActivationResponse;
  server_url?: string;
  serverUrl?: string;
  host?: string;
  url?: string;
  server?: string;
  domain?: string;
  dns?: string;
  portal?: string;
  username?: string;
  user?: string;
  login?: string;
  password?: string;
  pass?: string;
  pwd?: string;
  m3u?: string;
  m3u8?: string;
  m3u_url?: string;
  m3uUrl?: string;
  m3u8_url?: string;
  m3u_link?: string;
  playlist?: string;
  playlist_url?: string;
  playlistUrl?: string;
  label?: string;
  name?: string;
}

/**
 * Normalizes active codes (including 15-digit Smart+ numeric codes) by stripping
 * whitespace and dashes and uppercasing alphanumeric characters.
 */
export function normalizeActiveCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim().toUpperCase();
}

function unwrapPayload(raw: unknown): RawActivationResponse {
  let current: unknown = raw;

  if (typeof current === 'string') {
    try {
      current = JSON.parse(current);
    } catch {
      return {};
    }
  }

  if (Array.isArray(current)) {
    current = current[0] ?? {};
  }

  if (!current || typeof current !== 'object') {
    return {};
  }

  const obj = current as RawActivationResponse;
  const nested =
    obj.data ?? obj.result ?? obj.response ?? obj.payload ?? obj.credentials ?? obj.xtream;

  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return { ...obj, ...nested };
  }

  return obj;
}

function looksLikePlaylistUrl(candidate: string): boolean {
  const lower = candidate.toLowerCase();
  return (
    lower.includes('.m3u') ||
    lower.includes('get.php') ||
    lower.includes('type=m3u') ||
    lower.includes('output=mpegts') ||
    lower.includes('output=hls')
  );
}

function extractResolvedPayload(
  raw: RawActivationResponse,
  device: DeviceIdentity,
  source: 'local_mapping' | 'remote_endpoint',
  fallbackCode: string
): ActiveCodeResolution {
  const payload = unwrapPayload(raw);

  if (payload.error) {
    throw new Error(String(payload.error));
  }

  const explicitM3u =
    payload.m3u ||
    payload.m3u_url ||
    payload.m3uUrl ||
    payload.m3u8 ||
    payload.m3u8_url ||
    payload.m3u_link ||
    payload.playlist_url ||
    payload.playlistUrl ||
    payload.playlist;

  const serverUrl =
    payload.server_url ||
    payload.serverUrl ||
    payload.host ||
    payload.url ||
    payload.server ||
    payload.domain ||
    payload.dns ||
    payload.portal;

  const username = payload.username || payload.user || payload.login;
  const password = payload.password || payload.pass || payload.pwd;

  if (serverUrl && username && password) {
    return {
      source,
      mode: 'xtream',
      label: payload.label || payload.name || `Smart+ ${fallbackCode}`,
      xtream: {
        serverUrl: normalizeServerUrl(String(serverUrl)),
        username: String(username).trim(),
        password: String(password).trim(),
      },
      device,
    };
  }

  const resolvedM3u =
    explicitM3u ||
    (serverUrl && looksLikePlaylistUrl(String(serverUrl)) ? serverUrl : undefined);

  if (resolvedM3u) {
    return {
      source,
      mode: 'm3u',
      label: payload.label || payload.name || `Smart+ ${fallbackCode}`,
      m3uUrl: String(resolvedM3u).trim(),
      device,
    };
  }

  throw new Error(
    payload.message ||
      'Activation endpoint responded without Xtream credentials or an M3U playlist URL.'
  );
}

function resolveFromMapping(
  mapping: ActiveCodeMapping,
  device: DeviceIdentity
): ActiveCodeResolution {
  if (mapping.mode === 'xtream' && mapping.serverUrl && mapping.username && mapping.password) {
    return {
      source: 'local_mapping',
      mode: 'xtream',
      label: mapping.label || `Smart+ ${mapping.code}`,
      xtream: {
        serverUrl: normalizeServerUrl(mapping.serverUrl),
        username: mapping.username,
        password: mapping.password,
      },
      device,
    };
  }
  if (mapping.mode === 'm3u' && mapping.m3uUrl) {
    return {
      source: 'local_mapping',
      mode: 'm3u',
      label: mapping.label || `Smart+ ${mapping.code}`,
      m3uUrl: mapping.m3uUrl.trim(),
      device,
    };
  }
  throw new Error('Saved code mapping is incomplete.');
}

export async function resolveActiveCode(
  rawCode: string,
  activationEndpoint?: string
): Promise<ActiveCodeResolution> {
  const code = normalizeActiveCode(rawCode);
  if (!code) {
    throw new Error('Please enter an Active Code.');
  }

  const device = getOrCreateDeviceIdentity();

  // 1. Check built-in local code-to-credentials mappings first (normalized comparison)
  const localMatch = getCodeMappings().find(
    (m) => normalizeActiveCode(m.code) === code
  );
  if (localMatch) {
    return resolveFromMapping(localMatch, device);
  }

  // 2. Query configured activation endpoint
  const endpoint = (activationEndpoint || '').trim();
  if (!endpoint || endpoint.includes('smartiptv.local')) {
    throw new Error(
      'Code not found in Local Code Map and no live Activation Endpoint URL is configured. Use "Bind Code to Xtream / M3U" below to link this code directly to your credentials, or enter your activation endpoint URL.'
    );
  }

  const requestBody = {
    code,
    mac: device.macAddress,
    device_id: device.deviceId,
  };

  try {
    const response = await httpPostJson<RawActivationResponse>(endpoint, requestBody);
    return extractResolvedPayload(response, device, 'remote_endpoint', code);
  } catch (postErr) {
    // Some activation servers use GET query params instead of POST JSON
    const separator = endpoint.includes('?') ? '&' : '?';
    const queryUrl = `${endpoint}${separator}code=${encodeURIComponent(code)}&mac=${encodeURIComponent(
      device.macAddress
    )}&device_id=${encodeURIComponent(device.deviceId)}`;

    try {
      const getResponse = await httpGetJson<RawActivationResponse>(queryUrl);
      return extractResolvedPayload(getResponse, device, 'remote_endpoint', code);
    } catch {
      const message =
        postErr instanceof Error ? postErr.message : 'Unable to reach activation endpoint.';
      throw new Error(`Activation failed: ${message}`);
    }
  }
}
