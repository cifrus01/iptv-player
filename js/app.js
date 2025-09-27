/**
 * Main Application
 * Initializes and coordinates all components
 */
class IPTVApp {
    constructor() {
        this.videoPlayer = null;
        this.uiManager = null;
        this.storage = new StorageManager();
        this.isInitialized = false;
    }

    /**
     * Initialize the application
     */
    async initialize() {
        try {
            console.log('Initializing IPTV Player...');
            
            // Initialize components
            this.videoPlayer = new VideoPlayer('videoPlayer');
            this.uiManager = new UIManager();
            
            // Make video player globally accessible
            window.videoPlayer = this.videoPlayer;
            
            // Initialize video player
            await this.videoPlayer.initialize();
            
            // Load saved settings and playlist
            await this.loadInitialData();
            
            this.isInitialized = true;
            console.log('IPTV Player initialized successfully');
            
        } catch (error) {
            console.error('Error initializing application:', error);
            this.showInitializationError(error);
        }
    }

    /**
     * Load initial data (settings and playlist)
     */
    async loadInitialData() {
        try {
            const config = this.storage.getProviderConfig();
            
            if (config.playlistUrl) {
                console.log('Loading saved playlist:', config.playlistUrl);
                await this.uiManager.loadPlaylist(config.playlistUrl);
                
                // Try to load last channel
                const lastChannel = this.storage.getLastChannel();
                if (lastChannel && this.uiManager.currentPlaylist) {
                    const channel = this.uiManager.currentPlaylist.channels.find(ch => 
                        ch.tvgId === lastChannel || ch.name === lastChannel
                    );
                    if (channel) {
                        console.log('Loading last channel:', channel.name);
                        await this.videoPlayer.loadChannel(channel);
                    }
                }
            } else {
                console.log('No saved playlist found');
                this.showWelcomeMessage();
            }
            
        } catch (error) {
            console.error('Error loading initial data:', error);
            // Don't throw here, just log the error
        }
    }

    /**
     * Show welcome message for new users
     */
    showWelcomeMessage() {
        const welcomeHTML = `
            <div class="welcome-message" style="
                text-align: center;
                padding: 2rem;
                background: #1e1e1e;
                border-radius: 8px;
                margin: 2rem;
            ">
                <h2>Добро пожаловать в IPTV Player! 📺</h2>
                <p>Для начала работы нажмите кнопку "⚙️ Настройки" и введите URL вашего плейлиста.</p>
                <p>Поддерживаются форматы M3U и M3U8.</p>
                <div style="margin-top: 1rem;">
                    <button class="btn btn-primary" onclick="document.getElementById('settingsBtn').click()">
                        Открыть настройки
                    </button>
                </div>
            </div>
        `;
        
        const channelsList = document.getElementById('channelsList');
        if (channelsList) {
            channelsList.innerHTML = welcomeHTML;
        }
    }

    /**
     * Show initialization error
     * @param {Error} error - Error object
     */
    showInitializationError(error) {
        const errorHTML = `
            <div class="error-message" style="
                text-align: center;
                padding: 2rem;
                background: #1e1e1e;
                border-radius: 8px;
                margin: 2rem;
                color: #ff6b6b;
            ">
                <h2>Ошибка инициализации</h2>
                <p>Не удалось запустить приложение:</p>
                <p><code>${error.message}</code></p>
                <div style="margin-top: 1rem;">
                    <button class="btn btn-primary" onclick="location.reload()">
                        Перезагрузить страницу
                    </button>
                </div>
            </div>
        `;
        
        const channelsList = document.getElementById('channelsList');
        if (channelsList) {
            channelsList.innerHTML = errorHTML;
        }
    }

    /**
     * Get application status
     * @returns {Object} Application status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            playerReady: this.videoPlayer?.isReady() || false,
            hasPlaylist: !!this.uiManager?.currentPlaylist,
            channelCount: this.uiManager?.currentPlaylist?.totalChannels || 0,
            currentChannel: this.videoPlayer?.getCurrentChannel() || null
        };
    }

    /**
     * Reload application
     */
    async reload() {
        try {
            console.log('Reloading application...');
            
            if (this.videoPlayer) {
                this.videoPlayer.destroy();
            }
            
            this.isInitialized = false;
            await this.initialize();
            
        } catch (error) {
            console.error('Error reloading application:', error);
        }
    }

    /**
     * Destroy application
     */
    destroy() {
        if (this.videoPlayer) {
            this.videoPlayer.destroy();
        }
        
        this.isInitialized = false;
        console.log('Application destroyed');
    }
}

// Global application instance
let app = null;

/**
 * Initialize application when DOM is ready
 */
document.addEventListener('DOMContentLoaded', async () => {
    try {
        app = new IPTVApp();
        await app.initialize();
        
        // Make app globally accessible for debugging
        window.iptvApp = app;
        
    } catch (error) {
        console.error('Failed to initialize application:', error);
    }
});

/**
 * Handle page unload
 */
window.addEventListener('beforeunload', () => {
    if (app) {
        app.destroy();
    }
});

/**
 * Handle online/offline status
 */
window.addEventListener('online', () => {
    console.log('Connection restored');
    if (app && app.uiManager) {
        app.uiManager.showSuccess('Соединение восстановлено');
    }
});

window.addEventListener('offline', () => {
    console.log('Connection lost');
    if (app && app.uiManager) {
        app.uiManager.showError('Соединение потеряно');
    }
});

/**
 * Handle visibility change (tab focus)
 */
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        console.log('Tab hidden');
        // Optionally pause video when tab is hidden
    } else {
        console.log('Tab visible');
        // Optionally resume video when tab becomes visible
    }
});

// Export for use in other modules
window.IPTVApp = IPTVApp;