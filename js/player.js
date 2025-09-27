/**
 * Video Player Manager - управление видеоплеером
 */
class VideoPlayerManager {
    constructor() {
        this.player = null;
        this.currentChannel = null;
        this.isInitialized = false;
        this.retryCount = 0;
        this.maxRetries = 3;
        this.retryDelay = 2000;
        this.hlsInstance = null;
    }

    /**
     * Инициализирует видеоплеер
     */
    async initialize() {
        if (this.isInitialized) {
            return;
        }

        try {
            const videoElement = document.getElementById('videoPlayer');
            if (!videoElement) {
                throw new Error('Видео элемент не найден');
            }

            // Настройки Video.js
            const options = {
                controls: true,
                responsive: true,
                fluid: true,
                playbackRates: [0.5, 1, 1.25, 1.5, 2],
                html5: {
                    vhs: {
                        overrideNative: !videojs.browser.IS_SAFARI,
                        enableLowInitialPlaylist: true,
                        smoothQualityChange: true,
                        handleManifestRedirect: true
                    }
                },
                techOrder: ['html5'],
                sources: [],
                poster: '',
                preload: 'metadata'
            };

            // Создаем экземпляр Video.js
            this.player = videojs(videoElement, options);

            // Настраиваем обработчики событий
            this.setupEventHandlers();

            // Проверяем поддержку HLS
            if (Hls.isSupported()) {
                console.log('HLS.js поддерживается');
            } else if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
                console.log('Нативная поддержка HLS');
            } else {
                console.warn('HLS не поддерживается в этом браузере');
            }

            this.isInitialized = true;
            console.log('Видеоплеер инициализирован');

        } catch (error) {
            console.error('Ошибка инициализации плеера:', error);
            throw error;
        }
    }

    /**
     * Настраивает обработчики событий плеера
     */
    setupEventHandlers() {
        if (!this.player) return;

        // Обработчик готовности плеера
        this.player.ready(() => {
            console.log('Плеер готов к работе');
            this.loadStoredSettings();
        });

        // Обработчик ошибок
        this.player.on('error', (error) => {
            console.error('Ошибка плеера:', error);
            this.handlePlayerError(error);
        });

        // Обработчик начала воспроизведения
        this.player.on('play', () => {
            console.log('Воспроизведение началось');
            this.retryCount = 0;
        });

        // Обработчик паузы
        this.player.on('pause', () => {
            console.log('Воспроизведение приостановлено');
        });

        // Обработчик загрузки метаданных
        this.player.on('loadedmetadata', () => {
            console.log('Метаданные загружены');
            this.updateChannelInfo();
        });

        // Обработчик изменения громкости
        this.player.on('volumechange', () => {
            const volume = this.player.volume();
            storageManager.updateSetting('volume', volume);
        });

        // Обработчик полноэкранного режима
        this.player.on('fullscreenchange', () => {
            const isFullscreen = this.player.isFullscreen();
            console.log('Полноэкранный режим:', isFullscreen);
        });

        // Обработчик изменения качества (для HLS)
        this.player.on('loadstart', () => {
            console.log('Начало загрузки видео');
        });

        // Обработчик буферизации
        this.player.on('waiting', () => {
            console.log('Буферизация...');
        });

        this.player.on('canplay', () => {
            console.log('Видео готово к воспроизведению');
        });
    }

    /**
     * Воспроизводит канал
     * @param {Object} channel - Объект канала
     */
    async playChannel(channel) {
        if (!this.isInitialized) {
            await this.initialize();
        }

        if (!channel || !channel.url) {
            throw new Error('Некорректные данные канала');
        }

        try {
            console.log('Переключение на канал:', channel.name);
            
            this.currentChannel = channel;
            this.retryCount = 0;

            // Останавливаем текущее воспроизведение
            this.stop();

            // Определяем тип потока и настраиваем источник
            await this.setupSource(channel.url);

            // Обновляем информацию о канале
            this.updateChannelInfo();

            // Сохраняем последний канал
            storageManager.saveLastChannel(channel);

            // Запускаем воспроизведение
            this.player.play().catch(error => {
                console.warn('Автовоспроизведение заблокировано:', error);
            });

        } catch (error) {
            console.error('Ошибка воспроизведения канала:', error);
            this.handlePlaybackError(error);
            throw error;
        }
    }

    /**
     * Настраивает источник видео
     * @param {string} url - URL потока
     */
    async setupSource(url) {
        if (!this.player) return;

        const isHLS = url.includes('.m3u8') || url.includes('application/vnd.apple.mpegurl');

        if (isHLS && Hls.isSupported()) {
            // Используем HLS.js для браузеров без нативной поддержки HLS
            await this.setupHLSSource(url);
        } else {
            // Используем нативный плеер
            this.player.src({
                src: url,
                type: isHLS ? 'application/vnd.apple.mpegurl' : 'video/mp4'
            });
        }
    }

    /**
     * Настраивает HLS источник через HLS.js
     * @param {string} url - URL HLS потока
     */
    async setupHLSSource(url) {
        // Очищаем предыдущий HLS экземпляр
        if (this.hlsInstance) {
            this.hlsInstance.destroy();
            this.hlsInstance = null;
        }

        const video = this.player.el().querySelector('video');
        
        this.hlsInstance = new Hls({
            enableWorker: true,
            lowLatencyMode: true,
            backBufferLength: 90,
            maxBufferLength: 30,
            maxMaxBufferLength: 300,
            maxBufferSize: 60 * 1000 * 1000,
            maxBufferHole: 0.5,
            liveSyncDurationCount: 3,
            liveMaxLatencyDurationCount: 10,
            fragLoadingTimeOut: 20000,
            manifestLoadingTimeOut: 10000
        });

        // Обработчики событий HLS
        this.hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
            console.log('HLS манифест загружен');
        });

        this.hlsInstance.on(Hls.Events.ERROR, (event, data) => {
            console.error('Ошибка HLS:', data);
            this.handleHLSError(data);
        });

        this.hlsInstance.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
            console.log(`Переключение качества на уровень ${data.level}`);
        });

        // Загружаем поток
        this.hlsInstance.loadSource(url);
        this.hlsInstance.attachMedia(video);
    }

    /**
     * Обрабатывает ошибки HLS
     * @param {Object} data - Данные ошибки
     */
    handleHLSError(data) {
        if (data.fatal) {
            switch (data.type) {
                case Hls.ErrorTypes.NETWORK_ERROR:
                    console.error('Сетевая ошибка HLS');
                    if (this.retryCount < this.maxRetries) {
                        this.retryPlayback();
                    }
                    break;
                case Hls.ErrorTypes.MEDIA_ERROR:
                    console.error('Медиа ошибка HLS');
                    if (this.hlsInstance) {
                        this.hlsInstance.recoverMediaError();
                    }
                    break;
                default:
                    console.error('Критическая ошибка HLS');
                    this.handlePlaybackError(new Error('Критическая ошибка HLS'));
                    break;
            }
        }
    }

    /**
     * Обрабатывает ошибки плеера
     * @param {Object} error - Объект ошибки
     */
    handlePlayerError(error) {
        const playerError = this.player.error();
        if (playerError) {
            console.error('Код ошибки плеера:', playerError.code);
            console.error('Сообщение ошибки:', playerError.message);
            
            if (this.retryCount < this.maxRetries) {
                this.retryPlayback();
            } else {
                this.showErrorMessage('Не удалось воспроизвести канал. Проверьте подключение к интернету.');
            }
        }
    }

    /**
     * Обрабатывает ошибки воспроизведения
     * @param {Error} error - Ошибка
     */
    handlePlaybackError(error) {
        console.error('Ошибка воспроизведения:', error);
        this.showErrorMessage(error.message || 'Ошибка воспроизведения');
    }

    /**
     * Повторная попытка воспроизведения
     */
    retryPlayback() {
        if (this.retryCount >= this.maxRetries || !this.currentChannel) {
            return;
        }

        this.retryCount++;
        console.log(`Попытка повтора ${this.retryCount}/${this.maxRetries}`);

        setTimeout(() => {
            if (this.currentChannel) {
                this.playChannel(this.currentChannel).catch(error => {
                    console.error('Ошибка при повторе:', error);
                });
            }
        }, this.retryDelay * this.retryCount);
    }

    /**
     * Останавливает воспроизведение
     */
    stop() {
        if (this.player) {
            this.player.pause();
            this.player.currentTime(0);
        }

        if (this.hlsInstance) {
            this.hlsInstance.destroy();
            this.hlsInstance = null;
        }
    }

    /**
     * Загружает сохраненные настройки
     */
    loadStoredSettings() {
        const settings = storageManager.loadSettings();
        
        if (this.player && settings.volume !== undefined) {
            this.player.volume(settings.volume);
        }
    }

    /**
     * Обновляет информацию о текущем канале
     */
    updateChannelInfo() {
        const channelInfo = document.getElementById('channelInfo');
        const channelName = document.getElementById('channelName');
        const channelGroup = document.getElementById('channelGroup');
        const channelStatus = document.getElementById('channelStatus');

        if (this.currentChannel && channelInfo) {
            channelInfo.style.display = 'block';
            
            if (channelName) {
                channelName.textContent = this.currentChannel.name;
            }
            
            if (channelGroup) {
                channelGroup.textContent = this.currentChannel.group;
            }
            
            if (channelStatus) {
                channelStatus.textContent = this.player && !this.player.paused() ? 'В эфире' : 'Пауза';
            }
        }
    }

    /**
     * Показывает сообщение об ошибке
     * @param {string} message - Сообщение об ошибке
     */
    showErrorMessage(message) {
        // Можно добавить UI для отображения ошибок
        console.error('Ошибка плеера:', message);
        
        // Простое уведомление (можно заменить на более красивое)
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('IPTV Player', {
                body: message,
                icon: '/favicon.ico'
            });
        }
    }

    /**
     * Получает текущий канал
     * @returns {Object|null} Текущий канал
     */
    getCurrentChannel() {
        return this.currentChannel;
    }

    /**
     * Проверяет, воспроизводится ли видео
     * @returns {boolean} Статус воспроизведения
     */
    isPlaying() {
        return this.player && !this.player.paused();
    }

    /**
     * Устанавливает громкость
     * @param {number} volume - Громкость (0-1)
     */
    setVolume(volume) {
        if (this.player) {
            this.player.volume(Math.max(0, Math.min(1, volume)));
        }
    }

    /**
     * Получает текущую громкость
     * @returns {number} Текущая громкость
     */
    getVolume() {
        return this.player ? this.player.volume() : 0;
    }

    /**
     * Переключает полноэкранный режим
     */
    toggleFullscreen() {
        if (this.player) {
            if (this.player.isFullscreen()) {
                this.player.exitFullscreen();
            } else {
                this.player.requestFullscreen();
            }
        }
    }

    /**
     * Освобождает ресурсы плеера
     */
    dispose() {
        if (this.hlsInstance) {
            this.hlsInstance.destroy();
            this.hlsInstance = null;
        }

        if (this.player) {
            this.player.dispose();
            this.player = null;
        }

        this.isInitialized = false;
        this.currentChannel = null;
    }
}

// Создаем глобальный экземпляр
window.videoPlayerManager = new VideoPlayerManager();