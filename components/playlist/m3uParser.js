function safeTrim(s) {
  return (s || "").trim();
}

export class M3UParser {
  parse(m3uText) {
    if (!m3uText || !m3uText.includes("#EXTM3U")) return [];
    const lines = m3uText.split(/\r?\n/);
    const entries = [];
    let currentMeta = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line.startsWith("#EXTINF:")) {
        currentMeta = this._parseExtInf(line);
        continue;
      }
      if (line.startsWith("#")) {
        // ignore other metadata for now
        continue;
      }
      // this is a URL line
      const url = line;
      if (currentMeta) {
        entries.push({ ...currentMeta, url });
        currentMeta = null;
      } else {
        // sometimes playlists may omit EXTINF
        entries.push({ name: url, url });
      }
    }
    return entries;
  }

  _parseExtInf(line) {
    // Example: #EXTINF:-1 tvg-id="1" tvg-name="Channel" tvg-logo="http://..." group-title="News",Channel Name
    const meta = {};
    const commaIdx = line.indexOf(",");
    const header = commaIdx >= 0 ? line.slice(0, commaIdx) : line;
    const title = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : "";

    meta.name = title;

    const attrs = header.replace(/^#EXTINF:\s*-?\d+\s*/, "");
    const attrRegex = /(\w[\w-]*)\s*=\s*"([^"]*)"/g;
    let m;
    while ((m = attrRegex.exec(attrs))) {
      const key = m[1];
      const val = m[2];
      switch (key) {
        case "tvg-id":
          meta.tvgId = safeTrim(val);
          break;
        case "tvg-name":
          meta.tvgName = safeTrim(val);
          break;
        case "tvg-logo":
          meta.tvgLogo = safeTrim(val);
          break;
        case "group-title":
          meta.groupTitle = safeTrim(val);
          break;
        default:
          meta[key] = val;
      }
    }
    return meta;
  }

  detectProviderType(urlOrContent = "") {
    const s = urlOrContent;
    if (/248on\.com/.test(s)) return "provider1";
    if (/goodstreem\.org|stremersons\.net/.test(s)) return "provider2";
    return "unknown";
  }

  extractVodGroups(entries = []) {
    // Simple heuristic grouping by group-title and tags
    const groups = new Map();
    for (const e of entries) {
      const key = e.groupTitle || "Прочее";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    }
    return groups;
  }
}

