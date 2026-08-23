import type { Page } from '@playwright/test'

/**
 * The example cluster, as the API would report it.
 *
 * Mirrors examples/ deliberately: these are the screenshots in the README, and
 * a reader who runs `kubectl apply -f examples/` should recognise what they
 * are looking at. The deliberately-wrong policies in 90-insecure.yaml are left
 * out — they exist to trip findings, and in a screenshot they only add noise to
 * a picture whose job is to show the shape of a healthy demo.
 */
const NAMESPACE = 'marsad-demo'
const EDGE = 'marsad-demo-edge'

export const meta = {
  revision: 12,
  builtAt: '2026-08-23T09:00:00Z',
  capabilities: {
    policies: [
      { provider: 'k8s', group: 'networking.k8s.io', resource: 'networkpolicies', available: true },
      {
        provider: 'aws-anp',
        group: 'networking.k8s.aws',
        resource: 'applicationnetworkpolicies',
        available: true,
      },
    ],
  },
  counts: { namespaces: 2, workloads: 4, policies: 5 },
  warnings: null,
  combineMode: 'intersect',
  readOnly: true,
  version: 'v0.1.3',
}

export const namespaces = [
  { name: EDGE, workloads: 2, policies: 1, unprotected: 1 },
  { name: NAMESPACE, workloads: 2, policies: 4, unprotected: 0 },
]

const api = `wl:${NAMESPACE}/Deployment/api`
const db = `wl:${NAMESPACE}/Deployment/db`
const web = `wl:${EDGE}/Deployment/web`
const worker = `wl:${EDGE}/Deployment/worker`
const s3 = 'domain:*.s3.us-east-1.amazonaws.com'
const anyNode = 'any:all'

export const workloadGraph = {
  level: 'workload',
  nodes: [
    { id: web, kind: 'workload', label: 'web', namespace: EDGE, workloadKind: 'Deployment', replicas: 2, isolation: { ingress: false, egress: true } },
    { id: api, kind: 'workload', label: 'api', namespace: NAMESPACE, workloadKind: 'Deployment', replicas: 3, isolation: { ingress: true, egress: true } },
    { id: db, kind: 'workload', label: 'db', namespace: NAMESPACE, workloadKind: 'Deployment', replicas: 1, isolation: { ingress: true, egress: true } },
    // The one nothing selects. Without it the headline signal only ever counts
    // infrastructure, which is the whole reason it exists in examples/.
    { id: worker, kind: 'workload', label: 'worker', namespace: EDGE, workloadKind: 'Deployment', replicas: 1, isolation: { ingress: false, egress: false } },
    { id: s3, kind: 'domain', label: '*.s3.us-east-1.amazonaws.com' },
    { id: anyNode, kind: 'any', label: 'any' },
  ],
  edges: [
    {
      id: `${web}|${api}|allowed`,
      source: web,
      target: api,
      kind: 'allowed',
      ports: ['8080/TCP'],
      via: [`networking.k8s.io/NetworkPolicy/${NAMESPACE}/api-allow-ingress-from-web#ingress[0]`],
    },
    {
      id: `${api}|${db}|allowed`,
      source: api,
      target: db,
      kind: 'allowed',
      ports: ['5432/TCP'],
      via: [`networking.k8s.io/NetworkPolicy/${NAMESPACE}/db-allow-from-api#ingress[0]`],
    },
    {
      id: `${api}|${s3}|approximate`,
      source: api,
      target: s3,
      kind: 'approximate',
      ports: ['443/TCP'],
      via: [`networking.k8s.aws/ApplicationNetworkPolicy/${NAMESPACE}/api-allow-aws-services#egress[0]`],
      note: 'Marsad does not resolve DNS, so it cannot confirm an address is covered by this wildcard.',
    },
    { id: `${anyNode}|${worker}|default`, source: anyNode, target: worker, kind: 'default', via: [] },
    { id: `${worker}|${anyNode}|default`, source: worker, target: anyNode, kind: 'default', via: [] },
  ],
}

