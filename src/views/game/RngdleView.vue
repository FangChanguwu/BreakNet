<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import http from '../../utils/http'
import BadgeEmoji from './BadgeEmoji.vue'
import RngdleBadgeDetails from './RngdleBadgeDetails.vue'

type Badge = { id: string; name: string; description: string; emoji: string; score: number; family?: string | null; tier: string; collected?: boolean; scoring?: boolean; indices?: number[] }
type Roll = { day: string; number: number; ep: number; tier: string; tierName: string; percentile: number; hits: Badge[]; newBadges: string[] }
type State = { totalEp: number; cumulativeRank: number | null; hasRolledToday: boolean; todayRoll: Roll | null; collection: { collectedCount: number; totalBadges: number; badges: Badge[] }; recentRolls: Roll[] }
type Row = { rank: number | null; nickname?: string; drawer?: string; avatarUrl?: string; totalEp?: number; todayEp?: number; rolls?: number; collectionCount?: number; number?: number; ep?: number; day?: string; tier?: string; tierName?: string; badges?: Badge[]; isSelf: boolean }
type BoardView = 'cumulative' | 'number'
const state = ref<State | null>(null)
const loading = ref(true), rolling = ref(false), error = ref(''), boardError = ref(''), boardLoading = ref(false)
const phase = ref<'idle' | 'requesting' | 'revealing' | 'done'>('idle')
const activeView = ref<'game' | BoardView>('game')
const board = ref<{ rows: Row[]; self: Row | null; mode?: string } | null>(null)
const search = ref(''), filter = ref('all'), tier = ref('all'), selected = ref<Badge | null>(null)
const drawer = ref<'history' | 'collection' | null>(null)
const expandedRow = ref<number | null>(null)
const avatarErrors = ref<Record<string, boolean>>({})
const safeTier = (value?: string) => value && Object.prototype.hasOwnProperty.call(tiers, value) ? value : 'common'
const playerName = (row: Row) => row.drawer || row.nickname || 'RNGdle 玩家'
const cumulativeRank = ref<number | null>(null), displayEp = ref(0), revealedCount = ref(0)
const rollingDigits = ref<string[]>([]), now = ref(Date.now()), animateResult = ref(false)
const tiers: Record<string, string> = { trash: '失意', common: '普通', uncommon: '优良', rare: '稀有', epic: '史诗', anomaly: '异常', mythic: '神话' }
const views = [{ id: 'game', name: '游戏' }, { id: 'cumulative', name: 'EP 榜' }, { id: 'number', name: '单数字榜' }] as const
const badges = computed(() => (state.value?.collection.badges || []).filter(b =>
  (filter.value === 'all' || Boolean(b.collected) === (filter.value === 'collected')) &&
  (b.collected
    ? (tier.value === 'all' || b.tier === tier.value) && (b.name + b.description).toLowerCase().includes(search.value.toLowerCase())
    : tier.value === 'all' && !search.value)))
