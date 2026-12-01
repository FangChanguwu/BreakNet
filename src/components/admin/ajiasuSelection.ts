export type AjiasuNode = { id: string; name: string; available: boolean }
export function regionName(name: string) { return name.replace(/\s*#\d+\s*$/, '').trim() }
export function reconcileSelection(nodes: AjiasuNode[], selection: { region: string; node: string }) {
  const region = nodes.some(n => regionName(n.name) === selection.region) ? selection.region : ''
  const node = nodes.some(n => n.id === selection.node && regionName(n.name) === region) ? selection.node : ''
  return { region, node }
}
const natural = new Intl.Collator('zh-CN', { numeric: true })
export function groupNodes(nodes: AjiasuNode[]) {
  const groups = new Map<string, AjiasuNode[]>()
  for (const node of nodes) {
    const name = regionName(node.name)
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name)!.push(node)
  }
  return [...groups].sort(([a], [b]) => natural.compare(a, b)).map(([name, nodes]) => ({ name, nodes: nodes.sort((a, b) => natural.compare(a.name, b.name) || natural.compare(a.id, b.id)) }))
}
