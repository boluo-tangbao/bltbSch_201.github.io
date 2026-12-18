export function shopSourcePath(url: string) {
  try {
    const source = new URL(url)
    const prefix = '/bltbSch_201.github.io/rank/'
    if (source.origin !== 'https://boluo-tangbao.github.io' || !source.pathname.startsWith(prefix)) return undefined
    return decodeURIComponent(source.pathname.slice(prefix.length))
  } catch { return undefined }
}

export function shopSourceUrl(url: string, originalLinks: Record<string, string>) {
  const path = shopSourcePath(url)
  return path === undefined ? url : originalLinks[path] ?? url
}
