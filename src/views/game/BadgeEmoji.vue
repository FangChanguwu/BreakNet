<script setup lang="ts">
import emojiMap from './emoji/map.json'
defineProps<{ emoji: string }>()
const icons: Record<string, string> = emojiMap
</script>
<template><svg class="badge-emoji" aria-hidden="true"><use :href="'/assets/rngdle-emoji-v3.svg#' + (icons[emoji] || 'fallback')" /></svg></template>
<style scoped>.badge-emoji{display:inline-block;width:1.4em;height:1.4em;flex-shrink:0;vertical-align:middle}</style>
