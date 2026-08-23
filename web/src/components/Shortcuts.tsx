import * as Dialog from '@radix-ui/react-dialog'

import { Kbd } from './ui/kbd'

const GROUPS: { title: string; keys: [string, string][] }[] = [
  {
    title: 'Anywhere',
    keys: [
      ['⌘K', 'search or simulate'],
      ['/', 'the same, without a modifier'],
      ['S', 'simulate a connection'],
      ['N', 'namespace level'],
      ['W', 'workload level'],
      ['U', 'only unprotected'],
      ['?', 'this list'],
      ['esc', 'close, or clear the selection'],
    ],
  },
  {
    title: 'In the graph',
    keys: [
      ['↑ ↓ ← →', 'step to a connected node'],
      ['E', 'step onto the edges leaving it'],
      ['↵', 'open it in the panel'],
      ['⌘↵', 'simulate from it'],
      ['F', 'focus the graph on it'],
      ['esc', 'leave the graph'],
    ],
  },
]

/**
 * The shortcut list, on ?.
 *
 * Every one of these already worked; none of them was written down anywhere a
 * person would look. A keyboard interface nobody can discover is a keyboard
 * interface for whoever wrote it.
 */
export function Shortcuts({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(34rem,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line bg-overlay p-5 shadow-2xl outline-none">
          <Dialog.Title className="text-[14px] font-semibold tracking-tight">
            Keyboard shortcuts
          </Dialog.Title>

          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {GROUPS.map((group) => (
              <section key={group.title}>
                <h3 className="text-[10.5px] font-semibold tracking-[0.07em] text-text-dim uppercase">
                  {group.title}
                </h3>
                <dl className="mt-2 space-y-1.5">
                  {group.keys.map(([key, what]) => (
                    <div key={key} className="flex items-baseline gap-2.5">
                      <dt className="w-20 shrink-0">
                        <Kbd>{key}</Kbd>
                      </dt>
                      <dd className="text-[12px] text-text-body">{what}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
