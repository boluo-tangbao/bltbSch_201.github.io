import { fileURLToPath } from 'node:url'
import desktopConfig from 'lighthouse/core/config/desktop-config.js'

export default {
  extends: 'lighthouse:default',
  settings: process.env.LHCI_DEVICE === 'desktop' ? desktopConfig.settings : {},
  audits: [fileURLToPath(new URL('./lcp-resource.mjs', import.meta.url))],
  categories: { performance: { auditRefs: [{ id: 'site-lcp-resource', weight: 0, group: 'diagnostics' }] } },
}
