<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Place } from '../types'
import { useDirectoryDigest } from '../utils/useDirectoryDigest'
import { popupFilter, popupResults, placeDetailHash } from '../utils/search'

const props = defineProps<{ places: Place[]; route: string; today: string }>()
const digest = useDirectoryDigest()
const tabs = [
  { key: 'all', label: '全部', command: '快闪' },
  { key: 'ongoing', label: '正在举办', command: '在办快闪' },
  { key: 'upcoming', label: '即将举办', command: '即将举办快闪' },
  { key: 'review', label: '待核快闪', command: '待核快闪' },
]
const active = ref('all'), city = ref(''), keyword = ref('')
watch(() => props.route, route => {
  const params = new URLSearchParams(route.split('?')[1])
  const q = params.get('q') ?? ''
  const command = popupFilter(q) ?? ''
  keyword.value = q.replace(command, '').trim()
  active.value = /^待/.test(command) ? 'review' : /^(将要|即将|预告)/.test(command) ? 'upcoming'
    : !command || command.startsWith('快闪') ? 'all' : 'ongoing'
  city.value = params.get('city') ?? ''
}, { immediate: true })
const cities = computed(() => [...new Set(props.places.map(p => p.city))])
const url = computed(() => {
  const p = new URLSearchParams()
  const command = tabs.find(t => t.key === active.value)!.command
  if (active.value !== 'all' || keyword.value) p.set('q', (command + ' ' + keyword.value).trim())
  if (city.value) p.set('city', city.value)
  return '#/popups' + (p.size ? '?' + p : '')
})
watch(url, value => {
  if (location.hash.startsWith('#/popups')) history.replaceState(history.state, '', value)
})
const rows = computed(() => popupResults(props.places.filter(p => !city.value || p.city === city.value),
  digest.value, '快闪 ' + keyword.value, props.today) ?? [])
const groups = computed(() => tabs.slice(1).map(tab => ({
  ...tab, items: rows.value.filter(r => tab.key === 'review' && active.value === 'review' ? r.uncertain : r.group === tab.key),
})).filter(g => g.items.length && (active.value === 'all' || active.value === g.key)))
function count(key: string) {
  return rows.value.filter(r => key === 'all' || (key === 'review' ? r.uncertain : r.group === key)).length
}
</script>

<template>
  <section class="popup-guide" aria-labelledby="popup-title">
    <a class="back-link" href="#/">← 返回逛店榜单</a>
    <header>
      <h1 id="popup-title">快闪指南</h1>
      <span>{{ today }} · 北京时间</span>
    </header>
    <div class="controls">
      <select v-model="city" aria-label="快闪城市"><option value="">全部城市</option><option v-for="c in cities" :key="c">{{ c }}</option></select>
      <input v-model="keyword" type="search" placeholder="搜索作品、活动或商圈" aria-label="搜索快闪" />
    </div>
    <div class="tabs" role="group" aria-label="快闪活动筛选">
      <button v-for="tab in tabs" :key="tab.key" type="button" :aria-pressed="active === tab.key" @click="active = tab.key">{{ tab.label }} <b>{{ count(tab.key) }}</b></button>
    </div>
    <p class="hint">已开场、未公布结束日的活动暂按在办展示，同时列入待核。出发前请核对最新公告。</p>
    <p v-if="!Object.keys(digest).length" role="status">正在读取活动…</p>
    <p v-else-if="!groups.length" class="empty" role="status">{{ active === 'upcoming' ? '暂无即将举办的快闪。' : active === 'review' ? '暂无待核快闪。' : '暂无匹配的快闪活动。' }}</p>
    <section v-for="group in groups" :key="group.key" class="popup-list">
      <h2>{{ group.label }} <small>{{ group.items.length }} 项</small></h2>
      <article v-for="row in group.items" :key="row.id + row.name">
        <a class="popup-detail" :href="placeDetailHash(row.id, row.period.venuePending ? '' : row.name) + (row.period.venuePending ? '?' : '&amp;') + 'from=' + encodeURIComponent(url)">
          <span class="dates">{{ row.period.startsOn || '开始日待核' }} 至 {{ row.period.endsOn || '结束日待核' }}</span>
          <strong>{{ row.name }} ↗</strong>
          <span>{{ row.location }}</span>
        </a>
        <div v-if="row.uncertain" class="review">
          <span>{{ row.period.venuePending ? '地点待核' : !row.period.startsOn ? '开场日待核' : row.group === 'upcoming' ? '结束日待核' : '暂按在办 · 结束日待核' }}</span>
          <a v-if="row.reviewUrl" :href="row.reviewUrl" target="_blank" rel="noopener noreferrer">{{ row.reviewUrl.includes('/user/profile/') ? '核对主页' : '核对原帖' }} ↗</a>
        </div>
      </article>
    </section>
  </section>
</template>

<style scoped>
.popup-guide { max-width: 960px; margin: 1rem auto 4rem; color: var(--ui-ink); }
header,.controls,.tabs,.review { display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; }
header { justify-content:space-between; margin: 2rem 0 1.2rem; }
h1 { font-size:clamp(2rem,5vw,3rem); margin:0; letter-spacing:-.04em; }
header span,small,.hint { font-size:.86rem; color:var(--ui-muted); font-weight:400; }
input,select,button { border:1px solid var(--ui-border); border-radius:12px; font:inherit; background:var(--ui-surface); color:inherit; padding:.7rem; }
input { flex:1; min-width: 9rem; }
.tabs { margin: 1rem 0; }
button { border-radius: 30px; cursor:pointer; font-size:.9rem; }
button[aria-pressed=true] { background:var(--ui-accent); color:var(--ui-paper); border-color:var(--ui-accent); }
.hint { line-height:1.65; }
h2 { font-size:1.2rem; margin:2rem 0 .8rem; }
article { margin-bottom:.65rem; border:1px solid var(--ui-border); border-radius:16px; overflow:hidden; background:var(--ui-surface); }
.popup-detail { display:grid; gap:.45rem; padding:1.1rem; color:inherit; text-decoration:none; }
.popup-detail:hover strong { text-decoration:underline; }
.popup-detail strong { font-size:1.08rem; }
.popup-detail span { font-size:.9rem; }
.dates { color:var(--ui-accent); font-weight:600; font-variant-numeric:tabular-nums; }
.review { padding:.7rem 1.1rem; background:var(--ui-pending-bg); color:var(--ui-pending); font-size:.86rem; justify-content:space-between; }
.review a { color:inherit; }
.empty { padding:3rem 0; text-align:center; }
</style>
