import { describe, expect, it } from 'vitest';
import {
  SAVE_VERSION,
  SaveStore,
  defaultSave,
  memoryStorage,
  type StorageAdapter,
} from '../../src/core/save';

function storeWith(value: string | null): StorageAdapter {
  let current = value;
  return {
    getItem: () => current,
    setItem: (_key, next) => {
      current = next;
    },
    removeItem: () => {
      current = null;
    },
  };
}

describe('SaveStore', () => {
  it('returns defaults when the key is missing', () => {
    const store = new SaveStore(memoryStorage(), 'test-key');
    expect(store.load()).toEqual(defaultSave());
  });

  it('returns defaults on corrupt JSON without throwing', () => {
    const store = new SaveStore(storeWith('{not json'), 'test-key');
    expect(() => store.load()).not.toThrow();
    expect(store.load()).toEqual(defaultSave());
  });

  it('returns defaults for an unknown future version', () => {
    const store = new SaveStore(
      storeWith(JSON.stringify({ ...defaultSave(), version: 999 })),
      'test-key',
    );
    expect(store.load()).toEqual(defaultSave());
  });

  it('round-trips saved data', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage, 'test-key');
    const data = defaultSave();
    data.silver = 250;
    data.unlockedCharacters.push('Vesper');
    store.save(data);
    expect(store.load()).toEqual(data);
  });

  it('update mutates and persists', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage, 'test-key');
    store.update((draft) => {
      draft.silver += 10;
    });
    expect(store.load().silver).toBe(10);
  });

  it('merges partial old data with defaults', () => {
    const old = {
      version: SAVE_VERSION,
      settings: { masterVolume: 0.5, musicVolume: 0.25 },
      silver: 12,
      unlockedCharacters: ['Bram', 'Vesper'],
      unlockedWeapons: 'invalid',
      upgrades: { damage: 2 },
    };
    const store = new SaveStore(storeWith(JSON.stringify(old)), 'test-key');
    const loaded = store.load();
    expect(loaded.silver).toBe(12);
    expect(loaded.unlockedCharacters).toEqual(['Bram', 'Vesper']);
    expect(loaded.unlockedWeapons).toEqual([]);
    expect(loaded.upgrades).toEqual({ damage: 2 });
    expect(loaded.settings.masterVolume).toBe(0.5);
    expect(loaded.settings.musicVolume).toBe(0.25);
    expect(loaded.settings.sfxVolume).toBe(defaultSave().settings.sfxVolume);
  });

  it('sanitizes clamped settings values', () => {
    const old = {
      ...defaultSave(),
      settings: {
        ...defaultSave().settings,
        masterVolume: 5,
        musicVolume: -2,
        sfxVolume: 'loud',
      },
    };
    const store = new SaveStore(storeWith(JSON.stringify(old)), 'test-key');
    const loaded = store.load();
    expect(loaded.settings.masterVolume).toBe(1);
    expect(loaded.settings.musicVolume).toBe(0);
    expect(loaded.settings.sfxVolume).toBe(defaultSave().settings.sfxVolume);
  });

  it('works with memory storage fallback', () => {
    const storage = memoryStorage();
    storage.setItem('a', 'b');
    expect(storage.getItem('a')).toBe('b');
    storage.removeItem('a');
    expect(storage.getItem('a')).toBeNull();
  });
});
