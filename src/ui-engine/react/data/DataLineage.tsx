import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Search } from 'lucide-react';

export interface LineageNode { id: string; label: string; kind?: string; description?: string; href?: string }
export interface LineageEdge { id: string; from: string; to: string; label?: string }
export interface DataLineageProps {
  nodes: LineageNode[];
  edges: LineageEdge[];
  title?: string;
  onOpenNode?: (node: LineageNode) => void;
  className?: string;
}

/** Trace upstream sources and downstream consumers for a selected data item. */
export function DataLineage({ nodes, edges, title = 'Data lineage', onOpenNode, className = '' }: DataLineageProps) {
  const [selected, setSelected] = useState(nodes[0]?.id ?? '');
  const [query, setQuery] = useState('');
  const graph = useMemo(() => {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const ancestors = new Map<string, Set<string>>(); const descendants = new Map<string, Set<string>>();
    for (const node of nodes) { ancestors.set(node.id, new Set()); descendants.set(node.id, new Set()); }
    for (const edge of edges) { if (byId.has(edge.from) && byId.has(edge.to)) { descendants.get(edge.from)?.add(edge.to); ancestors.get(edge.to)?.add(edge.from); } }
    return { byId, ancestors, descendants };
  }, [nodes, edges]);
  const directAncestors = edges.filter((edge) => edge.to === selected).map((edge) => ({ edge, node: graph.byId.get(edge.from) })).filter((item) => item.node);
  const directDescendants = edges.filter((edge) => edge.from === selected).map((edge) => ({ edge, node: graph.byId.get(edge.to) })).filter((item) => item.node);
  const reachable = (start: string, direction: 'up' | 'down') => {
    const output = new Set<string>(); const todo = [start]; const relation = direction === 'up' ? graph.ancestors : graph.descendants;
    while (todo.length) { const current = todo.pop()!; for (const next of relation.get(current) ?? []) if (!output.has(next)) { output.add(next); todo.push(next); } }
    return output;
  };
  const upstream = reachable(selected, 'up'); const downstream = reachable(selected, 'down');
  const visible = nodes.filter((node) => `${node.label} ${node.kind ?? ''} ${node.description ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const showNode = (node: LineageNode) => <EngineButton key={node.id} type="button" onClick={() => { setSelected(node.id); onOpenNode?.(node); }} aria-pressed={node.id === selected} className={`w-full rounded border px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${node.id === selected ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]' : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)]'}`}><span className="block text-sm font-medium text-[var(--uie-text-primary)]">{node.label}</span><span className="mt-0.5 block text-xs text-[var(--uie-text-secondary)]">{node.kind ?? 'Data item'}{node.description ? ` · ${node.description}` : ''}</span></EngineButton>;
  const activeNode = graph.byId.get(selected);
  return <section data-uie-universal-actions className={`space-y-4 ${className}`} aria-labelledby="data-lineage-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="data-lineage-title" className="text-xl font-semibold text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Inspect source inputs and downstream data that depends on the selected item.</p></div><label className="relative block w-full sm:max-w-60"><span className="sr-only">Search lineage nodes</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a data item" className="min-h-10 w-full rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] pl-9 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" /></label></header>
    <div className="grid gap-4 lg:grid-cols-[minmax(200px,.7fr)_minmax(0,1.3fr)]"><div className="max-h-[28rem] space-y-2 overflow-y-auto rounded border border-[var(--uie-border-subtle)] p-3" aria-label="Lineage items">{visible.map(showNode)}{visible.length === 0 && <p className="p-4 text-sm text-[var(--uie-text-secondary)]">No data items match the search.</p>}</div>
      {!activeNode ? <p className="rounded border border-dashed p-6 text-sm text-[var(--uie-text-secondary)]">Select a data item to inspect its lineage.</p> : <div className="space-y-4 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-canvas)] p-4"><div className="grid gap-3 md:grid-cols-3"><section><h3 className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--uie-text-secondary)]"><ArrowUp className="h-4 w-4" />Upstream · {upstream.size}</h3><div className="space-y-2">{directAncestors.map(({ edge, node }) => <div key={edge.id}>{showNode(node!)}{edge.label && <p className="mt-1 pl-2 text-[10px] text-[var(--uie-text-muted)]">{edge.label}</p>}</div>)}{!directAncestors.length && <p className="text-xs text-[var(--uie-text-muted)]">No direct inputs.</p>}</div></section><section className="flex flex-col items-center justify-center rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-3 text-center"><div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]"><ArrowRight className="h-5 w-5" /></div><p className="mt-2 text-sm font-semibold text-[var(--uie-text-primary)]">{activeNode.label}</p><p className="text-xs text-[var(--uie-text-secondary)]">{activeNode.kind ?? 'Selected item'}</p><p className="mt-2 text-[10px] text-[var(--uie-text-muted)]">{upstream.size} upstream · {downstream.size} downstream</p></section><section><h3 className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--uie-text-secondary)]"><ArrowDown className="h-4 w-4" />Downstream · {downstream.size}</h3><div className="space-y-2">{directDescendants.map(({ edge, node }) => <div key={edge.id}>{showNode(node!)}{edge.label && <p className="mt-1 pl-2 text-[10px] text-[var(--uie-text-muted)]">{edge.label}</p>}</div>)}{!directDescendants.length && <p className="text-xs text-[var(--uie-text-muted)]">No direct consumers.</p>}</div></section></div></div>}
    </div>
  </section>;
}
