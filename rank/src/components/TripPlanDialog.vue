<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Place, Site } from '../types'
import siteData from '../data/site.json'
import { resolveTripStops, tripEntryKey, tripPlanHtml, tripPlanText } from '../utils/tripPlan'
import { useTripPlan } from '../utils/useTripPlan'
import { useShopToday } from '../utils/shopToday'
import { useDirectoryDigest } from '../utils/useDirectoryDigest'
import CopyButton from './CopyButton.vue'
import ExportPanel from './DeferredExport.vue'
import DeferredFeature from './DeferredFeature.vue'
import { reviewTripEntries } from '../utils/tripArchive'

const props = defineProps<{ places: Place[] }>()
const emit = defineEmits<{ archive: [] }>()
const plan = useTripPlan(), today = useShopToday(), dialog = ref<HTMLDialogElement>(), directories = useDirectoryDigest()
const site = siteData as Site
const guideUrl = new URL(`${import.meta.env.BASE_URL}guide/`, location.origin).href
const stops = computed(() => resolveTripStops(plan.entries.value, props.places, directories.value, today.value))
const text = computed(() => tripPlanText(stops.value, guideUrl))
const unavailable = computed(() => reviewTripEntries(plan.entries.value, props.places, directories.value, today.value))
const shareOpen = ref(false)
const loadShare = () => import('./PublicRouteShare.vue')
function openShare() { dialog.value?.close(); shareOpen.value = true }
const selectedPlaces = computed(() => props.places.filter(place => stops.value.some(stop => stop.placeId === place.id)))
const updatedAt = computed(() => [site.updatedAt, ...selectedPlaces.value.map(place => place.updatedAt)].filter(Boolean).sort().at(-1) || null)
const rankingOpen = ref(false), documentUrl = ref('')
const plannerOpen = ref(false)
const loadJourney = () => import('./TripJourney.vue')
// Keep every generated URL alive until the dialog closes: shop data can land late and refresh
// the plan, and revoking an older link would break a file the reader already opened.
const generated: string[] = []
function release() { documentUrl.value = '' }
function exportPlan() { documentUrl.value = URL.createObjectURL(new Blob([tripPlanHtml(stops.value, guideUrl, today.value)], { type: 'text/html;charset=utf-8' })); generated.push(documentUrl.value) }
function clear() { plan.clear(); try { sessionStorage.removeItem('tangbao-trip-routing-session-v1') } catch {}; close() }
function close() { dialog.value?.close() }
function open() { plannerOpen.value = true; if (!dialog.value?.open) dialog.value?.showModal() }
function openArchive() { dialog.value?.close(); emit('archive') }
watch(stops, () => {
  if (documentUrl.value) exportPlan()
  if (!plan.entries.value.length) { rankingOpen.value = false; close() }
})
onMounted(open)
onBeforeUnmount(() => {
  dialog.value?.close(); release()
  for (const url of generated) URL.revokeObjectURL(url)
  generated.length = 0
})
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="trip-plan-dialog" aria-labelledby="trip-plan-title" @close="plannerOpen = false">
    <header class="trip-plan-heading"><div><p class="section-label">THIS TRIP</p><h2 id="trip-plan-title">想逛清单</h2></div><button type="button" class="trip-plan-close" aria-label="关闭想逛清单" @click="close">×</button></header>
    <p class="trip-plan-note">想逛清单默认临时使用，关闭标签页后清空；需下次继续，可主动加密保存到本机。自填地址和备注仅本页暂存，刷新或切换页面前请加密保存。</p>
    <button type="button" class="button" @click="openArchive">保存／恢复行程</button>
    <section v-if="unavailable.length" class="trip-plan-unavailable" aria-label="原计划中需调整的条目"><h3>原计划中需调整</h3><p class="trip-plan-note">这些条目保留在原计划中，暂不参加路线与当前清单导出。</p><ul><li v-for="item in unavailable" :key="tripEntryKey(item.entry)">{{ item.name }} · {{ item.reason }} <button type="button" class="text-button" :aria-label="`移除失效条目：${item.name}`" @click="plan.remove(item.entry)">移除</button></li></ul></section>
    <DeferredFeature v-if="stops.length&&plannerOpen" inline :loader="loadJourney" title="行程规划" :places="places" :guide-url="guideUrl" @details="dialog?.close()" />
    <footer class="trip-plan-actions">
      <button type="button" class="button dark" :disabled="!stops.length" @click="exportPlan">生成清单文件</button>
      <a v-if="documentUrl" class="button trip-plan-download" :href="documentUrl" :download="`想逛清单-${today}.html`">下载清单（HTML）↓</a>
      <CopyButton :text="text" label="复制想逛清单" />
      <button type="button" class="button" aria-haspopup="dialog" @click="openShare">分享公开路线</button>
      <button type="button" class="button" :disabled="!selectedPlaces.length" @click="rankingOpen = true">导出所选地点榜单</button>
      <button type="button" class="text-button" @click="clear">清空想逛清单</button>
    </footer>
    <p class="trip-plan-note">清单文件保留当前顺序、地址、楼层与档期，可离线阅读；地点榜单沿用原排名。详情和导航需联网。</p>
  </dialog>
  <DeferredFeature v-if="shareOpen" :loader="loadShare" title="公开路线分享" :entries="plan.entries.value" :places="places" :directories="directories" @close="shareOpen = false; open()" />
  <ExportPanel v-if="rankingOpen" :site="site" :places="selectedPlaces" :all-places="places" current-label="想逛清单" scope="想逛清单" :updated-at="updatedAt" @close="rankingOpen = false" />
