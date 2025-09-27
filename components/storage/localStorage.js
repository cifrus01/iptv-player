export class Storage {
  constructor(prefix = "") {
    this.prefix = prefix;
  }

  _key(key) {
    return `${this.prefix}${key}`;
  }

  set(key, value) {
    try {
      const str = typeof value === "string" ? value : JSON.stringify(value);
      localStorage.setItem(this._key(key), str);
    } catch (e) {
      console.warn("Storage.set failed", e);
    }
  }

  get(key) {
    const raw = localStorage.getItem(this._key(key));
    if (raw == null) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return raw;
    }
  }

  remove(key) {
    localStorage.removeItem(this._key(key));
  }
}

