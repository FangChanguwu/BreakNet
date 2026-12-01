<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AjiasuSelect from './AjiasuSelect.vue'
import { groupNodes, reconcileSelection } from './ajiasuSelection'

type Node = { id: string; name: string; available: boolean }
type Status = { state: string; endpoint: string; node: Node | null; managed: boolean; error: string; autoguard?: { enabled: boolean; health: string; retryInSeconds: number; probeHttpStatus: number | null } }
const props = defineProps<{ api: { get: Function; post: Function } }>()
const status = ref<Status | null>(null)
const nodes = ref<Node[]>([])
const selected = ref('')
const region = ref('')
const query = ref('')
const loading = ref(false)
const acting = ref(false)
const error = ref('')
const updated = ref('')
const pending = computed(() => acting.value || ['connecting', 'disconnecting'].includes(status.value?.state || ''))
const labels: Record<string, string> = { disconnected: '未连接', connected: '已连接', connecting: '正在连接…', disconnecting: '正在断开…', external: '外部连接 / 端口占用', error: '连接异常' }
const filtered = computed(() => nodes.value.filter(n => `${n.name} ${n.id}`.toLowerCase().includes(query.value.trim().toLowerCase())))
const groups = computed(() => groupNodes(filtered.value))
const regions = computed(() => groups.value.map(g => ({ value: g.name, label: g.name, detail: `${g.nodes.length} 个节点` })))
const regionNodes = computed(() => groups.value.find(g => g.name === region.value)?.nodes || [])
const nodeOptions = computed(() => regionNodes.value.map(n => ({ value: n.id, label: n.name, detail: `${n.id}${n.available ? '' : ' · 不可用'}`, disabled: !n.available })))
const canConnect = computed(() => regionNodes.value.some(n => n.id === selected.value && n.available) && !loading.value && !pending.value && status.value?.state !== 'external')
function chooseRegion(value: string) { if (region.value !== value) { region.value = value; selected.value = '' } }
let timer: ReturnType<typeof setTimeout>
let active = true
const headers = { 'X-BreakNet-Control': '1' }
function message(e: any) { return typeof e?.response?.data?.detail === 'string' ? e.response.data.detail : '爱加速请求失败，请稍后重试' }
async function poll() {
  if (!active) return
  try {
    const r = await props.api.get('/admin/ajiasu/status', { timeout: 10000 })
    if (active) status.value = r.data.data
  } catch (e) { if (active) error.value = message(e) }
  finally { if (active) timer = setTimeout(poll, pending.value ? 1200 : 10000) }
}
async function refresh() {
  if (loading.value || pending.value) return
  loading.value = true; error.value = ''
  try {
    const r = await props.api.post('/admin/ajiasu/nodes', {}, { headers, timeout: 30000 })
    if (!active) return
    nodes.value = r.data.data.nodes
    updated.value = new Date(r.data.data.updatedAt).toLocaleTimeString('zh-CN', { hour12: false })
    const selection = reconcileSelection(nodes.value, { region: region.value, node: selected.value })
    region.value = selection.region; selected.value = selection.node
    const current = await props.api.get('/admin/ajiasu/status', { timeout: 10000 })
    if (active) status.value = current.data.data
  } catch (e) { if (active) error.value = message(e) }
  finally { if (active) loading.value = false }
}
async function control(action: 'connect' | 'disconnect') {
  if (pending.value || (action === 'connect' && !canConnect.value)) return
  acting.value = true; error.value = ''
  try {
    const r = await props.api.post(`/admin/ajiasu/${action}`, action === 'connect' ? { nodeId: selected.value } : {}, { headers, timeout: 10000 })
    if (active) status.value = r.data.data
  } catch (e) { if (active) error.value = message(e) }
  finally {
    acting.value = false
    clearTimeout(timer)
    if (active) timer = setTimeout(poll, 500)
  }
}
onMounted(() => { void poll(); void refresh() })
onUnmounted(() => { active = false; clearTimeout(timer) })
</script>

