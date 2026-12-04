<script setup lang="ts">
import { onMounted, ref } from 'vue'
import archive from 'virtual:visit-history'
import DeferredFeature from './DeferredFeature.vue'
import { beijingVisitTime, isProductionHost, loadLegacyVisitCounts, loadVisitSummary } from '../utils/visitSummary'
const loadHistory = () => import('./VisitHistoryDialog.vue')
const showHistory = ref(false)
const totalViews = ref(archive.domainViews)
const visitorThrough = ref<string>()
const footerTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
onMounted(async () => {
  try {
    const result = await loadVisitSummary()
    visitorThrough.value = result.recentVisitors?.endAt
    if (!isProductionHost() || result.status !== 'pending') return
    const { views } = await loadLegacyVisitCounts()
    const liveViews = Number(views)
    if (Number.isSafeInteger(liveViews) && liveViews > totalViews.value) totalViews.value = liveViews
  } catch { /* Keep the archived total if a live reading is unavailable. */ }
})
</script>
<template>
  <div class="visit-counter">
    <div class="visit-readout">
      <span role="status">总浏览 <strong>{{ totalViews.toLocaleString('zh-CN') }}</strong> 次</span>
      <small v-if="visitorThrough">访客统计截至 <time :datetime="visitorThrough" :title="beijingVisitTime(visitorThrough)">{{ footerTime.format(new Date(visitorThrough)) }}</time></small>
    </div>
    <button type="button" class="history-trigger" aria-haspopup="dialog" @click="showHistory = true">历史访问统计</button>
  </div>
  <DeferredFeature v-if="showHistory" :loader="loadHistory" title="历史访问统计" @close="showHistory = false" />
</template>

<style scoped>
.visit-counter {
  flex-direction: row;
  align-items: center;
  gap: 50px;
  white-space: nowrap;
}
.visit-readout { display: grid; line-height: 1.25; }
.visit-readout small { font-size: .6875rem; }
.history-trigger {
  position: relative;
  min-height: 30px;
  padding: 4px 8px;
  border: 1px solid currentColor;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  font: 600 .875rem/1.4 var(--ui-font-playful);
  cursor: pointer;
}
/* Keep the compact footer button while the pointer target stays at 44px. */
.history-trigger::after { content: ''; position: absolute; inset: -7px 0; }
.history-trigger:is(:hover,:focus-visible) { background: #ffffff24; }
.history-trigger:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
</style>
