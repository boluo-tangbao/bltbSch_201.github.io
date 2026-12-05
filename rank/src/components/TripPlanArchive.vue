<script setup lang="ts">
import directoryData from 'virtual:directory-digest'
import TripArchive from './TripArchive.vue'
import type { Place } from '../types'
import type { TripEntry } from '../utils/tripPlan'
import type { SavedTrip } from '../utils/tripArchive'
// The shell loads this wrapper on demand so the digest stays on the first screen.
defineProps<{ entries: readonly TripEntry[]; places: Place[] }>()
defineEmits<{ close: []; restore: [trip: SavedTrip] }>()
</script>
<template>
  <TripArchive :entries="entries" :places="places" :directories="directoryData" @close="$emit('close')" @restore="$emit('restore', $event)" />
</template>