<template>
  <section class="ajiasu-panel" aria-labelledby="ajiasu-title" :aria-busy="pending || loading">
    <header class="ajiasu-heading">
      <div><h2 id="ajiasu-title">爱加速代理</h2><p>仅供项目按需使用 · HTTP / SOCKS5 · 127.0.0.1:1081</p></div>
      <strong class="ajiasu-state" role="status">{{ status ? labels[status.state] || '状态未知' : '正在读取状态…' }}</strong>
    </header>
    <p v-if="status?.autoguard" class="ajiasu-notice" role="status">{{ status.autoguard.enabled ? `自愈已开启 · ${ ({ business_ok: '最近二维码解析成功', reachable: 'HTTP 可达，二维码待验证', probe_unconfirmed: '公开探测异常，等待实际请求确认', recovering: '正在随机换线', backoff: '失败退避中', external: '外部占用，已暂停', unknown: '等待检查', transport: '连接异常', upstream: '上游异常' } as Record<string,string>)[status.autoguard.health] || '等待检查' } · 下次检查 ${status.autoguard.retryInSeconds} 秒` : '自愈已暂停 · 连接节点时重新开启' }}。断开代理会暂停自愈，重启后仍保留。</p>
    <div class="ajiasu-current"><span>当前节点</span><strong>{{ status?.node ? `${status.node.name} · ${status.node.id}` : '未选择连接' }}</strong></div>
    <p v-if="status?.state === 'external'" class="ajiasu-notice">检测到非本页面管理的连接或端口占用，请在服务器确认；此处不会接管或停止它。</p>
    <p v-if="error || status?.error" class="ajiasu-error" role="alert">{{ error || status?.error }}</p>
    <div class="ajiasu-toolbar">
      <label class="ajiasu-search"><span>查找节点</span><input v-model="query" type="search" placeholder="地区、节点名称或 ID" /></label>
      <button class="action-button" type="button" :disabled="loading || pending" @click="refresh">{{ loading ? '正在读取节点…' : '刷新节点' }}</button>
    </div>
    <div class="ajiasu-picker">选择节点 <span>{{ filtered.length }} / {{ nodes.length }} 个<span v-if="updated"> · {{ updated }} 更新</span></span></div>
    <div class="ajiasu-cascade">
      <AjiasuSelect :key="`region-${loading}-${pending}-${query}`" id="ajiasu-region" label="地区" :model-value="region" :options="regions" :disabled="loading || pending || !regions.length" :placeholder="loading ? '正在读取节点列表…' : !nodes.length ? '暂无节点，请刷新重试' : !regions.length ? '没有匹配的地区' : '请先选择地区'" @update:model-value="chooseRegion" />
      <AjiasuSelect :key="`node-${region}-${loading}-${pending}-${query}`" id="ajiasu-node" v-model="selected" label="节点" :options="nodeOptions" :disabled="loading || pending || !region || !nodeOptions.length" :placeholder="!region ? '请先选择左侧地区' : !nodeOptions.length ? '该地区没有匹配节点' : '请选择节点，不会自动连接'" />
    </div>
    <p v-if="nodes.length && !filtered.length" class="ajiasu-notice">没有匹配的节点，请更换关键词。</p>
    <footer class="ajiasu-footer">
      <p>只启动本机代理，不接管 VPS 全局流量。</p>
      <div class="ajiasu-buttons">
        <button class="action-button primary" type="button" :disabled="!canConnect || loading" @click="control('connect')">{{ pending ? '处理中…' : status?.managed ? '切换节点' : '连接节点' }}</button>
        <button class="action-button" type="button" :disabled="(!status?.managed && !status?.autoguard?.enabled) || pending" @click="control('disconnect')">断开代理</button>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.ajiasu-panel { --text-subtle: var(--text-muted, #bbc0c8); margin: 24px 0; padding: 24px; border: 1px solid var(--border-color, #3d424a); border-radius: 16px; background: var(--surface-color, #202328); color: var(--text-main, #f5f5f5); }
.ajiasu-heading,.ajiasu-toolbar,.ajiasu-footer,.ajiasu-buttons { display:flex; align-items:center; justify-content:space-between; gap:16px; }
h2 { margin:0; font-size:1.2rem; } p { margin:8px 0; line-height:1.6; } .ajiasu-heading p,.ajiasu-footer p,.ajiasu-picker span { color:var(--text-muted, #bbc0c8); font-size:.875rem; }
.ajiasu-state { white-space:nowrap; font-size:.95rem; }.ajiasu-current {display:flex;gap:20px;flex-wrap:wrap;padding:20px 0;}.ajiasu-current span {color:var(--text-muted, #bbc0c8);}.ajiasu-current strong {overflow-wrap:anywhere;}
.ajiasu-search { display:flex;flex-direction:column;gap:8px;flex:1; }.ajiasu-picker { display:flex;justify-content:space-between;gap:12px;margin:20px 0 8px;flex-wrap:wrap;}
input { box-sizing:border-box;width:100%;min-width:0;min-height:44px;padding:10px 12px;border:1px solid var(--border-color, #555b65);border-radius:8px;color:inherit;background:var(--bg-color, #17191d);font:inherit; } input::placeholder {color:var(--text-muted,#bbc0c8);}
.ajiasu-cascade {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:16px;}.ajiasu-search{min-width:0;}
button { font:inherit;min-height:44px;white-space:nowrap;cursor:pointer;border-radius:8px;border:1px solid var(--border-color,#555b65);padding:9px 16px;color:inherit;background:var(--bg-color,#17191d); } button.primary {background:var(--primary-color,#eb8b2c);color:#161616;border-color:transparent;font-weight:600;}button:hover:not(:disabled) { filter:brightness(1.12); } button:disabled {opacity:.5;cursor:not-allowed;}
input:focus-visible,button:focus-visible {outline:2px solid var(--primary-color,#eb8b2c);outline-offset:3px;} .ajiasu-footer {margin-top:16px;}.ajiasu-error {color:var(--text-main,#f5f5f5);padding:12px;border:1px solid #bd624b;border-radius:8px;}.ajiasu-notice {color:var(--text-muted,#bbc0c8);}
@media(max-width:680px){.ajiasu-cascade{grid-template-columns:minmax(0,1fr);}}
@media(max-width:680px) {.ajiasu-panel{padding:18px;}.ajiasu-heading,.ajiasu-footer{align-items:flex-start;flex-direction:column;}.ajiasu-toolbar{align-items:flex-end;}.ajiasu-buttons{width:100%;}.ajiasu-buttons button{flex:1;padding:9px 10px;}.ajiasu-picker span{font-size:.8rem;}.ajiasu-heading p{overflow-wrap:anywhere;}.ajiasu-current{gap:8px;flex-direction:column;}}
</style>
