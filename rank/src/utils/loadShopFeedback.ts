import placeData from '../data/places.json'
import directoryData from '../data/shop-directories.json'
import type { PlacesByCity, ShopDirectory } from '../types'
import { flattenPlaces } from './model'
import { resolveShopFeedback } from './shopFeedback'

// Loaded only for links carrying both the place and shop parameters.
export function loadShopFeedback(search: string) {
  return resolveShopFeedback(search, flattenPlaces(placeData as PlacesByCity), directoryData as Record<string, ShopDirectory>)
}