export const namespaceGraph = {
  level: 'namespace',
  nodes: [
    { id: `ns:${EDGE}`, kind: 'namespace', label: EDGE, namespace: EDGE, workloads: 2, unprotected: 1, isolation: { ingress: false, egress: false } },
    { id: `ns:${NAMESPACE}`, kind: 'namespace', label: NAMESPACE, namespace: NAMESPACE, workloads: 2, unprotected: 0, isolation: { ingress: true, egress: true } },
    { id: s3, kind: 'domain', label: '*.s3.us-east-1.amazonaws.com' },
  ],
  edges: [
    {
      id: `ns:${EDGE}|ns:${NAMESPACE}|allowed`,
      source: `ns:${EDGE}`,
      target: `ns:${NAMESPACE}`,
      kind: 'allowed',
      ports: ['8080/TCP'],
      via: [`networking.k8s.io/NetworkPolicy/${NAMESPACE}/api-allow-ingress-from-web#ingress[0]`],
    },
    {
      id: `ns:${NAMESPACE}|${s3}|approximate`,
      source: `ns:${NAMESPACE}`,
      target: s3,
      kind: 'approximate',
      ports: ['443/TCP'],
      via: [`networking.k8s.aws/ApplicationNetworkPolicy/${NAMESPACE}/api-allow-aws-services#egress[0]`],
    },
  ],
}

/** api: isolated both ways, with real rules and the policies behind them. */
export const apiDetail = {
  workload: {
    ref: { group: 'apps', kind: 'Deployment', namespace: NAMESPACE, name: 'api' },
    kind: 'Deployment',
    labels: { app: 'api' },
    replicas: 3,
    ports: [{ name: 'http', port: 8080, protocol: 'TCP' }],
  },
  isolation: {
    ingress: true,
    egress: true,
    ingressBy: [{ group: 'networking.k8s.io', kind: 'NetworkPolicy', namespace: NAMESPACE, name: 'api-allow-ingress-from-web' }],
    egressBy: [{ group: 'networking.k8s.aws', kind: 'ApplicationNetworkPolicy', namespace: NAMESPACE, name: 'api-allow-aws-services' }],
  },
  policies: [
    {
      ref: { group: 'networking.k8s.io', kind: 'NetworkPolicy', namespace: NAMESPACE, name: 'api-allow-ingress-from-web' },
      provider: 'k8s',
      types: 'Ingress',
      selector: 'app=api',
      yaml: `apiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: api-allow-ingress-from-web\n  namespace: ${NAMESPACE}\nspec:\n  podSelector:\n    matchLabels:\n      app: api\n  policyTypes:\n    - Ingress\n  ingress:\n    - from:\n        - namespaceSelector:\n            matchLabels:\n              tier: edge\n          podSelector:\n            matchLabels:\n              app: web\n      ports:\n        - port: 8080\n`,
    },
    {
      ref: { group: 'networking.k8s.aws', kind: 'ApplicationNetworkPolicy', namespace: NAMESPACE, name: 'api-allow-aws-services' },
      provider: 'aws-anp',
      types: 'Egress',
      selector: 'app=api',
      yaml: `apiVersion: networking.k8s.aws/v1alpha1\nkind: ApplicationNetworkPolicy\nmetadata:\n  name: api-allow-aws-services\n  namespace: ${NAMESPACE}\nspec:\n  podSelector:\n    matchLabels:\n      app: api\n  egress:\n    - to:\n        - domainNames:\n            - "*.s3.us-east-1.amazonaws.com"\n      ports:\n        - port: 443\n`,
    },
  ],
  ingress: {
    workload: { kind: 'Deployment', namespace: NAMESPACE, name: 'api' },
    direction: 0,
    isolated: true,
    allows: [
      {
        peer: { kind: 'pods', display: `ns=${EDGE}, app=web`, workloads: [] },
        ports: [{ protocol: 'TCP', from: 8080, to: 8080 }],
        via: [`networking.k8s.io/NetworkPolicy/${NAMESPACE}/api-allow-ingress-from-web#ingress[0]`],
      },
    ],
  },
  egress: {
    workload: { kind: 'Deployment', namespace: NAMESPACE, name: 'api' },
    direction: 1,
    isolated: true,
    allows: [
      {
        peer: { kind: 'domain', domain: '*.s3.us-east-1.amazonaws.com', display: '*.s3.us-east-1.amazonaws.com' },
        ports: [{ protocol: 'TCP', from: 443, to: 443 }],
        via: [`networking.k8s.aws/ApplicationNetworkPolicy/${NAMESPACE}/api-allow-aws-services#egress[0]`],
        approximate: true,
        note: 'Marsad does not resolve DNS, so it cannot confirm an address is covered by this wildcard.',
      },
    ],
  },
  rules: {
    [`networking.k8s.io/NetworkPolicy/${NAMESPACE}/api-allow-ingress-from-web#ingress[0]`]: {
      policy: { group: 'networking.k8s.io', kind: 'NetworkPolicy', namespace: NAMESPACE, name: 'api-allow-ingress-from-web' },
      provider: 'k8s',
      path: 'spec.ingress[0]',
    },
    [`networking.k8s.aws/ApplicationNetworkPolicy/${NAMESPACE}/api-allow-aws-services#egress[0]`]: {
      policy: { group: 'networking.k8s.aws', kind: 'ApplicationNetworkPolicy', namespace: NAMESPACE, name: 'api-allow-aws-services' },
      provider: 'aws-anp',
      path: 'spec.egress[0]',
    },
  },
}

