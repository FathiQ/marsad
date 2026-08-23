import { useMemo } from 'react'

import type { Graph, GraphNode } from '../api'
import { isUnprotected } from '../graph/style'
import { cn } from '../lib/cn'
import { Badge } from './ui/badge'

interface Props {
  graph: Graph
  onSelect: (node: GraphNode) => void
}

/**
 * The same data as the graph, as a list.
 *
 * Not a fallback, an answer. A node-link diagram at phone width is not a small
 * diagram — it is an unreadable one, and shrinking it would be pretending
 * otherwise. Everything the graph carries that a list can carry is here: which
 * namespace, whether anything protects it, what it accepts. What is lost is the
 * shape of the connections, which is the part that genuinely needs the space.
 *
 * Ordered worst-first, because a list is read from the top and the reason
 * anyone opened this is at that end.
 */
export function WorkloadList({ graph, onSelect }: Props) {
  const groups = useMemo(() => {
    const ports = new Map<string, string[]>()
    for (const e of graph.edges) {
      if (!e.ports?.length) continue
      const list = ports.get(e.target) ?? []
      for (const p of e.ports) if (!list.includes(p)) list.push(p)
      ports.set(e.target, list)
    }

    const byNamespace = new Map<string, GraphNode[]>()
    for (const n of graph.nodes) {
      if (n.kind !== 'workload' && n.kind !== 'namespace') continue
      const ns = n.namespace ?? n.label
      byNamespace.set(ns, [...(byNamespace.get(ns) ?? []), n])
    }

    return [...byNamespace.entries()]
      .map(([namespace, nodes]) => ({
        namespace,
        unprotected: nodes.filter(isUnprotected).length,
        nodes: [...nodes].sort((a, b) => {
          const bad = Number(isUnprotected(b)) - Number(isUnprotected(a))
          return bad || a.label.localeCompare(b.label)
        }),
        ports,
      }))
      .sort((a, b) => b.unprotected - a.unprotected || a.namespace.localeCompare(b.namespace))
  }, [graph])

  const total = useMemo(
    () => groups.reduce((sum, g) => sum + g.nodes.length, 0),
    [groups],
  )

  if (groups.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-[13px] text-muted">
        Nothing to list. No workloads Marsad can see.
      </p>
    )
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {/* Said where the question gets asked. A control that silently does
          nothing teaches people the tool is broken; saying why it is off
          teaches them something true about it. */}
      <p className="border-b border-line bg-panel px-4 py-2 text-[11.5px] leading-relaxed text-text-dim">
        <span className="font-medium text-muted">Graph needs 700px or more.</span> Nothing is hidden
        here — the same <span className="num">{total}</span> workloads, ordered worst first.
      </p>
      {groups.map((group) => (
        <section key={group.namespace}>
          <h2 className="sticky top-0 z-10 flex items-center gap-2 border-y border-line bg-panel px-4 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-text-dim uppercase">
            <span className="flex-1 truncate">{group.namespace}</span>
            {group.unprotected > 0 && (
              // normal-case: the heading is uppercased, and badges are lower
              // case everywhere else in the product.
              <Badge tone="danger" className="normal-case">
                <span className="num">{group.unprotected}</span> unprotected
              </Badge>
            )}
          </h2>

          <ul>
            {group.nodes.map((node) => {
              const bad = isUnprotected(node)
              const ports = group.ports.get(node.id) ?? []
              return (
                <li key={node.id}>
                  <button
                    onClick={() => onSelect(node)}
                    className={cn(
                      'flex w-full items-center gap-2.5 border-b border-line px-4 py-2.5 text-left',
                      'outline-none focus-visible:ring-2 focus-visible:ring-accent/70 -outline-offset-2',
                      bad ? 'bg-danger/5' : 'hover:bg-elevated',
                    )}
                  >
                    <span
                      className={cn(
                        'h-8 w-1 shrink-0 rounded-full',
                        bad ? 'bg-danger' : 'bg-line-strong',
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-fg">
                        {node.label}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-[11px] text-text-dim">
                        {ports.length > 0 ? `accepts ${ports.join(', ')}` : 'no inbound rules'}
                      </span>
                    </span>
                    <Badge tone={bad ? 'danger' : 'neutral'}>
                      {bad ? 'unprotected' : 'protected'}
                    </Badge>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
