// Keep only the facts the first screen and trip summaries need: search, comparison
// status and saved-trip review. Evidence, notes and account links stay in the full
// directory, which is loaded on demand with the detail panel.
export function directoryDigest(directories) {
  return Object.fromEntries(Object.entries(directories).map(([id, directory]) => [id, {
    checkedAt: directory.checkedAt,
    shops: directory.shops.map(({ name, aliases, floor, status, operatingConfirmation, evidenceLabel, limited, closesOn, sources, accounts, inactive }) => {
      const shop = { name, status }
      if (aliases?.length) shop.aliases = aliases
      if (floor) shop.floor = floor
      if (operatingConfirmation) shop.operatingConfirmation = operatingConfirmation
      if (evidenceLabel) shop.evidenceLabel = evidenceLabel
      if (closesOn) shop.closesOn = closesOn
      if (limited) shop.limited = limited
      if (limited && status !== 'closed' && (!limited.startsOn || !limited.endsOn || limited.venuePending)) {
        const url = sources?.find(source => source.url?.startsWith('https://'))?.url
        if (url) shop.reviewUrl = url
      }
      if (accounts?.length) shop.accountCount = accounts.length
      if (inactive) shop.inactive = { reason: inactive.reason }
      return shop
    }),
  }]))
}
