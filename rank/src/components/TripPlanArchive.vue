<script setup lang="ts">
import TripArchive from './TripArchive.vue'
import type { Place } from '../types'
import type { TripEntry } from '../utils/tripPlan'
import type { SavedTrip } from '../utils/tripArchive'
import { useDirectoryDigest } from '../utils/useDirectoryDigest'
// The shell loads this wrapper on demand so the archive stays off the first screen.
defineProps<{ entries: readonly TripEntry[]; places: Place[] }>()
defineEmits<{ close: []; restore: [trip: SavedTrip] }>()
const directories = useDirectoryDigest()
</script>
<template>
  <TripArchive :entries="entries" :places="places" :directories="directories" @close="$emit('close')" @restore="$emit('restore', $event)" />
</template>
