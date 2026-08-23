import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { Graph, GraphEdge, GraphNode } from '../api'
import { describeEdge, describeNode } from '../graph/describe'
import type { GraphControls } from './GraphCanvas'

interface Props {
  graph: Graph
  controls: React.RefObject<GraphControls | null>
  positions: () => Map<string, { x: number; y: number }>
  onSelectNode: (node: GraphNode) => void
  onSelectEdge: (edge: GraphEdge, at: { x: number; y: number }) => void
  onSimulateFrom: (node: GraphNode) => void
  onFocusNode: (node: GraphNode) => void
}

/**
 * The graph, for a keyboard.
 *
 * A canvas is a rectangle with no contents as far as the accessibility tree is
 * concerned, so until now every workload, posture and rule in the picture was
 * simply absent to anyone not reading it with their eyes — and unreachable to
 * anyone without a mouse. This is a real element with a real description per
 * node, moved between with the arrow keys.
 *
 * One tab stop, not one per node. Tab must not walk 214 workloads: it enters
 * the graph, the arrows move inside it, and Escape leaves. That is the same
 * bargain a listbox makes, and `aria-activedescendant` is how it is expressed
 * — the container keeps focus while the active item changes underneath it.
 *
 * Arrow keys follow real edges rather than screen geometry alone: of the nodes
 * this one actually connects to, go to whichever lies furthest in the direction
 * asked for. Stepping to something merely *near* on screen would be a lie about
 * the graph, which is the one thing the graph must not tell.
 */
