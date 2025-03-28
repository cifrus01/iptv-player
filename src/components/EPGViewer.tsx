import React, { useEffect, useState, useMemo } from 'react'
import { format, subDays } from 'date-fns'
import { ru } from 'date-fns/locale'

declare global {
  namespace JSX {
    interface IntrinsicElements {
      div: React.DetailedHTMLProps<React.HTMLAttributes<HTMLDivElement>, HTMLDivElement>
      button: React.DetailedHTMLProps<React.ButtonHTMLAttributes<HTMLButtonElement>, HTMLButtonElement>
      h2: React.DetailedHTMLProps<React.HTMLAttributes<HTMLHeadingElement>, HTMLHeadingElement>
      h3: React.DetailedHTMLProps<React.HTMLAttributes<HTMLHeadingElement>, HTMLHeadingElement>
      pre: React.DetailedHTMLProps<React.HTMLAttributes<HTMLPreElement>, HTMLPreElement>
      span: React.DetailedHTMLProps<React.HTMLAttributes<HTMLSpanElement>, HTMLSpanElement>
    }
  }
}

// Глобальный кэш для EPG данных
const globalEpgCache = new Map<string, {
  data: Program[],
  timestamp: number
}>()

// Время жизни кэша - 1 час
const CACHE_TTL = 60 * 60 * 1000

interface Program {
  start: Date
  end: Date
  title: string
  description?: string
}

interface EPGViewerProps {
  channelId?: string
  epgUrl?: string
  onProgramSelect?: (date: Date) => void
  catchupDays?: number
  onError: (error: Error) => void
}

