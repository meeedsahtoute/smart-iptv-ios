import {
  ActiveCodeMapping,
  DeviceIdentity,
  PlayerSettings,
  SavedProfile,
} from '../types/iptv';

const KEYS = {
  PROFILES: 'smartiptv_profiles_v1',
  ACTIVE_PROFILE_ID: 'smartiptv_active_profile_id_v1',
  FAVORITES: 'smartiptv_favorites_v1',
  RECENTS: 'smartiptv_recents_v1',
  CODE_MAPPINGS: 'smartiptv_code_mappings_v1',
  DEVICE_IDENTITY: 'smartiptv_device_identity_v1',
  PLAYER_SETTINGS: 'smartiptv_player_settings_v1',
  DEFAULT_ACTIVATION_ENDPOINT: 'smartiptv_activation_endpoint_v1',
} as const;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function getSavedProfiles(): SavedProfile[] {
  const profiles = safeReadJson<SavedProfile[]>(KEYS.PROFILES, []);
  return [...profiles].sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}

export function saveProfile(profile: SavedProfile): SavedProfile[] {
  const existing = getSavedProfiles();
  const idx = existing.findIndex((p) => p.id === profile.id);
  const next = [...existing];
  if (idx >= 0) {
    next[idx] = profile;
  } else {
    next.unshift(profile);
  }
  safeWriteJson(KEYS.PROFILES, next);
  setActiveProfileId(profile.id);
  return next;
}

export function deleteProfile(profileId: string): SavedProfile[] {
  const next = getSavedProfiles().filter((p) => p.id !== profileId);
  safeWriteJson(KEYS.PROFILES, next);
  if (getActiveProfileId() === profileId) {
    setActiveProfileId(next[0]?.id ?? null);
  }
  return next;
}

export function getActiveProfileId(): string | null {
  try {
    return localStorage.getItem(KEYS.ACTIVE_PROFILE_ID);
  } catch {
    return null;
  }
}

export function setActiveProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(KEYS.ACTIVE_PROFILE_ID, id);
    } else {
      localStorage.removeItem(KEYS.ACTIVE_PROFILE_ID);
    }
  } catch {
    // Ignore
  }
}

export function getFavoritesMap(): Record<string, string[]> {
  return safeReadJson<Record<string, string[]>>(KEYS.FAVORITES, {});
}

export function getProfileFavorites(profileId: string): string[] {
  const map = getFavoritesMap();
  return map[profileId] ?? [];
}

export function toggleProfileFavorite(profileId: string, itemId: string): string[] {
  const map = getFavoritesMap();
  const current = new Set(map[profileId] ?? []);
  if (current.has(itemId)) {
    current.delete(itemId);
  } else {
    current.add(itemId);
  }
  const updated = Array.from(current);
  map[profileId] = updated;
  safeWriteJson(KEYS.FAVORITES, map);
  return updated;
}

export function getProfileRecents(profileId: string): string[] {
  const map = safeReadJson<Record<string, string[]>>(KEYS.RECENTS, {});
  return map[profileId] ?? [];
}

export function pushProfileRecent(profileId: string, itemId: string): string[] {
  const map = safeReadJson<Record<string, string[]>>(KEYS.RECENTS, {});
  const existing = (map[profileId] ?? []).filter((id) => id !== itemId);
  const updated = [itemId, ...existing].slice(0, 25);
  map[profileId] = updated;
  safeWriteJson(KEYS.RECENTS, map);
  return updated;
}

function normalizeCodeKey(code: string): string {
  return code.replace(/[\s-]+/g, '').trim().toUpperCase();
}

export function getCodeMappings(): ActiveCodeMapping[] {
  return safeReadJson<ActiveCodeMapping[]>(KEYS.CODE_MAPPINGS, []);
}

export function saveCodeMapping(mapping: ActiveCodeMapping): ActiveCodeMapping[] {
  const normalizedCode = normalizeCodeKey(mapping.code);
  const list = getCodeMappings().filter(
    (m) => normalizeCodeKey(m.code) !== normalizedCode
  );
  const updated = [{ ...mapping, code: normalizedCode }, ...list];
  safeWriteJson(KEYS.CODE_MAPPINGS, updated);
  return updated;
}

export function deleteCodeMapping(code: string): ActiveCodeMapping[] {
  const normalized = normalizeCodeKey(code);
  const updated = getCodeMappings().filter(
    (m) => normalizeCodeKey(m.code) !== normalized
  );
  safeWriteJson(KEYS.CODE_MAPPINGS, updated);
  return updated;
}

export function getOrCreateDeviceIdentity(): DeviceIdentity {
  const existing = safeReadJson<DeviceIdentity | null>(KEYS.DEVICE_IDENTITY, null);
  if (existing && existing.deviceId && existing.macAddress) {
    return existing;
  }

  const hexBytes = Array.from({ length: 6 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase()
  );
  // Ensure unicast, locally administered MAC address
  hexBytes[0] = ((parseInt(hexBytes[0], 16) & 0xfc) | 0x02)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();

  const identity: DeviceIdentity = {
    macAddress: hexBytes.join(':'),
    deviceId: `IOS-${hexBytes.slice(2).join('')}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`,
  };
  safeWriteJson(KEYS.DEVICE_IDENTITY, identity);
  return identity;
}

export function getPlayerSettings(): PlayerSettings {
  return safeReadJson<PlayerSettings>(KEYS.PLAYER_SETTINGS, {
    preferredFormat: 'm3u8',
    autoRetry: true,
    defaultBufferMode: 'balanced',
  });
}

export function savePlayerSettings(settings: PlayerSettings): void {
  safeWriteJson(KEYS.PLAYER_SETTINGS, settings);
}

export function getSavedActivationEndpoint(): string {
  try {
    return (
      localStorage.getItem(KEYS.DEFAULT_ACTIVATION_ENDPOINT) ??
      'https://api.smartiptv.local/v1/activate'
    );
  } catch {
    return 'https://api.smartiptv.local/v1/activate';
  }
}

export function setSavedActivationEndpoint(url: string): void {
  try {
    localStorage.setItem(KEYS.DEFAULT_ACTIVATION_ENDPOINT, url.trim());
  } catch {
    // Ignore
  }
}
