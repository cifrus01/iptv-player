import React, { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import type { Episode, Season } from '../types'

interface VideoPlayerProps {
  url: string
  title: string
  year?: string
  rating?: string
  country?: string
  director?: string
  group?: string
  isSeries?: boolean
  description?: string
  seasons?: Season[]
  currentEpisode?: Episode
  onEpisodeChange?: (episode: Episode) => void
  episodes?: Array<{
    id: string
    title: string
    url: string
  }>
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ 
  url, 
  title, 
  year,
  rating,
  country,
  director,
  group,
  isSeries,
  description,
  seasons,
  currentEpisode,
  onEpisodeChange,
  episodes
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [selectedEpisode, setSelectedEpisode] = useState<string>('')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isLandscape, setIsLandscape] = useState(false)
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null)
  const [isOffline, setIsOffline] = useState(!navigator.onLine)
  const [currentQuality, setCurrentQuality] = useState<string>('auto')
  const [availableQualities, setAvailableQualities] = useState<string[]>([])

  // Обработка офлайн-режима
  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Обработка ориентации экрана
  useEffect(() => {
    const handleOrientationChange = () => {
      setIsLandscape(window.orientation === 90 || window.orientation === -90)
    }

    window.addEventListener('orientationchange', handleOrientationChange)
    handleOrientationChange() // Начальная проверка

    return () => {
      window.removeEventListener('orientationchange', handleOrientationChange)
    }
  }, [])

  // Жесты для управления видео
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart({
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    })
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart || !videoRef.current) return

    const touchEnd = {
      x: e.changedTouches[0].clientX,
      y: e.changedTouches[0].clientY
    }

    const deltaX = touchEnd.x - touchStart.x
    const deltaY = touchEnd.y - touchStart.y

    // Горизонтальный свайп для перемотки
    if (Math.abs(deltaX) > 50 && Math.abs(deltaY) < 50) {
      const video = videoRef.current
      const seekTime = deltaX > 0 ? 10 : -10
      video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seekTime))
    }

    // Двойной тап для воспроизведения/паузы
    if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) {
      const video = videoRef.current
      if (video.paused) {
        video.play()
      } else {
        video.pause()
      }
    }

    // Вертикальный свайп для громкости
    if (Math.abs(deltaY) > 50 && Math.abs(deltaX) < 50) {
      const video = videoRef.current
      const volumeChange = deltaY > 0 ? -0.1 : 0.1
      video.volume = Math.max(0, Math.min(1, video.volume + volumeChange))
    }
  }

  const getProxyUrl = (streamUrl: string) => {
    return `/api/stream?url=${encodeURIComponent(streamUrl)}`
  }

  const initializeVideo = async () => {
    try {
      setIsLoading(true)
      setError(null)

      if (!videoRef.current) {
        throw new Error('Video element not found')
      }

      const video = videoRef.current
      const proxyUrl = getProxyUrl(url)

      // Проверяем поддержку различных форматов
      const formats = {
        hls: video.canPlayType('application/vnd.apple.mpegurl'),
        dash: video.canPlayType('application/dash+xml'),
        webm: video.canPlayType('video/webm; codecs="vp8, vorbis"'),
        mp4: video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'),
        hevc: video.canPlayType('video/mp4; codecs="hevc"'),
        av1: video.canPlayType('video/mp4; codecs="av01"')
      }

      console.log('Поддерживаемые форматы:', formats)

      if (Hls.isSupported()) {
        if (hlsRef.current) {
          hlsRef.current.destroy()
        }

        const hls = new Hls({
          xhrSetup: (xhr) => {
            xhr.withCredentials = false
          },
          debug: true,
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 90,
          maxBufferLength: 30,
          maxMaxBufferLength: 600,
          maxBufferSize: 60 * 1000 * 1000,
          maxBufferHole: 0.5,
          abrEwmaDefaultEstimate: 500000, // Начальная оценка пропускной способности
          abrBandWidthFactor: 95, // Фактор пропускной способности
          abrBandWidthUpFactor: 90, // Фактор увеличения пропускной способности
          manifestLoadPolicy: {
            default: {
              maxTimeToFirstByteMs: 10000,
              maxLoadTimeMs: 20000,
              timeoutRetry: {
                maxNumRetry: 6,
                retryDelayMs: 1000,
                maxRetryDelayMs: 8000
              },
              errorRetry: {
                maxNumRetry: 6,
                retryDelayMs: 1000,
                maxRetryDelayMs: 8000
              }
            }
          },
          playlistLoadPolicy: {
            default: {
              maxTimeToFirstByteMs: 10000,
              maxLoadTimeMs: 20000,
              timeoutRetry: {
                maxNumRetry: 6,
                retryDelayMs: 1000,
                maxRetryDelayMs: 8000
              },
              errorRetry: {
                maxNumRetry: 6,
                retryDelayMs: 1000,
                maxRetryDelayMs: 8000
              }
            }
          },
          fragLoadPolicy: {
            default: {
              maxTimeToFirstByteMs: 10000,
              maxLoadTimeMs: 20000,
              timeoutRetry: {
                maxNumRetry: 6,
                retryDelayMs: 1000,
                maxRetryDelayMs: 8000
              },
              errorRetry: {
                maxNumRetry: 6,
                retryDelayMs: 1000,
                maxRetryDelayMs: 8000
              }
            }
          }
        })

        hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
          setIsLoading(false)
          // Получаем доступные качества
          const qualities = data.levels.map((level: any) => `${level.height}p`)
          setAvailableQualities(['auto', ...qualities])
          
          video.play().catch((error) => {
            console.error('Error playing video:', error)
            setError('Ошибка воспроизведения видео')
          })
        })

        hls.on(Hls.Events.ERROR, (event, data) => {
          console.error('HLS error:', data)
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                setError('Ошибка сети. Попробуйте перезагрузить страницу.')
                break
              case Hls.ErrorTypes.MEDIA_ERROR:
                setError('Ошибка медиа. Попробуйте перезагрузить страницу.')
                break
              default:
                setError('Произошла ошибка при воспроизведении.')
                break
            }
          }
        })

        hls.loadSource(proxyUrl)
        hls.attachMedia(video)
        hlsRef.current = hls
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = proxyUrl
        video.addEventListener('loadedmetadata', () => {
          setIsLoading(false)
          video.play().catch((error) => {
            console.error('Error playing video:', error)
            setError('Ошибка воспроизведения видео')
          })
        })
      } else {
        throw new Error('HLS is not supported in your browser')
      }
    } catch (err) {
      console.error('Error initializing video:', err)
      setError(err instanceof Error ? err.message : 'Ошибка инициализации видео')
      setIsLoading(false)
    }
  }

  useEffect(() => {
    initializeVideo()

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy()
      }
    }
  }, [url])

  useEffect(() => {
    if (seasons && seasons.length > 0) {
      setSelectedSeason(currentEpisode ? seasons.find(s => 
        s.episodes.some(e => e.url === currentEpisode.url))?.number || seasons[0].number : seasons[0].number)
    }
  }, [seasons, currentEpisode])

  const currentSeasonEpisodes = selectedSeason && seasons 
    ? seasons.find(s => s.number === selectedSeason)?.episodes || []
    : []

  const handleEpisodeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedEpisode(event.target.value)
    const episode = episodes?.find(ep => ep.id === event.target.value)
    if (episode) {
      initializeVideo()
    }
  }

  const handleQualityChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const quality = event.target.value
    setCurrentQuality(quality)
    
    if (hlsRef.current) {
      if (quality === 'auto') {
        hlsRef.current.currentLevel = -1
      } else {
        const level = hlsRef.current.levels.findIndex(
          (level: any) => `${level.height}p` === quality
        )
        if (level !== -1) {
          hlsRef.current.currentLevel = level
        }
      }
    }
  }

  const toggleFullscreen = () => {
    if (!containerRef.current) return

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen()
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  return (
    <div 
      ref={containerRef}
      className="relative w-full aspect-video"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-10">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-10">
          <div className="text-white text-center">
            <p className="mb-4">{error}</p>
            <button
              onClick={() => {
                setError(null)
                initializeVideo()
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Повторить
            </button>
          </div>
        </div>
      )}
      {isOffline && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-10">
          <div className="text-white text-center">
            <p className="mb-4">Нет подключения к интернету</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Перезагрузить
            </button>
          </div>
        </div>
      )}
      <video
        ref={videoRef}
        className="w-full h-full bg-black"
        controls
        playsInline
        crossOrigin="anonymous"
      />
      <div className="absolute bottom-4 right-4 z-20 flex gap-2">
        {availableQualities.length > 1 && (
          <select
            value={currentQuality}
            onChange={handleQualityChange}
            className="p-2 bg-black bg-opacity-50 rounded text-white"
          >
            {availableQualities.map((quality) => (
              <option key={quality} value={quality}>
                {quality}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={toggleFullscreen}
          className="p-2 bg-black bg-opacity-50 rounded-full text-white hover:bg-opacity-75"
        >
          {isFullscreen ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          )}
        </button>
      </div>
      {isSeries && seasons && seasons.length > 0 && (
        <div className="mt-4">
          <select
            className="p-2 border rounded"
            value={currentEpisode?.number || 1}
            onChange={handleEpisodeChange}
          >
            {seasons[0].episodes.map((episode) => (
              <option key={episode.number} value={episode.id}>
                Серия {episode.number}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

export default VideoPlayer 