import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { config } from '../../../config'

// Настройки CORS
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept'
}

interface CacheData {
  timestamp: number
  data: string
}

const CACHE_DIR = path.join(process.cwd(), '.cache')
const CACHE_DURATION = 24 * 60 * 60 * 1000 // 24 часа

// Создаем директорию для кэша, если её нет
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true })
}

async function checkServerAvailability(url: string): Promise<boolean> {
  try {
    console.log('Проверка доступности сервера:', url)
    const response = await fetch(url, {
      method: 'HEAD',
      headers: {
        'Accept': '*/*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      },
      cache: 'no-store'
    })
    console.log('Статус проверки сервера:', response.status)
    return response.ok
  } catch (error) {
    console.error('Ошибка проверки доступности сервера:', error)
    return false
  }
}

async function fetchVodContent(key: string): Promise<string> {
  const url = `${config.vodBaseUrl}${config.endpoints.vod.replace('{key}', key)}`
  console.log('=== Начало загрузки медиатеки ===')
  console.log('URL запроса:', url)
  console.log('Конфигурация:', {
    vodBaseUrl: config.vodBaseUrl,
    vodEndpoint: config.endpoints.vod,
    key: key
  })
  
  try {
    // Проверяем доступность сервера
    const isServerAvailable = await checkServerAvailability(config.vodBaseUrl)
    if (!isServerAvailable) {
      throw new Error(`Сервер ${config.vodBaseUrl} недоступен`)
    }

    console.log('Отправка запроса...')
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000)

    const response = await fetch(url, {
      headers: {
        'Accept': 'application/x-mpegURL, application/vnd.apple.mpegurl, */*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept-Charset': 'utf-8'
      },
      cache: 'no-store',
      signal: controller.signal
    })

    clearTimeout(timeoutId)
    
    console.log('Ответ сервера:', {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries())
    })
    
    if (!response.ok) {
      const errorText = await response.text()
      console.error('Ошибка ответа сервера:', {
        status: response.status,
        statusText: response.statusText,
        body: errorText
      })
      throw new Error(`Ошибка загрузки медиатеки: ${response.status} ${response.statusText}\n${errorText}`)
    }
    
    const buffer = await response.arrayBuffer()
    const decoder = new TextDecoder('utf-8')
    const text = decoder.decode(buffer)
    
    console.log('Анализ ответа:', {
      length: text.length,
      firstLine: text.split('\n')[0],
      hasM3U: text.includes('#EXTM3U'),
      preview: text.substring(0, 200),
      lastLine: text.split('\n').pop()
    })
    
    if (!text.includes('#EXTM3U')) {
      console.error('Ответ не содержит M3U данных')
      throw new Error('Неверный формат данных: ожидался M3U плейлист')
    }
    
    console.log('=== Загрузка медиатеки успешно завершена ===')
    return text
  } catch (error) {
    console.error('=== Ошибка при загрузке медиатеки ===', error)
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error('Превышено время ожидания ответа от сервера')
      }
      if (error.message.includes('ENOTFOUND')) {
        throw new Error(`Не удалось подключиться к серверу ${config.vodBaseUrl}. Проверьте доступность сервера.`)
      }
    }
    throw error
  }
}

function getCacheFilePath(key: string): string {
  return path.join(CACHE_DIR, `vod_${key}.json`)
}

function getCache(key: string): CacheData | null {
  const cacheFile = getCacheFilePath(key)
  if (!fs.existsSync(cacheFile)) {
    return null
  }

  try {
    const cacheContent = fs.readFileSync(cacheFile, 'utf-8')
    return JSON.parse(cacheContent)
  } catch (err) {
    console.error('Ошибка чтения кэша:', err)
    return null
  }
}

function setCache(key: string, data: string): void {
  const cacheFile = getCacheFilePath(key)
  const cacheData: CacheData = {
    timestamp: Date.now(),
    data
  }
  
  try {
    fs.writeFileSync(cacheFile, JSON.stringify(cacheData))
  } catch (err) {
    console.error('Ошибка записи кэша:', err)
  }
}

function isCacheValid(cache: CacheData): boolean {
  return Date.now() - cache.timestamp < CACHE_DURATION
}

export async function GET(request: Request) {
  try {
    console.log('=== Получен запрос к VOD API ===')
    const { searchParams } = new URL(request.url)
    const key = searchParams.get('key')

    if (!key) {
      console.error('Ключ не указан в запросе')
      return NextResponse.json({ error: 'Не указан ключ пользователя' }, { 
        status: 400,
        headers: corsHeaders
      })
    }

    console.log('Обработка запроса для ключа:', key)

    // Проверяем кэш
    const cache = getCache(key)
    if (cache && isCacheValid(cache)) {
      console.log('Возвращаем данные из кэша для ключа:', key)
      return new NextResponse(cache.data, { headers: corsHeaders })
    }

    // Если кэш отсутствует или устарел, загружаем новые данные
    console.log('Загружаем новые данные для ключа:', key)
    const data = await fetchVodContent(key)
    
    // Сохраняем в кэш
    setCache(key, data)
    
    console.log('=== Запрос к VOD API успешно обработан ===')
    return new NextResponse(data, { 
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/x-mpegurl'
      }
    })
  } catch (err) {
    console.error('Ошибка при обработке запроса:', err)
    const errorMessage = err instanceof Error ? err.message : 'Неизвестная ошибка'
    return NextResponse.json(
      { error: errorMessage },
      { 
        status: 500,
        headers: corsHeaders
      }
    )
  }
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { headers: corsHeaders })
} 