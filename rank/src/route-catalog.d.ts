declare module 'virtual:route-catalog' {
  import type { TripPlace, TripDirectory } from './utils/tripPlan'
  const catalog: { places: TripPlace[]; directories: Record<string, TripDirectory> }
  export default catalog
}
