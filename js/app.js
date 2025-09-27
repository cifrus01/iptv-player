/**
 * IPTV Web Player - Главный файл приложения
 * Версия: 1.0.0
 */
class IPTVApp {
    constructor() {
        this.version = '1.0.0';
        this.isInitialized = false;
        this.startTime = Date.now();
    }

    /**
     * Инициализирует приложение
     */
    async initialize() {
        try {
            console.log(`🚀 Запуск IPTV Web Player v${this.version}`);
            
            // Проверяем поддержку необходимых API
            this.checkBrowserSupport();
            
            // Запрашиваем разрешение на уведомления
            await this.requestNotificationPermission();
            
            // Инициализируем компоненты
            await this.initializeComponents();
            
            // Настраиваем глобальные обработчики
            this.setupGlobalHandlers();
            
            // Выводим информацию о запуске
            this.logStartupInfo();
            
            this.isInitialized = true;
            console.log('✅ IPTV Player успешно инициализирован');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации приложения:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Проверяет поддержку браузера
     */
    checkBrowserSupport() {
        const requiredFeatures = {
            'LocalStorage': () => typeof Storage !== 'undefined',
            'Fetch API': () => typeof fetch !== 'undefined',
            'Promise': () => typeof Promise !== 'undefined',
            'ES6 Classes': () => typeof class{} === 'function',
            'Video Element': () => document.createElement('video').canPlayType,
            'MediaSource': () => typeof MediaSource !== 'undefined'
        };

        const unsupported = [];
        
        for (const [feature, check] of Object.entries(requiredFeatures)) {
            try {
                if (!check()) {
                    unsupported.push(feature);
                }
            } catch (error) {
                unsupported.push(feature);
            }
        }

        if (unsupported.length > 0) {
            throw new Error(`Браузер не поддерживает: ${unsupported.join(', ')}`);
        }

        // Проверяем поддержку HLS
        const videoElement = document.createElement('video');
        const hasNativeHLS = videoElement.canPlayType('application/vnd.apple.mpegurl');
        const hasHLSJS = typeof Hls !== 'undefined' && Hls.isSupported();

        if (!hasNativeHLS && !hasHLSJS) {
            console.warn('⚠️ HLS может не поддерживаться в этом браузере');
        }

        console.log('✅ Проверка поддержки браузера пройдена');
    }

    /**
     * Запрашивает разрешение на уведомления
     */
    async requestNotificationPermission() {
        if ('Notification' in window && Notification.permission === 'default') {
            try {
                const permission = await Notification.requestPermission();
                console.log('Разрешение на уведомления:', permission);
            } catch (error) {
                console.warn('Не удалось запросить разрешение на уведомления:', error);
            }
        }
    }

    /**
     * Инициализирует компоненты приложения
     */
    async initializeComponents() {
        console.log('Инициализация компонентов...');

        // Инициализируем UI Manager
        if (typeof uiManager !== 'undefined') {
            uiManager.initialize();
            console.log('✅ UI Manager инициализирован');
        } else {
            throw new Error('UI Manager не найден');
        }

        // Инициализируем Video Player Manager
        if (typeof videoPlayerManager !== 'undefined') {
            await videoPlayerManager.initialize();
            console.log('✅ Video Player Manager инициализирован');
        } else {
            throw new Error('Video Player Manager не найден');
        }

        // Проверяем наличие других компонентов
        const components = ['storageManager', 'm3uParser'];
        for (const component of components) {
            if (typeof window[component] === 'undefined') {
                throw new Error(`${component} не найден`);
            }
        }

        console.log('✅ Все компоненты инициализированы');
    }

    /**
     * Настраивает глобальные обработчики
     */
    setupGlobalHandlers() {
        // Обработчик ошибок
        window.addEventListener('error', (event) => {
            console.error('Глобальная ошибка:', event.error);
            this.handleGlobalError(event.error);
        });

        // Обработчик необработанных промисов
        window.addEventListener('unhandledrejection', (event) => {
            console.error('Необработанная ошибка промиса:', event.reason);
            this.handleGlobalError(event.reason);
        });

        // Обработчик изменения состояния сети
        window.addEventListener('online', () => {
            console.log('🌐 Подключение к интернету восстановлено');
            this.handleNetworkChange(true);
        });

        window.addEventListener('offline', () => {
            console.log('🔌 Подключение к интернету потеряно');
            this.handleNetworkChange(false);
        });

        // Обработчик изменения видимости страницы
        document.addEventListener('visibilitychange', () => {
            this.handleVisibilityChange();
        });

        // Обработчик перед закрытием страницы
        window.addEventListener('beforeunload', (event) => {
            this.handleBeforeUnload(event);
        });

        console.log('✅ Глобальные обработчики настроены');
    }

    /**
     * Обрабатывает глобальные ошибки
     * @param {Error} error - Ошибка
     */
    handleGlobalError(error) {
        // Логируем ошибку
        console.error('Глобальная ошибка приложения:', error);

        // Отправляем статистику ошибок (если нужно)
        this.reportError(error);

        // Показываем пользователю уведомление
        if (typeof uiManager !== 'undefined') {
            uiManager.showErrorMessage('Произошла ошибка приложения');
        }
    }

    /**
     * Обрабатывает изменение состояния сети
     * @param {boolean} isOnline - Состояние сети
     */
    handleNetworkChange(isOnline) {
        if (isOnline) {
            // Попытка восстановить воспроизведение
            const currentChannel = videoPlayerManager.getCurrentChannel();
            if (currentChannel && !videoPlayerManager.isPlaying()) {
                videoPlayerManager.playChannel(currentChannel).catch(error => {
                    console.warn('Не удалось восстановить воспроизведение:', error);
                });
            }
        } else {
            // Показываем уведомление о потере соединения
            if (typeof uiManager !== 'undefined') {
                uiManager.showErrorMessage('Потеряно подключение к интернету');
            }
        }
    }

    /**
     * Обрабатывает изменение видимости страницы
     */
    handleVisibilityChange() {
        if (document.hidden) {
            console.log('Страница скрыта');
            // Можно приостановить некоторые операции
        } else {
            console.log('Страница видима');
            // Можно возобновить операции
        }
    }

    /**
     * Обрабатывает событие перед закрытием страницы
     * @param {BeforeUnloadEvent} event - Событие
     */
    handleBeforeUnload(event) {
        // Сохраняем текущее состояние
        const currentChannel = videoPlayerManager.getCurrentChannel();
        if (currentChannel) {
            storageManager.saveLastChannel(currentChannel);
        }

        // Освобождаем ресурсы
        this.cleanup();
    }

    /**
     * Обрабатывает ошибку инициализации
     * @param {Error} error - Ошибка инициализации
     */
    handleInitializationError(error) {
        // Показываем пользователю сообщение об ошибке
        document.body.innerHTML = `
            <div style="
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 100vh;
                background-color: #121212;
                color: #fff;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                text-align: center;
                padding: 2rem;
            ">
                <h1 style="color: #ff6b6b; margin-bottom: 1rem;">❌ Ошибка запуска</h1>
                <p style="margin-bottom: 1rem; max-width: 600px;">
                    Не удалось запустить IPTV Player. Возможные причины:
                </p>
                <ul style="text-align: left; margin-bottom: 2rem;">
                    <li>Устаревший браузер</li>
                    <li>Отключен JavaScript</li>
                    <li>Блокировщик рекламы блокирует ресурсы</li>
                    <li>Проблемы с подключением к интернету</li>
                </ul>
                <p style="color: #ccc; font-size: 0.9rem;">
                    Ошибка: ${error.message}
                </p>
                <button onclick="location.reload()" style="
                    margin-top: 1rem;
                    padding: 0.75rem 1.5rem;
                    background-color: #007acc;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 1rem;
                ">
                    Перезагрузить страницу
                </button>
            </div>
        `;
    }

    /**
     * Отправляет отчет об ошибке
     * @param {Error} error - Ошибка
     */
    reportError(error) {
        // Здесь можно добавить отправку статистики ошибок
        // на сервер аналитики, если это необходимо
        console.log('Отчет об ошибке:', {
            message: error.message,
            stack: error.stack,
            userAgent: navigator.userAgent,
            url: window.location.href,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Выводит информацию о запуске
     */
    logStartupInfo() {
        const loadTime = Date.now() - this.startTime;
        const stats = {
            version: this.version,
            loadTime: `${loadTime}ms`,
            userAgent: navigator.userAgent,
            screen: `${screen.width}x${screen.height}`,
            viewport: `${window.innerWidth}x${window.innerHeight}`,
            online: navigator.onLine,
            language: navigator.language,
            platform: navigator.platform
        };

        console.log('📊 Информация о запуске:', stats);
        
        // Сохраняем статистику запуска
        if (typeof storageManager !== 'undefined') {
            storageManager.updateSetting('lastStartup', {
                timestamp: Date.now(),
                loadTime,
                version: this.version
            });
        }
    }

    /**
     * Получает информацию о приложении
     * @returns {Object} Информация о приложении
     */
    getAppInfo() {
        return {
            name: 'IPTV Web Player',
            version: this.version,
            isInitialized: this.isInitialized,
            uptime: Date.now() - this.startTime,
            components: {
                storageManager: typeof storageManager !== 'undefined',
                m3uParser: typeof m3uParser !== 'undefined',
                videoPlayerManager: typeof videoPlayerManager !== 'undefined',
                uiManager: typeof uiManager !== 'undefined'
            }
        };
    }

    /**
     * Получает статистику приложения
     * @returns {Object} Статистика
     */
    getStats() {
        const stats = {
            app: this.getAppInfo(),
            storage: storageManager ? storageManager.getUsageStats() : null,
            parser: m3uParser ? m3uParser.getStats() : null,
            ui: uiManager ? uiManager.getStats() : null,
            player: {
                isPlaying: videoPlayerManager ? videoPlayerManager.isPlaying() : false,
                currentChannel: videoPlayerManager ? videoPlayerManager.getCurrentChannel() : null,
                volume: videoPlayerManager ? videoPlayerManager.getVolume() : 0
            }
        };

        return stats;
    }

    /**
     * Экспортирует настройки приложения
     * @returns {string} JSON с настройками
     */
    exportSettings() {
        if (storageManager) {
            return storageManager.exportSettings();
        }
        return null;
    }

    /**
     * Импортирует настройки приложения
     * @param {string} settingsJson - JSON с настройками
     * @returns {boolean} Успешность импорта
     */
    importSettings(settingsJson) {
        if (storageManager) {
            return storageManager.importSettings(settingsJson);
        }
        return false;
    }

    /**
     * Очищает ресурсы приложения
     */
    cleanup() {
        console.log('Очистка ресурсов приложения...');
        
        if (videoPlayerManager) {
            videoPlayerManager.dispose();
        }
        
        if (m3uParser) {
            m3uParser.clear();
        }
    }

    /**
     * Перезапускает приложение
     */
    restart() {
        console.log('Перезапуск приложения...');
        this.cleanup();
        location.reload();
    }
}

// Создаем экземпляр приложения
const app = new IPTVApp();

// Запускаем приложение после загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
    app.initialize().catch(error => {
        console.error('Критическая ошибка запуска:', error);
    });
});

// Экспортируем приложение в глобальную область
window.iptvApp = app;

// Добавляем консольные команды для отладки
if (typeof console !== 'undefined') {
    console.log('🎮 Доступные команды:');
    console.log('- iptvApp.getStats() - статистика приложения');
    console.log('- iptvApp.getAppInfo() - информация о приложении');
    console.log('- iptvApp.exportSettings() - экспорт настроек');
    console.log('- iptvApp.restart() - перезапуск приложения');
}