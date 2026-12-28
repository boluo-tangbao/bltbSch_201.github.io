// Only fields read by route validation, status labels and navigation.
// Dates remain dynamic: do not filter ended themes at build time.
export function routeCatalog(groups, directories) {
  const places = Object.entries(groups).flatMap(([city, entries]) => entries
    .filter(place => place.published)
    .map(({ id, name, published, location }) => ({ id, name, city, published, location })))
  const catalog = Object.fromEntries(places.flatMap(place => {
    const directory = directories[place.id]
    return directory ? [[place.id, {
      checkedAt: directory.checkedAt,
      shops: directory.shops.map(({ name, floor, status, limited, closesOn, operatingConfirmation, accounts, inactive, evidenceLabel }) => ({
        name, floor, status, limited, closesOn, operatingConfirmation,
        // Status checks only need account presence, never account URLs or names.
        accounts: accounts?.length ? [true] : undefined,
        inactive: inactive ? { reason: inactive.reason } : undefined, evidenceLabel,
      })),
    }]] : []
  }))
  return { places, directories: catalog }
}
