import type { PlacesByCity, ShopDirectory } from '../src/types/index'
import type { TripPlace, TripDirectory } from '../src/utils/tripPlan'
export function routeCatalog(groups: PlacesByCity, directories: Record<string, ShopDirectory>): {
  places: TripPlace[]; directories: Record<string, TripDirectory>
}
