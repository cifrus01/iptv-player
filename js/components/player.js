/**
 * Video Player Component
 * Manages Video.js player instance and HLS streaming
 */
class VideoPlayer {
    constructor(containerId) {
        this.containerId = containerId;
        this.player = null;
        this.hls = null;
        this.isInitialized = false;
        this.currentChannel = null;
        this.storage = new StorageManager();
    }

    /**
     * Initialize the video player
     */
    async initialize() {
        try {
            // Initialize Video.js player
            this.player = videojs(this.containerId, {
                fluid: true,
                responsive: true,
                controls: true,
                preload: 'auto',
                html5: {
                    hls: {
                        enableLowInitialPlaylist: true,
                        smoothQualityChange: true,
                        overrideNative: true
                    }
                },
                playbackRates: [0.5, 1, 1.25, 1.5, 2],
                plugins: {
                    hotkeys: {
                        volumeStep: 0.1,
                        seekStep: 5,
                        enableModifiersForNumbers: false
                    }
                }
            });

            // Load player preferences
            const prefs = this.storage.getPlayerPreferences();
            this.player.volume(prefs.volume);
            if (prefs.muted) {
                this.player.muted(true);
            }

            // Setup event listeners
            this.setupEventListeners();
            
            this.isInitialized = true;
            console.log('Video player initialized');
            
        } catch (error) {
            console.error('Error initializing video player:', error);
            throw error;
        }
    }

    /**
     * Setup player event listeners
     */
    setupEventListeners() {
        if (!this.player) return;

        // Volume change
        this.player.on('volumechange', () => {
            this.storage.savePlayerPreferences({
                volume: this.player.volume(),
                muted: this.player.muted()
            });
        });

        // Error handling
        this.player.on('error', (event) => {
            const error = this.player.error();
            console.error('Player error:', error);
            this.handlePlayerError(error);
        });

        // Load start
        this.player.on('loadstart', () => {
            console.log('Loading video...');
        });

        // Can play
        this.player.on('canplay', () => {
            console.log('Video can play');
        });

        // Playback ended
        this.player.on('ended', () => {
            console.log('Playback ended');
        });
    }

    /**
     * Load and play a channel
     * @param {Object} channel - Channel object
     */
    async loadChannel(channel) {
        if (!this.isInitialized) {
            throw new Error('Player not initialized');
        }

        if (!channel || !channel.url) {
            throw new Error('Invalid channel data');
        }

        try {
            console.log('Loading channel:', channel.name, channel.url);
            
            this.currentChannel = channel;
            
            // Save last channel
            this.storage.saveLastChannel(channel.tvgId || channel.name);

            // Check if URL is HLS
            if (this.isHLSStream(channel.url)) {
                await this.loadHLSStream(channel.url);
            } else {
                await this.loadDirectStream(channel.url);
            }

            // Update player title
            this.updatePlayerTitle(channel.name);

        } catch (error) {
            console.error('Error loading channel:', error);
            this.handlePlayerError(error);
            throw error;
        }
    }

    /**
     * Check if stream is HLS
     * @param {string} url - Stream URL
     * @returns {boolean} True if HLS stream
     */
    isHLSStream(url) {
        return url.includes('.m3u8') || url.includes('hls');
    }

    /**
     * Load HLS stream
     * @param {string} url - HLS URL
     */
    async loadHLSStream(url) {
        if (Hls.isSupported()) {
            // Use HLS.js for better compatibility
            if (this.hls) {
                this.hls.destroy();
            }
            
            this.hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                backBufferLength: 90
            });
            
            this.hls.loadSource(url);
            this.hls.attachMedia(this.player.el().querySelector('video'));
            
