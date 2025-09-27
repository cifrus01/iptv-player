/**
 * UI Manager - управление пользовательским интерфейсом
 */
class UIManager {
    constructor() {
        this.channels = [];
        this.filteredChannels = [];
        this.currentProvider = null;
        this.isLoading = false;
        this.searchTimeout = null;
    }

    /**
     * Инициализирует UI
     */
    initialize() {
        this.setupEventHandlers();
        this.loadStoredSettings();
        console.log('UI инициализирован');
    }

    /**
     * Настраивает обработчики событий
     */
    setupEventHandlers() {
        // Кнопка настроек
        const settingsBtn = document.getElementById('settingsBtn');
        const openSettingsBtn = document.getElementById('openSettings');
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => this.showSettingsModal());
        }
        if (openSettingsBtn) {
            openSettingsBtn.addEventListener('click', () => this.showSettingsModal());
        }

        // Закрытие модального окна
        const closeModal = document.getElementById('closeModal');
        const settingsModal = document.getElementById('settingsModal');
        if (closeModal) {
            closeModal.addEventListener('click', () => this.hideSettingsModal());
        }
        if (settingsModal) {
            settingsModal.addEventListener('click', (e) => {
                if (e.target === settingsModal) {
                    this.hideSettingsModal();
                }
            });
        }

        // Переключение вкладок провайдеров
        const tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const providerId = e.target.dataset.provider;
                this.switchProviderTab(providerId);
            });
        });

        // Форма настроек
        const settingsForm = document.getElementById('settingsForm');
        if (settingsForm) {
            settingsForm.addEventListener('submit', (e) => this.handleSettingsSubmit(e));
        }

        // Кнопка очистки настроек
        const clearSettings = document.getElementById('clearSettings');
        if (clearSettings) {
            clearSettings.addEventListener('click', () => this.clearSettings());
        }

        // Поиск каналов
        const channelSearch = document.getElementById('channelSearch');
        if (channelSearch) {
            channelSearch.addEventListener('input', (e) => this.handleChannelSearch(e.target.value));
        }

        // Клавиатурные сокращения
        document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));

        // Обработчик изменения размера окна
        window.addEventListener('resize', () => this.handleWindowResize());
    }

    /**
     * Показывает модальное окно настроек
     */
    showSettingsModal() {
        const modal = document.getElementById('settingsModal');
        if (modal) {
            modal.classList.add('active');
            this.loadProviderSettings();
        }
    }

    /**
     * Скрывает модальное окно настроек
     */
    hideSettingsModal() {
        const modal = document.getElementById('settingsModal');
        if (modal) {
            modal.classList.remove('active');
        }
    }

    /**
     * Переключает вкладку провайдера
     * @param {string} providerId - ID провайдера
     */
    switchProviderTab(providerId) {
        // Обновляем активную вкладку
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-provider="${providerId}"]`).classList.add('active');

        // Показываем соответствующий контент
        document.querySelectorAll('.provider-content').forEach(content => {
            content.style.display = 'none';
        });
        document.getElementById(providerId).style.display = 'block';
    }

    /**
     * Загружает настройки провайдеров в форму
     */
    loadProviderSettings() {
        const settings = storageManager.loadSettings();

        // Устанавливаем активную вкладку
        this.switchProviderTab(settings.currentProvider);

        // Загружаем настройки для каждого провайдера
        Object.entries(settings.providers).forEach(([providerId, provider]) => {
            if (providerId === 'provider1') {
                const playlist1 = document.getElementById('playlist1');
                const vod1 = document.getElementById('vod1');
                const epg1 = document.getElementById('epg1');
                
                if (playlist1) playlist1.value = provider.playlist || '';
                if (vod1) vod1.value = provider.vod || '';
                if (epg1) epg1.value = provider.epg || '';
            } else if (providerId === 'provider2') {
                const playlist2 = document.getElementById('playlist2');
                const vportal2 = document.getElementById('vportal2');
                const epg2 = document.getElementById('epg2');
                
                if (playlist2) playlist2.value = provider.playlist || '';
                if (vportal2) vportal2.value = provider.vportal || '';
                if (epg2) epg2.value = provider.epg || '';
            }
        });
    }

    /**
     * Обрабатывает отправку формы настроек
     * @param {Event} e - Событие отправки формы
     */
    async handleSettingsSubmit(e) {
        e.preventDefault();
        
        if (this.isLoading) {
            return;
        }

        try {
            this.showLoading('Загрузка плейлиста...');

            // Определяем активного провайдера
            const activeTab = document.querySelector('.tab-btn.active');
            const providerId = activeTab ? activeTab.dataset.provider : 'provider1';

            // Собираем данные формы
            const formData = this.getFormData(providerId);
            
            if (!formData.playlist) {
                throw new Error('Укажите URL плейлиста');
            }

            // Сохраняем настройки провайдера
            storageManager.updateProvider(providerId, formData);
            storageManager.setCurrentProvider(providerId);

            // Загружаем плейлист
            await this.loadPlaylist(formData.playlist);

            this.hideSettingsModal();
            this.showSuccessMessage('Плейлист успешно загружен');

        } catch (error) {
            console.error('Ошибка загрузки плейлиста:', error);
            this.showErrorMessage(error.message);
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Получает данные формы для провайдера
     * @param {string} providerId - ID провайдера
     * @returns {Object} Данные формы
     */
    getFormData(providerId) {
        const formData = {};

        if (providerId === 'provider1') {
            const playlist1 = document.getElementById('playlist1');
            const vod1 = document.getElementById('vod1');
            const epg1 = document.getElementById('epg1');

            formData.playlist = playlist1 ? playlist1.value.trim() : '';
            formData.vod = vod1 ? vod1.value.trim() : '';
            formData.epg = epg1 ? epg1.value.trim() : '';
        } else if (providerId === 'provider2') {
            const playlist2 = document.getElementById('playlist2');
            const vportal2 = document.getElementById('vportal2');
            const epg2 = document.getElementById('epg2');

            formData.playlist = playlist2 ? playlist2.value.trim() : '';
            formData.vportal = vportal2 ? vportal2.value.trim() : '';
            formData.epg = epg2 ? epg2.value.trim() : '';
        }

        return formData;
    }

    /**
     * Загружает плейлист
     * @param {string} playlistUrl - URL плейлиста
     */
    async loadPlaylist(playlistUrl) {
        try {
            const channels = await m3uParser.parsePlaylist(playlistUrl);
            this.channels = channels;
            this.filteredChannels = [...channels];
            this.renderChannelsList();
            
            // Пытаемся восстановить последний канал
            this.restoreLastChannel();
            
        } catch (error) {
            console.error('Ошибка загрузки плейлиста:', error);
            throw error;
        }
    }

    /**
     * Отображает список каналов
     */
    renderChannelsList() {
        const channelsList = document.getElementById('channelsList');
        if (!channelsList) return;

        if (this.filteredChannels.length === 0) {
            channelsList.innerHTML = `
                <div class="no-channels">
                    <p>Каналы не найдены</p>
                </div>
            `;
            return;
        }

        const channelsHtml = this.filteredChannels.map(channel => this.createChannelElement(channel)).join('');
        channelsList.innerHTML = channelsHtml;

        // Добавляем обработчики кликов
        channelsList.querySelectorAll('.channel-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const channelId = e.currentTarget.dataset.channelId;
                const channel = this.channels.find(c => c.id === channelId);
                if (channel) {
                    this.selectChannel(channel, e.currentTarget);
                }
            });
        });
    }

    /**
     * Создает HTML элемент канала
     * @param {Object} channel - Объект канала
     * @returns {string} HTML строка
     */
    createChannelElement(channel) {
        const logoHtml = channel.logo 
            ? `<img src="${channel.logo}" alt="${channel.name}" class="channel-logo" onerror="this.style.display='none'">`
            : `<div class="channel-logo">${channel.name.charAt(0).toUpperCase()}</div>`;

        return `
            <div class="channel-item" data-channel-id="${channel.id}">
                ${logoHtml}
                <div class="channel-details">
                    <div class="channel-name" title="${channel.name}">${channel.name}</div>
                    <div class="channel-group" title="${channel.group}">${channel.group}</div>
                </div>
            </div>
        `;
    }

    /**
     * Выбирает канал для воспроизведения
     * @param {Object} channel - Канал
     * @param {Element} element - DOM элемент канала
     */
    async selectChannel(channel, element) {
        try {
            // Обновляем активный канал в UI
            document.querySelectorAll('.channel-item').forEach(item => {
                item.classList.remove('active');
            });
            element.classList.add('active');

            // Запускаем воспроизведение
            await videoPlayerManager.playChannel(channel);

        } catch (error) {
            console.error('Ошибка выбора канала:', error);
            this.showErrorMessage('Не удалось воспроизвести канал');
        }
    }

    /**
     * Обрабатывает поиск каналов
     * @param {string} query - Поисковый запрос
     */
    handleChannelSearch(query) {
        // Очищаем предыдущий таймер
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }

        // Устанавливаем новый таймер для задержки поиска
        this.searchTimeout = setTimeout(() => {
            this.filteredChannels = m3uParser.searchChannels(query);
            this.renderChannelsList();
        }, 300);
    }

    /**
     * Восстанавливает последний просматриваемый канал
     */
    restoreLastChannel() {
        const lastChannel = storageManager.getLastChannel();
        if (lastChannel && this.channels.length > 0) {
            const channel = this.channels.find(c => c.url === lastChannel.url);
            if (channel) {
                const channelElement = document.querySelector(`[data-channel-id="${channel.id}"]`);
                if (channelElement) {
                    this.selectChannel(channel, channelElement);
                }
            }
        }
    }

    /**
     * Загружает сохраненные настройки
     */
    loadStoredSettings() {
        const settings = storageManager.loadSettings();
        this.currentProvider = settings.currentProvider;

        // Если есть настройки провайдера, пытаемся загрузить плейлист
        const provider = settings.providers[this.currentProvider];
        if (provider && provider.playlist) {
            this.loadPlaylist(provider.playlist).catch(error => {
                console.warn('Не удалось восстановить плейлист:', error);
            });
        }
    }

    /**
     * Очищает настройки
     */
    clearSettings() {
        if (confirm('Вы уверены, что хотите очистить все настройки?')) {
            storageManager.clearSettings();
            this.channels = [];
            this.filteredChannels = [];
            this.renderChannelsList();
            this.loadProviderSettings();
            this.showSuccessMessage('Настройки очищены');
        }
    }

    /**
     * Обрабатывает клавиатурные сокращения
     * @param {KeyboardEvent} e - Событие клавиатуры
     */
    handleKeyboardShortcuts(e) {
        // Проверяем, что фокус не на элементах ввода
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }

        switch (e.code) {
            case 'Space':
                e.preventDefault();
                this.togglePlayPause();
                break;
            case 'KeyF':
                e.preventDefault();
                videoPlayerManager.toggleFullscreen();
                break;
            case 'KeyM':
                e.preventDefault();
                this.toggleMute();
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.adjustVolume(0.1);
                break;
            case 'ArrowDown':
                e.preventDefault();
                this.adjustVolume(-0.1);
                break;
            case 'Escape':
                if (document.getElementById('settingsModal').classList.contains('active')) {
                    this.hideSettingsModal();
                }
                break;
        }
    }

    /**
     * Переключает воспроизведение/паузу
     */
    togglePlayPause() {
        if (videoPlayerManager.isPlaying()) {
            videoPlayerManager.player.pause();
        } else {
            videoPlayerManager.player.play();
        }
    }

    /**
     * Переключает звук
     */
    toggleMute() {
        if (videoPlayerManager.player) {
            videoPlayerManager.player.muted(!videoPlayerManager.player.muted());
        }
    }

    /**
     * Регулирует громкость
     * @param {number} delta - Изменение громкости
     */
    adjustVolume(delta) {
        const currentVolume = videoPlayerManager.getVolume();
        const newVolume = Math.max(0, Math.min(1, currentVolume + delta));
        videoPlayerManager.setVolume(newVolume);
    }

    /**
     * Обрабатывает изменение размера окна
     */
    handleWindowResize() {
        // Можно добавить логику для адаптивного дизайна
        console.log('Размер окна изменился');
    }

    /**
     * Показывает индикатор загрузки
     * @param {string} message - Сообщение загрузки
     */
    showLoading(message = 'Загрузка...') {
        this.isLoading = true;
        const loading = document.getElementById('loading');
        if (loading) {
            loading.style.display = 'flex';
            const loadingText = loading.querySelector('p');
            if (loadingText) {
                loadingText.textContent = message;
            }
        }
    }

    /**
     * Скрывает индикатор загрузки
     */
    hideLoading() {
        this.isLoading = false;
        const loading = document.getElementById('loading');
        if (loading) {
            loading.style.display = 'none';
        }
    }

    /**
     * Показывает сообщение об успехе
     * @param {string} message - Сообщение
     */
    showSuccessMessage(message) {
        this.showNotification(message, 'success');
    }

    /**
     * Показывает сообщение об ошибке
     * @param {string} message - Сообщение об ошибке
     */
    showErrorMessage(message) {
        this.showNotification(message, 'error');
    }

    /**
     * Показывает уведомление
     * @param {string} message - Текст уведомления
     * @param {string} type - Тип уведомления (success, error, info)
     */
    showNotification(message, type = 'info') {
        // Простая реализация уведомлений
        console.log(`[${type.toUpperCase()}] ${message}`);
        
        // Можно добавить более красивые уведомления
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('IPTV Player', {
                body: message,
                icon: '/favicon.ico'
            });
        } else {
            // Fallback - простой alert для ошибок
            if (type === 'error') {
                alert(message);
            }
        }
    }

    /**
     * Получает статистику UI
     * @returns {Object} Статистика
     */
    getStats() {
        return {
            totalChannels: this.channels.length,
            filteredChannels: this.filteredChannels.length,
            currentProvider: this.currentProvider,
            isLoading: this.isLoading
        };
    }
}

// Создаем глобальный экземпляр
window.uiManager = new UIManager();