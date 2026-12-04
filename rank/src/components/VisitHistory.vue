<script setup lang="ts">
const openFromLink = location.hash === '#visit-history'
</script>

<template>
  <details id="visit-history" :open="openFromLink">
    <summary>访问次数怎么计算？</summary>
    <p>同域名累计与首页累计都从此前记录的读数接着往上加。每次完整打开或刷新榜单首页记一次，筛选和切换商圈详情沿用同一次打开。</p>
    <p>近 7 天按最近一次记录的连续七天统计全站访客，之后由定时任务自动续上。总访客是历史上到过的朋友数，同一个人跨设备可能被记作两位。</p>
  </details>
</template>

<style scoped>
#visit-history { scroll-margin-top: 90px; }
</style>
