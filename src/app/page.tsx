'use client'

import React, { useState, useEffect } from 'react'
import type { ChangeEvent, SyntheticEvent, DetailedHTMLProps, HTMLAttributes, ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, OptionHTMLAttributes, LabelHTMLAttributes, ImgHTMLAttributes } from 'react'
import type { Episode } from '../types'
import dynamic from 'next/dynamic'
import { useVirtualizer } from '@tanstack/react-virtual'

declare global {
  namespace JSX {
    interface IntrinsicElements {
      div: DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>
      button: DetailedHTMLProps<ButtonHTMLAttributes<HTMLButtonElement>, HTMLButtonElement>
      input: DetailedHTMLProps<InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>
      select: DetailedHTMLProps<SelectHTMLAttributes<HTMLSelectElement>, HTMLSelectElement>
      option: DetailedHTMLProps<OptionHTMLAttributes<HTMLOptionElement>, HTMLOptionElement>
      label: DetailedHTMLProps<LabelHTMLAttributes<HTMLLabelElement>, HTMLLabelElement>
      h1: DetailedHTMLProps<HTMLAttributes<HTMLHeadingElement>, HTMLHeadingElement>
      h3: DetailedHTMLProps<HTMLAttributes<HTMLHeadingElement>, HTMLHeadingElement>
      h4: DetailedHTMLProps<HTMLAttributes<HTMLHeadingElement>, HTMLHeadingElement>
      p: DetailedHTMLProps<HTMLAttributes<HTMLParagraphElement>, HTMLParagraphElement>
      img: DetailedHTMLProps<ImgHTMLAttributes<HTMLImageElement>, HTMLImageElement>
    }
  }
}

type SortField = 'group' | 'year' | 'genre'
type ViewMode = 'tv' | 'vod'
type SortOrder = 'asc' | 'desc'

const VideoPlayer = dynamic(() => import('../components/VideoPlayer'), {
  ssr: false
})

const EPGViewer = dynamic(() => import('../components/EPGViewer'), {
  ssr: false
})

interface Channel {
  url: string
  title: string
  logo?: string
  group?: string
  id?: string
  catchup?: {
    type: string
    days: number
    source?: string
  }
  genre?: string
  description?: string
  year?: string
  rating?: string
  country?: string
  director?: string
  duration?: string
  added?: string
}

interface Season {
  number: number
  episodes: Episode[]
}

interface Movie extends Channel {
  isSeries?: boolean
  seasons?: Season[]
  currentEpisode?: Episode
}

// Оптимизированная функция загрузки изображений
const ImageWithFallback = React.memo(({ src, alt, className }: { src: string; alt: string; className: string }) => {
  const [error, setError] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)

  return (
    <img
      src={error ? '/placeholder.jpg' : src}
      alt={alt}
      className={`${className} ${!loaded ? 'blur-sm' : ''}`}
      loading="lazy"
      onError={() => setError(true)}
      onLoad={() => setLoaded(true)}
    />
  )
})

