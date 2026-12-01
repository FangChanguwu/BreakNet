<script setup lang="ts">
import BadgeEmoji from './BadgeEmoji.vue'
type Badge = { id: string; name: string; description: string; emoji: string; score: number; tier: string; scoring?: boolean; indices?: number[] }
defineProps<{ hits: Badge[]; number: number; newBadges?: string[]; selectedId?: string; animate?: boolean }>()
defineEmits<{ select: [hit: Badge] }>()
const tiers: Record<string,string> = { trash:'失意',common:'普通',uncommon:'优良',rare:'稀有',epic:'史诗',anomaly:'异常',mythic:'神话' }
const format = (n: number) => n.toLocaleString('zh-CN')
</script>
<template>
  <div class="hit-list" :class="{ 'animate-result': animate }">
    <article v-for="(hit, i) in hits" :key="hit.id" class="hit-card" :class="['tier-' + hit.tier, { 'is-non-scoring': !hit.scoring, 'is-selected': selectedId === hit.id }]" :style="{ '--stagger': Math.min(i * 45, 360) + 'ms' }" tabindex="0" @mouseenter="$emit('select', hit)" @focus="$emit('select', hit)" @click="$emit('select', hit)" @keydown.enter="$emit('select', hit)" @keydown.space.prevent="$emit('select', hit)">
      <div class="hit-top"><div class="hit-identity"><span class="hit-emoji"><BadgeEmoji :emoji="hit.emoji" /></span><strong class="hit-name">{{ hit.name }}</strong><span class="mini-tier" :class="'tier-' + hit.tier">{{ tiers[hit.tier] || '未知' }}</span><span v-if="newBadges?.includes(hit.id)" class="new-tag">新</span></div><span class="hit-ep" :class="{ muted: !hit.scoring }">{{ hit.scoring ? '+' + format(hit.score) + ' EP' : '同系列不计分' }}</span></div>
      <p class="hit-desc">{{ hit.description }}</p>
      <div class="hit-digits" :aria-label="hit.name + '命中位置'"><span v-for="(d, idx) in String(number).split('')" :key="idx" class="mini-digit" :class="hit.indices?.includes(idx) ? ['is-hit', 'tier-' + hit.tier] : ''">{{ d }}</span></div>
    </article>
    <p v-if="!hits.length" class="empty-msg">无命中徽章</p>
  </div>
</template>

<style scoped>
.hit-list{max-width:none;width:100%;margin:16px auto 0;display:grid;grid-template-columns:1fr;gap:12px}.hit-card{padding:14px 16px;border:1px solid var(--tier-border);border-radius:11px;background:var(--surface-color);box-shadow:0 0 18px var(--tier-glow);transition:border-color .2s,box-shadow .2s}.hit-card.is-selected{border-color:var(--tier-ink)}.hit-top,.hit-identity{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.hit-top{justify-content:space-between;gap:8px}.hit-identity{flex:1}.hit-emoji{display:flex;width:28px;height:28px;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}.hit-name{font-size:13px}.new-tag{font-size:10px;color:var(--amber-ink);background:var(--amber-bg);border-radius:4px;padding:2px 5px}.hit-ep{font:700 11px var(--font-mono);color:var(--amber-ink);background:var(--amber-bg);border-radius:20px;padding:5px 9px;white-space:nowrap}.hit-ep.muted{background:var(--surface-soft);color:var(--text-muted)}.hit-desc{font-size:12px;color:var(--text-muted);line-height:1.65;margin:8px 0 10px}.hit-digits{display:flex;gap:5px;flex-wrap:wrap}.mini-digit{width:24px;height:26px;display:flex;align-items:center;justify-content:center;border:1px solid var(--border-color);border-radius:5px;background:var(--surface-soft);color:var(--text-muted);font:700 12px var(--font-mono)}.mini-digit.is-hit{border-color:var(--tier-border);color:var(--tier-ink);background:var(--surface-color);box-shadow:inset 0 0 12px var(--tier-glow),0 0 7px var(--tier-glow)}.animate-result .hit-card{animation:card-enter .4s both;animation-delay:var(--stagger)}
.mini-tier{border:1px solid var(--tier-border);background:var(--surface-color);color:var(--tier-ink);border-radius:20px;padding:2px 6px;font-size:10px;font-weight:700;white-space:nowrap}
.tier-trash{--tier-ink:#b6c2d3;--tier-border:#94a3b866;--tier-glow:#94a3b81a}.tier-common{--tier-ink:#cbd5e1;--tier-border:#94a3b866;--tier-glow:#94a3b81a}.tier-uncommon{--tier-ink:#6ee7b7;--tier-border:#10b98166;--tier-glow:#10b9811a}.tier-rare{--tier-ink:#93c5fd;--tier-border:#3b82f666;--tier-glow:#3b82f61a}.tier-epic{--tier-ink:#d8b4fe;--tier-border:#a855f766;--tier-glow:#a855f71a}.tier-anomaly{--tier-ink:#fdba74;--tier-border:#f9731666;--tier-glow:#f973161a}.tier-mythic{--tier-ink:#f9a8d4;--tier-border:#ec489966;--tier-glow:#ec48991a}
:global([data-theme="light"]) .tier-trash,:global([data-theme="light"]) .tier-common{--tier-ink:#475569}:global([data-theme="light"]) .tier-uncommon{--tier-ink:#066346}:global([data-theme="light"]) .tier-rare{--tier-ink:#1d4ed8}:global([data-theme="light"]) .tier-epic{--tier-ink:#7e22ce}:global([data-theme="light"]) .tier-anomaly{--tier-ink:#9a3412}:global([data-theme="light"]) .tier-mythic{--tier-ink:#a21c62}
.hit-card{box-sizing:border-box;min-width:0}.hit-card:focus-visible{outline:2px solid var(--primary-color);outline-offset:3px}.hit-desc{margin:8px 0 10px}.hit-identity{min-width:0}.hit-name{overflow-wrap:anywhere}
@media(min-width:900px){.hit-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:520px){.hit-card{padding:12px}.hit-top{align-items:flex-start}}
@keyframes card-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.hit-card{animation:none!important;transition:none!important}}
</style>