            this.hls.on(Hls.Events.ERROR, (event, data) => {
                console.error('HLS error:', data);
                if (data.fatal) {
                    this.handleHLSFatalError(data);
                }
            });
            
        } else if (this.player.canPlayType('application/vnd.apple.mpegurl')) {
            // Native HLS support
            this.player.src({
                src: url,
                type: 'application/vnd.apple.mpegurl'
            });
        } else {
            throw new Error('HLS not supported in this browser');
        }
    }

    /**
     * Load direct stream
     * @param {string} url - Stream URL
     */
    async loadDirectStream(url) {
        this.player.src({
            src: url,
            type: this.getStreamType(url)
        });
    }

    /**
     * Get stream type from URL
     * @param {string} url - Stream URL
     * @returns {string} MIME type
     */
    getStreamType(url) {
        if (url.includes('.mp4')) return 'video/mp4';
        if (url.includes('.webm')) return 'video/webm';
        if (url.includes('.ogg')) return 'video/ogg';
        return 'video/mp4'; // Default
    }

    /**
     * Handle HLS fatal error
     * @param {Object} data - Error data
     */
    handleHLSFatalError(data) {
        switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
                console.error('Fatal network error, trying to recover...');
                this.hls.startLoad();
                break;
            case Hls.ErrorTypes.MEDIA_ERROR:
                console.error('Fatal media error, trying to recover...');
                this.hls.recoverMediaError();
                break;
            default:
                console.error('Fatal error, cannot recover');
                this.hls.destroy();
                break;
        }
    }

    /**
     * Handle player error
     * @param {Object} error - Error object
     */
    handlePlayerError(error) {
        if (!error) return;

        let errorMessage = 'Произошла ошибка воспроизведения';
        
        switch (error.code) {
            case 1:
                errorMessage = 'Видео прервано пользователем';
                break;
            case 2:
                errorMessage = 'Ошибка сети при загрузке видео';
                break;
            case 3:
                errorMessage = 'Ошибка декодирования видео';
                break;
            case 4:
                errorMessage = 'Формат видео не поддерживается';
                break;
        }

        console.error('Player error:', errorMessage);
        
        // Show error to user (you can implement a toast notification here)
        this.showError(errorMessage);
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    showError(message) {
        // Simple error display - can be enhanced with toast notifications
        const errorDiv = document.createElement('div');
        errorDiv.className = 'player-error';
        errorDiv.textContent = message;
        errorDiv.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(255, 0, 0, 0.8);
            color: white;
            padding: 1rem;
            border-radius: 4px;
            z-index: 1000;
        `;
        
        const container = document.querySelector('.video-container');
        if (container) {
            container.appendChild(errorDiv);
            setTimeout(() => errorDiv.remove(), 5000);
        }
    }

    /**
     * Update player title
     * @param {string} title - Channel title
     */
    updatePlayerTitle(title) {
        // Update page title
        document.title = `${title} - IPTV Player`;
        
        // You can also update a title element in the UI if needed
        const titleElement = document.querySelector('.player-title');
        if (titleElement) {
            titleElement.textContent = title;
        }
    }

    /**
     * Play the current stream
     */
    play() {
        if (this.player) {
            this.player.play().catch(error => {
                console.error('Error playing video:', error);
            });
        }
    }

    /**
     * Pause the current stream
     */
    pause() {
        if (this.player) {
            this.player.pause();
        }
    }

    /**
     * Stop the current stream
     */
    stop() {
        if (this.player) {
            this.player.pause();
            this.player.currentTime(0);
        }
    }

    /**
     * Set volume
     * @param {number} volume - Volume level (0-1)
     */
    setVolume(volume) {
        if (this.player) {
            this.player.volume(Math.max(0, Math.min(1, volume)));
        }
    }

    /**
     * Get current channel
     * @returns {Object|null} Current channel
     */
    getCurrentChannel() {
        return this.currentChannel;
    }

    /**
     * Check if player is ready
     * @returns {boolean} True if ready
     */
    isReady() {
        return this.isInitialized && this.player && this.player.readyState() >= 1;
    }

    /**
     * Destroy the player
     */
    destroy() {
        if (this.hls) {
            this.hls.destroy();
            this.hls = null;
        }
        
        if (this.player) {
            this.player.dispose();
            this.player = null;
        }
        
        this.isInitialized = false;
    }
}

// Export for use in other modules
window.VideoPlayer = VideoPlayer;