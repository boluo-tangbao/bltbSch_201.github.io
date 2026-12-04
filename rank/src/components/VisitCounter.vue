<script setup lang="ts">
import { onMounted, ref } from 'vue'
import DeferredFeature from './DeferredFeature.vue'
import { beijingVisitTime, isProductionHost, loadLegacyVisitCounts, loadVisitSummary, type VisitSummary } from '../utils/visitSummary'
const historyUrl = import.meta.env.BASE_URL + 'qa/#visit-history'
const loadHistory = () => import('./VisitHistoryDialog.vue')
const showHistory = ref(false)
const state = ref<'loading' | 'legacy' | 'ready' | 'failed' | 'local'>('loading')
const summary = ref<Extract<VisitSummary, { status: 'active' }>>()
const recentVisitors = ref<VisitSummary['recentVisitors']>()
const legacyCount = ref('')
onMounted(async () => {
  if (!isProductionHost()) { state.value = 'local'; return }
  try {
    const result = await loadVisitSummary()
    recentVisitors.value = result.recentVisitors
    if (result.status === 'active') {
      summary.value = result
      state.value = 'ready'
    } else {
      const legacy = await loadLegacyVisitCounts()
      legacyCount.value = legacy.views ?? ''
      state.value = legacyCount.value ? 'legacy' : 'failed'
    }
  } catch {
    state.value = 'failed'
  }
})
</script>
<template>
  <div class="visit-counter" role="status" aria-live="polite">
    <span v-if="summary">榜单首页累计打开 <strong>{{ summary.total.toLocaleString('zh-CN') }}</strong> 次</span>
    <small v-if="summary">累计更新于 <time :datetime="summary.updatedAt">{{ beijingVisitTime(summary.updatedAt) }}</time></small>
    <span v-if="state === 'legacy'">同域名累计访问 <strong>{{ legacyCount }}</strong> 次</span>
    <span v-if="state === 'loading'">访问次数加载中…</span>
    <span v-else-if="state === 'failed'">访问统计暂不可用</span>
    <span v-else-if="state === 'local'">本地预览不计入访问</span>
    <span v-if="recentVisitors">近 7 天站点访客 <strong>{{ recentVisitors.count.toLocaleString('zh-CN') }}</strong> 人</span>
    <small v-if="recentVisitors">访客统计截至 <time :datetime="recentVisitors.endAt">{{ beijingVisitTime(recentVisitors.endAt) }}</time></small>
    <small v-if="summary">打开或刷新榜单首页计一次 · <a :href="historyUrl">统计说明</a></small>
    <small v-else-if="state === 'legacy'"><a :href="historyUrl">统计说明</a></small>
    <button type="button" class="history-trigger" aria-haspopup="dialog" @click="showHistory = true">历史访问统计</button>
  </div>
  <DeferredFeature v-if="showHistory" :loader="loadHistory" title="历史访问统计" @close="showHistory = false" />
</template>

<style scoped>
.history-trigger {
  align-self: center;
  min-height: 44px;
  padding: 5px 13px;
  border: 1px solid currentColor;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  font: 600 .875rem/1.4 var(--ui-font-playful);
  cursor: pointer;
}
.history-trigger:is(:hover,:focus-visible) { background: #ffffff24; }
.history-trigger:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
</style>
