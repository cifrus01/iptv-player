import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const key = searchParams.get('key')

    if (!key) {
      return NextResponse.json({ error: 'Не указан ключ' }, { status: 400 })
    }

    const url = `http://248on.com/x/${key}.m3u8`
    console.log('Загрузка ТВ каналов:', url)

    const response = await fetch(url, {
      headers: {
        'Accept': '*/*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
      }
    })

    if (!response.ok) {
      console.error('Ошибка загрузки ТВ каналов:', {
        status: response.status,
        statusText: response.statusText
      })
      return NextResponse.json(
        { error: `Ошибка загрузки ТВ каналов: ${response.status} ${response.statusText}` },
        { status: response.status }
      )
    }

    const text = await response.text()
    
    if (!text.includes('#EXTM3U')) {
      return NextResponse.json(
        { error: 'Получен неверный формат плейлиста' },
        { status: 400 }
      )
    }

    return new NextResponse(text, {
      headers: {
        'Content-Type': 'application/x-mpegurl',
        'Access-Control-Allow-Origin': '*'
      }
    })
  } catch (err) {
    console.error('Ошибка при обработке запроса:', err)
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 }
    )
  }
} 