/**
 * LocalStorage utility for managing app settings
 */
class StorageManager {
    constructor() {
        this.storageKey = 'iptv_player_settings';
        this.defaultSettings = {
            playlistUrl: '',
            vodUrl: '',
            epgUrl: '',
            providerType: 'auto',
            lastChannel: null,
            volume: 1.0,
            muted: false
        };
    }

    /**
     * Get settings from localStorage
     * @returns {Object} Settings object
     */
    getSettings() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            if (stored) {
                const settings = JSON.parse(stored);
                return { ...this.defaultSettings, ...settings };
            }
        } catch (error) {
            console.error('Error loading settings from localStorage:', error);
        }
        return { ...this.defaultSettings };
    }

    /**
     * Save settings to localStorage
     * @param {Object} settings - Settings to save
     */
    saveSettings(settings) {
        try {
            const currentSettings = this.getSettings();
            const newSettings = { ...currentSettings, ...settings };
            localStorage.setItem(this.storageKey, JSON.stringify(newSettings));
            console.log('Settings saved:', newSettings);
        } catch (error) {
            console.error('Error saving settings to localStorage:', error);
        }
    }

    /**
     * Save provider configuration
     * @param {Object} providerConfig - Provider configuration
     */
    saveProviderConfig(providerConfig) {
        this.saveSettings({
            playlistUrl: providerConfig.playlistUrl,
            vodUrl: providerConfig.vodUrl || '',
            epgUrl: providerConfig.epgUrl || '',
            providerType: providerConfig.providerType || 'auto'
        });
    }

    /**
     * Get provider configuration
     * @returns {Object} Provider configuration
     */
    getProviderConfig() {
        const settings = this.getSettings();
        return {
            playlistUrl: settings.playlistUrl,
            vodUrl: settings.vodUrl,
            epgUrl: settings.epgUrl,
            providerType: settings.providerType
        };
    }

    /**
     * Save last played channel
     * @param {string} channelId - Channel ID
     */
    saveLastChannel(channelId) {
        this.saveSettings({ lastChannel: channelId });
    }

    /**
     * Get last played channel
     * @returns {string|null} Last channel ID
     */
    getLastChannel() {
        const settings = this.getSettings();
        return settings.lastChannel;
    }

    /**
     * Save player preferences
     * @param {Object} playerPrefs - Player preferences
     */
    savePlayerPreferences(playerPrefs) {
        this.saveSettings({
            volume: playerPrefs.volume,
            muted: playerPrefs.muted
        });
    }

    /**
     * Get player preferences
     * @returns {Object} Player preferences
     */
    getPlayerPreferences() {
        const settings = this.getSettings();
        return {
            volume: settings.volume,
            muted: settings.muted
        };
    }

    /**
     * Clear all settings
     */
    clearSettings() {
        try {
            localStorage.removeItem(this.storageKey);
            console.log('Settings cleared');
        } catch (error) {
            console.error('Error clearing settings:', error);
        }
    }

    /**
     * Check if settings exist
     * @returns {boolean} True if settings exist
     */
    hasSettings() {
        return localStorage.getItem(this.storageKey) !== null;
    }
}

// Export for use in other modules
window.StorageManager = StorageManager;