/** Denied, by a rule with a name — and what that rule does accept. */
export const deniedVerdict = {
  allowed: false,
  undecidable: false,
  egress: {
    result: 'allowed',
    reason: 'not-isolated',
    explain: `no policy applies egress rules to apps/Deployment/${EDGE}/worker, so all egress traffic is allowed by default`,
  },
  ingress: {
    result: 'denied',
    reason: 'no-matching-rule',
    via: [],
    explain: `apps/Deployment/${NAMESPACE}/db is ingress-isolated by networking.k8s.io/NetworkPolicy/${NAMESPACE}/default-deny-all and no rule allows apps/Deployment/${EDGE}/worker on 5432/TCP`,
  },
  summary: `DENIED: apps/Deployment/${EDGE}/worker → apps/Deployment/${NAMESPACE}/db on 5432/TCP`,
}

export const dbDetail = {
  ...apiDetail,
  workload: {
    ref: { group: 'apps', kind: 'Deployment', namespace: NAMESPACE, name: 'db' },
    kind: 'Deployment',
    labels: { app: 'db' },
    replicas: 1,
    ports: [{ name: 'postgres', port: 5432, protocol: 'TCP' }],
  },
  ingress: {
    workload: { kind: 'Deployment', namespace: NAMESPACE, name: 'db' },
    direction: 0,
    isolated: true,
    allows: [
      {
        peer: { kind: 'pods', display: `ns=${NAMESPACE}, app=api`, workloads: [] },
        ports: [{ protocol: 'TCP', from: 5432, to: 5432 }],
        via: [`networking.k8s.io/NetworkPolicy/${NAMESPACE}/db-allow-from-api#ingress[0]`],
      },
    ],
  },
}

export const policies = [
  { ref: { kind: 'NetworkPolicy', namespace: NAMESPACE, name: 'default-deny-all' }, provider: 'k8s', types: 'Ingress,Egress', selector: '*', selects: 2 },
  { ref: { kind: 'NetworkPolicy', namespace: NAMESPACE, name: 'api-allow-ingress-from-web' }, provider: 'k8s', types: 'Ingress', selector: 'app=api', selects: 1 },
  { ref: { kind: 'NetworkPolicy', namespace: NAMESPACE, name: 'allow-dns-egress' }, provider: 'k8s', types: 'Egress', selector: '*', selects: 2 },
  { ref: { kind: 'ApplicationNetworkPolicy', namespace: NAMESPACE, name: 'api-allow-aws-services' }, provider: 'aws-anp', types: 'Egress', selector: 'app=api', selects: 1 },
  { ref: { kind: 'NetworkPolicy', namespace: EDGE, name: 'web-allow-egress-to-api' }, provider: 'k8s', types: 'Egress', selector: 'app=web', selects: 1 },
]

/** Serves the demo cluster, with a live stream so nothing says "reconnecting". */
export async function mockDemo(page: Page, level: 'workload' | 'namespace' = 'workload') {
  const graph = level === 'workload' ? workloadGraph : namespaceGraph
  await page.routeWebSocket(/\/api\/stream/, (ws) => {
    ws.send(JSON.stringify({ type: 'graph', revision: 12, graph }))
  })
  await page.route('**/api/meta', (r) => r.fulfill({ json: meta }))
  await page.route('**/api/namespaces', (r) => r.fulfill({ json: namespaces }))
  await page.route('**/api/policies', (r) => r.fulfill({ json: policies }))
  await page.route('**/api/health', (r) =>
    r.fulfill({ json: { ok: true, ready: true, time: new Date().toISOString(), progress: [] } }),
  )
  await page.route('**/api/graph*', (r) => r.fulfill({ json: { revision: 12, graph } }))
  await page.route('**/api/workloads/**', (r) =>
    r.fulfill({ json: r.request().url().includes('/db') ? dbDetail : apiDetail }),
  )
  await page.route('**/api/simulate', (r) => r.fulfill({ json: deniedVerdict }))
}
