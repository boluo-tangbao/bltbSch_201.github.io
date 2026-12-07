<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { Place } from '../types'
import { resolveTripStops } from '../utils/tripPlan'
import { useDirectoryDigest } from '../utils/useDirectoryDigest'
import { useTripPlan } from '../utils/useTripPlan'
import { useShopToday } from '../utils/shopToday'
import DeferredFeature from './DeferredFeature.vue'
import { routingKey, type SavedTrip } from '../utils/tripArchive'

// The entry bar and dock stay in the first-screen bundle; the dialog, archive,
// journey and export panels load only after the reader asks for them.
const props = defineProps<{ places: Place[]; currentPlace?: Place }>()
const plan = useTripPlan(), today = useShopToday()
const stops = computed(() => resolveTripStops(plan.entries.value, props.places, useDirectoryDigest().value, today.value))
const groupCount = computed(() => new Set(stops.value.map(stop => stop.placeId)).size)
const entryOpen = ref(false)
const requested = ref(false)
const feature = ref<InstanceType<typeof DeferredFeature>>()
const archiveOpen = ref(false)
const loadDialog = () => import('./TripPlanDialog.vue')
const loadArchive = () => import('./TripPlanArchive.vue')
async function openPlanner() {
  requested.value = true
  await nextTick()
  const instance = feature.value?.instance as { open?: () => void } | undefined
  // The dialog opens itself on mount; later calls reuse the loaded instance.
  instance?.open?.()
}
function finishSelecting() { plan.setSelecting(false); if (plan.entries.value.length) void openPlanner() }
function addCurrentPlace() { if (props.currentPlace) plan.toggle({ placeId: props.currentPlace.id }) }
function restoreTrip(trip: SavedTrip) {
  try { sessionStorage.setItem(routingKey, JSON.stringify(trip.preferences)) } catch { /* The current selection still works without session storage. */ }
  plan.replace(trip.entries); plan.setSelecting(false); archiveOpen.value = false
  void openPlanner()
}
function openArchive() { archiveOpen.value = true }
defineExpose({ openPlanner })
</script>

<template>
  <div v-if="!plan.entries.value.length&&!plan.selecting.value" class="trip-plan-entry" :class="{ 'is-browsing': !currentPlace }" aria-label="想逛清单操作">
    <button v-if="!currentPlace" type="button" class="trip-entry-toggle" :aria-expanded="entryOpen" aria-controls="trip-entry-actions" @click="entryOpen = !entryOpen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 5h11v16H5V5h3M9 3h6v4H9zM9 12h6M9 16h4"/></svg><span><strong>想逛清单</strong><small>把心动的地方，串成下一次出发</small></span><span class="trip-entry-chevron" aria-hidden="true">⌄</span></button>
    <div id="trip-entry-actions" class="trip-entry-actions" :class="{ 'is-open': entryOpen || currentPlace }">
    <button type="button" class="trip-saved-launcher" aria-haspopup="dialog" @click="openArchive">本机行程</button>
    <button v-if="currentPlace" type="button" class="trip-current-add" @click="addCurrentPlace">加入清单</button>
    <button type="button" class="trip-plan-launcher" :class="{ 'has-current-place': currentPlace }" @click="plan.setSelecting(true)"><span aria-hidden="true">＋</span> 开始选店</button>
    </div>
  </div>
  <aside v-if="plan.entries.value.length||plan.selecting.value" class="trip-plan-dock" aria-label="想逛清单">
    <div><strong>{{plan.selecting.value?'正在挑选想逛的地方':'想逛清单'}} · {{ groupCount }} 站</strong><small>{{plan.selecting.value?'点心形加入清单，也可进入介绍挑具体店铺':'选好下一站，带着清单出发'}}</small></div>
    <div class="trip-dock-actions"><template v-if="plan.selecting.value"><button type="button" class="button dark" @click="finishSelecting">{{plan.entries.value.length?'查看清单':'退出选店'}}</button></template><template v-else><button type="button" class="text-button" @click="plan.setSelecting(true)">继续选店</button><button type="button" class="button dark" aria-haspopup="dialog" @click="openPlanner">查看清单</button></template></div>
  </aside>
  <DeferredFeature v-if="requested" ref="feature" :loader="loadDialog" title="想逛清单" :places="places" @archive="openArchive" />
  <DeferredFeature v-if="archiveOpen" :loader="loadArchive" title="本机行程" :entries="plan.entries.value" :places="places" @close="archiveOpen = false" @restore="restoreTrip" />
</template>

