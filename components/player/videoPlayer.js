export class VideoPlayer {
  constructor(elementId) {
    this.elementId = elementId;
    this.player = null;
    this.hls = null;
    this._ensurePlayer();
  }

  _ensurePlayer() {
    if (this.player) return this.player;
    // videojs is global from CDN
    this.player = window.videojs(this.elementId, {
      autoplay: false,
      controls: true,
      preload: 'auto',
      fluid: true,
      html5: {
        vhs: {
          overrideNative: true,
        },
      },
    });

    this.player.on('error', () => {
      const media = this._getMediaEl();
      if (!media) return;
      const err = this.player.error();
      // Attempt Hls.js fallback if available
      if (window.Hls && window.Hls.isSupported() && this._currentSrc && !this.hls) {
        try {
          // Destroy video.js tech to avoid conflicts
          this.player.pause();
          this.player.reset();
          this.player.dispose();
          this.player = null;
        } catch (_) {}
        this._playWithHls(media, this._currentSrc);
      } else {
        // Leave error to UI
      }
    });
    return this.player;
  }

  _getMediaEl() {
    const el = document.getElementById(this.elementId);
    if (!el) return null;
    // In video.js, the media element is inside
    const media = el.querySelector('video, .vjs-tech');
    return media || el;
  }

  _playWithHls(media, url) {
    try {
      this.hls = new window.Hls({
        lowLatencyMode: true,
        enableWorker: true,
        backBufferLength: 60,
      });
      this.hls.attachMedia(media);
      this.hls.on(window.Hls.Events.MEDIA_ATTACHED, () => {
        this.hls.loadSource(url);
      });
      this.hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        media.play().catch(() => {});
      });
    } catch (e) {
      // If Hls.js fails, fall back to setting src directly
      media.src = url;
      media.play().catch(() => {});
    }
  }

  play(url) {
    this._currentSrc = url;
    // Prefer Video.js first
    this._ensurePlayer();
    if (this.player) {
      try {
        this.player.src({ src: url, type: 'application/x-mpegURL' });
        this.player.play();
        return;
      } catch (_) {
        // ignore and try hls
      }
    }

    // Fallback to Hls.js/native
    const media = this._getMediaEl();
    if (!media) return;
    if (window.Hls && window.Hls.isSupported()) {
      this._playWithHls(media, url);
    } else {
      media.src = url;
      media.play().catch(() => {});
    }
  }

  dispose() {
    if (this.hls) {
      try { this.hls.destroy(); } catch (_) {}
      this.hls = null;
    }
    if (this.player) {
      try { this.player.dispose(); } catch (_) {}
      this.player = null;
    }
  }
}

