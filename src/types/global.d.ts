/// <reference types="react" />
/// <reference types="react-dom" />

declare module 'react-player' {
  import React from 'react'

  export interface ReactPlayerProps {
    url: string
    playing?: boolean
    controls?: boolean
    width?: string | number
    height?: string | number
    ref?: React.RefObject<ReactPlayer>
    onReady?: () => void
    onError?: (error: Error) => void
    config?: {
      file?: {
        attributes?: {
          crossOrigin?: string
        }
        forceHLS?: boolean
        hlsOptions?: {
          enableWorker?: boolean
          debug?: boolean
          backBufferLength?: number
        }
      }
    }
  }

  export default class ReactPlayer extends React.Component<ReactPlayerProps> {
    getInternalPlayer(): any
  }
}

declare module 'hls.js' {
  export default class Hls {
    static isSupported(): boolean
    loadSource(url: string): void
    attachMedia(element: HTMLMediaElement): void
    on(event: string, callback: Function): void
  }
} 