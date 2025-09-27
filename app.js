import { Storage } from "./components/storage/storage.js";
import { M3UParser } from "./components/playlist/m3uParser.js";
import { Player } from "./components/player/player.js";
import { createChannelItem } from "./components/ui/channelItem.js";

const DEFAULT_PRESETS = {
  provider1: {
    name: "Провайдер 1",
    playlist: "http://248on.com/x/eca5865e.m3u8",
  },
  provider2: {
    name: "Провайдер 2",
    playlist: "http://b13dbf713d06.goodstreem.org/playlists/uplist/.../playlist.m3u8",
  },
};

const els = {
  preset: document.getElementById("presetSelect"),
  url: document.getElementById("playlistUrlInput"),
  loadBtn: document.getElementById("loadBtn"),
  status: document.getElementById("statusBar"),
  channelList: document.getElementById("channelList"),
  fileInput: document.getElementById("playlistFileInput"),
};

const storage = new Storage();
const parser = new M3UParser();
const player = new Player("videoPlayer");

let channels = [];
let activeIndex = -1;

function setStatus(message, kind = "info") {
  els.status.textContent = message;
  els.status.dataset.kind = kind;
}

function applyPreset(presetKey) {
  if (presetKey === "custom") return;
  const preset = DEFAULT_PRESETS[presetKey];
  if (preset) {
    els.url.value = preset.playlist;
  }
}

function renderChannels(list) {
  els.channelList.innerHTML = "";
  list.forEach((ch, idx) => {
    const node = createChannelItem({
      title: ch.name || ch.tvgName || `Канал ${idx + 1}`,
      logo: ch.tvgLogo || "",
      group: ch.groupTitle || "",
      index: idx,
      isActive: idx === activeIndex,
      onClick: () => playByIndex(idx),
    });
    els.channelList.appendChild(node);
  });
}

async function loadFromUrl(url) {
  try {
    setStatus("Загрузка плейлиста...");
    const text = await fetchText(url);
    channels = parser.parse(text);
    if (!channels.length) throw new Error("Плейлист пуст или не распознан");
    activeIndex = 0;
    renderChannels(channels);
    playByIndex(activeIndex);
    storage.set("playlistUrl", url);
    setStatus(`Загружено каналов: ${channels.length}`);
  } catch (e) {
    console.error(e);
    setStatus(`Ошибка загрузки: ${e.message}`, "error");
  }
}

async function loadFromFile(file) {
  try {
    setStatus("Чтение файла...");
    const text = await file.text();
    channels = parser.parse(text);
    if (!channels.length) throw new Error("Плейлист пуст или не распознан");
    activeIndex = 0;
    renderChannels(channels);
    playByIndex(activeIndex);
    setStatus(`Загружено каналов: ${channels.length}`);
  } catch (e) {
    console.error(e);
    setStatus(`Ошибка чтения файла: ${e.message}`, "error");
  }
}

async function fetchText(url) {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

function playByIndex(idx) {
  if (idx < 0 || idx >= channels.length) return;
  activeIndex = idx;
  renderChannels(channels);
  const ch = channels[idx];
  player.playSource(ch.url);
}

function restoreSettings() {
  const url = storage.get("playlistUrl");
  if (url) {
    els.url.value = url;
  }
}

function initEvents() {
  els.preset.addEventListener("change", (e) => {
    applyPreset(e.target.value);
  });
  els.loadBtn.addEventListener("click", () => {
    const url = (els.url.value || "").trim();
    if (url) {
      loadFromUrl(url);
    } else {
      setStatus("Введите URL плейлиста или выберите файл", "warn");
    }
  });
  els.fileInput.addEventListener("change", () => {
    const [file] = els.fileInput.files || [];
    if (file) loadFromFile(file);
  });
}

function bootstrap() {
  restoreSettings();
  initEvents();
}

document.addEventListener("DOMContentLoaded", bootstrap);

