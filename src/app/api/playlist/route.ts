import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const key = searchParams.get('key')

    if (!key) {
      return NextResponse.json(
        { error: 'Ключ не указан' },
        { status: 400 }
      )
    }

    const playlistUrl = `http://cb-media1.com/smartup/${key}/index.m3u`
    
    const response = await fetch(playlistUrl, {
      headers: {
        'Accept': 'text/plain',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    })

    if (!response.ok) {
      return NextResponse.json(
        { error: `Ошибка загрузки плейлиста: ${response.status}` },
        { status: response.status }
      )
    }

    const content = await response.text()
    
    // Проверяем, что это действительно M3U плейлист
    if (!content.trim().startsWith('#EXTM3U')) {
      return NextResponse.json(
        { error: 'Неверный формат плейлиста' },
        { status: 400 }
      )
    }

    // Проверяем наличие каналов/фильмов
    if (!content.includes('#EXTINF:')) {
      return NextResponse.json(
        { error: 'Плейлист не содержит каналов или фильмов' },
        { status: 400 }
      )
    }

    return new NextResponse(content, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300'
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

export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    }
  })
} 