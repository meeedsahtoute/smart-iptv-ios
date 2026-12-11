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
  server_url?: string;
  serverUrl?: string;
  host?: string;
  url?: string;
  username?: string;
  user?: string;
  password?: string;
  pass?: string;
  m3u_url?: string;
  m3uUrl?: string;
  playlist_url?: string;
  playlistUrl?: string;
  label?: string;
  name?: string;
}

function extractResolvedPayload(
  raw: RawActivationResponse,
  device: DeviceIdentity,
  source: 'local_mapping' | 'remote_endpoint',
  fallbackCode: string
): ActiveCodeResolution {
  const payload = raw.data && typeof raw.data === 'object' ? raw.data : raw;

  if (payload.error) {
    throw new Error(payload.error);
  }

  const m3uUrl =
    payload.m3u_url || payload.m3uUrl || payload.playlist_url || payload.playlistUrl;
  const serverUrl = payload.server_url || payload.serverUrl || payload.host || payload.url;
  const username = payload.username || payload.user;
  const password = payload.password || payload.pass;

  if (serverUrl && username && password) {
    return {
      source,
      mode: 'xtream',
      label: payload.label || payload.name || `Smart+ ${fallbackCode}`,
      xtream: {
        serverUrl: normalizeServerUrl(serverUrl),
        username: String(username),
        password: String(password),
      },
      device,
    };
  }

  if (m3uUrl) {
    return {
      source,
      mode: 'm3u',
      label: payload.label || payload.name || `Smart+ ${fallbackCode}`,
      m3uUrl: String(m3uUrl).trim(),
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
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    throw new Error('Please enter an Active Code.');
  }

  const device = getOrCreateDeviceIdentity();

  // 1. Check built-in local code-to-credentials mappings first
  const localMatch = getCodeMappings().find((m) => m.code.toUpperCase() === code);
  if (localMatch) {
    return resolveFromMapping(localMatch, device);
  }

  // 2. Query configured activation endpoint
  const endpoint = (activationEndpoint || '').trim();
  if (!endpoint || endpoint.includes('smartiptv.local')) {
    throw new Error(
      'Code not found in local mappings and no live Activation Endpoint URL is configured. Expand "Server / Activation Endpoint" below to enter your provider endpoint or bind this code manually.'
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
