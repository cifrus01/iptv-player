/**
 * M3U Parser - парсер плейлистов M3U/M3U8
 */
class M3UParser {
    constructor() {
        this.channels = [];
        this.groups = new Map();
        this.vodContent = [];
    }

    /**
     * Загружает и парсит плейлист по URL
     * @param {string} url - URL плейлиста
     * @returns {Promise<Array>} Массив каналов
     */
    async parsePlaylist(url) {
        try {
            console.log('Загрузка плейлиста:', url);
            
            const response = await this.fetchWithCors(url);
            const content = await response.text();
            
            if (!content.trim()) {
                throw new Error('Пустой плейлист');
            }

            const channels = this.parseM3UContent(content);
            
            if (channels.length === 0) {
                throw new Error('В плейлисте не найдено каналов');
            }

            this.channels = channels;
            this.categorizeContent();
            
            console.log(`Загружено каналов: ${channels.length}`);
            return channels;
            
        } catch (error) {
            console.error('Ошибка загрузки плейлиста:', error);
            throw error;
        }
    }

    /**
     * Парсит содержимое M3U файла
     * @param {string} content - Содержимое файла
     * @returns {Array} Массив каналов
     */
    parseM3UContent(content) {
        const lines = content.split('\n').map(line => line.trim()).filter(line => line);
        const channels = [];
        
        if (!lines[0].startsWith('#EXTM3U')) {
            console.warn('Плейлист не содержит заголовок #EXTM3U');
        }

        let currentChannel = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line.startsWith('#EXTINF:')) {
                currentChannel = this.parseExtInf(line);
            } else if (line.startsWith('#EXTGRP:')) {
                if (currentChannel) {
                    currentChannel.group = line.substring(8).trim();
                }
            } else if (line.startsWith('http://') || line.startsWith('https://') || line.startsWith('rtmp://')) {
                if (currentChannel) {
                    currentChannel.url = line;
                    currentChannel.id = this.generateChannelId(currentChannel);
                    channels.push({ ...currentChannel });
                    currentChannel = null;
                }
            } else if (line.startsWith('#')) {
                // Игнорируем другие комментарии и директивы
                continue;
            }
        }

        return channels;
    }

    /**
     * Парсит строку #EXTINF
     * @param {string} line - Строка EXTINF
     * @returns {Object} Объект канала
     */
    parseExtInf(line) {
        // Формат: #EXTINF:duration,title
        // Расширенный: #EXTINF:duration tvg-id="id" tvg-name="name" tvg-logo="logo" group-title="group",title
        
        const channel = {
            name: '',
            duration: -1,
            logo: '',
            group: 'Без группы',
            tvgId: '',
            tvgName: '',
            url: '',
            id: ''
        };

        // Извлекаем продолжительность
        const durationMatch = line.match(/#EXTINF:([^,\s]+)/);
        if (durationMatch) {
            channel.duration = parseFloat(durationMatch[1]) || -1;
        }

        // Извлекаем атрибуты
        const attributes = {
            'tvg-id': /tvg-id="([^"]*)"/i,
            'tvg-name': /tvg-name="([^"]*)"/i,
            'tvg-logo': /tvg-logo="([^"]*)"/i,
            'group-title': /group-title="([^"]*)"/i
        };

        for (const [key, regex] of Object.entries(attributes)) {
            const match = line.match(regex);
            if (match) {
                switch (key) {
                    case 'tvg-id':
                        channel.tvgId = match[1];
                        break;
                    case 'tvg-name':
                        channel.tvgName = match[1];
                        break;
                    case 'tvg-logo':
                        channel.logo = match[1];
                        break;
                    case 'group-title':
                        channel.group = match[1] || 'Без группы';
                        break;
                }
            }
        }

        // Извлекаем название канала (после последней запятой)
        const nameMatch = line.match(/,([^,]+)$/);
        if (nameMatch) {
            channel.name = nameMatch[1].trim();
        }

        // Если название не найдено, используем tvg-name
        if (!channel.name && channel.tvgName) {
            channel.name = channel.tvgName;
        }

        // Если название все еще пустое, используем tvg-id
        if (!channel.name && channel.tvgId) {
            channel.name = channel.tvgId;
        }

        return channel;
    }

    /**
     * Категоризирует контент на каналы и VOD
     */
    categorizeContent() {
        const vodGroups = ['фильмы', 'сериалы', 'мультфильмы', 'фильм', 'сериал', 'movie', 'series', 'vod'];
        
        this.vodContent = this.channels.filter(channel => {
            const group = channel.group.toLowerCase();
            return vodGroups.some(vodGroup => group.includes(vodGroup));
        });

        // Группируем каналы по группам
        this.channels.forEach(channel => {
            if (!this.groups.has(channel.group)) {
                this.groups.set(channel.group, []);
            }
            this.groups.get(channel.group).push(channel);
        });
    }

    /**
     * Генерирует уникальный ID для канала
     * @param {Object} channel - Канал
     * @returns {string} ID канала
     */
    generateChannelId(channel) {
        if (channel.tvgId) {
            return channel.tvgId;
        }
        
        // Создаем ID на основе названия и группы
        const base = `${channel.name}_${channel.group}`.toLowerCase()
            .replace(/[^a-z0-9а-я]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '');
            
        return base || `channel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Получает каналы по группе
     * @param {string} groupName - Название группы
     * @returns {Array} Каналы группы
     */
    getChannelsByGroup(groupName) {
        return this.groups.get(groupName) || [];
    }

    /**
     * Получает все группы
     * @returns {Array} Список групп
     */
    getGroups() {
        return Array.from(this.groups.keys()).sort();
    }

    /**
     * Поиск каналов
     * @param {string} query - Поисковый запрос
     * @returns {Array} Найденные каналы
     */
    searchChannels(query) {
        if (!query.trim()) {
            return this.channels;
        }

        const searchTerm = query.toLowerCase();
        return this.channels.filter(channel => 
            channel.name.toLowerCase().includes(searchTerm) ||
            channel.group.toLowerCase().includes(searchTerm) ||
            channel.tvgName.toLowerCase().includes(searchTerm)
        );
    }

    /**
     * Получает VOD контент
     * @returns {Array} VOD контент
     */
    getVODContent() {
        return this.vodContent;
    }

    /**
     * Группирует VOD контент по сериалам
     * @returns {Object} Группированный VOD контент
     */
    groupVODContent() {
        const movies = [];
        const series = new Map();

        this.vodContent.forEach(item => {
            const name = item.name;
            
            // Проверяем, является ли это сериалом
            const seriesMatch = name.match(/^(.+?)\s+S(\d+)E(\d+)/i) || 
                               name.match(/^(.+?)\s+(\d+)x(\d+)/i) ||
                               name.match(/^(.+?)\s+сезон\s+(\d+)\s+серия\s+(\d+)/i);

            if (seriesMatch) {
                const seriesName = seriesMatch[1].trim();
                const season = parseInt(seriesMatch[2]);
                const episode = parseInt(seriesMatch[3]);

                if (!series.has(seriesName)) {
                    series.set(seriesName, {
                        name: seriesName,
                        seasons: new Map(),
                        logo: item.logo,
                        group: item.group
                    });
                }

                const seriesData = series.get(seriesName);
                if (!seriesData.seasons.has(season)) {
                    seriesData.seasons.set(season, []);
                }

                seriesData.seasons.get(season).push({
                    ...item,
                    season,
                    episode,
                    episodeName: name
                });
            } else {
                movies.push(item);
            }
        });

        return {
            movies,
            series: Array.from(series.values()).map(s => ({
                ...s,
                seasons: Array.from(s.seasons.entries()).map(([num, episodes]) => ({
                    number: num,
                    episodes: episodes.sort((a, b) => a.episode - b.episode)
                })).sort((a, b) => a.number - b.number)
            }))
        };
    }

    /**
     * Определяет тип провайдера по URL
     * @param {string} url - URL плейлиста
     * @returns {string} Тип провайдера
     */
    detectProviderType(url) {
        if (url.includes('248on.com')) {
            return 'provider1';
        } else if (url.includes('goodstreem.org') || url.includes('stremersons.net')) {
            return 'provider2';
        }
        return 'unknown';
    }

    /**
     * Получает статистику плейлиста
     * @returns {Object} Статистика
     */
    getStats() {
        return {
            totalChannels: this.channels.length,
            totalGroups: this.groups.size,
            vodContent: this.vodContent.length,
            groups: Array.from(this.groups.entries()).map(([name, channels]) => ({
                name,
                count: channels.length
            })).sort((a, b) => b.count - a.count)
        };
    }

    /**
     * Выполняет запрос с поддержкой CORS
     * @param {string} url - URL для запроса
     * @returns {Promise<Response>} Response объект
     */
    async fetchWithCors(url) {
        try {
            // Пытаемся обычный запрос
            const response = await fetch(url);
            if (response.ok) {
                return response;
            }
        } catch (error) {
            console.warn('Прямой запрос не удался, пробуем через CORS proxy:', error.message);
        }

        // Если прямой запрос не удался, пробуем через CORS proxy
        const corsProxies = [
            'https://cors-anywhere.herokuapp.com/',
            'https://api.allorigins.win/raw?url=',
            'https://corsproxy.io/?'
        ];

        for (const proxy of corsProxies) {
            try {
                const response = await fetch(proxy + encodeURIComponent(url));
                if (response.ok) {
                    return response;
                }
            } catch (error) {
                console.warn(`CORS proxy ${proxy} не работает:`, error.message);
            }
        }

        throw new Error('Не удалось загрузить плейлист. Проверьте URL или настройки CORS.');
    }

    /**
     * Очищает данные парсера
     */
    clear() {
        this.channels = [];
        this.groups.clear();
        this.vodContent = [];
    }
}

// Создаем глобальный экземпляр
window.m3uParser = new M3UParser();