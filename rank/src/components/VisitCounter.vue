<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { beijingVisitTime, loadLegacyVisitCount, loadVisitSummary, type VisitSummary } from '../utils/visitSummary'
const historyUrl = import.meta.env.BASE_URL + 'qa/#visit-history'
const state = ref<'loading' | 'legacy' | 'ready' | 'failed' | 'local'>('loading')
const summary = ref<Extract<VisitSummary, { status: 'active' }>>()
const recentVisitors = ref<VisitSummary['recentVisitors']>()
const legacyCount = ref('')
onMounted(async () => {
  if (location.origin !== 'https://boluo-tangbao.github.io') { state.value = 'local'; return }
  try {
    const result = await loadVisitSummary()
    recentVisitors.value = result.recentVisitors
    if (result.status === 'active') {
      summary.value = result
      state.value = 'ready'
    } else {
      legacyCount.value = await loadLegacyVisitCount()
      state.value = 'legacy'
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
    <small v-else-if="state === 'legacy'"><a href="https://busuanzi.ibruce.info/" target="_blank" rel="noopener noreferrer">不蒜子统计</a></small>
  </div>
</template>
