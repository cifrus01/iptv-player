export class Player {
  constructor(videoElementId) {
    this.videoElementId = videoElementId;
    this.videoEl = null;
    this.vjs = null;
    this.ensureReady();
  }

  ensureReady() {
    const init = () => {
      this.videoEl = document.getElementById(this.videoElementId);
      if (!this.videoEl) return;
      this.vjs = window.videojs(this.videoEl, {
        autoplay: false,
        liveui: true,
        controls: true,
        preload: 'auto',
        fluid: true,
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  playSource(srcUrl) {
    if (!this.vjs) {
      this.ensureReady();
    }
    const canNativeHls = this._canNativeHls();
    if (canNativeHls) {
      this.vjs.src({ src: srcUrl, type: 'application/vnd.apple.mpegurl' });
      this.vjs.play();
      return;
    }

    // Use hls.js if available
    if (window.Hls && window.Hls.isSupported()) {
      // Detach any previous hls instance
      if (this.hls) {
        this.hls.destroy();
      }
      this.hls = new window.Hls({
        maxBufferLength: 30,
        backBufferLength: 60,
        enableWorker: true,
      });
      this.hls.loadSource(srcUrl);
      this.hls.attachMedia(this.vjs.tech(true).el());
      this.hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        this.vjs.play();
      });
      this._bindHlsErrors();
    } else {
      // Fallback: let video.js try play anyway
      this.vjs.src({ src: srcUrl, type: 'application/x-mpegURL' });
      this.vjs.play();
    }
  }

  _bindHlsErrors() {
    if (!this.hls) return;
    this.hls.on(window.Hls.Events.ERROR, (event, data) => {
      // eslint-disable-next-line no-console
      console.warn('HLS error', data);
      if (data.fatal) {
        switch (data.type) {
          case window.Hls.ErrorTypes.NETWORK_ERROR:
            this.hls.startLoad();
            break;
          case window.Hls.ErrorTypes.MEDIA_ERROR:
            this.hls.recoverMediaError();
            break;
          default:
            this.hls.destroy();
            break;
        }
      }
    });
  }

  _canNativeHls() {
    const video = document.createElement('video');
    return video.canPlayType('application/vnd.apple.mpegurl');
  }
}

