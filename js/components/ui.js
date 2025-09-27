/**
 * UI Components Manager
 * Handles all UI interactions and updates
 */
class UIManager {
    constructor() {
        this.storage = new StorageManager();
        this.m3uParser = new M3UParser();
        this.currentPlaylist = null;
        this.filteredChannels = [];
        this.searchTimeout = null;
        
        this.initializeElements();
        this.setupEventListeners();
    }

    /**
     * Initialize DOM elements
     */
    initializeElements() {
        // Modals
        this.settingsModal = document.getElementById('settingsModal');
        this.vodModal = document.getElementById('vodModal');
        
        // Buttons
        this.settingsBtn = document.getElementById('settingsBtn');
        this.vodBtn = document.getElementById('vodBtn');
        this.closeSettings = document.getElementById('closeSettings');
        this.closeVod = document.getElementById('closeVod');
        this.refreshChannels = document.getElementById('refreshChannels');
        this.loadDefaults = document.getElementById('loadDefaults');
        
        // Forms
        this.providerForm = document.getElementById('providerForm');
        
        // Inputs
        this.playlistUrl = document.getElementById('playlistUrl');
        this.vodUrl = document.getElementById('vodUrl');
        this.epgUrl = document.getElementById('epgUrl');
        this.providerType = document.getElementById('providerType');
        this.channelSearch = document.getElementById('channelSearch');
        
        // Content areas
        this.channelsList = document.getElementById('channelsList');
        this.vodContent = document.querySelector('.vod-content');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Modal controls
        this.settingsBtn?.addEventListener('click', () => this.showSettings());
        this.vodBtn?.addEventListener('click', () => this.showVOD());
        this.closeSettings?.addEventListener('click', () => this.hideSettings());
        this.closeVod?.addEventListener('click', () => this.hideVOD());
        
        // Form submission
        this.providerForm?.addEventListener('submit', (e) => this.handleProviderSubmit(e));
        this.loadDefaults?.addEventListener('click', () => this.loadDefaultSettings());
        
        // Channel controls
        this.refreshChannels?.addEventListener('click', () => this.refreshChannelsList());
        this.channelSearch?.addEventListener('input', (e) => this.handleChannelSearch(e));
        
        // Provider type change
        this.providerType?.addEventListener('change', (e) => this.handleProviderTypeChange(e));
        
        // Modal backdrop clicks
        this.settingsModal?.addEventListener('click', (e) => {
            if (e.target === this.settingsModal) this.hideSettings();
        });
        this.vodModal?.addEventListener('click', (e) => {
            if (e.target === this.vodModal) this.hideVOD();
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));
    }

    /**
     * Show settings modal
     */
    showSettings() {
        this.loadCurrentSettings();
        this.settingsModal?.classList.add('show');
    }

    /**
     * Hide settings modal
     */
    hideSettings() {
        this.settingsModal?.classList.remove('show');
    }

    /**
     * Show VOD modal
     */
    showVOD() {
        this.vodModal?.classList.add('show');
        this.loadVODContent();
    }

    /**
     * Hide VOD modal
     */
    hideVOD() {
        this.vodModal?.classList.remove('show');
    }

    /**
     * Load current settings into form
     */
    loadCurrentSettings() {
        const config = this.storage.getProviderConfig();
        
        if (this.playlistUrl) this.playlistUrl.value = config.playlistUrl || '';
        if (this.vodUrl) this.vodUrl.value = config.vodUrl || '';
        if (this.epgUrl) this.epgUrl.value = config.epgUrl || '';
        if (this.providerType) this.providerType.value = config.providerType || 'auto';
    }

    /**
     * Handle provider form submission
     * @param {Event} e - Form submit event
     */
    async handleProviderSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const config = {
            playlistUrl: formData.get('playlistUrl') || this.playlistUrl?.value,
            vodUrl: formData.get('vodUrl') || this.vodUrl?.value,
            epgUrl: formData.get('epgUrl') || this.epgUrl?.value,
            providerType: formData.get('providerType') || this.providerType?.value
        };
        
