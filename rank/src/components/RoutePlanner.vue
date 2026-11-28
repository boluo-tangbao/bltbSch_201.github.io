<script setup lang="ts">
import { onMounted, ref } from 'vue'
import TripPlanner from './TripPlanner.vue'
import placeData from '../data/places.json'
import type { PlacesByCity } from '../types'
import { flattenPlaces, filterPlaces } from '../utils/model'

const places = filterPlaces(flattenPlaces(placeData as PlacesByCity))
const planner = ref<InstanceType<typeof TripPlanner>>()
onMounted(() => planner.value?.openPlanner())
</script>

<template><TripPlanner ref="planner" :places="places" /></template>
