import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const url = searchParams.get('url')

    if (!url) {
      return NextResponse.json({ error: 'URL не указан' }, { status: 400 })
    }

    const response = await fetch(url, {
      headers: {
        'Accept': 'application/x-mpegURL, application/vnd.apple.mpegurl, */*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    })

    if (!response.ok) {
      throw new Error(`Ошибка загрузки: ${response.status} ${response.statusText}`)
    }

    const data = await response.text()
    
    return new NextResponse(data, {
      headers: {
        'Content-Type': 'application/x-mpegurl',
        'Access-Control-Allow-Origin': '*'
      }
    })
  } catch (err) {
    console.error('Ошибка прокси:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Неизвестная ошибка' },
      { status: 500 }
    )
  }
} 