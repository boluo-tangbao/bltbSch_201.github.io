import { umamiCollectorUrl } from '../../assets/js/analytics.js'

const { hostname } = new URL(umamiCollectorUrl)

// Applies to each Chromium context, including contexts instantiated by a test.
export const analyticsLaunchOptions = {
  args: [`--host-resolver-rules=MAP ${hostname} ~NOTFOUND`, `--proxy-bypass-list=${hostname}`],
}
