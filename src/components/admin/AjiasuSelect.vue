<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
const props = defineProps<{ id: string; label: string; modelValue: string; options: { value: string; label: string; detail?: string; disabled?: boolean }[]; placeholder: string; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const root = ref<HTMLElement | null>(null)
const open = ref(false)
const cursor = ref(-1)
const chosen = computed(() => props.options.find(o => o.value === props.modelValue))
const current = computed(() => props.options[cursor.value])
function close() { open.value = false }
function show(last = false) {
  if (props.disabled) return
  open.value = true
  const selected = props.options.findIndex(o => o.value === props.modelValue && !o.disabled)
  cursor.value = selected >= 0 ? selected : last ? props.options.map((o, i) => o.disabled ? -1 : i).filter(i => i >= 0).at(-1) ?? -1 : props.options.findIndex(o => !o.disabled)
  scroll()
}
function scroll() { requestAnimationFrame(() => root.value?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })) }
function choose(value: string) { emit('update:modelValue', value); close(); root.value?.querySelector('button')?.focus() }
function keydown(event: KeyboardEvent) {
  if (event.key === 'Tab') { close(); return }
  if (event.key === 'Escape') { if (open.value) { event.preventDefault(); close() }; return }
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault()
    if (!open.value) { show(event.key === 'ArrowUp' || event.key === 'End'); return }
    const available = props.options.map((o, i) => o.disabled ? -1 : i).filter(i => i >= 0)
    const position = available.indexOf(cursor.value)
    cursor.value = event.key === 'Home' ? available[0] ?? -1 : event.key === 'End' ? available.at(-1) ?? -1 : available[Math.max(0, Math.min(available.length - 1, position + (event.key === 'ArrowDown' ? 1 : -1)))] ?? -1
    scroll()
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (!open.value) show()
    else if (current.value && !current.value.disabled) choose(current.value.value)
  }
}
function outside(event: Event) { if (!root.value?.contains(event.target as globalThis.Node)) close() }
onMounted(() => { document.addEventListener('pointerdown', outside); document.addEventListener('focusin', outside) })
onUnmounted(() => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside) })
</script>
<template>
  <div ref="root" class="ajiasu-select">
    <span :id="`${id}-label`" class="field-label">{{ label }}</span>
    <button :id="id" class="ajiasu-select-trigger" type="button" role="combobox" aria-haspopup="listbox" :aria-labelledby="`${id}-label`" :aria-controls="`${id}-list`" :aria-expanded="open && !disabled" :aria-activedescendant="open && !disabled && current ? `${id}-option-${cursor}` : undefined" :disabled="disabled" @click="open ? close() : show()" @keydown="keydown" @blur="close">
      <span :class="{ placeholder: !chosen }">{{ chosen?.label || placeholder }}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" :class="{ expanded: open && !disabled }"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <ul v-if="open && !disabled" :id="`${id}-list`" role="listbox" :aria-labelledby="`${id}-label`" class="ajiasu-select-menu">
      <li v-for="(option, index) in options" :id="`${id}-option-${index}`" :key="option.value" role="option" :aria-label="option.label" :aria-selected="option.value === modelValue" :aria-disabled="!!option.disabled" :data-active="cursor === index" class="ajiasu-select-option" @pointermove="!option.disabled && (cursor = index)" @mousedown.prevent @click="!option.disabled && choose(option.value)">
        <span>{{ option.label }}</span><small v-if="option.detail">{{ option.detail }}</small>
      </li>
    </ul>
  </div>
</template>
<style scoped>
.ajiasu-select { position:relative;min-width:0;color:inherit; }
.field-label {display:block;font-size:.875rem;margin-bottom:8px;color:var(--text-muted,#bbc0c8);}
.ajiasu-select-trigger {box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:46px;padding:11px 12px;border:1px solid var(--border-color,#555b65);border-radius:8px;font:inherit;text-align:left;color:inherit;background:var(--bg-color,#17191d);cursor:pointer;}
.ajiasu-select-trigger span {min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1.5;}.placeholder{color:var(--text-muted,#bbc0c8);}
svg {flex-shrink:0;}svg.expanded{transform:rotate(180deg);}
.ajiasu-select-trigger:hover:not(:disabled){border-color:var(--primary-color,#eb8b2c);}.ajiasu-select-trigger:focus-visible{outline:2px solid var(--primary-color,#eb8b2c);outline-offset:3px;}.ajiasu-select-trigger:disabled{opacity:.5;cursor:not-allowed;}
.ajiasu-select-menu {position:absolute;z-index:30;box-sizing:border-box;inset-inline:0;top:100%;margin:6px 0 0;padding:6px;max-height:280px;overflow:auto;overscroll-behavior:contain;list-style:none;border:1px solid var(--border-color,#555b65);border-radius:10px;background:var(--surface-color,#202328);color:inherit;box-shadow:0 10px 28px #0004;scrollbar-width:thin;scrollbar-color:var(--border-color,#555b65) transparent;}
.ajiasu-select-option{box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:3px;min-height:44px;padding:10px;border-radius:6px;cursor:pointer;overflow-wrap:anywhere;white-space:normal;line-height:1.5;}.ajiasu-select-option small{font-size:.8rem;color:var(--text-muted,#bbc0c8);}.ajiasu-select-option[data-active="true"]{background:var(--bg-color,#17191d);outline:1px solid var(--primary-color,#eb8b2c);outline-offset:-1px;}.ajiasu-select-option[aria-selected="true"]{font-weight:600;color:var(--primary-color,#eb8b2c);}.ajiasu-select-option[aria-disabled="true"]{opacity:.5;cursor:not-allowed;}
</style>
