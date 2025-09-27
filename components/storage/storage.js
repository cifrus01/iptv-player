export class Storage {
  constructor(namespace = "iptvwebplayer") {
    this.ns = namespace;
  }

  key(k) {
    return `${this.ns}:${k}`;
  }

  get(k, fallback = null) {
    try {
      const v = localStorage.getItem(this.key(k));
      if (v == null) return fallback;
      return JSON.parse(v);
    } catch (e) {
      return fallback;
    }
  }

  set(k, value) {
    try {
      localStorage.setItem(this.key(k), JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  remove(k) {
    try {
      localStorage.removeItem(this.key(k));
    } catch (_) {}
  }
}

