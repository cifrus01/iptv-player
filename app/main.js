import { Storage } from "/components/storage/localStorage.js";
import { M3UParser } from "/components/playlist/m3uParser.js";
import { VideoPlayer } from "/components/player/videoPlayer.js";
import { UI } from "/components/ui/ui.js";

const storage = new Storage("iptvPlayer:");
const parser = new M3UParser();
let player = null;
let channels = [];

function getPresetValues(key) {
  if (key === "provider1") {
    return {
      playlist: "http://248on.com/x/eca5865e.m3u8",
      vod: "http://cb-media1.com/smartup/eca5865e/index.m3u",
      epg: "http://epg.g-cdn.app/xmltv.xml.gz",
    };
  }
  if (key === "provider2") {
    return {
      playlist: "http://b13dbf713d06.goodstreem.org/playlists/uplist/playlist.m3u8",
      vod: "",
      epg: "http://epg.it999.ru/epg2.xml.gz",
    };
  }
  return { playlist: "", vod: "", epg: "" };
}

function setStatus(message) {
  const el = document.getElementById("status-text");
  if (el) el.textContent = message || "";
}

async function loadPlaylistAndRender(url) {
  setStatus("Загрузка плейлиста…");
  try {
    channels = await parser.parsePlaylist(url);
    if (!Array.isArray(channels) || channels.length === 0) {
      UI.toast("Плейлист пуст или не распознан.");
      setStatus("Ничего не найдено");
      return;
    }
    UI.renderChannels(document.getElementById("channels"), channels, onChannelClick);
    setStatus(`Каналов: ${channels.length}`);

    // Автозапуск первого канала
    onChannelClick(channels[0], 0);
  } catch (err) {
    console.error(err);
    UI.toast("Ошибка загрузки плейлиста");
    setStatus("Ошибка");
  }
}

function onChannelClick(channel, index) {
  document.querySelectorAll('.channel-item').forEach((el) => el.classList.remove('active'));
  const row = document.querySelector(`[data-channel-index="${index}"]`);
  if (row) row.classList.add('active');

  if (!player) {
    player = new VideoPlayer('video');
  }
  player.play(channel.url);

  const np = document.getElementById('now-playing');
  if (np) {
    const name = channel.name || channel.tvgName || 'Канал';
    np.textContent = `Смотрим: ${name}`;
  }
}

function saveUrlsToStorage(values) {
  storage.set("playlistUrl", values.playlistUrl || "");
  storage.set("vodUrl", values.vodUrl || "");
  storage.set("epgUrl", values.epgUrl || "");
  UI.toast("Ссылки сохранены");
}

function restoreUrlsFromStorage() {
  const playlistUrl = storage.get("playlistUrl") || "";
  const vodUrl = storage.get("vodUrl") || "";
  const epgUrl = storage.get("epgUrl") || "";
  UI.setFormValues({ playlistUrl, vodUrl, epgUrl });
}

function bindUi() {
  UI.bind({
    onSave: (values) => saveUrlsToStorage(values),
    onLoadPlaylist: (values) => {
      if (!values.playlistUrl) {
        UI.toast("Укажите URL плейлиста");
        return;
      }
      saveUrlsToStorage(values);
      loadPlaylistAndRender(values.playlistUrl);
    },
    onApplyPreset: (presetKey) => {
      const preset = getPresetValues(presetKey);
      UI.setFormValues({
        playlistUrl: preset.playlist,
        vodUrl: preset.vod,
        epgUrl: preset.epg,
      });
      if (preset.playlist) loadPlaylistAndRender(preset.playlist);
    },
  });
}

// Bootstrap
restoreUrlsFromStorage();
bindUi();

// Авто-загрузка, если сохранен плейлист
const auto = storage.get("playlistUrl");
if (auto) {
  loadPlaylistAndRender(auto);
}

