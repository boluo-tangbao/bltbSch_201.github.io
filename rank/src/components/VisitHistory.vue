<script setup lang="ts">
const openFromLink = location.hash === '#visit-history'
</script>

<template>
  <details id="visit-history" :open="openFromLink">
    <summary>访问次数怎么计算？</summary>
    <p>交接后，榜单首页累计从封存的不蒜子首页读数接续。每次完整打开或刷新榜单首页记一次，筛选和切换商圈详情沿用同一次打开。</p>
    <p>近 7 天站点访客由 Umami 按全站页面浏览统计。查询区间从所示截止时间向前推 7 天。</p>
  </details>
</template>

<style scoped>
#visit-history { scroll-margin-top: 90px; }
</style>
