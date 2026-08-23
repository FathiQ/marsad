import type { Graph, GraphEdge, GraphNode } from '../api'

/**
 * What a node is, in a sentence.
 *
 * The graph is a canvas, which means that to a screen reader it has until now
 * been a rectangle with no contents at all — every workload, every posture and
 * every rule invisible. These sentences are the graph's actual content for
 * anyone not reading it with their eyes, so they carry what the card carries:
 * what it is, where it lives, whether anything protects it, and what reaches
 * it on which port.
 */
export function describeNode(node: GraphNode, graph: Graph): string {
  const parts: string[] = [node.label]

  switch (node.kind) {
    case 'workload':
      if (node.workloadKind) parts.push(`${node.workloadKind} in ${node.namespace}`)
      if (node.replicas && node.replicas > 1) parts.push(`${node.replicas} replicas`)
      break
    case 'namespace':
      parts.push('namespace')
      if (node.workloads) {
        parts.push(
          node.unprotected
            ? `${node.unprotected} of ${node.workloads} workloads unprotected`
            : `${node.workloads} workloads`,
        )
      }
      if (node.system) parts.push('collapsed, press Enter to expand')
      break
    case 'domain':
      parts.push('domain outside the cluster')
      break
    case 'cidr':
      parts.push('address range outside the cluster')
      break
    case 'world':
    case 'any':
      parts.push('anything, in or outside the cluster')
      break
  }

  if (node.kind === 'workload' && node.isolation) {
    const { ingress, egress } = node.isolation
    if (!ingress && !egress) parts.push('no policy selects it')
    else if (!ingress) parts.push('not isolated for ingress')
    else if (!egress) parts.push('not isolated for egress')
  }
  if (node.exposed) parts.push('reachable from outside the cluster')

  // What reaches it, and on what. Capped: a workload open on forty ports is a
  // finding, not a sentence, and the panel is where the full list belongs.
  const inbound = graph.edges.filter((e) => e.target === node.id)
  const label = (e: GraphEdge) => {
    const from = graph.nodes.find((n) => n.id === e.source)
    const ports = e.ports?.length ? e.ports.join(', ') : 'any port'
    return `${ports} from ${from?.label ?? 'unknown'}`
  }
  if (inbound.length > 0) {
    const shown = inbound.slice(0, 3).map(label).join('; ')
    parts.push(
      inbound.length > 3 ? `accepts ${shown}, and ${inbound.length - 3} more` : `accepts ${shown}`,
    )
  }

  return parts.join(', ')
}

/** One edge, in a sentence. */
export function describeEdge(edge: GraphEdge, graph: Graph): string {
  const from = graph.nodes.find((n) => n.id === edge.source)?.label ?? edge.source
  const to = graph.nodes.find((n) => n.id === edge.target)?.label ?? edge.target
  const ports = edge.ports?.length ? edge.ports.join(', ') : 'any port'
  const kind =
    edge.kind === 'allowed'
      ? 'allowed by a rule'
      : edge.kind === 'approximate'
        ? 'depends on DNS'
        : 'allowed by default'
  return `${from} to ${to}, ${ports}, ${kind}`
}
