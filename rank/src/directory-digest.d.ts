declare module 'virtual:directory-digest' {
  const directories: Record<string, import('./types').ShopDirectoryDigest>
  export default directories
}
