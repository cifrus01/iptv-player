export const UI = {
  bind({ onSave, onLoadPlaylist, onApplyPreset }) {
    const saveBtn = document.getElementById('save-urls');
    const loadBtn = document.getElementById('load-playlist');
    const presetBtn = document.getElementById('apply-preset');
    const providerSelect = document.getElementById('provider-select');

    const getter = () => ({
      playlistUrl: document.getElementById('playlist-url').value.trim(),
      vodUrl: document.getElementById('vod-url').value.trim(),
      epgUrl: document.getElementById('epg-url').value.trim(),
    });

    if (saveBtn) saveBtn.addEventListener('click', () => onSave(getter()));
    if (loadBtn) loadBtn.addEventListener('click', () => onLoadPlaylist(getter()));
    if (presetBtn) presetBtn.addEventListener('click', () => onApplyPreset(providerSelect.value));
  },

  setFormValues({ playlistUrl = '', vodUrl = '', epgUrl = '' }) {
    const p = document.getElementById('playlist-url');
    const v = document.getElementById('vod-url');
    const e = document.getElementById('epg-url');
    if (p) p.value = playlistUrl;
    if (v) v.value = vodUrl;
    if (e) e.value = epgUrl;
  },

  renderChannels(container, channels, onClick) {
    if (!container) return;
    container.innerHTML = '';
    channels.forEach((ch, idx) => {
      const row = document.createElement('div');
      row.className = 'channel-item';
      row.dataset.channelIndex = String(idx);
      row.innerHTML = `
        <img class="channel-logo" src="${(ch.tvgLogo||'').replace(/"/g,'')}" alt="" onerror="this.style.display='none'" />
        <div class="channel-meta">
          <div class="channel-name">${escapeHtml(ch.name || ch.tvgName || 'Канал')}</div>
          <div class="channel-group">${escapeHtml(ch.groupTitle || '')}</div>
        </div>
      `;
      row.addEventListener('click', () => onClick(ch, idx));
      container.appendChild(row);
    });
  },

  toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  },
};

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

