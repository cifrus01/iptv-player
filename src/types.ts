export interface Episode {
  number: number
  title: string
  url: string
}

export interface Season {
  number: number
  episodes: Episode[]
}

export interface Channel {
  id?: string
  title: string
  logo?: string
  group?: string
  url: string
  catchup?: {
    type: string
    days: number
    source?: string
  }
}

export interface Movie extends Channel {
  genre?: string
  year?: string
  rating?: string
  country?: string
  director?: string
  description?: string
  isSeries?: boolean
  seasons?: Season[]
  currentEpisode?: Episode
} 