        if (!config.playlistUrl) {
            this.showError('Пожалуйста, введите URL плейлиста');
            return;
        }
        
        try {
            this.showLoading('Сохранение настроек...');
            
            // Save configuration
            this.storage.saveProviderConfig(config);
            
            // Load playlist
            await this.loadPlaylist(config.playlistUrl);
            
            this.hideSettings();
            this.showSuccess('Настройки сохранены и плейлист загружен');
            
        } catch (error) {
            console.error('Error saving settings:', error);
            this.showError(`Ошибка: ${error.message}`);
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Handle provider type change
     * @param {Event} e - Change event
     */
    handleProviderTypeChange(e) {
        const providerType = e.target.value;
        const defaultUrls = this.m3uParser.getDefaultUrls(providerType);
        
        if (defaultUrls.playlist && this.playlistUrl) {
            this.playlistUrl.value = defaultUrls.playlist;
        }
        if (defaultUrls.vod && this.vodUrl) {
            this.vodUrl.value = defaultUrls.vod;
        }
        if (defaultUrls.epg && this.epgUrl) {
            this.epgUrl.value = defaultUrls.epg;
        }
    }

    /**
     * Load default settings
     */
    loadDefaultSettings() {
        const providerType = this.providerType?.value || 'provider1';
        const defaultUrls = this.m3uParser.getDefaultUrls(providerType);
        
        if (this.playlistUrl) this.playlistUrl.value = defaultUrls.playlist || '';
        if (this.vodUrl) this.vodUrl.value = defaultUrls.vod || '';
        if (this.epgUrl) this.epgUrl.value = defaultUrls.epg || '';
    }

    /**
     * Load playlist from URL
     * @param {string} url - Playlist URL
     */
    async loadPlaylist(url) {
        try {
            this.showLoading('Загрузка плейлиста...');
            
            const playlistData = await this.m3uParser.parsePlaylist(url);
            this.currentPlaylist = playlistData;
            this.filteredChannels = playlistData.channels;
            
            this.renderChannelsList();
            this.showSuccess(`Загружено ${playlistData.totalChannels} каналов`);
            
        } catch (error) {
            console.error('Error loading playlist:', error);
            this.showError(`Ошибка загрузки плейлиста: ${error.message}`);
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Render channels list
     */
    renderChannelsList() {
        if (!this.channelsList || !this.filteredChannels) return;
        
        if (this.filteredChannels.length === 0) {
            this.channelsList.innerHTML = '<div class="loading">Каналы не найдены</div>';
            return;
        }
        
        const channelsHTML = this.filteredChannels.map((channel, index) => {
            const logo = channel.logo || this.getDefaultLogo(channel.name);
            const isActive = this.isChannelActive(channel);
            
            return `
                <div class="channel-item ${isActive ? 'active' : ''}" 
                     data-channel-id="${channel.tvgId || index}"
                     data-channel-url="${channel.url}">
                    <div class="channel-logo">${logo}</div>
                    <div class="channel-info">
                        <div class="channel-name">${this.escapeHtml(channel.name)}</div>
                        ${channel.group ? `<div class="channel-group">${this.escapeHtml(channel.group)}</div>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        
        this.channelsList.innerHTML = channelsHTML;
        
        // Add click listeners to channel items
        this.channelsList.querySelectorAll('.channel-item').forEach(item => {
            item.addEventListener('click', () => this.handleChannelClick(item));
        });
    }

    /**
     * Handle channel click
     * @param {HTMLElement} channelElement - Channel element
     */
    handleChannelClick(channelElement) {
        const channelId = channelElement.dataset.channelId;
        const channelUrl = channelElement.dataset.channelUrl;
        
        if (!channelUrl) return;
        
        // Find channel data
        const channel = this.filteredChannels.find(ch => 
            (ch.tvgId || '') === channelId || ch.url === channelUrl
        );
        
        if (!channel) return;
        
        // Update active state
        this.channelsList.querySelectorAll('.channel-item').forEach(item => {
            item.classList.remove('active');
        });
        channelElement.classList.add('active');
        
        // Trigger channel load event
        this.onChannelSelected(channel);
    }

    /**
     * Handle channel search
     * @param {Event} e - Input event
     */
    handleChannelSearch(e) {
        const searchTerm = e.target.value;
        
        // Clear previous timeout
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }
        
        // Debounce search
        this.searchTimeout = setTimeout(() => {
            this.filterChannels(searchTerm);
        }, 300);
    }

    /**
     * Filter channels by search term
     * @param {string} searchTerm - Search term
     */
    filterChannels(searchTerm) {
        if (!this.currentPlaylist) return;
        
        this.filteredChannels = this.m3uParser.filterChannels(
            this.currentPlaylist.channels, 
            searchTerm
        );
        
        this.renderChannelsList();
    }

    /**
     * Refresh channels list
     */
    async refreshChannelsList() {
        const config = this.storage.getProviderConfig();
        if (config.playlistUrl) {
            await this.loadPlaylist(config.playlistUrl);
        }
    }

    /**
     * Load VOD content
     */
    async loadVODContent() {
        if (!this.vodContent) return;
        
        this.vodContent.innerHTML = '<div class="loading">Загрузка VOD контента...</div>';
        
        // TODO: Implement VOD loading
        setTimeout(() => {
            this.vodContent.innerHTML = '<div class="loading">VOD функционал будет добавлен в следующих версиях</div>';
        }, 1000);
    }

    /**
     * Handle keyboard shortcuts
     * @param {KeyboardEvent} e - Keyboard event
     */
    handleKeyboardShortcuts(e) {
        // Escape key closes modals
        if (e.key === 'Escape') {
            this.hideSettings();
            this.hideVOD();
        }
        
        // Space key toggles play/pause (when not in input)
        if (e.key === ' ' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
            e.preventDefault();
            this.togglePlayPause();
        }
    }

    /**
     * Toggle play/pause
     */
    togglePlayPause() {
        // This will be connected to the video player
        if (window.videoPlayer) {
            if (window.videoPlayer.player.paused()) {
                window.videoPlayer.play();
            } else {
                window.videoPlayer.pause();
            }
        }
    }

    /**
     * Check if channel is active
     * @param {Object} channel - Channel object
     * @returns {boolean} True if active
     */
    isChannelActive(channel) {
        // This will be connected to the video player
        if (window.videoPlayer) {
            const currentChannel = window.videoPlayer.getCurrentChannel();
            return currentChannel && currentChannel.url === channel.url;
        }
        return false;
    }

    /**
     * Get default logo for channel
     * @param {string} channelName - Channel name
     * @returns {string} Logo HTML
     */
    getDefaultLogo(channelName) {
        const firstLetter = channelName.charAt(0).toUpperCase();
        return `<span>${firstLetter}</span>`;
    }

    /**
     * Escape HTML
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Show loading state
     * @param {string} message - Loading message
     */
    showLoading(message = 'Загрузка...') {
        // You can implement a loading overlay here
        console.log('Loading:', message);
    }

    /**
     * Hide loading state
     */
    hideLoading() {
        // Hide loading overlay
        console.log('Loading complete');
    }

    /**
     * Show success message
     * @param {string} message - Success message
     */
    showSuccess(message) {
        // You can implement a toast notification here
        console.log('Success:', message);
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    showError(message) {
        // You can implement a toast notification here
        console.error('Error:', message);
        alert(message); // Temporary - replace with proper UI
    }

    /**
     * Channel selected callback
     * @param {Object} channel - Selected channel
     */
    onChannelSelected(channel) {
        // This will be connected to the video player
        if (window.videoPlayer) {
            window.videoPlayer.loadChannel(channel);
        }
    }
}

// Export for use in other modules
window.UIManager = UIManager;