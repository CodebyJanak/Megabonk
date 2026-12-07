const KEY = 'megabonk.prefs';
const defaults = { char: 'ember', sfx: 0.7, music: 0.4 };

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

/** Persisted user settings (selected character, volumes). Mutate then call savePrefs(). */
export const prefs = { ...defaults, ...load() };

export function savePrefs() {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
}
