<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import archive from 'virtual:visit-history'
import {
  beijingVisitTime, isProductionHost, loadLegacyVisitCounts, loadVisitSummary, type VisitSummary,
} from '../utils/visitSummary'
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const summary = ref<VisitSummary>()
const live = ref<{ visitors?: number; readAt?: string }>()
const count = (value: number) => value.toLocaleString('zh-CN')
// A live reading may only raise an archived total, so a reset counter can never make the numbers go backwards.
const summaryViews = computed(() => {
  const published = summary.value?.domainTotal
  return Number.isSafeInteger(published) && published! > archive.domainViews ? published : undefined
})
// The sealed home total only replaces the archived one once it is higher.
const summaryRankHome = computed(() => {
  const published = summary.value?.status === 'active' ? summary.value.total : undefined
  return Number.isSafeInteger(published) && published! > archive.rankHomeViews ? published : undefined
})
const liveVisitors = computed(() => (live.value?.visitors ?? 0) >= archive.totalVisitors ? live.value?.visitors : undefined)
const liveLabels = computed(() => [summaryViews.value && '全站累计', liveVisitors.value && '总访客'].filter(Boolean).join('与'))
const cards = computed(() => [
  {
    label: '全站累计',
    value: count(summaryViews.value ?? archive.domainViews),
    unit: '次浏览', note: '整站串门次数', hero: true,
  },
  {
    label: '首页累计',
    value: count(summaryRankHome.value ?? archive.rankHomeViews),
    unit: '次浏览', note: '榜单被查看',
  },
  {
    label: '总访客',
    value: count(liveVisitors.value ?? archive.totalVisitors),
    unit: '位', note: '来过的朋友',
  },
  {
    label: '近7天访客',
    value: count(summary.value?.recentVisitors?.count ?? 0),
    unit: '位', note: '刚认识或又见面', pending: !summary.value?.recentVisitors,
  },
])
const through = computed(() => summary.value?.recentVisitors?.endAt ?? archive.archivedThrough)
onMounted(async () => {
  dialog.value?.showModal()
  // The archived totals are already on screen; both live reads only refine them.
  const recent = loadVisitSummary().then(result => { summary.value = result }, () => undefined)
  if (isProductionHost()) {
    loadLegacyVisitCounts().then(counts => {
      live.value = {
        visitors: counts.visitors ? Number(counts.visitors) : undefined,
        readAt: new Date().toISOString(),
      }
    }, () => undefined)
  }
  await recent
})
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="visit-history-dialog" aria-labelledby="visit-history-title" @close="emit('close')">
    <header class="history-head">
      <div class="history-heading">
        <span class="history-kicker" aria-hidden="true">✦ VISIT LOG ✦</span>
        <h2 id="visit-history-title">网站访问统计</h2>
      </div>
      <button type="button" class="history-close" aria-label="关闭网站访问统计" @click="dialog?.close()">关闭</button>
    </header>
    <p class="history-lede">你来串门的次数，汤包都记在小本本上！！</p>
    <dl class="history-cards">
      <div v-for="card in cards" :key="card.label" class="history-card" :class="{ 'is-hero': card.hero }">
        <dt>{{ card.label }}</dt>
        <dd v-if="card.pending" class="history-unknown" aria-live="polite">正在数…</dd>
        <dd v-else><strong>{{ card.value }}</strong><span>{{ card.unit }}</span></dd>
        <small>{{ card.note }}</small>
      </div>
    </dl>
    <p class="history-foot">
      <time v-if="liveLabels && live?.readAt" :datetime="live.readAt">{{ liveLabels }}最近现读于 {{ beijingVisitTime(live.readAt) }}</time>
      <time v-else :datetime="through">历史读数统计截至 {{ beijingVisitTime(through) }}</time>
      <span>近 7 天取最近一次记录的连续七天，之后会自动续上。</span>
    </p>
  </dialog>
</template>

<style scoped>
/* One comic panel: ink outlines, hard offset shadows and a screentone wash. */
.visit-history-dialog {
  width: min(600px, calc(100% - 24px));
  max-height: calc(100dvh - 32px);
  margin: auto;
  padding: 22px;
  border: 2px solid var(--manga-ink);
  border-radius: 3px;
  background:
    radial-gradient(circle, #a652641f .8px, transparent 1px) 0 0 / 11px 11px,
    var(--manga-paper);
  box-shadow: 6px 6px 0 var(--manga-pink);
  color: var(--manga-ink);
  overflow-y: auto;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
}
.visit-history-dialog::backdrop { background: #29283088; }
.history-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.history-heading { min-width: 0; }
.history-kicker { display: block; font-size: 10px; font-weight: 800; letter-spacing: .18em; color: var(--manga-pink); }
.visit-history-dialog h2 { margin: 2px 0 0; font: 850 22px/1.3 var(--ui-font-playful); }
.history-close {
  flex: none;
  min-height: 34px;
  padding: 4px 12px;
  border: 2px solid var(--manga-ink);
  border-radius: 3px;
  background: var(--manga-blush);
  box-shadow: 2px 2px 0 var(--manga-ink);
  color: var(--manga-ink);
  font: 750 12px/1.4 var(--ui-font-playful);
  cursor: pointer;
}
.history-close:hover { transform: translate(-1px,-1px); box-shadow: 3px 3px 0 var(--manga-ink); }
.history-lede { margin: 10px 0 0; font-size: 13px; line-height: 1.8; color: var(--muted); }
.history-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(148px, 1fr)); gap: 14px; margin: 22px 0 0; }
.history-card {
  position: relative;
  min-width: 0;
  padding: 26px 12px 12px;
  border: 2px solid var(--manga-ink);
  border-radius: 3px;
  background: var(--manga-paper);
  box-shadow: 3px 3px 0 var(--manga-pink);
}
.history-card:nth-child(even) { box-shadow: 3px 3px 0 var(--manga-ink); }
.history-card.is-hero { grid-column: 1 / -1; background: var(--manga-blush); }
.history-card.is-hero strong { font-size: 34px; }
.history-card dt {
  position: absolute;
  top: -12px;
  left: 8px;
  padding: 3px 7px;
  border: 1.5px solid var(--manga-ink);
  border-radius: 2px;
  background: var(--manga-blush);
  box-shadow: 2px 2px 0 var(--manga-pink);
  font: 800 11px/1.3 var(--ui-font-playful);
  transform: rotate(-2deg);
}
.history-card dd { display: flex; align-items: baseline; gap: 5px; min-height: 29px; margin: 0; }
.history-card strong { font: 850 26px/1.1 var(--ui-font-playful); letter-spacing: -.5px; }
.history-card span { font-size: 11px; font-weight: 750; color: var(--muted); }
.history-card small { display: block; margin-top: 6px; font-size: 11px; line-height: 1.6; color: var(--muted); }
.history-unknown { font-size: 15px; font-weight: 750; color: var(--muted); }
.history-foot {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 20px 0 0;
  padding-top: 12px;
  border-top: 1.5px dashed var(--manga-ink);
  font-size: 11px;
  line-height: 1.8;
  color: var(--muted);
}
@media (prefers-reduced-motion: reduce) { .history-close:hover { transform: none; box-shadow: 2px 2px 0 var(--manga-ink); } }
</style>
