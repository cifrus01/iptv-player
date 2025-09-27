export class M3UParser {
  async parsePlaylist(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return this._parse(text);
  }

  detectProviderType(url) {
    try {
      const u = new URL(url);
      const h = u.host;
      if (h.includes("248on.com")) return "provider1";
      if (h.includes("goodstreem.org") || h.includes("stremersons.net")) return "provider2";
    } catch (_) {
      // ignore
    }
    return "unknown";
  }

  extractVodGroups(/* textOrItems */) {
    // Stage 2: implement VOD grouping
    return [];
  }

  _parse(text) {
    const lines = text.split(/\r?\n/);
    const items = [];
    let current = null;

    const parseAttrs = (attrText) => {
      const attrs = {};
      if (!attrText) return attrs;
      // Key="Value" pairs
      const reQuoted = /([A-Za-z0-9\-]+)="([^"]*)"/g;
      let m;
      while ((m = reQuoted.exec(attrText)) !== null) {
        attrs[m[1]] = m[2];
      }
      // Also parse key=value without quotes
      const reBare = /([A-Za-z0-9\-]+)=([^,]*)/g;
      while ((m = reBare.exec(attrText)) !== null) {
        const k = m[1];
        if (!(k in attrs)) attrs[k] = (m[2] || "").trim();
      }
      return attrs;
    };

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (!raw) continue;

      if (raw.startsWith("#EXTM3U")) continue;

      if (raw.startsWith("#EXTINF")) {
        const parts = raw.split(":");
        const meta = parts.slice(1).join(":");
        const commaIdx = meta.indexOf(",");
        const attrText = commaIdx >= 0 ? meta.slice(0, commaIdx) : meta;
        const title = commaIdx >= 0 ? meta.slice(commaIdx + 1).trim() : "";
        const attrs = parseAttrs(attrText);

        current = {
          name: title,
          tvgId: attrs["tvg-id"] || attrs.tvgid || attrs.tvgId || null,
          tvgName: attrs["tvg-name"] || attrs.tvgname || attrs.tvgName || title || null,
          tvgLogo: attrs["tvg-logo"] || attrs.logo || attrs["tvg-logo"] || null,
          groupTitle: attrs["group-title"] || attrs.group || null,
          attrs,
          url: null,
        };
        continue;
      }

      if (raw.startsWith("#")) {
        // Other tags like #EXTGRP, #KODIPROP can be handled later
        continue;
      }

      // URL line following #EXTINF
      if (current) {
        current.url = raw;
        // fill missing name
        if (!current.name || current.name === "-") current.name = raw;
        items.push(current);
        current = null;
      }
    }

    // Fallback: simple list (no EXTINF)
    if (items.length === 0) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith("#")) continue;
        items.push({ name: line, url: line });
      }
    }

    return items;
  }
}

