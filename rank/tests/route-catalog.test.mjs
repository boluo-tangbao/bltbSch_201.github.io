import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { routeCatalog } from '../scripts/route-catalog.mjs'
import { flattenPlaces } from '../src/utils/model.ts'
import { resolveTripStops } from '../src/utils/tripPlan.ts'
import { publicRouteEntries } from '../src/utils/publicSharing.ts'

const read = name => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url)))
const groups = read('places'), directories = read('shop-directories')
const places = flattenPlaces(groups), compact = routeCatalog(groups, directories)
const entries = places.flatMap(place => [{ placeId: place.id }, ...(directories[place.id]?.shops || []).map(shop => ({ placeId: place.id, shopName: shop.name }))])

test('compact route catalog preserves all public stops, status labels and navigation across date boundaries', () => {
  const dates = new Set(['2026-01-01', '2026-11-27', '2027-12-31'])
  for (const directory of Object.values(directories)) for (const shop of directory.shops) {
    for (const date of [shop.limited?.startsOn, shop.limited?.endsOn]) if (date) dates.add(date)
  }
  for (const date of dates) {
    assert.deepEqual(resolveTripStops(entries, compact.places, compact.directories, date), resolveTripStops(entries, places, directories, date), date)
    assert.deepEqual(publicRouteEntries(entries, compact.places, compact.directories, date), publicRouteEntries(entries, places, directories, date), date)
  }
  assert.ok(Buffer.byteLength(JSON.stringify(compact)) < Buffer.byteLength(JSON.stringify({ places, directories })) / 3)
})