const EPGViewer: React.FC<EPGViewerProps> = ({ 
  channelId, 
  epgUrl, 
  onProgramSelect,
  catchupDays = 0,
  onError
}) => {
  const [programs, setPrograms] = useState<Program[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [debug, setDebug] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())

  // Функция для парсинга дат из EPG
  const parseDateTime = (dateStr: string | null): Date | null => {
    if (!dateStr) return null
    
    try {
      // Формат даты: YYYYMMDDHHMMSS +0300
      const year = parseInt(dateStr.substring(0, 4))
      const month = parseInt(dateStr.substring(4, 6)) - 1 // месяцы в JS с 0
      const day = parseInt(dateStr.substring(6, 8))
      const hour = parseInt(dateStr.substring(8, 10))
      const minute = parseInt(dateStr.substring(10, 12))
      const second = parseInt(dateStr.substring(12, 14))
      
      // Получаем смещение часового пояса
      const tzOffset = dateStr.substring(15)
      const tzHours = parseInt(tzOffset.substring(0, 2))
      const tzMinutes = parseInt(tzOffset.substring(2))
      const tzOffsetMs = (tzHours * 60 + tzMinutes) * 60 * 1000
      
      // Создаем дату в UTC
      const date = new Date(Date.UTC(year, month, day, hour, minute, second))
      
      // Применяем смещение часового пояса
      if (tzOffset.startsWith('+')) {
        date.setTime(date.getTime() - tzOffsetMs)
      } else if (tzOffset.startsWith('-')) {
        date.setTime(date.getTime() + tzOffsetMs)
      }
      
      return date
    } catch (err) {
      console.error('Ошибка парсинга даты:', dateStr, err)
      return null
    }
  }

  // Группируем программы по дням
  const programsByDay = useMemo(() => {
    const grouped = new Map<string, Program[]>()
    
    programs.forEach(program => {
      const day = format(program.start, 'yyyy-MM-dd')
      if (!grouped.has(day)) {
        grouped.set(day, [])
      }
      grouped.get(day)?.push(program)
    })
    
    return grouped
  }, [programs])

  // Получаем уникальные даты для навигации
  const availableDates = useMemo(() => {
    return Array.from(programsByDay.keys()).sort()
  }, [programsByDay])

  // Фильтруем программы для выбранного дня
  const programsForSelectedDay = useMemo(() => {
    const day = format(selectedDate, 'yyyy-MM-dd')
    return programsByDay.get(day) || []
  }, [programsByDay, selectedDate])

  useEffect(() => {
    if (!channelId || !epgUrl) return

    const cacheKey = `${channelId}-${epgUrl}`
    const now = Date.now()
    
    // Проверяем кэш
    const cached = globalEpgCache.get(cacheKey)
    if (cached && (now - cached.timestamp) < CACHE_TTL) {
      console.log('Загрузка EPG из кэша для канала:', channelId)
      setPrograms(cached.data)
      return
    }

    const fetchEPG = async () => {
      try {
        setLoading(true)
        setError(null)
        
        console.log('Загрузка EPG с сервера для канала:', channelId)
        const proxyUrl = `/api/epg?url=${encodeURIComponent(epgUrl)}`
        
        // Добавляем повторные попытки
        let response = null
        let retries = 3
        
        while (retries > 0) {
          try {
            response = await fetch(proxyUrl)
            if (response.ok) break
            
            console.log(`Попытка ${4 - retries} не удалась, статус:`, response.status)
            retries--
            
            if (retries > 0) {
              await new Promise(resolve => setTimeout(resolve, 1000))
            }
          } catch (err) {
            console.error('Ошибка запроса:', err)
            retries--
            if (retries === 0) throw err
            await new Promise(resolve => setTimeout(resolve, 1000))
          }
        }
        
        if (!response || !response.ok) {
          throw new Error(`Ошибка загрузки EPG: ${response?.status || 'нет ответа'}`)
        }
        
        const xmlText = await response.text()
        console.log('Получен ответ размером:', xmlText.length, 'байт')
        console.log('Первые 200 символов:', xmlText.substring(0, 200))
        
        const parser = new DOMParser()
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
        
        if (xmlDoc.querySelector('parsererror')) {
          console.error('Ошибка парсинга XML:', xmlDoc.querySelector('parsererror')?.textContent)
          throw new Error('Ошибка парсинга XML')
        }
        
        const programmes = xmlDoc.querySelectorAll(`programme[channel="${channelId}"]`)
        console.log(`Найдено ${programmes.length} программ для канала ${channelId}`)
        
        if (programmes.length === 0) {
          // Проверяем все доступные каналы
          const allChannels = xmlDoc.querySelectorAll('programme')
          const uniqueChannels = new Set<string>()
          allChannels.forEach(prog => {
            const chan = prog.getAttribute('channel')
            if (chan) uniqueChannels.add(chan)
          })
          console.log('Доступные каналы в EPG:', Array.from(uniqueChannels))
        }
        
        const currentPrograms: Program[] = []
        
        programmes.forEach((programme) => {
          const start = programme.getAttribute('start')
          const stop = programme.getAttribute('stop')
          
          try {
            const startDate = parseDateTime(start)
            const endDate = parseDateTime(stop)
            const title = programme.querySelector('title')?.textContent || ''
            
            if (startDate && endDate) {
              currentPrograms.push({ 
                start: startDate, 
                end: endDate, 
                title, 
                description: programme.querySelector('desc')?.textContent || undefined
              })
            }
          } catch (err) {
            console.error('Ошибка парсинга программы:', err)
          }
        })
        
        // Сортируем программы по времени начала
        currentPrograms.sort((a, b) => a.start.getTime() - b.start.getTime())
        
        // Сохраняем в глобальный кэш
        globalEpgCache.set(cacheKey, {
          data: currentPrograms,
          timestamp: Date.now()
        })
        
        console.log(`Загружено ${currentPrograms.length} программ для канала:`, channelId)
        setPrograms(currentPrograms)
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Неизвестная ошибка'
        setError(`Ошибка загрузки программы передач: ${errorMessage}`)
        onError(err instanceof Error ? err : new Error(errorMessage))
      } finally {
        setLoading(false)
      }
    }

    fetchEPG()
  }, [channelId, epgUrl, onError])

  const now = new Date()
  const archiveStart = new Date(now.getTime() - (catchupDays * 24 * 60 * 60 * 1000))

  const isProgramArchivable = (program: Program): boolean => {
    if (catchupDays <= 0) return false
    
    const now = new Date()
    const programStart = new Date(program.start)
    const programEnd = new Date(program.end)
    
    // Программа должна быть завершена и быть не старше catchupDays дней
    const isArchivable = programEnd <= now && programStart >= archiveStart

    console.log('Проверка архива:', {
      title: program.title,
      start: format(programStart, 'dd.MM.yyyy HH:mm'),
      end: format(programEnd, 'dd.MM.yyyy HH:mm'),
      now: format(now, 'dd.MM.yyyy HH:mm'),
      archiveStart: format(archiveStart, 'dd.MM.yyyy HH:mm'),
      isArchivable
    })

    return isArchivable
  }

  if (!channelId || !epgUrl) {
    return <div className="text-gray-500">Нет данных для загрузки программы</div>
  }

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="text-gray-500">Загрузка программы...</div>
        <div className="animate-pulse space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded"></div>
          ))}
        </div>
        <pre className="text-xs text-gray-400 bg-gray-50 p-2 rounded">{debug}</pre>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-2">
        <div className="text-red-500">{error}</div>
        <pre className="text-xs text-gray-400 bg-gray-50 p-2 rounded">{debug}</pre>
      </div>
    )
  }

  if (programs.length === 0) {
    return (
      <div className="space-y-2">
        <div className="text-gray-500">Программа передач недоступна</div>
        <pre className="text-xs text-gray-400 bg-gray-50 p-2 rounded">{debug}</pre>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Программа передач</h3>
      
      {/* Навигация по дням */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {availableDates.map(date => {
          const day = new Date(date)
          const isSelected = format(selectedDate, 'yyyy-MM-dd') === date
          const isToday = format(now, 'yyyy-MM-dd') === date
          
          return (
            <button
              key={date}
              onClick={() => setSelectedDate(day)}
              className={`px-3 py-1 rounded whitespace-nowrap ${
                isSelected 
                  ? 'bg-blue-500 text-white' 
                  : isToday
                  ? 'bg-green-100'
                  : 'bg-gray-100'
              }`}
            >
              {format(day, 'd MMMM', { locale: ru })}
            </button>
          )
        })}
      </div>

      {/* Список программ */}
      <div className="space-y-2 max-h-[600px] overflow-y-auto">
        {programsForSelectedDay.map((program, index) => {
          const isCurrentProgram = 
            now >= program.start && 
            now <= program.end
          
          const isPastProgram = program.end < now
          const isInArchive = isProgramArchivable(program)
          const isClickable = isInArchive

          console.log('Программа:', {
            title: program.title,
            start: program.start,
            end: program.end,
            now,
            archiveStart,
            isPastProgram,
            isInArchive,
            isClickable,
            catchupDays
          })

          return (
            <div
              key={index}
              className={`p-3 rounded ${
                isCurrentProgram
                  ? 'bg-blue-50 border border-blue-200'
                  : isClickable
                  ? 'bg-gray-50 cursor-pointer hover:bg-gray-100'
                  : 'bg-gray-50'
              }`}
              onClick={() => {
                if (isClickable && onProgramSelect) {
                  console.log('Выбрана программа для архива:', {
                    title: program.title,
                    start: program.start,
                    catchupDays
                  })
                  onProgramSelect(program.start)
                }
              }}
            >
              <div className="flex justify-between text-sm text-gray-600">
                <span>{format(program.start, 'HH:mm')}</span>
                <span>{format(program.end, 'HH:mm')}</span>
              </div>
              <div className="font-medium">
                {isCurrentProgram && (
                  <span className="inline-block px-2 py-0.5 text-xs bg-blue-500 text-white rounded mr-2">
                    Сейчас
                  </span>
                )}
                {isClickable && (
                  <span className="inline-block px-2 py-0.5 text-xs bg-green-500 text-white rounded mr-2">
                    Архив
                  </span>
                )}
                {program.title}
              </div>
              {program.description && (
                <div className="text-sm text-gray-600 mt-1">{program.description}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default EPGViewer 