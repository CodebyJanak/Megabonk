export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  screenShake: boolean;
  showSpeed: boolean;
  holdToSlide: boolean;
}

export interface SaveData {
  version: number;
  settings: Settings;
  silver: number;
  unlockedCharacters: string[];
  unlockedWeapons: string[];
  upgrades: Record<string, number>;
  bestRuns: Record<string, number>;
}

export const SAVE_VERSION = 1;
export const DEFAULT_SAVE_KEY = 'hopocalypse-save';

export function memoryStorage(): StorageAdapter {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

export function createBrowserStorage(): StorageAdapter {
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      return storage;
    }
  } catch {
    // Access can throw in private browsing or sandboxed frames.
  }
  return memoryStorage();
}

export function defaultSettings(): Settings {
  return {
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.8,
    screenShake: true,
    showSpeed: true,
    holdToSlide: false,
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: defaultSettings(),
    silver: 0,
    unlockedCharacters: [],
    unlockedWeapons: [],
    upgrades: {},
    bestRuns: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, value));
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function stringArrayOr(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) {
    return fallback;
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function numberRecordOr(value: unknown, fallback: Record<string, number>): Record<string, number> {
  if (!isRecord(value)) {
    return fallback;
  }
  const result: Record<string, number> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'number' && Number.isFinite(entry) && entry >= 0) {
      result[key] = entry;
    }
  }
  return result;
}

function sanitizeSettings(value: unknown): Settings {
  const defaults = defaultSettings();
  if (!isRecord(value)) {
    return defaults;
  }
  return {
    masterVolume: clampVolume(value.masterVolume, defaults.masterVolume),
    musicVolume: clampVolume(value.musicVolume, defaults.musicVolume),
    sfxVolume: clampVolume(value.sfxVolume, defaults.sfxVolume),
    screenShake: boolOr(value.screenShake, defaults.screenShake),
    showSpeed: boolOr(value.showSpeed, defaults.showSpeed),
    holdToSlide: boolOr(value.holdToSlide, defaults.holdToSlide),
  };
}

function sanitizeSave(raw: unknown): SaveData {
  const defaults = defaultSave();
  if (!isRecord(raw)) {
    return defaults;
  }
  if (raw.version !== undefined && raw.version !== SAVE_VERSION) {
    return defaults;
  }
  return {
    version: SAVE_VERSION,
    settings: sanitizeSettings(raw.settings),
    silver:
      typeof raw.silver === 'number' && Number.isFinite(raw.silver) && raw.silver >= 0
        ? raw.silver
        : defaults.silver,
    unlockedCharacters: stringArrayOr(raw.unlockedCharacters, defaults.unlockedCharacters),
    unlockedWeapons: stringArrayOr(raw.unlockedWeapons, defaults.unlockedWeapons),
    upgrades: numberRecordOr(raw.upgrades, defaults.upgrades),
    bestRuns: numberRecordOr(raw.bestRuns, defaults.bestRuns),
  };
}

export class SaveStore {
  private readonly storage: StorageAdapter;
  private readonly key: string;

  constructor(storage: StorageAdapter, key: string = DEFAULT_SAVE_KEY) {
    this.storage = storage;
    this.key = key;
  }

  load(): SaveData {
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(this.key);
    } catch {
      return defaultSave();
    }
    if (raw === null) {
      return defaultSave();
    }
    try {
      return sanitizeSave(JSON.parse(raw) as unknown);
    } catch {
      return defaultSave();
    }
  }

  save(data: SaveData): void {
    try {
      this.storage.setItem(this.key, JSON.stringify(data));
    } catch {
      // Quota or privacy failures should not crash gameplay.
    }
  }

  update(updater: (draft: SaveData) => void): SaveData {
    const draft = this.load();
    updater(draft);
    this.save(draft);
    return draft;
  }
}