</template>

<style scoped>
.trip-plan-unavailable { margin-top: 16px; padding: 12px; border: 1px solid var(--ui-border); font-size: 13px; overflow-wrap: anywhere; }
.trip-plan-dialog { width: min(900px, calc(100% - 24px)); max-height: calc(100dvh - 36px); margin: auto; padding: 24px; border: 2px solid #292932; background: #fffaf1; color: #292932; overflow-y: auto; }
.trip-plan-dialog::backdrop { background: #29293288; }
.trip-plan-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.trip-plan-heading h2 { margin: 0; font-size: 26px; }
.trip-plan-close { flex: none; width: 44px; height: 44px; border: 1px solid #d8bdc5; background: var(--ui-surface, #fffdfa); color: #84394e; font-size: 26px; }
.trip-plan-note { margin: 10px 0; color: var(--ui-muted, #79626b); font-size: 12px; line-height: 1.8; }
.trip-plan-stops { list-style: none; margin: 20px 0; padding: 0; }
.trip-plan-stop { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 10px; padding: 16px 0; border-top: 1px solid var(--ui-border, #e5c5cc); }
.trip-plan-number { color: var(--ui-accent, #a83750); font-weight: 800; }
.trip-plan-stop-copy { min-width: 0; overflow-wrap: anywhere; font-size: 13px; line-height: 1.8; }
.trip-plan-stop h3 { margin: 0 0 5px; font-size: 16px; }
.trip-plan-stop p { margin: 4px 0; }
.trip-plan-period { color: #84394e; }
.trip-plan-links,.trip-plan-order,.trip-plan-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.trip-plan-links a { display: inline-flex; align-items: center; min-height: 44px; margin-right: 10px; color: #84394e; text-decoration: underline; text-underline-offset: 3px; }
.trip-plan-order button { min-height: 44px; padding: 6px 10px; border: 1px solid #d8bdc5; border-radius: 4px; background: var(--ui-surface, #fffdfa); color: #84394e; font: inherit; font-size: 12px; }
.trip-plan-dialog button:disabled { opacity: .45; cursor: default; }
.trip-plan-actions { border-top: 1px solid var(--ui-border, #e5c5cc); padding-top: 16px; }
.trip-plan-actions > .button { min-height: 44px; font-size: 12px; }
.trip-plan-download { overflow-wrap: anywhere; }
@media (max-width: 580px) {
  .trip-plan-dialog { padding: 16px; }
}
</style>
