/**
 * Storage Manager - управление сохранением настроек в LocalStorage
 */
class StorageManager {
    constructor() {
        this.storageKey = 'iptv_player_settings';
        this.defaultSettings = {
            currentProvider: 'provider1',
            providers: {
                provider1: {
                    name: 'Провайдер 1',
                    playlist: '',
                    vod: '',
                    epg: ''
                },
                provider2: {
                    name: 'Провайдер 2',
                    playlist: '',
                    vportal: '',
                    epg: ''
                }
            },
            lastChannel: null,
            volume: 1.0,
            autoplay: false
        };
    }

    /**
     * Загружает настройки из LocalStorage
     * @returns {Object} Настройки приложения
     */
    loadSettings() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            if (stored) {
                const settings = JSON.parse(stored);
                // Объединяем с дефолтными настройками для обратной совместимости
                return this.mergeSettings(this.defaultSettings, settings);
            }
        } catch (error) {
            console.warn('Ошибка загрузки настроек:', error);
        }
        return { ...this.defaultSettings };
    }

    /**
     * Сохраняет настройки в LocalStorage
     * @param {Object} settings - Настройки для сохранения
     */
    saveSettings(settings) {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(settings));
            return true;
        } catch (error) {
            console.error('Ошибка сохранения настроек:', error);
            return false;
        }
    }

    /**
     * Обновляет конкретную настройку
     * @param {string} key - Ключ настройки
     * @param {*} value - Значение
     */
    updateSetting(key, value) {
        const settings = this.loadSettings();
        this.setNestedValue(settings, key, value);
        return this.saveSettings(settings);
    }

    /**
     * Обновляет настройки провайдера
     * @param {string} providerId - ID провайдера
     * @param {Object} providerSettings - Настройки провайдера
     */
    updateProvider(providerId, providerSettings) {
        const settings = this.loadSettings();
        settings.providers[providerId] = {
            ...settings.providers[providerId],
            ...providerSettings
        };
        return this.saveSettings(settings);
    }

    /**
     * Получает настройки текущего провайдера
     * @returns {Object} Настройки активного провайдера
     */
    getCurrentProvider() {
        const settings = this.loadSettings();
        const providerId = settings.currentProvider;
        return {
            id: providerId,
            ...settings.providers[providerId]
        };
    }

    /**
     * Устанавливает текущий провайдер
     * @param {string} providerId - ID провайдера
     */
    setCurrentProvider(providerId) {
        return this.updateSetting('currentProvider', providerId);
    }

    /**
     * Сохраняет информацию о последнем просматриваемом канале
     * @param {Object} channelInfo - Информация о канале
     */
    saveLastChannel(channelInfo) {
        return this.updateSetting('lastChannel', {
            name: channelInfo.name,
            url: channelInfo.url,
            group: channelInfo.group,
            logo: channelInfo.logo,
            timestamp: Date.now()
        });
    }

    /**
     * Получает информацию о последнем канале
     * @returns {Object|null} Информация о последнем канале
     */
    getLastChannel() {
        const settings = this.loadSettings();
        return settings.lastChannel;
    }

    /**
     * Очищает все настройки
     */
    clearSettings() {
        try {
            localStorage.removeItem(this.storageKey);
            return true;
        } catch (error) {
            console.error('Ошибка очистки настроек:', error);
            return false;
        }
    }

    /**
     * Экспортирует настройки в JSON
     * @returns {string} JSON строка с настройками
     */
    exportSettings() {
        const settings = this.loadSettings();
        return JSON.stringify(settings, null, 2);
    }

    /**
     * Импортирует настройки из JSON
     * @param {string} jsonString - JSON строка с настройками
     * @returns {boolean} Успешность импорта
     */
    importSettings(jsonString) {
        try {
            const settings = JSON.parse(jsonString);
            const mergedSettings = this.mergeSettings(this.defaultSettings, settings);
            return this.saveSettings(mergedSettings);
        } catch (error) {
            console.error('Ошибка импорта настроек:', error);
            return false;
        }
    }

    /**
     * Глубокое объединение настроек
     * @private
     */
    mergeSettings(defaults, custom) {
        const result = { ...defaults };
        
        for (const key in custom) {
            if (custom.hasOwnProperty(key)) {
                if (typeof custom[key] === 'object' && custom[key] !== null && !Array.isArray(custom[key])) {
                    result[key] = this.mergeSettings(defaults[key] || {}, custom[key]);
                } else {
                    result[key] = custom[key];
                }
            }
        }
        
        return result;
    }

    /**
     * Устанавливает значение по вложенному ключу
     * @private
     */
    setNestedValue(obj, path, value) {
        const keys = path.split('.');
        let current = obj;
        
        for (let i = 0; i < keys.length - 1; i++) {
            const key = keys[i];
            if (!(key in current) || typeof current[key] !== 'object') {
                current[key] = {};
            }
            current = current[key];
        }
        
        current[keys[keys.length - 1]] = value;
    }

    /**
     * Получает статистику использования
     * @returns {Object} Статистика
     */
    getUsageStats() {
        const settings = this.loadSettings();
        return {
            currentProvider: settings.currentProvider,
            hasPlaylists: Object.values(settings.providers).some(p => p.playlist),
            lastChannelDate: settings.lastChannel ? new Date(settings.lastChannel.timestamp) : null,
            settingsSize: JSON.stringify(settings).length
        };
    }
}

// Создаем глобальный экземпляр
window.storageManager = new StorageManager();