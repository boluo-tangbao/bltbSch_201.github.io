type AnalyticsService = {
  isEnabled(): boolean
  track(name: string, properties?: Readonly<Record<string, unknown>>): void
}

declare global {
  interface Navigator {
    readonly globalPrivacyControl?: boolean
  }
  interface Window {
    siteAnalytics?: AnalyticsService
    beforeSiteAnalyticsSend?: (type: string, payload: {
      url: string
      name?: string
      data?: Record<string, unknown>
    }) => object | false
    umami?: { track(payload: object): unknown }
  }
}

export const analytics: AnalyticsService = {
  isEnabled: () => globalThis.window?.siteAnalytics?.isEnabled() ?? false,
  track: (name, properties) => globalThis.window?.siteAnalytics?.track(name, properties),
}