export function GraphKeyboard({
  graph,
  controls,
  positions,
  onSelectNode,
  onSelectEdge,
  onSimulateFrom,
  onFocusNode,
}: Props) {
  const [active, setActive] = useState<string | null>(null)
  /** When stepping through the edges leaving a node rather than the nodes. */
  const [edgeIndex, setEdgeIndex] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)

  const nodesById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph])

  const neighbours = useMemo(() => {
    const out = new Map<string, string[]>()
    for (const e of graph.edges) {
      out.set(e.source, [...(out.get(e.source) ?? []), e.target])
      out.set(e.target, [...(out.get(e.target) ?? []), e.source])
    }
    return out
  }, [graph])

  const outgoing = useMemo(() => {
    const out = new Map<string, GraphEdge[]>()
    for (const e of graph.edges) {
      out.set(e.source, [...(out.get(e.source) ?? []), e])
      out.set(e.target, [...(out.get(e.target) ?? []), e])
    }
    return out
  }, [graph])

  // A graph that changed under the cursor should not leave it pointing at
  // something that is no longer drawn.
  useEffect(() => {
    if (active && !nodesById.has(active)) {
      setActive(graph.nodes[0]?.id ?? null)
      setEdgeIndex(null)
    }
  }, [active, graph.nodes, nodesById])

  const step = useCallback(
    (dx: number, dy: number) => {
      const from = active ?? graph.nodes[0]?.id
      if (!from) return
      const pos = positions()
      const here = pos.get(from)
      if (!here) return

      // Of the nodes this one is genuinely connected to, the one furthest along
      // the requested axis — and never one that lies behind us.
      let best: { id: string; score: number } | null = null
      for (const id of neighbours.get(from) ?? []) {
        const there = pos.get(id)
        if (!there) continue
        const along = (there.x - here.x) * dx + (there.y - here.y) * dy
        if (along <= 0) continue
        const across = Math.abs((there.x - here.x) * dy + (there.y - here.y) * dx)
        // Prefer straight ahead over merely forward.
        const score = along - across * 0.5
        if (!best || score > best.score) best = { id, score }
      }
      if (best) {
        setActive(best.id)
        setEdgeIndex(null)
      }
    },
    [active, graph.nodes, neighbours, positions],
  )

  const activeNode = active ? nodesById.get(active) : undefined
  const activeEdges = active ? (outgoing.get(active) ?? []) : []
  const activeEdge = edgeIndex !== null ? activeEdges[edgeIndex] : undefined

  const onKeyDown = (e: React.KeyboardEvent) => {
    const node = activeNode ?? graph.nodes[0]
    if (!node) return

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault()
        step(1, 0)
        break
      case 'ArrowLeft':
        e.preventDefault()
        step(-1, 0)
        break
      case 'ArrowDown':
        e.preventDefault()
        step(0, 1)
        break
      case 'ArrowUp':
        e.preventDefault()
        step(0, -1)
        break
      case 'e':
      case 'E': {
        // Onto the edges leaving this node, and around them. Edges were
        // reachable by mouse only, which is also why they were untestable.
        e.preventDefault()
        if (activeEdges.length === 0) return
        setEdgeIndex((cur) => (cur === null ? 0 : (cur + 1) % activeEdges.length))
        break
      }
      case 'Enter': {
        e.preventDefault()
        if (activeEdge) {
          const pos = positions().get(node.id)
          onSelectEdge(activeEdge, { x: pos?.x ?? 0, y: pos?.y ?? 0 })
          return
        }
        if (e.metaKey || e.ctrlKey) onSimulateFrom(node)
        else onSelectNode(node)
        break
      }
      case 'f':
      case 'F':
        e.preventDefault()
        onFocusNode(node)
        break
      case 'Escape':
        if (edgeIndex !== null) {
          e.preventDefault()
          setEdgeIndex(null)
          return
        }
        box.current?.blur()
        break
    }
  }

  const activeId = activeEdge
    ? `graph-edge-${edgeIndex}`
    : activeNode
      ? `graph-node-${activeNode.id}`
      : undefined

  return (
    <div
      ref={box}
      id="graph"
      tabIndex={0}
      role="application"
      aria-label="Cluster graph. Arrow keys move between connected nodes, E steps onto the edges leaving one, Enter opens it, F focuses the graph on it, Escape leaves."
      aria-activedescendant={activeId}
      onKeyDown={onKeyDown}
      onFocus={() => {
        if (!active) setActive(graph.nodes[0]?.id ?? null)
      }}
      className="absolute inset-0 z-10"
      // Pointer events stay with the canvas underneath; this exists for the
      // keyboard and the accessibility tree, not to intercept clicks.
      style={{ pointerEvents: 'none' }}
    >
      {/* The graph's actual content, for anyone not reading it with their eyes. */}
      <ul className="sr-only">
        {graph.nodes.map((n) => (
          <li key={n.id} id={`graph-node-${n.id}`}>
            {describeNode(n, graph)}
          </li>
        ))}
        {activeEdges.map((edge, i) => (
          <li key={edge.id} id={`graph-edge-${i}`}>
            {describeEdge(edge, graph)}
          </li>
        ))}
      </ul>

      {/* Where the keyboard is, visibly. Following an invisible cursor is not
          navigation, it is guessing. */}
      {activeNode && (
        <ActiveMarker
          controls={controls}
          nodeId={activeNode.id}
          positions={positions}
          label={activeEdge ? describeEdge(activeEdge, graph) : activeNode.label}
        />
      )}
    </div>
  )
}

/** A ring at the active node, in viewport coordinates. */
function ActiveMarker({
  controls,
  nodeId,
  positions,
  label,
}: {
  controls: React.RefObject<GraphControls | null>
  nodeId: string
  positions: () => Map<string, { x: number; y: number }>
  label: string
}) {
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  useEffect(() => {
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      // The card's own rectangle, not a fixed box at its centre: a 40px ring on
      // a 250px card lands squarely on the label it is meant to be pointing at.
      const card = controls.current?.rectFor(nodeId) ?? null
      if (card) return setRect(card)

      const graphPos = positions().get(nodeId)
      if (!graphPos) return setRect(null)
      const at = controls.current?.toViewport(graphPos)
      setRect(at ? { x: at.x - 20, y: at.y - 20, w: 40, h: 40 } : null)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [controls, nodeId, positions])

  if (!rect) return null
  return (
    <span
      aria-hidden="true"
      title={label}
      className="pointer-events-none absolute rounded-lg border-2 border-accent"
      style={{
        left: rect.x - 3,
        top: rect.y - 3,
        width: rect.w + 6,
        height: rect.h + 6,
      }}
    />
  )
}
