declare module 'virtual:place-tags' {
  const places: Array<Pick<import('./types').Place, 'id' | 'name' | 'city' | 'tier' | 'order' | 'published'>>
  export default places
}
