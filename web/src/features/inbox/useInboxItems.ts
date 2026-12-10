import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { useEffect, useRef, useState } from 'react'
import { db } from '../../firebase'
import { useAuth } from '../../auth/AuthGate'
import { reorderItem, sortByOrder } from '../../lib/reorder'
import { capitalizeFirst } from '../../lib/text'

const RESOLVED_LIMIT = 20

export type InboxItem = {
  id: string
  text: string
  createdAt: Timestamp | null
  status: 'open' | 'snoozed' | 'resolved' | 'converted_to_task'
  resolvedAt: Timestamp | null
  order?: number
}

export function useInboxItems() {
  const { user } = useAuth()
  const [openItems, setOpenItems] = useState<InboxItem[]>([])
  const [resolvedItems, setResolvedItems] = useState<InboxItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const reactivatingRef = useRef(new Set<string>())

  useEffect(() => {
    // status "in" ['open','snoozed'] instead of just "open": snooze was removed from the UI
    // (replaced by "Agendar"), but items snoozed under the old flow still need a way back —
    // any leftover 'snoozed' doc is migrated to 'open' the moment it's read here.
    const q = query(
      collection(db, 'users', user.uid, 'inboxItems'),
      where('status', 'in', ['open', 'snoozed']),
      orderBy('createdAt', 'desc'),
    )
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as InboxItem)
        for (const item of items) {
          if (item.status === 'snoozed' && !reactivatingRef.current.has(item.id)) {
            reactivatingRef.current.add(item.id)
            updateDoc(doc(db, 'users', user.uid, 'inboxItems', item.id), {
              status: 'open',
              snoozedUntil: null,
            }).finally(() => reactivatingRef.current.delete(item.id))
          }
        }
        setOpenItems(sortByOrder(items))
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('useInboxItems onSnapshot error', err)
        setError(err.message)
        setLoading(false)
      },
    )
  }, [user.uid])

  useEffect(() => {
    const q = query(
      collection(db, 'users', user.uid, 'inboxItems'),
      where('status', '==', 'resolved'),
      orderBy('resolvedAt', 'desc'),
      limit(RESOLVED_LIMIT),
    )
    return onSnapshot(q, (snapshot) => {
      setResolvedItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as InboxItem))
    })
  }, [user.uid])

  const addItem = (text: string) => {
    const capitalized = capitalizeFirst(text)
    if (!capitalized) return
    // New items always land at the top, regardless of any manual reordering
    // already done: pick an order below the current minimum.
    const orders = openItems.map((i) => i.order).filter((o): o is number => typeof o === 'number')
    const order = orders.length ? Math.min(...orders) - 1 : 0
    return addDoc(collection(db, 'users', user.uid, 'inboxItems'), {
      text: capitalized,
      status: 'open',
      source: 'web',
      order,
      createdAt: serverTimestamp(),
    })
  }

  const resolveItem = (id: string) =>
    updateDoc(doc(db, 'users', user.uid, 'inboxItems', id), {
      status: 'resolved',
      resolvedAt: serverTimestamp(),
    })

  const discardItem = (id: string) => deleteDoc(doc(db, 'users', user.uid, 'inboxItems', id))

  /** Deletes every resolved item, including those beyond the ones listed on screen. */
  const clearResolvedItems = async () => {
    const snapshot = await getDocs(
      query(collection(db, 'users', user.uid, 'inboxItems'), where('status', '==', 'resolved')),
    )
    // Firestore caps a batch at 500 writes.
    for (let i = 0; i < snapshot.docs.length; i += 500) {
      const batch = writeBatch(db)
      snapshot.docs.slice(i, i + 500).forEach((d) => batch.delete(d.ref))
      await batch.commit()
    }
  }

  const markConvertedToTask = (id: string, taskId: string) =>
    updateDoc(doc(db, 'users', user.uid, 'inboxItems', id), {
      status: 'converted_to_task',
      linkedTaskId: taskId,
    })

  const moveItem = (fromIndex: number, toIndex: number) =>
    reorderItem(db, ['users', user.uid, 'inboxItems'], openItems, fromIndex, toIndex)

  return {
    items: openItems,
    resolvedItems,
    loading,
    error,
    addItem,
    resolveItem,
    discardItem,
    clearResolvedItems,
    markConvertedToTask,
    moveItem,
  }
}
