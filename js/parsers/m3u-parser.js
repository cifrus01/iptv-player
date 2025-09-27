/**
 * M3U Playlist Parser
 * Handles parsing of M3U playlists and provider detection
 */
class M3UParser {
    constructor() {
        this.providers = {
            '248on.com': {
                name: 'Provider 1 (248on.com)',
                type: 'provider1',
                features: ['archive', 'vod', 'epg'],
                defaultUrls: {
                    playlist: 'http://248on.com/x/eca5865e.m3u8',
                    vod: 'http://cb-media1.com/smartup/eca5865e/index.m3u',
                    epg: 'http://epg.g-cdn.app/xmltv.xml.gz'
                }
            },
            'goodstreem.org': {
                name: 'Provider 2 (goodstreem.org)',
                type: 'provider2',
                features: ['vod', 'epg'],
                defaultUrls: {
                    playlist: 'http://b13dbf713d06.goodstreem.org/playlists/uplist/.../playlist.m3u8',
                    vod: 'http://4e4908dfc4ba.stremersons.net/api/v1/',
                    epg: 'http://epg.it999.ru/epg2.xml.gz'
                }
            }
        };
    }

    /**
     * Parse M3U playlist from URL
     * @param {string} url - Playlist URL
     * @returns {Promise<Object>} Parsed playlist data
     */
    async parsePlaylist(url) {
        try {
            console.log('Loading playlist from:', url);
            
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const text = await response.text();
            return this.parseM3UContent(text, url);
        } catch (error) {
            console.error('Error parsing playlist:', error);
            throw new Error(`Не удалось загрузить плейлист: ${error.message}`);
        }
    }

    /**
     * Parse M3U content
     * @param {string} content - M3U content
     * @param {string} baseUrl - Base URL for relative links
     * @returns {Object} Parsed playlist data
     */
    parseM3UContent(content, baseUrl) {
        const lines = content.split('\n').map(line => line.trim()).filter(line => line);
        const channels = [];
        const groups = new Set();
        let currentChannel = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line.startsWith('#EXTM3U')) {
                // M3U header
                continue;
            } else if (line.startsWith('#EXTINF:')) {
                // Channel info line
                currentChannel = this.parseExtInf(line, baseUrl);
            } else if (line.startsWith('http') || line.startsWith('rtmp') || line.startsWith('rtsp')) {
                // Stream URL
                if (currentChannel) {
                    currentChannel.url = this.resolveUrl(line, baseUrl);
                    channels.push(currentChannel);
                    if (currentChannel.group) {
                        groups.add(currentChannel.group);
                    }
                    currentChannel = null;
                }
            }
        }

        return {
            channels,
            groups: Array.from(groups).sort(),
            totalChannels: channels.length,
            provider: this.detectProvider(baseUrl)
        };
    }

    /**
     * Parse EXTINF line
     * @param {string} line - EXTINF line
     * @param {string} baseUrl - Base URL
     * @returns {Object} Channel info
     */
    parseExtInf(line, baseUrl) {
        // Remove #EXTINF: prefix
        const info = line.substring(8);
        
        // Extract duration and attributes
        const match = info.match(/^(-?\d+)(.*)$/);
        const duration = match ? parseInt(match[1]) : -1;
        const attributes = match ? match[2] : info;

        // Parse attributes
        const channel = {
            duration,
            name: '',
            url: '',
            logo: '',
            group: '',
            tvgId: '',
            tvgName: '',
            tvgLogo: '',
            tvgShift: 0
        };

        // Extract name (last part after comma)
        const lastComma = attributes.lastIndexOf(',');
        if (lastComma !== -1) {
            channel.name = attributes.substring(lastComma + 1).trim();
            const attrString = attributes.substring(0, lastComma);
            
            // Parse attributes
            const attrRegex = /(\w+)="([^"]*)"/g;
            let match_attr;
            while ((match_attr = attrRegex.exec(attrString)) !== null) {
                const [, key, value] = match_attr;
                switch (key.toLowerCase()) {
                    case 'tvg-id':
                        channel.tvgId = value;
                        break;
                    case 'tvg-name':
                        channel.tvgName = value;
                        break;
                    case 'tvg-logo':
                        channel.logo = this.resolveUrl(value, baseUrl);
                        channel.tvgLogo = channel.logo;
                        break;
                    case 'group-title':
                        channel.group = value;
                        break;
                    case 'tvg-shift':
                        channel.tvgShift = parseInt(value) || 0;
                        break;
                }
            }
        } else {
            channel.name = attributes;
        }

        // Use tvg-name if available, otherwise use name
        if (channel.tvgName) {
            channel.name = channel.tvgName;
        }

        return channel;
    }

    /**
     * Resolve relative URL
     * @param {string} url - URL to resolve
     * @param {string} baseUrl - Base URL
     * @returns {string} Resolved URL
     */
    resolveUrl(url, baseUrl) {
        if (url.startsWith('http')) {
            return url;
        }
        
        try {
            return new URL(url, baseUrl).href;
        } catch (error) {
            console.warn('Error resolving URL:', url, error);
            return url;
        }
    }

    /**
     * Detect provider from URL
     * @param {string} url - URL to analyze
     * @returns {Object} Provider info
     */
    detectProvider(url) {
        for (const [domain, provider] of Object.entries(this.providers)) {
            if (url.includes(domain)) {
                return {
                    ...provider,
                    detected: true
                };
            }
        }
        
        return {
            name: 'Unknown Provider',
            type: 'unknown',
            features: [],
            detected: false
        };
    }

    /**
     * Get provider configuration
     * @param {string} providerType - Provider type
     * @returns {Object} Provider configuration
     */
    getProviderConfig(providerType) {
        if (providerType === 'auto') {
            return null;
        }
        
        for (const provider of Object.values(this.providers)) {
            if (provider.type === providerType) {
                return provider;
            }
        }
        
        return null;
    }

    /**
     * Get default URLs for provider
     * @param {string} providerType - Provider type
     * @returns {Object} Default URLs
     */
    getDefaultUrls(providerType) {
        const config = this.getProviderConfig(providerType);
        return config ? config.defaultUrls : {};
    }

    /**
     * Filter channels by search term
     * @param {Array} channels - Channels array
     * @param {string} searchTerm - Search term
     * @returns {Array} Filtered channels
     */
    filterChannels(channels, searchTerm) {
        if (!searchTerm) {
            return channels;
        }
        
        const term = searchTerm.toLowerCase();
        return channels.filter(channel => 
            channel.name.toLowerCase().includes(term) ||
            (channel.group && channel.group.toLowerCase().includes(term))
        );
    }

    /**
     * Group channels by group title
     * @param {Array} channels - Channels array
     * @returns {Object} Grouped channels
     */
    groupChannels(channels) {
        const grouped = {};
        
        channels.forEach(channel => {
            const group = channel.group || 'Без группы';
            if (!grouped[group]) {
                grouped[group] = [];
            }
            grouped[group].push(channel);
        });
        
        return grouped;
    }
}

// Export for use in other modules
window.M3UParser = M3UParser;