<style scoped>
:global(body:has(.trip-plan-dock)) { padding-bottom: 100px; }
.trip-plan-dock { position: fixed; z-index: 850; bottom: max(12px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); display: flex; align-items: center; justify-content: space-between; gap: 12px; width: min(760px, calc(100% - 28px)); padding: 12px 16px; border: 2px solid #292932; background: #fffaf1; box-shadow: 4px 4px 0 #efb1bb; }
.trip-plan-dock > div { min-width: 0; }
.trip-plan-launcher { position:fixed;z-index:850;right:20px;bottom:max(20px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:8px;min-height:44px;padding:10px 18px;border:1px solid var(--ui-accent, #a83750);border-radius:28px;background:#fffaf1;color:#84394e;font:inherit;font-size:14px;box-shadow:2px 3px 0 #efb1bb;cursor:pointer; }
.trip-plan-launcher span { font-size:20px; }
.trip-saved-launcher { position: fixed; z-index: 850; left: 20px; bottom: max(20px, env(safe-area-inset-bottom)); min-height: 44px; padding: 10px 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-accent); font: inherit; font-size: 13px; }
.trip-plan-launcher:focus-visible { outline:3px solid var(--ui-accent, #a83750);outline-offset:4px; }
.trip-dock-actions { display:flex;align-items:center;gap:10px;flex:none; }
.trip-plan-dock strong { display: block; font-size: 15px; }
.trip-plan-dock small { display: block; margin-top: 3px; color: var(--ui-muted, #79626b); font-size: 12px; }
.trip-plan-dock button { flex: none; min-height: 44px; }
.trip-current-add { display: none; }
.trip-entry-actions { display: contents; }
@media (max-width: 580px) {
  :global(body:has(.trip-plan-entry:not(.is-browsing))), :global(body:has(.trip-plan-dock)) { padding-bottom: calc(100px + env(safe-area-inset-bottom)); }
  .trip-plan-entry, .trip-plan-dock { position: fixed; z-index: 850; inset: auto 0 0; width: 100%; transform: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); border: 0; border-top: 1px solid var(--ui-border); background: var(--ui-surface); box-shadow: 0 -3px 16px #2928300a; }
  .trip-plan-entry button { position: static; min-height: 44px; margin: 0; border-radius: var(--ui-radius-control); box-shadow: none; font: inherit; font-size: 13px; cursor: pointer; }
  .trip-plan-entry .trip-saved-launcher { padding: 8px; border: 0; background: none; color: var(--ui-muted); }
  .trip-plan-entry .trip-plan-launcher, .trip-plan-entry .trip-current-add { justify-content: center; min-width: 136px; padding: 10px 20px; border: 1px solid var(--ui-accent); background: var(--ui-accent); color: var(--ui-surface); }
  .trip-plan-entry .trip-current-add { display: inline-flex; }
  .trip-plan-entry .trip-plan-launcher.has-current-place { display: none; }
  .trip-plan-dock strong { font-size: 13px; }
  .trip-plan-dock small { font-size: 12px; line-height: 1.5; }
  .trip-dock-actions { gap: 4px; }
  .trip-plan-dock button { font-size: 12px; padding: 7px 10px; }
  .trip-plan-entry button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
}
.trip-plan-entry.is-browsing { z-index: 0; isolation: isolate; position: static; transform: none; display: block; width: min(540px, calc(100% - 40px)); margin: 28px auto; padding: 0; border: 2px solid var(--ui-ink); border-radius: 16px 4px 16px 4px; background: var(--ui-surface); box-shadow: 4px 4px 0 var(--ui-menu-shadow); overflow: visible; }
.trip-plan-entry.is-browsing .trip-entry-toggle { position: relative; display: flex; align-items: center; gap: 14px; width: 100%; min-height: 78px; padding: 14px 18px; border: 0; border-radius: 0; background: transparent; color: var(--ui-accent); font: inherit; text-align: left; cursor: pointer; }
.trip-entry-toggle > svg { box-sizing: content-box; flex: none; padding: 4px; border-radius: 0; }
.trip-entry-toggle strong { display: block; color: var(--ui-ink); font-family: var(--ui-font-playful); font-size: 22px; font-weight: 400; }
.trip-entry-toggle small { display: block; margin-top: 4px; color: var(--ui-muted); font-size: 12px; font-weight: 400; line-height: 1.6; }
.trip-entry-chevron { margin-left: auto; font-size: 22px; transition: transform .18s ease; }
.trip-entry-toggle[aria-expanded=true] .trip-entry-chevron { transform: rotate(180deg); }
.trip-plan-entry.is-browsing .trip-entry-actions { display: none; }
.trip-plan-entry.is-browsing .trip-entry-actions.is-open { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 18px; border-top: 1px dashed var(--ui-border); }
.trip-plan-entry.is-browsing .trip-entry-actions > button { position: static; flex: 1; justify-content: center; min-width: 0; min-height: 52px; padding: 8px 12px; border: 1px solid var(--ui-border); border-bottom: 3px solid var(--ui-menu-shadow); border-radius: 4px; background: var(--ui-paper); color: var(--ui-accent); box-shadow: none; font-family: var(--ui-font-playful); font-size: 18px; font-weight: 400; cursor: pointer; }
.trip-plan-entry.is-browsing .trip-entry-actions .trip-plan-launcher { border-bottom-color: var(--ui-accent); background: var(--ui-accent); color: var(--ui-surface); }
.trip-plan-entry.is-browsing button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: -4px; }
.trip-plan-entry.is-browsing .trip-entry-toggle:hover { background: var(--ui-accent-soft); border-radius: 14px 2px 14px 2px; }
.trip-plan-entry.is-browsing .trip-entry-toggle::before { content: ''; position: absolute; z-index: 1; top: -7px; left: 28px; width: 56px; height: 12px; border: 1px solid var(--ui-border); background: var(--ui-accent-soft); transform: rotate(-5deg); pointer-events: none; }
@media (max-width: 360px) { .trip-plan-entry.is-browsing .trip-entry-toggle { padding: 12px; gap: 10px; } .trip-entry-toggle > svg { padding: 6px; } .trip-plan-entry.is-browsing .trip-entry-actions > button { font-size: 16px; } }
</style>
