import { useEffect, useState } from 'react'

/**
 * Subscribes to a media query.
 *
 * Used rather than CSS alone where the difference is structural: below 700px
 * the graph is not narrowed, it is replaced, and rendering both to hide one
 * would keep a WebGL canvas and a layout worker alive to draw something nobody
 * can see.
 *
 * Read synchronously on first render so the first paint is already the right
 * shape — a graph that appears and is then swapped for a list is worse than
 * either.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** Below this the graph is replaced by a list. A node-link diagram at phone
 * width is not a small diagram, it is an unreadable one. */
export const NARROW = '(max-width: 699px)'

/** Below this the rail becomes an icon strip and the header sheds its meta. */
export const CRAMPED = '(max-width: 1099px)'