// Оптимизированный рендеринг списка с виртуализацией
const VirtualizedList = React.memo(({ items, renderItem, itemHeight }: { 
  items: any[];
  renderItem: (item: any, index: number) => React.ReactNode;
  itemHeight: number;
}) => {
  const parentRef = React.useRef<HTMLDivElement>(null)
  
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => itemHeight,
    overscan: 5
  })

  return (
    <div ref={parentRef} className="overflow-y-auto flex-1 bg-gray-50 rounded-lg p-4">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualItem) => (
          <div
            key={virtualItem.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${virtualItem.size}px`,
              transform: `translateY(${virtualItem.start}px)`,
            }}
          >
            {renderItem(items[virtualItem.index], virtualItem.index)}
          </div>
        ))}
      </div>
    </div>
  )
})

export default function Home(): React.ReactElement {
  const [channels, setChannels] = useState<Channel[]>([])
  const [movies, setMovies] = useState<Movie[]>([])
  const [currentChannel, setCurrentChannel] = useState<Channel | null>(null)
  const [currentMovie, setCurrentMovie] = useState<Movie | null>(null)
  const [groups, setGroups] = useState<Set<string>>(new Set())
  const [selectedGroup, setSelectedGroup] = useState<string>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('tv')
  const [sortBy, setSortBy] = useState<SortField>('group')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  const [epgUrl, setEpgUrl] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [selectedProgram, setSelectedProgram] = useState<Date | null>(null)
  const [playlistUrl, setPlaylistUrl] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)
  const [userKey, setUserKey] = useState<string>('')
  const [showKey, setShowKey] = useState<boolean>(true)
  const [password, setPassword] = useState<string>('')
  const [isLoadingVod, setIsLoadingVod] = useState(false)
  const [vodLoadingProgress, setVodLoadingProgress] = useState(0)
  const [vodError, setVodError] = useState<string | null>(null)
  const [vodChannels, setVodChannels] = useState<Channel[]>([])
  const [selectedValue, setSelectedValue] = useState<string>('all')
  const [uniqueValues, setUniqueValues] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState<string>('')

  const parseM3U = (content: string, isTvContent: boolean = false) => {
    try {
      console.log('=== Начало парсинга M3U ===')
      if (!content.trim().startsWith('#EXTM3U')) {
        throw new Error('Неверный формат плейлиста')
      }

      // Используем более эффективный способ разбиения на блоки
      const blocks = content.split('\n#EXTINF:').filter(Boolean)
      console.log('Количество найденных блоков:', blocks.length)
      
      const channels: Channel[] = []
      const movies: Movie[] = []
      const groups = new Set<string>()
      const seriesMap = new Map<string, Movie>()

      // Компилируем регулярные выражения один раз
      const attributesRegex = /([a-zA-Z-]+)="([^"]*)"/g
      const episodeRegex = /^(.+?)(?:\s*[-–]\s*)?S(\d{1,2})E(\d{1,2})/i
      const descriptionRegex = /#EXTDESC:(.+)/
      const imageRegex = /#EXTIMG:(.+)/
      const titleRegex = /,(.+)$/

      // Создаем кэш для часто используемых строк
      const vodPaths = new Set(['/vod/', '/movies/', '/series/', '/film/'])

      // Создаем Map для быстрого доступа к атрибутам
      const attributeMap = new Map([
        ['genres', 'genre'],
        ['genre', 'genre'],
        ['tvg-id', 'id'],
        ['channel-id', 'id'],
        ['tvg-name', 'title'],
        ['title', 'title'],
        ['tvg-logo', 'logo'],
        ['logo', 'logo'],
        ['group-title', 'group'],
        ['year', 'year'],
        ['rating', 'rating'],
        ['country', 'country'],
        ['director', 'director']
      ])

      let processedBlocks = 0
      let skippedBlocks = 0
      
      blocks.forEach(block => {
        try {
          const lines = block.split('\n').map(line => line.trim()).filter(Boolean)
          if (lines.length < 2) {
            skippedBlocks++
            return
          }

          const firstLine = lines[0]
          const url = lines[lines.length - 1]
          if (!url.startsWith('http')) {
            skippedBlocks++
            return
          }

          // Быстрое создание объекта с атрибутами
          const currentItem: Partial<Channel | Movie> = {}

          // Сначала извлекаем название после последней запятой
          const titleMatch = firstLine.match(/,([^,]+)$/)
          if (titleMatch) {
            currentItem.title = titleMatch[1].trim()
          }
          
          // Затем извлекаем все атрибуты
          Array.from(firstLine.matchAll(attributesRegex))
            .forEach(([_, key, value]) => {
              const mappedKey = attributeMap.get(key.toLowerCase())
              if (mappedKey && mappedKey !== 'title') {
                currentItem[mappedKey as keyof (Channel | Movie)] = value
              }
            })

          // Быстрая проверка catchup
          const catchupMatch = firstLine.match(/catchup="([^"]*)"/)
          if (catchupMatch) {
            const catchupDaysMatch = firstLine.match(/catchup-days="(\d+)"/)
            const catchupSourceMatch = firstLine.match(/catchup-source="([^"]*)"/)
            
            currentItem.catchup = {
              type: catchupMatch[1],
              days: catchupDaysMatch ? parseInt(catchupDaysMatch[1]) : 7,
              source: catchupSourceMatch?.[1]
            }
          }

          // Быстрый поиск описания и изображения
          for (let i = 1; i < lines.length - 1; i++) {
            const line = lines[i]
            const descMatch = line.match(descriptionRegex)
            if (descMatch) {
              currentItem.description = descMatch[1].trim()
              continue
            }
            const imgMatch = line.match(imageRegex)
            if (imgMatch) {
              currentItem.logo = imgMatch[1].trim()
            }
          }

          // Оптимизированная проверка типа контента
          const isVodContent = vodPaths.has(new URL(url).pathname.split('/')[1]) ||
            Boolean(currentItem.year || currentItem.rating || currentItem.director || currentItem.genre)

          if (isTvContent && !isVodContent) {
            const channel = { ...currentItem, url } as Channel
            if (channel.group) groups.add(channel.group)
            channels.push(channel)
          } else if (!isTvContent && isVodContent) {
            const episodeMatch = currentItem.title?.match(episodeRegex)
            
            if (episodeMatch) {
              const [_, seriesTitle, seasonNum, episodeNum] = episodeMatch
              const seasonNumber = parseInt(seasonNum)
              const episodeNumber = parseInt(episodeNum)
              
              let series = seriesMap.get(seriesTitle)
              if (!series) {
                series = {
                  ...currentItem,
                  title: seriesTitle,
                  isSeries: true,
                  seasons: [],
                  url: ''
                } as Movie
                seriesMap.set(seriesTitle, series)
              }
              
              let season = series.seasons?.find(s => s.number === seasonNumber)
              if (!season) {
                season = { number: seasonNumber, episodes: [] }
                series.seasons?.push(season)
              }
              
              season.episodes.push({
                number: episodeNumber,
                title: currentItem.title || '',
                url: url
              })
              
              if (seasonNumber === 1 && episodeNumber === 1) {
                series.currentEpisode = {
                  number: 1,
                  title: currentItem.title || '',
                  url: url
                }
              }
            } else {
              const movie = { ...currentItem, url } as Movie
              if (movie.group) groups.add(movie.group)
              movies.push(movie)
            }
          }

          processedBlocks++
        } catch (err) {
          console.error('Ошибка при обработке блока:', err)
          skippedBlocks++
        }
      })

      // Добавляем сериалы в список фильмов
      movies.push(...Array.from(seriesMap.values()))

      console.log('=== Статистика парсинга ===')
      console.log('Всего блоков:', blocks.length)
      console.log('Обработано успешно:', processedBlocks)
      console.log('Пропущено:', skippedBlocks)
      console.log('Найдено фильмов:', movies.length)
      console.log('Найдено групп:', groups.size)
      
      // Обновляем состояние
      if (isTvContent) {
        setChannels(channels)
      } else {
        setMovies(movies)
      }
      setGroups(groups)
      setError(null)

    } catch (err) {
      console.error('Ошибка при парсинге M3U:', err)
      throw err
    }
  }

  const handleProgramSelect = (date: Date) => {
    setSelectedProgram(date)
  }

  const getArchiveUrl = (channel: Channel, date: Date): string => {
    if (!channel.catchup?.source) {
      console.log('Нет шаблона URL для архива:', {
        channel: channel.title,
        catchup: channel.catchup
      })
      return channel.url
    }

    // Получаем timestamp в UTC
    const utcTimestamp = Math.floor(date.getTime() / 1000)
    
    // Получаем локальный timestamp
    const localTimestamp = Math.floor(
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
        date.getSeconds()
      ).getTime() / 1000
    )

    let archiveUrl = channel.catchup.source
      .replace('{utc}', utcTimestamp.toString())
      .replace('{timestamp}', localTimestamp.toString())
      .replace('{channel}', channel.id || '')
      .replace('{Y}', date.getFullYear().toString())
      .replace('{m}', (date.getMonth() + 1).toString().padStart(2, '0'))
      .replace('{d}', date.getDate().toString().padStart(2, '0'))
      .replace('{H}', date.getHours().toString().padStart(2, '0'))
      .replace('{M}', date.getMinutes().toString().padStart(2, '0'))
      .replace('{S}', date.getSeconds().toString().padStart(2, '0'))

    console.log('Формирование URL архива:', {
      channelTitle: channel.title,
      channelId: channel.id,
      originalUrl: channel.url,
      catchupSource: channel.catchup.source,
      date: date.toISOString(),
      localDate: date.toLocaleString(),
      utcTimestamp,
      localTimestamp,
      archiveUrl
    })

    return archiveUrl
  }

  const updateUniqueValues = React.useCallback((items: Movie[], field: SortField) => {
    const values = new Set(
      items
        .map(item => {
          if (field === 'genre' && item.genre) {
            return item.genre.split(',').map(g => g.trim())
          }
          return item[field]
        })
        .flat()
        .filter((value): value is string => 
          typeof value === 'string' && value.length > 0
        )
    )
    setUniqueValues(Array.from(values).sort())
  }, [])

  // Обновляем useEffect для отслеживания изменений в списке фильмов
  useEffect(() => {
    if (viewMode === 'vod' && movies.length > 0) {
      updateUniqueValues(movies, sortBy)
      setSelectedValue('all') // Устанавливаем значение "все фильмы" при каждом обновлении списка
    }
  }, [movies, sortBy, viewMode])

  // Оптимизированная фильтрация
  const filteredItems = React.useMemo(() => {
    if (selectedGroup === 'all') {
      return viewMode === 'tv' ? channels : movies
    }
    return (viewMode === 'tv' ? channels : movies)
      .filter((item: Channel | Movie) => item.group === selectedGroup)
  }, [selectedGroup, viewMode, channels, movies])

  // Оптимизированная сортировка
  const sortedItems = React.useMemo(() => {
    if (viewMode !== 'vod') return filteredItems

    return filteredItems.filter((movie: Movie) => {
      if (selectedValue === 'all' || !selectedValue) return true
      
      const value = movie[sortBy as keyof Movie]
      if (sortBy === 'genre' && typeof value === 'string') {
        return value.split(',').map(g => g.trim()).includes(selectedValue)
      }
      return typeof value === 'string' && value === selectedValue
    }).sort((a: Movie, b: Movie) => {
      if (selectedValue === 'all' || !selectedValue) return 0
      
      const aValue = String(a[sortBy as keyof Movie] || '')
      const bValue = String(b[sortBy as keyof Movie] || '')
      return sortOrder === 'asc' 
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue)
    })
  }, [filteredItems, viewMode, selectedValue, sortBy, sortOrder])

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode)
    setSelectedGroup('all')
    setSelectedValue('all')
    setSortBy('group')
    setSortOrder('asc')
    setCurrentChannel(null)
    setCurrentMovie(null)
    setSelectedProgram(null)
    
    // Загружаем медиатеку только при первом переключении на VOD
    if (mode === 'vod' && userKey && movies.length === 0) {
      loadVodContent()
    }
  }

  const loadContent = async (key: string) => {
    try {
      setIsLoading(true)
      setError(null)
      setShowKey(false)
      setUserKey(key)
      setChannels([]) // Очищаем список каналов
      setMovies([]) // Очищаем список фильмов
      setGroups(new Set()) // Очищаем группы
      
      // Загружаем только ТВ каналы
      const tvUrl = `http://248on.com/x/${key}.m3u8`
      const encodedUrl = encodeURIComponent(tvUrl)
      const response = await fetch(`/api/proxy?url=${encodedUrl}`)
      
      if (!response.ok) {
        throw new Error(`Ошибка загрузки ТВ каналов: ${response.status}`)
      }
      
      const text = await response.text()
      parseM3U(text, true) // Парсим только ТВ каналы
      setViewMode('tv')
      
    } catch (err) {
      console.error('Ошибка при загрузке контента:', err)
      setError(`Ошибка при загрузке контента: ${err instanceof Error ? err.message : 'Unknown error'}`)
      setShowKey(true)
      setChannels([])
      setMovies([])
      setGroups(new Set())
    } finally {
      setIsLoading(false)
    }
  }

  const loadTvContent = async (key: string) => {
    try {
      setIsLoading(true)
      setError(null)
      setChannels([])
      setGroups(new Set()) // Очищаем группы перед загрузкой
      
      const tvUrl = `http://248on.com/x/${key}.m3u8`
      const encodedUrl = encodeURIComponent(tvUrl)
      const response = await fetch(`/api/proxy?url=${encodedUrl}`)
      
      if (!response.ok) {
        throw new Error(`Ошибка загрузки ТВ каналов: ${response.status}`)
      }
      
      const text = await response.text()
      const lines = text.split('\n')
      const channels: Channel[] = []
      const tvGroups = new Set<string>()
      let currentItem: Partial<Channel> = {}
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim()
        
        if (!line) continue
        
        if (line.startsWith('#EXTM3U')) {
          const urlMatch = line.match(/url-tvg="([^"]+)"/)
          if (urlMatch) {
            setEpgUrl(urlMatch[1])
          }
          continue
        }
        
        if (line.startsWith('#EXTINF:')) {
          currentItem = {}
          
          const attributeRegex = /([a-zA-Z-]+)="([^"]*)"/g
          let match
          
          while ((match = attributeRegex.exec(line)) !== null) {
            const [_, key, value] = match
            switch (key.toLowerCase()) {
              case 'tvg-id':
              case 'channel-id':
                currentItem.id = value
                break
              case 'tvg-name':
              case 'title':
                currentItem.title = value
                break
              case 'tvg-logo':
              case 'logo':
                currentItem.logo = value
                break
              case 'group-title':
                currentItem.group = value
                break
              case 'catchup':
                currentItem.catchup = { type: value, days: 7 }
                break
              case 'catchup-days':
                if (currentItem.catchup) {
                  currentItem.catchup.days = parseInt(value)
                }
                break
              case 'catchup-source':
                if (currentItem.catchup) {
                  currentItem.catchup.source = value
                }
                break
            }
          }
          
          if (!currentItem.title) {
            const titleMatch = line.match(/,(.+)$/)
            if (titleMatch) {
              currentItem.title = titleMatch[1].trim()
            }
          }
          
        } else if (line.startsWith('http')) {
          if (!currentItem.title) continue
          
          const url = line.trim()
          const channel = { ...currentItem, url } as Channel
          
          if (channel.group) {
            tvGroups.add(channel.group)
          }
          
          channels.push(channel)
          currentItem = {}
        }
      }
      
      console.log(`Загружено ТВ каналов: ${channels.length}`)
      setChannels(channels)
      setGroups(tvGroups)
      setError(null)
      
    } catch (err) {
      console.error('Ошибка при загрузке ТВ каналов:', err)
      setError(`Ошибка при загрузке ТВ каналов: ${err instanceof Error ? err.message : 'Unknown error'}`)
      setChannels([])
      setGroups(new Set())
    } finally {
      setIsLoading(false)
    }
  }

  const loadVodContent = async () => {
    try {
      console.log('=== Начало загрузки VOD контента ===')
      setIsLoadingVod(true)
      setVodError(null)
      setMovies([])
      setGroups(new Set())
      
      const vodUrl = `http://cb-media1.com/smartup/${userKey}/index.m3u`
      console.log('URL для загрузки:', vodUrl)
      const encodedUrl = encodeURIComponent(vodUrl)
      console.log('Отправка запроса к прокси...')
      const response = await fetch(`/api/proxy?url=${encodedUrl}`)

      if (!response.ok) {
        throw new Error(`Ошибка загрузки медиатеки: ${response.status}`)
      }
      
      console.log('Получен ответ от сервера:', response.status)
      const text = await response.text()
      console.log('Размер полученных данных:', text.length)
      console.log('Начало парсинга M3U...')
      
      // Проверяем формат данных
      if (!text.trim().startsWith('#EXTM3U')) {
        console.error('Ошибка: Данные не в формате M3U')
        console.log('Первые 100 символов ответа:', text.substring(0, 100))
        throw new Error('Получены данные в неверном формате')
      }
      
      parseM3U(text, false)
      console.log('Парсинг завершен')
      console.log('Количество обработанных фильмов:', movies.length)
      
      // Выводим атрибуты последнего фильма
      if (movies.length > 0) {
        const lastMovie = movies[movies.length - 1]
        console.log('\n=== Атрибуты последнего загруженного фильма ===')
        console.log('Название:', lastMovie.title)
        console.log('URL:', lastMovie.url)
        console.log('Группа:', lastMovie.group)
        console.log('Жанр:', lastMovie.genre)
        console.log('Год:', lastMovie.year)
        console.log('Рейтинг:', lastMovie.rating)
        console.log('Страна:', lastMovie.country)
        console.log('Режиссер:', lastMovie.director)
        console.log('Описание:', lastMovie.description)
        console.log('Логотип:', lastMovie.logo)
        console.log('Это сериал:', lastMovie.isSeries ? 'Да' : 'Нет')
        if (lastMovie.isSeries && lastMovie.seasons) {
          console.log('Количество сезонов:', lastMovie.seasons.length)
          console.log('Общее количество эпизодов:', lastMovie.seasons.reduce((total, season) => total + season.episodes.length, 0))
        }
        console.log('==========================================\n')
      }
      
    } catch (err) {
      console.error('Ошибка загрузки медиатеки:', err)
      setVodError(`Ошибка при загрузке медиатеки: ${err instanceof Error ? err.message : 'Неизвестная ошибка'}`)
      setMovies([])
      setGroups(new Set())
    } finally {
      setIsLoadingVod(false)
      setVodLoadingProgress(0)
    }
  }

  // Добавляем обработку ошибок EPG
  const handleEpgError = (error: Error) => {
    console.error('Ошибка загрузки EPG:', error)
    setError('Ошибка загрузки программы передач. Попробуйте позже.')
  }

  const loadEpgData = async () => {
    try {
      console.log('Загрузка EPG данных...')
      
      // Если не нашли EPG URL в плейлисте, используем дефолтный
      const epgUrl = 'http://epg.g-cdn.app/cbilling.xmltv.xml.gz'
      console.log('Используем EPG источник:', epgUrl)
      
      const encodedUrl = encodeURIComponent(epgUrl)
      const response = await fetch(`/api/epg?url=${encodedUrl}`)
      
      if (!response.ok) {
        console.error(`Ошибка загрузки EPG из ${epgUrl}:`, response.status)
        return
      }
      
      const xmlText = await response.text()
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
      
      // Обрабатываем программы
      const programmes = Array.from(xmlDoc.getElementsByTagName('programme'))
      console.log(`Найдено ${programmes.length} программ в EPG`)
      
      let updatedMovies = 0
      for (const programme of programmes) {
        const title = programme.querySelector('title')?.textContent
        const description = programme.querySelector('desc')?.textContent
        const icon = programme.querySelector('icon')?.getAttribute('src')
        const category = programme.querySelector('category')?.textContent
        
        // Если нашли совпадение с фильмом в нашем списке
        if (title) {
          const movie = movies.find((m: Movie) => 
            m.title.toLowerCase().includes(title.toLowerCase()) ||
            title.toLowerCase().includes(m.title.toLowerCase())
          )
          
          if (movie) {
            let updated = false
            
            if (!movie.description && description) {
              movie.description = description
              updated = true
              console.log(`Добавлено описание для "${movie.title}"`)
            }
            
            if (!movie.logo && icon) {
              movie.logo = icon
              updated = true
              console.log(`Добавлен логотип для "${movie.title}": ${icon}`)
            }
            
            if (!movie.genre && category) {
              console.log('Добавляем жанр из EPG:', category, 'для фильма:', movie.title)
              movie.genre = category
              updated = true
              console.log(`Добавлен жанр для "${movie.title}": ${category}`)
            }
            
            if (updated) {
              updatedMovies++
            }
          }
        }
      }
      
      // Обновляем список фильмов
      setMovies([...movies])
      console.log(`Обновлено ${updatedMovies} фильмов из EPG`)
      
    } catch (err) {
      console.error('Ошибка при загрузке EPG:', err)
    }
  }

  const getImageUrl = (url: string) => {
    if (!url) return ''
    const timestamp = Date.now()
    return `${url}?v=${timestamp}`
  }

  const onEpisodeChange = (episode: Episode) => {
    const updatedMovie = { ...currentMovie }
    updatedMovie.currentEpisode = episode
    setCurrentMovie(updatedMovie)
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">IPTV Player</h1>
      
      <div className="mb-6">
        <label htmlFor="user-key" className="block text-sm font-medium mb-2">
          Ключ пользователя
        </label>
        <div className="flex gap-4">
          {showKey ? (
            <input
              id="user-key"
              name="user-key"
              type="text"
              value={userKey}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setUserKey(e.target.value)}
              placeholder="Введите ваш ключ"
              className="flex-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              aria-label="Ввод ключа пользователя"
              autoComplete="off"
            />
          ) : (
            <div className="flex-1 p-2 bg-gray-100 rounded-lg text-gray-600" role="status">
              Ключ активирован
            </div>
          )}
          <button
            onClick={() => {
              if (showKey && userKey) {
                loadContent(userKey)
              } else {
                setShowKey(true)
                setUserKey('')
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300"
            disabled={showKey && (!userKey || isLoading)}
            aria-label={isLoading ? 'Загрузка...' : (showKey ? 'Загрузить контент' : 'Сменить ключ')}
          >
            {isLoading ? 'Загрузка...' : (showKey ? 'Загрузить' : 'Сменить ключ')}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-100 text-red-700 rounded-lg" role="alert">
          {error}
        </div>
      )}

      <div className="mb-4">
        <div className="flex space-x-4 mb-4" role="tablist">
          <button
            role="tab"
            aria-selected={viewMode === 'tv'}
            onClick={() => handleViewModeChange('tv')}
            className={`px-4 py-2 rounded ${
              viewMode === 'tv'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            ТВ каналы ({channels.length})
          </button>
          <button
            role="tab"
            aria-selected={viewMode === 'vod'}
            onClick={() => handleViewModeChange('vod')}
            className={`px-4 py-2 rounded ${
              viewMode === 'vod'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Медиатека ({movies.length})
          </button>
        </div>
        {isLoadingVod && (
          <div className="relative h-2 bg-gray-200 rounded overflow-hidden">
            <div 
              className="absolute left-0 top-0 h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${vodLoadingProgress}%` }}
            />
          </div>
        )}
        {vodError && (
          <div className="mt-2 text-red-500 text-sm">{vodError}</div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {viewMode === 'tv' && currentChannel && (
            <>
              <VideoPlayer 
                url={selectedProgram && currentChannel.catchup 
                  ? getArchiveUrl(currentChannel, selectedProgram)
                  : currentChannel.url} 
                title={currentChannel.title}
              />
              <EPGViewer 
                channelId={currentChannel.id} 
                epgUrl={epgUrl}
                onProgramSelect={handleProgramSelect}
                catchupDays={currentChannel.catchup?.days}
                onError={handleEpgError}
              />
            </>
          )}
          {viewMode === 'vod' && currentMovie && (
            <>
              <VideoPlayer 
                url={currentMovie.isSeries && currentMovie.currentEpisode 
                  ? currentMovie.currentEpisode.url 
                  : currentMovie.url} 
                title={currentMovie.title}
                isSeries={currentMovie.isSeries}
                seasons={currentMovie.seasons}
                currentEpisode={currentMovie.currentEpisode}
                onEpisodeChange={onEpisodeChange}
              />
              <div className="mt-4 p-6 bg-white rounded-lg shadow-md">
                <h3 className="text-2xl font-bold mb-4">{currentMovie.title}</h3>
                
                <div className="flex flex-wrap gap-4 mb-4 text-sm">
                  {currentMovie.year && (
                    <div className="px-3 py-1 bg-gray-100 rounded-full">
                      {currentMovie.year} год
                    </div>
                  )}
                  {currentMovie.genre && (
                    <div className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full">
                      {currentMovie.genre}
                    </div>
                  )}
                  {currentMovie.rating && (
                    <div className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full">
                      Рейтинг: {currentMovie.rating}
                    </div>
                  )}
                  {currentMovie.country && (
                    <div className="px-3 py-1 bg-gray-100 rounded-full">
                      {currentMovie.country}
                    </div>
                  )}
                </div>
                
                {currentMovie.director && (
                  <div className="mb-4">
                    <span className="font-semibold">Режиссер: </span>
                    {currentMovie.director}
                  </div>
                )}
                
                {currentMovie.description && (
                  <div className="mt-4">
                    <h4 className="text-lg font-semibold mb-2">Описание</h4>
                    <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                      {currentMovie.description}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        
        <div className="flex flex-col h-[600px]">
          {viewMode === 'tv' && (
            <div className="mb-4">
              <label htmlFor="channel-group" className="block text-sm font-medium mb-2">
                {`Группа каналов (${filteredItems.length})`}
              </label>
              <select
                id="channel-group"
                name="channel-group"
                value={selectedGroup}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => setSelectedGroup(e.target.value)}
                className="w-full rounded-lg border-gray-300"
                aria-label="Выбор группы каналов"
              >
                <option value="all">Все</option>
                {Array.from(groups).map(group => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </div>
          )}
          
          {viewMode === 'vod' && (
            <div className="mb-4 space-y-2">
              <label htmlFor="sort-type" className="block text-sm font-medium">
                Сортировать по
              </label>
              <div className="flex gap-2">
                <select
                  id="sort-type"
                  name="sort-type"
                  value={sortBy}
                  onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                    setSortBy(e.target.value as SortField)
                    setSelectedValue('all')
                  }}
                  className="flex-1 rounded-lg border-gray-300"
                  aria-label="Тип сортировки"
                >
                  <option value="group">По категории</option>
                  <option value="year">По году</option>
                  <option value="genre">По жанру</option>
                </select>
                <button
                  onClick={() => setSortOrder((prev: SortOrder) => prev === 'asc' ? 'desc' : 'asc')}
                  className="px-3 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
                  aria-label={`Порядок сортировки: ${sortOrder === 'asc' ? 'по возрастанию' : 'по убыванию'}`}
                >
                  {sortOrder === 'asc' ? '↑' : '↓'}
                </button>
              </div>
              <label htmlFor="filter-value" className="block text-sm font-medium">
                Фильтр
              </label>
              <select
                id="filter-value"
                name="filter-value"
                value={selectedValue}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => setSelectedValue(e.target.value)}
                className="w-full rounded-lg border-gray-300"
                aria-label="Фильтр по значению"
              >
                <option value="all">Все фильмы</option>
                {uniqueValues.map((value: string) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </div>
          )}
          
          {viewMode === 'tv' ? (
            <VirtualizedList
              items={filteredItems}
              itemHeight={64}
              renderItem={(channel: Channel, index: number) => (
                <button
                  onClick={() => {
                    setCurrentChannel(channel)
                    setCurrentMovie(null)
                    setSelectedProgram(null)
                  }}
                  className={`w-full flex items-center gap-3 p-2 rounded ${
                    channel === currentChannel
                      ? 'bg-blue-500 text-white'
                      : 'hover:bg-gray-100'
                  }`}
                >
                  {channel.logo && (
                    <ImageWithFallback
                      src={getImageUrl(channel.logo)}
                      alt={channel.title}
                      className="w-8 h-8 object-contain"
                    />
                  )}
                  <div className="text-left">
                    <div>{channel.title}</div>
                    {channel.catchup && (
                      <div className="text-xs opacity-75">
                        Архив: {channel.catchup.days} дней
                      </div>
                    )}
                  </div>
                </button>
              )}
            />
          ) : (
            <VirtualizedList
              items={sortedItems}
              itemHeight={160}
              renderItem={(movie: Movie, index: number) => (
                <button
                  onClick={() => {
                    setCurrentMovie(movie)
                    setCurrentChannel(null)
                    setSelectedProgram(null)
                  }}
                  className={`w-full flex items-start p-3 rounded ${
                    movie === currentMovie
                      ? 'bg-blue-500 text-white'
                      : 'hover:bg-gray-100'
                  }`}
                >
                  <div className="text-left flex-grow min-w-0">
                    <div className="font-medium text-lg mb-1 truncate">
                      {movie.title && movie.title.split('|')[0].trim()}
                      {movie.isSeries && (
                        <span className="ml-2 text-sm font-normal px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                          Сериал • {movie.seasons?.length} сезон(ов)
                        </span>
                      )}
                    </div>
                    <div className={`text-sm truncate ${movie === currentMovie ? 'text-blue-100' : 'text-gray-600'}`}>
                      {[
                        movie.year,
                        movie.genre,
                        movie.country,
                        movie.rating && `★ ${movie.rating}`,
                        movie.director && `реж. ${movie.director}`,
                        movie.isSeries && movie.seasons && 
                          `${movie.seasons.reduce((total, season) => total + season.episodes.length, 0)} серий`
                      ].filter(Boolean).join(' • ')}
                    </div>
                    {movie.description && (
                      <div 
                        className={`mt-2 text-sm ${movie === currentMovie ? 'text-blue-100' : 'text-gray-600'} line-clamp-2`}
                      >
                        {movie.description}
                      </div>
                    )}
                  </div>
                  {movie.logo && (
                    <div className="w-24 h-36 flex-shrink-0 ml-4">
                      <ImageWithFallback
                        src={getImageUrl(movie.logo)}
                        alt={movie.title}
                        className="w-full h-full object-cover rounded-md shadow-md"
                      />
                    </div>
                  )}
                </button>
              )}
            />
          )}
        </div>
      </div>
    </div>
  )
} 