const digits = computed(() => String(state.value?.todayRoll?.number ?? '').split(''))
const countdown = computed(() => {
  const seconds = Math.floor((86400000 - ((now.value + 8 * 3600000) % 86400000)) / 1000)
  return `${String(Math.floor(seconds / 3600)).padStart(2, '0')}h ${String(Math.floor(seconds % 3600 / 60)).padStart(2, '0')}m ${String(seconds % 60).padStart(2, '0')}s`
})
const format = (n: number | undefined) => (n ?? 0).toLocaleString('zh-CN')
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const requests = new AbortController()
let disposed = false, boardRequest = 0
let scrambleTimer: ReturnType<typeof setInterval> | undefined, countdownTimer: ReturnType<typeof setInterval> | undefined
let revealTimer: ReturnType<typeof setTimeout> | undefined, epFrame: number | undefined
function clearReveal() {
  clearInterval(scrambleTimer); clearTimeout(revealTimer)
  if (epFrame !== undefined) cancelAnimationFrame(epFrame)
}
function message(e: unknown) { return (e as { response?: { data?: { detail?: string } } }).response?.data?.detail || '暂时无法连接，请重试。' }
async function loadBoard(next: BoardView) {
  const id = ++boardRequest
  expandedRow.value = null
  boardLoading.value = true; boardError.value = ''; board.value = null
  try {
    const data = (await http.get('/game/rngdle/leaderboard', { params: { tab: next }, signal: requests.signal })).data.data
    if (disposed || id !== boardRequest) return
    board.value = data
    if (next === 'cumulative') cumulativeRank.value = data.self?.rank ?? null
  } catch (e) { if (!disposed && id === boardRequest) boardError.value = message(e) }
  finally { if (!disposed && id === boardRequest) boardLoading.value = false }
}
function switchView(next: 'game' | BoardView) {
  activeView.value = next
  if (next !== 'game') void loadBoard(next)
}
async function load() {
  loading.value = true; error.value = ''
  try {
    const data: State = (await http.get('/game/rngdle/state', { signal: requests.signal })).data.data
    if (disposed) return
    state.value = data; cumulativeRank.value = data.cumulativeRank
    phase.value = data.hasRolledToday && data.todayRoll ? 'done' : 'idle'
    displayEp.value = data.todayRoll?.ep ?? 0
  } catch (e) { if (!disposed) error.value = message(e) }
  finally { if (!disposed) loading.value = false }
}
function finish(data: State, animate: boolean) {
  clearReveal()
  state.value = data; cumulativeRank.value = data.cumulativeRank
  phase.value = 'done'; rolling.value = false; animateResult.value = animate
  const target = data.todayRoll!.ep
  displayEp.value = animate ? 0 : target
  if (!animate) return
  const start = performance.now()
  const tick = (time: number) => {
    const progress = Math.min(1, (time - start) / 450)
    displayEp.value = progress === 1 ? target : Math.round(target * (1 - (1 - progress) ** 3))
    if (progress < 1) epFrame = requestAnimationFrame(tick)
  }
  epFrame = requestAnimationFrame(tick)
}
async function roll() {
  if (rolling.value || state.value?.hasRolledToday || phase.value !== 'idle') return
  rolling.value = true; phase.value = 'requesting'; error.value = ''; revealedCount.value = 0
  const scramble = () => { rollingDigits.value = rollingDigits.value.map((d, i) => i < revealedCount.value ? d : String(Math.floor(Math.random() * 10))) }
  rollingDigits.value = Array(6).fill(reducedMotion() ? '·' : '0')
  if (!reducedMotion()) { scramble(); scrambleTimer = setInterval(scramble, 75) }
  try {
    const data: State = (await http.post('/game/rngdle/roll', {}, { headers: { 'X-BreakNet-Control': '1' }, signal: requests.signal })).data.data
    if (disposed) return
    if (!data.todayRoll) throw new Error('Missing roll')
    if (reducedMotion()) { finish(data, false); return }
    phase.value = 'revealing'
    const target = String(data.todayRoll.number).split('')
    rollingDigits.value = target.map(() => String(Math.floor(Math.random() * 10)))
    clearInterval(scrambleTimer); scrambleTimer = setInterval(scramble, 70)
    const lockNext = () => {
      const i = revealedCount.value
      if (i === target.length) { revealTimer = setTimeout(() => finish(data, true), 180); return }
      // Quadratic suspense: ~140, 180, 230, 290, 370, 480ms for six digits.
      const x = target.length > 1 ? i / (target.length - 1) : 0
      revealTimer = setTimeout(() => {
        rollingDigits.value[i] = target[i]!
        revealedCount.value++; lockNext()
      }, 140 + 115 * x + 225 * x * x)
    }
    lockNext()
  } catch (e) {
    clearReveal()
    if (!disposed) { phase.value = 'idle'; rolling.value = false; error.value = message(e) }
  }
}
function retry() { if (state.value && !state.value.hasRolledToday) void roll(); else void load() }
onMounted(() => { void load(); countdownTimer = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => { disposed = true; requests.abort(); clearReveal(); clearInterval(countdownTimer) })
</script>

<template>
  <main class="rngdle">
    <header class="top-bar">
      <h1 class="brand">RNGdle</h1>
      <div class="tabs" role="tablist" aria-label="视图切换">
        <button v-for="view in views" :id="'tab-' + view.id" :key="view.id" role="tab" :aria-selected="activeView === view.id" aria-controls="rngdle-panel" @click="switchView(view.id)">{{ view.name }}</button>
      </div>
    </header>
    <div v-if="error" role="alert" class="alert">{{ error }}<button :disabled="rolling" @click="retry">重试</button></div>
    <section id="rngdle-panel" role="tabpanel" :aria-labelledby="'tab-' + activeView">
      <template v-if="activeView === 'game'">
        <div v-if="loading" class="loading" role="status">加载中…</div>
        <template v-else-if="state">
          <section v-if="phase === 'idle'" class="pre-roll">
            <div class="mystery-digits" aria-label="未抽取">??????</div>
            <p class="daily-caption">每日一次</p>
            <button class="roll-cta" @click="roll">抽取</button>
          </section>
          <section v-else-if="phase === 'requesting' || phase === 'revealing'" class="rolling-stage" aria-label="抽取中" aria-busy="true">
            <div class="number-card is-rolling"><span v-for="(digit, i) in rollingDigits" :key="i" :class="{ 'is-locked': i < revealedCount }">{{ digit }}</span></div>
            <button class="roll-cta" disabled><span class="spinner" aria-hidden="true"></span>抽取中…</button>
          </section>
          <template v-else-if="state.todayRoll && phase === 'done'">
            <section class="hero-summary" aria-label="今日抽取结果">
              <div class="number-card" :class="'tier-' + state.todayRoll.tier" aria-label="今日抽取数字"><span v-for="(digit, i) in digits" :key="i" :class="{ evidence: selected?.indices?.includes(i) }">{{ digit }}</span></div>
              <div class="result-meta"><span class="tier-pill" :class="'tier-' + state.todayRoll.tier">{{ state.todayRoll.tierName }}</span><span class="meta-dot">·</span><span class="percentile">超越 {{ state.todayRoll.percentile.toFixed(1) }}%</span></div>
              <div class="ep-pill">{{ format(displayEp) }} EP</div>
              <div class="lifetime-ep"><strong>{{ format(state.totalEp) }} EP</strong><span>累计 EP<template v-if="cumulativeRank"> · #{{ cumulativeRank }}</template></span></div>
              <p class="countdown">下次抽取 {{ countdown }}</p>
            </section>
            <section class="breakdown" aria-labelledby="breakdown-title">
              <header><h2 id="breakdown-title">命中徽章</h2><span class="breakdown-count">{{ state.todayRoll.hits.length }} 枚</span></header>
              <RngdleBadgeDetails :hits="state.todayRoll.hits" :number="state.todayRoll.number" :new-badges="state.todayRoll.newBadges" :selected-id="selected?.id" :animate="animateResult" @select="selected = $event" />
            </section>
          </template>
          <footer class="drawer-toggles">
            <button :aria-expanded="drawer === 'history'" aria-controls="history-drawer" @click="drawer = drawer === 'history' ? null : 'history'">最近记录 ({{ state.recentRolls.length }})</button>
            <button :aria-expanded="drawer === 'collection'" aria-controls="collection-drawer" @click="drawer = drawer === 'collection' ? null : 'collection'">徽章图鉴 ({{ state.collection.collectedCount }}/{{ state.collection.totalBadges }})</button>
          </footer>
          <section v-if="drawer === 'history'" id="history-drawer" class="drawer" aria-label="最近记录">
            <p v-if="!state.recentRolls.length" class="empty-msg">暂无记录</p>
            <div v-for="record in state.recentRolls" :key="record.day" class="history-row"><time>{{ record.day }}</time><strong>{{ record.number }}</strong><span>{{ record.tierName }} · {{ record.hits.length }} 徽章</span><strong>{{ format(record.ep) }} EP</strong></div>
          </section>
          <section v-if="drawer === 'collection'" id="collection-drawer" class="drawer" aria-label="徽章图鉴">
            <div class="collection-controls"><input v-model="search" placeholder="搜索徽章" aria-label="搜索徽章" /><div class="filters"><button v-for="option in [{id:'all',name:'全部'},{id:'collected',name:'已收集'},{id:'missing',name:'未收集'}]" :key="option.id" :aria-pressed="filter === option.id" @click="filter = option.id">{{ option.name }}</button></div><select v-model="tier" aria-label="徽章稀有度"><option value="all">全部稀有度</option><option v-for="(name,id) in tiers" :key="id" :value="id">{{ name }}</option></select></div>
            <div class="badge-grid">
              <article v-for="badge in badges" :key="badge.id" class="collection-badge" :class="{ 'is-unknown': !badge.collected }" :aria-label="badge.collected ? undefined : '未收集徽章'" :aria-disabled="badge.collected ? undefined : true">
                <template v-if="badge.collected"><BadgeEmoji :emoji="badge.emoji" /><h3>{{ badge.name }}</h3><span class="mini-tier" :class="'tier-' + badge.tier">{{ tiers[badge.tier] }}</span><p>{{ badge.description }}</p><footer><span>已收集</span><strong>{{ format(badge.score) }} EP</strong></footer></template>
                <span v-else class="unknown-mark" aria-hidden="true">?</span>
              </article>
            </div>
            <p v-if="!badges.length" class="empty-msg">暂无匹配徽章</p>
          </section>
        </template>
      </template>
      <section v-else class="leaderboard" :aria-label="activeView === 'number' ? '单数字榜' : 'EP 榜'">
        <div v-if="boardLoading" class="loading" role="status">加载中…</div>
        <div v-else-if="boardError" role="alert" class="alert">{{ boardError }}<button @click="loadBoard(activeView)">重试</button></div>
        <template v-else-if="board">
          <p v-if="activeView === 'number'" class="board-policy">{{ board.mode === 'user_best' ? '每人最佳单次' : '全部记录 · 同一玩家可多次上榜' }}</p>
          <div class="board-table" role="table" :aria-label="activeView === 'number' ? '单数字榜' : 'EP 榜'">
            <div class="board-row table-head" role="row"><span>排名 / 玩家</span><span>{{ activeView === 'number' ? '数字与徽章' : '今日 / 抽取 / 收集' }}</span><span>EP</span></div>
            <template v-for="(row, index) in board.rows" :key="index">
            <div class="board-row" :class="{ self: row.isSelf, expandable: activeView === 'number', expanded: expandedRow === index }" role="row">
              <div class="rank-player"><span class="rank">#{{ row.rank }}</span><span class="player-avatar"><img v-if="row.avatarUrl && !avatarErrors[row.avatarUrl]" :src="row.avatarUrl" alt="" loading="lazy" referrerpolicy="no-referrer" @error="avatarErrors[row.avatarUrl!] = true" /><span v-else class="avatar-fallback" aria-hidden="true">{{ Array.from(playerName(row))[0] }}</span></span><div><strong>{{ playerName(row) }}<span v-if="row.isSelf" class="you">你</span></strong><small v-if="row.day">{{ row.day }} · {{ row.tierName || '未知' }}</small></div></div>
              <div v-if="activeView === 'number'" class="number-cell"><strong class="ranked-number" :class="'tier-' + safeTier(row.tier)">{{ row.number }}</strong><div class="row-badges"><span v-for="badge in (row.badges || []).slice(0, 3)" :key="badge.id" class="badge-preview"><BadgeEmoji :emoji="badge.emoji" /> {{ badge.name }}</span><span v-if="(row.badges?.length || 0) > 3" class="badge-more" :aria-label="'还有 ' + ((row.badges?.length || 0) - 3) + ' 枚徽章'">…</span></div></div>
              <div v-else class="cumulative-detail"><span>今日 +{{ format(row.todayEp) }}</span><small>{{ row.rolls }} 次 · {{ row.collectionCount }} 徽章</small></div>
              <strong class="row-ep">{{ format(activeView === 'number' ? row.ep : row.totalEp) }}</strong>
              <button v-if="activeView === 'number'" class="row-toggle" :aria-expanded="expandedRow === index" :aria-controls="'number-details-' + index" :aria-label="(expandedRow === index ? '收起' : '展开') + '第 ' + row.rank + ' 名数字 ' + row.number + ' 的徽章详情'" @click="expandedRow = expandedRow === index ? null : index"><span aria-hidden="true">{{ expandedRow === index ? '收起' : '详情' }} <svg viewBox="0 0 16 16" width="14" height="14"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg></span></button>
            </div>
            <div v-if="activeView === 'number' && expandedRow === index" :id="'number-details-' + index" class="number-details" role="row"><div role="cell" aria-colspan="3"><h3>{{ row.number }} · {{ row.badges?.length || 0 }} 枚徽章</h3><RngdleBadgeDetails :hits="row.badges || []" :number="row.number!" /></div></div>
            </template>
          </div>
          <p v-if="!board.rows.length" class="empty-msg">暂无记录</p>
          <p v-if="board.self" class="self-summary">我的排名：{{ board.self.rank ? '#' + board.self.rank : '未上榜' }} · {{ format(activeView === 'number' ? board.self.ep : board.self.totalEp) }} EP</p>
        </template>
      </section>
    </section>
  </main>
</template>

<style scoped>
.rngdle{box-sizing:border-box;width:100%;max-width:1120px;margin:0 auto;padding:20px 20px 56px;color:var(--text-main);font-family:var(--font-body);font-variant-numeric:tabular-nums;--tier-ink:#cbd5e1;--tier-border:#94a3b866;--tier-glow:#94a3b81a;--tier-card-bg:var(--surface-color);--amber-ink:#fcd88a;--amber-bg:#362916}
.rngdle *{box-sizing:border-box;min-width:0}h1,h2,h3,p{margin:0}h1,h2,h3{font-family:var(--font-display)}button,input,select{font:inherit;color:inherit}button{cursor:pointer}button:disabled{cursor:default}button,input,select{min-height:38px}button:focus-visible,input:focus-visible,select:focus-visible,.hit-card:focus-visible{outline:2px solid var(--primary-color);outline-offset:3px}
.top-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:24px}.brand{font-size:22px;font-weight:800}.tabs{display:flex;gap:3px;padding:3px;background:var(--surface-soft);border:1px solid var(--border-color);border-radius:9px}.tabs button{background:none;border:0;border-radius:6px;padding:6px 12px;font-size:13px;color:var(--text-muted)}.tabs button[aria-selected=true]{background:var(--surface-elevated);color:var(--text-main);box-shadow:0 1px 4px #0001}
.pre-roll,.rolling-stage{display:flex;flex-direction:column;align-items:center;text-align:center;padding:clamp(32px,8vh,72px) 0 28px}.mystery-digits{font:800 clamp(46px,10vw,68px) var(--font-mono);letter-spacing:.14em;font-variant-numeric:tabular-nums;user-select:none;color:var(--text-muted);background:linear-gradient(100deg,var(--text-muted) 25%,var(--text-main) 48%,var(--text-muted) 70%);background-size:220% 100%;background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;animation:rng-shimmer 2.8s linear infinite}.daily-caption{font-size:14px;color:var(--text-muted);margin:14px 0 28px}.roll-cta{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:268px;min-height:54px;border-radius:10px;font-size:19px;font-weight:800;letter-spacing:.12em;color:#fff;background:#161616;border:1.5px solid #ffffff3d;animation:cta-rarity-cycle 6s linear infinite;transition:transform .18s}.roll-cta:not(:disabled):hover{transform:scale(1.015)}.roll-cta:not(:disabled):active{transform:scale(.98)}.rolling-stage{gap:32px}.spinner{width:16px;height:16px;border:2px solid #ffffff55;border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite}
.hero-summary{display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:8px;gap:12px}.number-card{display:flex;justify-content:center;min-width:210px;max-width:100%;padding:14px 30px;border-radius:14px;border:2px solid var(--tier-border);box-shadow:0 0 26px var(--tier-glow);background:var(--tier-card-bg);font:800 clamp(36px,8vw,48px) var(--font-mono);letter-spacing:.06em;transition:border-color .3s,box-shadow .3s}.number-card span{display:inline-block;border-radius:4px}.number-card .evidence{background:var(--tier-glow);color:var(--tier-ink)}.is-rolling{animation:roll-pulse 1s ease-in-out infinite}.is-locked{animation:digit-pop .25s ease-out}.result-meta{display:flex;align-items:center;gap:9px;font-size:12px}.meta-dot,.percentile{color:var(--text-muted)}.tier-pill,.mini-tier{border:1px solid var(--tier-border);background:var(--surface-color);color:var(--tier-ink);border-radius:20px;padding:4px 9px;font-size:11px;font-weight:700;white-space:nowrap}.mini-tier{padding:2px 6px;font-size:10px}.ep-pill{border:1px solid var(--border-strong);border-radius:24px;padding:9px 20px;background:var(--surface-elevated);font:800 22px var(--font-mono)}.lifetime-ep{display:flex;flex-direction:column;gap:4px;margin-top:3px}.lifetime-ep strong{font:700 15px var(--font-mono)}.lifetime-ep span,.countdown{font-size:12px;color:var(--text-muted)}.countdown{margin-top:2px;font-family:var(--font-mono)}
.breakdown{margin-top:32px}.breakdown>header{text-align:center}.breakdown h2{font-size:15px;letter-spacing:.06em}.breakdown-count{display:block;color:var(--text-muted);font-size:12px;margin-top:5px}
.drawer-toggles{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:32px}.drawer-toggles button{border:1px solid var(--border-color);border-radius:24px;padding:7px 13px;background:var(--surface-color);color:var(--text-muted);font-size:12px}.drawer-toggles button[aria-expanded=true]{color:var(--text-main);border-color:var(--border-strong)}.drawer{margin-top:18px}.history-row{display:grid;grid-template-columns:1fr .8fr 1.3fr 1fr;gap:10px;align-items:center;padding:14px 0;border-bottom:1px solid var(--border-color);font-size:12px}.history-row time,.history-row>span{color:var(--text-muted)}.history-row strong{font-family:var(--font-mono)}.history-row>strong:last-child{text-align:right}.collection-controls{display:flex;flex-wrap:wrap;gap:8px}.collection-controls input{width:100%}input,select{border:1px solid var(--border-strong);border-radius:7px;padding:8px;background:var(--surface-color)}input::placeholder{color:var(--text-muted)}.filters{display:flex;gap:4px;flex:1}.filters button{border:1px solid var(--border-color);border-radius:7px;background:var(--surface-color);padding:6px 10px;font-size:12px}.filters button[aria-pressed=true]{border-color:var(--border-strong);background:var(--surface-soft)}.badge-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}.collection-badge{padding:14px;border:1px solid var(--border-color);border-radius:9px;background:var(--surface-color)}.collection-badge h3{font-size:13px;display:inline;margin:0 7px}.collection-badge p{font-size:12px;color:var(--text-muted);line-height:1.6;margin:10px 0}.collection-badge footer{display:flex;justify-content:space-between;gap:6px;font-size:11px;color:var(--text-muted)}
.collection-badge.is-unknown{min-height:122px;display:grid;place-items:center;color:var(--text-muted);background:var(--surface-soft)}.unknown-mark{font:700 32px var(--font-mono);user-select:none}
.board-policy,.self-summary{font-size:12px;color:var(--text-muted);margin:14px 0;line-height:1.6}.board-row{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1.5fr) minmax(0,1fr);align-items:center;gap:12px;padding:14px 8px;border-bottom:1px solid var(--border-color)}.table-head{font-size:11px;color:var(--text-muted)}.table-head>span:last-child{text-align:right}.board-row.self{background:var(--surface-soft);border-radius:7px}.rank-player{display:flex;align-items:center;gap:8px}.rank{font:12px var(--font-mono);color:var(--text-muted);flex-shrink:0}.rank-player strong{font-size:13px;overflow-wrap:anywhere}.rank-player small,.cumulative-detail small{display:block;font-size:11px;color:var(--text-muted);margin-top:5px;line-height:1.6}.you{display:inline-block;margin-left:5px;padding:2px 5px;border:1px solid var(--border-strong);border-radius:4px;font-size:10px}.number-cell>strong{font:700 17px var(--font-mono)}.row-badges{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.row-badges span{font-size:10px;line-height:1.6;color:var(--text-muted);border:1px solid var(--border-color);border-radius:4px;padding:2px 5px}.row-ep{font:700 14px var(--font-mono);text-align:right;overflow-wrap:anywhere}.cumulative-detail{font-size:12px}.empty-msg,.loading{text-align:center;padding:26px 0;color:var(--text-muted);font-size:13px}.alert{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;margin-bottom:16px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface-color);font-size:13px}.alert button{border:1px solid var(--border-strong);background:var(--surface-soft);border-radius:6px;padding:6px 12px;flex-shrink:0}
.tier-trash{--tier-ink:#b6c2d3;--tier-border:#94a3b866;--tier-glow:#94a3b81a}.tier-common{--tier-ink:#cbd5e1;--tier-border:#94a3b866;--tier-glow:#94a3b81a}.tier-uncommon{--tier-ink:#6ee7b7;--tier-border:#10b98166;--tier-glow:#10b9811a}.tier-rare{--tier-ink:#93c5fd;--tier-border:#3b82f666;--tier-glow:#3b82f61a}.tier-epic{--tier-ink:#d8b4fe;--tier-border:#a855f766;--tier-glow:#a855f71a}.tier-anomaly{--tier-ink:#fdba74;--tier-border:#f9731666;--tier-glow:#f973161a}.tier-mythic{--tier-ink:#f9a8d4;--tier-border:#ec489966;--tier-glow:#ec48991a}
:global([data-theme="light"] .rngdle){--amber-ink:#794800;--amber-bg:#fff2d9;--tier-ink:#475569}:global([data-theme="light"] .rngdle .roll-cta){background:#11100f}:global([data-theme="light"] .rngdle .tier-trash){--tier-ink:#475569}:global([data-theme="light"] .rngdle .tier-common){--tier-ink:#475569}:global([data-theme="light"] .rngdle .tier-uncommon){--tier-ink:#066346}:global([data-theme="light"] .rngdle .tier-rare){--tier-ink:#1d4ed8}:global([data-theme="light"] .rngdle .tier-epic){--tier-ink:#7e22ce}:global([data-theme="light"] .rngdle .tier-anomaly){--tier-ink:#9a3412}:global([data-theme="light"] .rngdle .tier-mythic){--tier-ink:#a21c62}
@keyframes rng-shimmer{to{background-position:-220% 0}}@keyframes cta-rarity-cycle{0%,100%{box-shadow:0 0 22px #ec489936}20%{box-shadow:0 0 22px #a855f736}40%{box-shadow:0 0 22px #3b82f636}60%{box-shadow:0 0 22px #10b98136}80%{box-shadow:0 0 22px #f9731636}}@keyframes digit-pop{from{transform:scale(1.14)}to{transform:scale(1)}}@keyframes roll-pulse{50%{box-shadow:0 0 24px #94a3b82a}}@keyframes card-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:520px){.rngdle{padding:16px 14px 40px}.top-bar{gap:10px}.tabs button{padding:6px 9px;font-size:12px}.hit-card{padding:12px}.hit-top{align-items:flex-start}.history-row{grid-template-columns:1fr 1fr;font-size:11px}.history-row>span{grid-column:1}.board-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:14px 4px}.table-head{display:none}.rank-player{grid-column:1 / -1}.rank-player small{display:inline;margin-left:7px}.rank-player>div{display:flex;align-items:center;flex-wrap:wrap}.row-ep{font-size:13px}.badge-grid{grid-template-columns:1fr}.filters button{padding:6px}.number-card{padding:14px 24px}}

.player-avatar{width:38px;height:38px;flex:0 0 38px;display:grid;place-items:center;border-radius:50%;overflow:hidden;background:var(--surface-soft);border:1px solid var(--border-color)}.player-avatar img{width:100%;height:100%;object-fit:cover}.avatar-fallback{font-weight:700;color:var(--text-muted);font-size:15px}
.board-row{position:relative;padding:18px 12px;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr) minmax(100px,.55fr)}.board-row.expandable{padding-right:78px}.board-row.expandable:hover,.board-row.expanded{background:var(--surface-soft)}.rank{min-width:28px}.rank-player{gap:12px}.rank-player strong{font-size:14px}.ranked-number{color:var(--tier-ink);display:inline-block;padding:5px 10px;border:1px solid var(--tier-border);border-radius:7px;background:var(--surface-color);box-shadow:0 2px 12px var(--tier-glow)}.ranked-number.tier-rare,.ranked-number.tier-epic,.ranked-number.tier-anomaly,.ranked-number.tier-mythic{animation:rarity-breathe 3.5s ease-in-out infinite}.row-badges .badge-preview{display:inline-flex;align-items:center;gap:4px;font-size:11px}.row-badges .badge-more{border:0;font-size:17px;padding:0 4px}.row-toggle{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:7px;background:none;text-align:right;padding:0 12px;color:var(--text-muted)}.row-toggle>span{position:absolute;right:12px;top:22px;display:flex;align-items:center;gap:2px;font-size:12px}.row-toggle[aria-expanded=true] svg{transform:rotate(180deg)}.row-toggle:focus-visible{outline:2px solid var(--primary-color);outline-offset:-2px}.number-details{padding:20px 12px 26px;border-bottom:1px solid var(--border-color);background:var(--surface-soft)}.number-details h3{font-size:13px;font-weight:600;color:var(--text-muted);margin:0}.number-cell{padding-right:4px}.row-ep{font-size:16px}
@keyframes rarity-breathe{50%{box-shadow:0 2px 18px var(--tier-glow);border-color:var(--tier-ink)}}
@media(max-width:650px){.board-row{grid-template-columns:minmax(0,1fr) auto;gap:12px;padding:16px 4px}.board-row.expandable{padding-right:4px}.rank-player{grid-column:1 / -1;padding-right:56px}.row-toggle>span{top:22px;right:4px}.number-cell{grid-column:1}.row-ep{grid-column:2;font-size:14px;max-width:115px}.table-head{display:none}.number-details{padding:16px 0 22px}.rank-player small{display:block;margin:4px 0 0}.rank-player>div{display:block}.player-avatar{width:34px;height:34px;flex-basis:34px}}

@media(prefers-reduced-motion:reduce){.rngdle *{animation:none!important;transition:none!important;scroll-behavior:auto!important}.mystery-digits{background:none;-webkit-text-fill-color:var(--text-muted);color:var(--text-muted)}.roll-cta{box-shadow:0 0 16px #a855f726}.roll-cta:not(:disabled):hover,.roll-cta:not(:disabled):active{transform:none}}
</style>
