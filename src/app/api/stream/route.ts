import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const url = searchParams.get('url')

    if (!url) {
      return new NextResponse('URL parameter is required', { status: 400 })
    }

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Origin': request.headers.get('origin') || '*'
      }
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch stream: ${response.statusText}`)
    }

    const contentType = response.headers.get('content-type')
    let content = await response.text()

    // Если это M3U8 манифест, обрабатываем его
    if (contentType?.includes('application/vnd.apple.mpegurl') || contentType?.includes('application/x-mpegurl')) {
      // Заменяем все URL в манифесте на прокси-URL
      content = content.replace(/(http|https):\/\/[^\s,]+\.(ts|m3u8)/g, (match) => {
        return `/api/stream?url=${encodeURIComponent(match)}`
      })
    }

    // Создаем новый ответ с обработанным контентом
    const newResponse = new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': contentType || 'application/octet-stream',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Expose-Headers': '*',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    })

    return newResponse
  } catch (error) {
    console.error('Stream proxy error:', error)
    return new NextResponse(
      error instanceof Error ? error.message : 'Internal Server Error',
      { status: 500 }
    )
  }
} 