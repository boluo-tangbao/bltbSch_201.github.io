export type TierId = 'hang' | 'top' | 'above' | 'npc' | 'bad'
export interface GalleryMedia { src: string; alt: string; group?: string; type?: 'image' | 'video'; poster?: string; sourceName?: string; sourceUrl?: string }
export interface ShopAccount {
  platform: 'xiaohongshu' | 'douyin'; name: string; handle?: string; url: string; scope: 'store' | 'brand'
}
export interface ShopSource { label: string; url?: string; providedBy?: 'user'; date?: string; dateLabel?: string }
export interface DirectoryShop {
  name: string; floor?: string; kind?: string; description?: string
  aliases?: string[]
  operatingConfirmation?: 'official-listing' | 'user-confirmed'
  evidenceLabel?: '可能营业'
  pendingReview?: { category: 'history'; sourceUrl: string } | { category: 'verification' }
  closesOn?: string; closingTime?: string
  limited?: { category?: 'screen' | 'popup' | 'slow' | 'promotion'; venuePending?: boolean; scope: 'store' | 'theme'; period: string; startsOn?: string; endsOn?: string }
  hostShop?: string
  inactive?: { reason: 'closed' | 'relocated' | 'renovation' | 'unconfirmed'; history: string }
  status: 'recent' | 'listed' | 'older' | 'unverified' | 'closed'
  note: string; sources: ShopSource[]; kindSources?: ShopSource[]; accounts?: ShopAccount[]
}
export interface ShopDirectory { area: string; checkedAt: string; notice?: string; shops: DirectoryShop[] }
/** Build-time digest for the first screen: search, comparison and trip facts without evidence text. */
export interface DirectoryShopDigest extends Pick<DirectoryShop, 'name' | 'aliases' | 'floor' | 'status' | 'operatingConfirmation' | 'evidenceLabel' | 'limited' | 'closesOn'> {
  /** Only the account count is kept; account links stay in the on-demand full directory. */
  accountCount?: number
  reviewUrl?: string
  inactive?: { reason: NonNullable<DirectoryShop['inactive']>['reason'] }
}
export interface ShopDirectoryDigest { checkedAt: string; shops: DirectoryShopDigest[] }
export interface PlaceEntry {
  id: string; name: string; tier: TierId; order: number
  aliases?: string[]
  summary: string; details: string; visitNotes?: string[]; tags: string[]
  /** Author-confirmed changes that qualify the original experience; remove after reassessment. */
  changeNotice?: { title: string; summary: string; ratingNote?: string }
  cover: string | null; coverPosition?: [number, number]
  gallery: GalleryMedia[]
  visitedAt: string | null; updatedAt: string; published: boolean
  location?: string | { lat: number; lng: number; coordinateSystem: 'wgs84'; address: string } | null
  nearbyVisits?: { name: string; address: string; note: string; sourceUrl: string; theme?: 'mihoyo' | 'hypergryph' | 'museum' }[]
  mapSnapshot?: { src: string; alt: string; updatedAt: string }
}
export type PlacesByCity = Record<string, PlaceEntry[]>
export interface Place extends PlaceEntry { city: string }
export interface UpdateItem {
  placeId: string; fromTier?: TierId; toTier?: TierId
}
export interface Update {
  id: string; date: string; type: 'added' | 'tier-change' | 'ranking-change' | 'edited'; note: string
  /** Edited updates can distinguish writing, galleries, and map information. */
  category?: 'content' | 'gallery' | 'map'
  /** Reader-facing change description; note retains the original maintenance record. */
  summary?: string
  /** Legacy single-place form. */
  placeId?: string; fromTier?: TierId; toTier?: TierId
  /** Compact batch form for added/edited/ranking-change updates. */
  placeIds?: string[]
  /** Batch form for rank changes whose transitions may differ. */
  changes?: Array<Required<UpdateItem>>
}
export interface Site {
  title: string; description: string; author: string; updatedAt: string | null
  rankWithinTier: boolean; recentDays: number; criteria: string
  tierDescriptions: Record<TierId, string>
  cityColors?: Record<string, string>
}
