<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'
import type { Place } from '../types'
import MenuIcon from './MenuIcon.vue'

const props = defineProps<{ places: Place[]; currentPlace?: Place; menuTile?: boolean }>()
const Compare = defineAsyncComponent(() => import('./PlaceCompare.vue'))
const compareKey = 'tangbao-place-comparison-v1'
const open = ref(false)
const count = ref(savedCount())
// Kept inline: a shared helper module would pull the lazy dialog's comparison rows
// back into the entry chunk.
function savedCount() {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(compareKey) || '[]')
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string' && props.places.some(place => place.id === id)).slice(0, 3).length : 0
  } catch { return 0 }
}
function start() {
  count.value = savedCount()
  open.value = true
}
function close() { open.value = false }
</script>

<template>
  <button type="button" class="button compare-launch" :class="{ 'compare-launch-tile': menuTile }" aria-haspopup="dialog" @click="start"><MenuIcon v-if="menuTile" name="compare" /><span class="menu-tile-copy">商圈对比<span v-if="count" class="compare-launch-count"><span v-if="!menuTile"> · </span>{{ count }}</span><small v-if="menuTile" class="menu-tile-caption" aria-hidden="true">COMPARE</small></span></button>
  <Compare v-if="open" :places="places" :current-place="currentPlace" :menu-tile="menuTile" auto-open hide-trigger @count="count = $event" @close="close" />
</template>

<style scoped>
.compare-launch { white-space: nowrap; }
</style>
