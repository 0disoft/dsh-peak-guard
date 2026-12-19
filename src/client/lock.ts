import { useLayoutEffect, useState } from 'react'

type Block = { readonly reason: string }
export interface ComposerBlocks {
  storeFor(id: string): {
    getSnapshot(): Block | undefined
    subscribe(listener: () => void): () => void
  }
  set(id: string, block: Block | undefined): void
  forget(id: string): void
}

const supported = new WeakMap<ComposerBlocks, boolean>()
const owned = new WeakSet<Block>()

// The registry is a single shared cell, not a stack. Verify identity on an
// isolated store before writing to a real session, never by matching text.
function preservesIdentity(blocks: ComposerBlocks): boolean {
  const known = supported.get(blocks)
  if (known !== undefined) return known
  if (typeof blocks.forget !== 'function' || typeof blocks.set !== 'function' ||
    typeof blocks.storeFor !== 'function' || !globalThis.crypto?.getRandomValues) return false
  const probe = 'peak-guard-probe-' + crypto.getRandomValues(new Uint32Array(4)).join('-')
  const value = { reason: 'Peak Guard' }
  let ok = false
  try {
    try {
      const store = blocks.storeFor(probe)
      blocks.set(probe, value)
      ok = typeof store.subscribe === 'function' && store.getSnapshot() === value &&
        blocks.storeFor(probe).getSnapshot() === value
    } finally {
      blocks.forget(probe)
    }
  } catch {
    ok = false
  }
  supported.set(blocks, ok)
  return ok
}

type Status = 'inactive' | 'locked' | 'external' | 'unsupported'

export function useComposerLock(blocks: ComposerBlocks | undefined, id: string, reason: string) {
  const [status, setStatus] = useState<Status>('inactive')
  useLayoutEffect(() => {
    if (!reason) {
      setStatus('inactive')
      return
    }
    if (!blocks || !preservesIdentity(blocks)) {
      setStatus('unsupported')
      return
    }
    const store = blocks.storeFor(id)
    const mine = { reason }
    owned.add(mine)
    let writing = false
    const sync = () => {
      if (writing) return
      if (store.getSnapshot() === undefined) {
        writing = true
        try { blocks.set(id, mine) } finally { writing = false }
      }
      const current = store.getSnapshot()
      setStatus(current && owned.has(current) ? 'locked' : 'external')
    }
    const unsubscribe = store.subscribe(sync)
    sync()
    return () => {
      unsubscribe()
      owned.delete(mine)
      // A replacement, even one with identical text, belongs to someone else.
      if (store.getSnapshot() === mine && blocks.storeFor(id).getSnapshot() === mine) {
        blocks.set(id, undefined)
      }
    }
  }, [blocks, id, reason])
  return reason ? status : 'inactive'
}
