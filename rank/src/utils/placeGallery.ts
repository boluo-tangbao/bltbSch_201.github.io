import placeData from '../data/places.json'
import type { Place, PlacesByCity } from '../types'

// The board entry ships places without galleries. Detail and export hydrate from the
// full records in their own deferred chunks.
const galleries = new Map(Object.values(placeData as PlacesByCity).flat().map(place => [place.id, place.gallery]))

export function galleryOf(id: string): Place['gallery'] {
  return galleries.get(id) ?? []
}
