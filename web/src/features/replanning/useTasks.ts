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
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthGate'
import { db } from '../../firebase'
import { todayDateString, tomorrowDateString } from '../../lib/dates'
import { sortByOrder } from '../../lib/reorder'
import { capitalizeFirst } from '../../lib/text'

export type TaskStatus = 'pending' | 'in_progress' | 'done' | 'not_done'

export type ReplanReason =
  | 'ran_out_of_time'
  | 'procrastinated'
  | 'deprioritized'
  | 'blocked_by_other'
  | 'other'

export const REPLAN_REASONS: { value: ReplanReason; label: string }[] = [
  { value: 'ran_out_of_time', label: 'Não deu tempo' },
  { value: 'procrastinated', label: 'Procrastinei' },
  { value: 'deprioritized', label: 'Despriorizei' },
  { value: 'blocked_by_other', label: 'Bloqueado por outra coisa' },
  { value: 'other', label: 'Outro motivo' },
]

export type TaskItem = {
  id: string
  title: string
  notes: string | null
  planDate: string
  status: TaskStatus
  pushCount: number
  sourceInboxItemId: string | null
  createdAt: Timestamp | null
  order?: number
  durationHours?: number | null
  sourceWorkTaskId?: string | null
  /** Top priority ("fogo"). Only one level for now. */
  priority?: boolean
  /** Optional user-defined group; pending tasks are shown under an expander per group. */
  group?: string | null
}

export type ReplanHistoryEntry = {
  id: string
  fromDate: string
  toDate: string
  reason: ReplanReason
  reasonNote: string | null
  decidedAt: Timestamp | null
}

export function writeTaskDuration(uid: string, id: string, hours: number | null) {
  return updateDoc(doc(db, 'users', uid, 'tasks', id), {
    durationHours: hours !== null && Number.isFinite(hours) && hours >= 0 ? hours : null,
  })
}

export function useReplanHistory(taskId: string | null) {
  const { user } = useAuth()
  const [history, setHistory] = useState<ReplanHistoryEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!taskId) return
    setLoading(true)
    const q = query(
      collection(db, 'users', user.uid, 'tasks', taskId, 'replanHistory'),
      orderBy('decidedAt', 'desc'),
    )
    return onSnapshot(q, (snapshot) => {
      setHistory(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as ReplanHistoryEntry))
      setLoading(false)
    })
  }, [user.uid, taskId])

  return { history, loading }
}

export function useTasks(date: string = todayDateString()) {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const q = query(
      collection(db, 'users', user.uid, 'tasks'),
      where('planDate', '==', date),
      orderBy('createdAt', 'asc'),
    )
    return onSnapshot(
      q,
      (snapshot) => {
        setTasks(sortByOrder(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as TaskItem)))
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('useTasks onSnapshot error', err)
        setError(err.message)
        setLoading(false)
      },
    )
  }, [user.uid, date])

  const addTask = (
    title: string,
    sourceInboxItemId: string | null = null,
    planDate?: string,
    group: string | null = null,
  ) => {
    const capitalized = capitalizeFirst(title)
    if (!capitalized) return
    const resolvedPlanDate = planDate ?? date
    // New tasks land at the top of their day's queue, regardless of any manual
    // reordering already done: pick an order below the current minimum. Only
    // meaningful when adding to the day this hook already has loaded — for a
    // different day, we don't have its task list to compute against.
    const orders =
      resolvedPlanDate === date
        ? tasks.map((t) => t.order).filter((o): o is number => typeof o === 'number')
        : []
    const order = orders.length ? Math.min(...orders) - 1 : 0
    return addDoc(collection(db, 'users', user.uid, 'tasks'), {
      title: capitalized,
      notes: null,
      planDate: resolvedPlanDate,
      originDate: resolvedPlanDate,
      status: 'pending' satisfies TaskStatus,
      pushCount: 0,
      sourceInboxItemId,
      group,
      ...(resolvedPlanDate === date ? { order } : {}),
      createdAt: serverTimestamp(),
    })
  }

  /** Creates the same task once per date, each landing at the top of that day's queue. */
  const addTaskToDates = async (title: string, dates: string[], group: string | null = null) => {
    const capitalized = capitalizeFirst(title)
    const uniqueDates = Array.from(new Set(dates))
    if (!capitalized || uniqueDates.length === 0) return
    const topOrders = await Promise.all(
      uniqueDates.map(async (planDate) => {
        const snapshot = await getDocs(
          query(collection(db, 'users', user.uid, 'tasks'), where('planDate', '==', planDate)),
        )
        const orders = snapshot.docs
          .map((d) => d.data().order)
          .filter((o): o is number => typeof o === 'number')
        return orders.length ? Math.min(...orders) - 1 : 0
      }),
    )
    const batch = writeBatch(db)
    uniqueDates.forEach((planDate, i) => {
      batch.set(doc(collection(db, 'users', user.uid, 'tasks')), {
        title: capitalized,
        notes: null,
        planDate,
        originDate: planDate,
        status: 'pending' satisfies TaskStatus,
        pushCount: 0,
        sourceInboxItemId: null,
        group,
        order: topOrders[i],
        createdAt: serverTimestamp(),
      })
    })
    return batch.commit()
  }

  const updateTaskNotes = (id: string, notes: string) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), { notes: capitalizeFirst(notes) || null })

  const updateTaskTitle = (id: string, title: string) => {
    const capitalized = capitalizeFirst(title)
    if (!capitalized) return
    return updateDoc(doc(db, 'users', user.uid, 'tasks', id), { title: capitalized })
  }

  const updateTaskDuration = (id: string, hours: number | null) => writeTaskDuration(user.uid, id, hours)

  const completeTask = (id: string) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), {
      status: 'done' satisfies TaskStatus,
      doneAt: serverTimestamp(),
    })

  const startTask = (id: string) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), {
      status: 'in_progress' satisfies TaskStatus,
    })

  const pauseTask = (id: string) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), {
      status: 'pending' satisfies TaskStatus,
    })

  const setTaskPriority = (id: string, priority: boolean) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), { priority })

  const setTaskGroup = (id: string, group: string | null) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), { group })

  const markNotDone = (id: string) =>
    updateDoc(doc(db, 'users', user.uid, 'tasks', id), {
      status: 'not_done' satisfies TaskStatus,
    })

  const cancelTask = (id: string) => deleteDoc(doc(db, 'users', user.uid, 'tasks', id))

  const cancelTasks = (ids: string[]) => {
    if (ids.length === 0) return
    const batch = writeBatch(db)
    ids.forEach((id) => batch.delete(doc(db, 'users', user.uid, 'tasks', id)))
    return batch.commit()
  }

  const duplicateTasks = async (tasksToDuplicate: TaskItem[], toDate: string) => {
    if (tasksToDuplicate.length === 0) return
    // The duplicates always land at the top of the destination day's queue,
    // in the order they were selected. That day's tasks aren't necessarily
    // loaded in this hook, so fetch its current orders directly.
    const destinationSnapshot = await getDocs(
      query(collection(db, 'users', user.uid, 'tasks'), where('planDate', '==', toDate)),
    )
    const orders = destinationSnapshot.docs
      .map((d) => d.data().order)
      .filter((o): o is number => typeof o === 'number')
    const existingMin = orders.length ? Math.min(...orders) : 0
    const baseOrder = existingMin - tasksToDuplicate.length

    const batch = writeBatch(db)
    tasksToDuplicate.forEach((task, i) => {
      batch.set(doc(collection(db, 'users', user.uid, 'tasks')), {
        title: task.title,
        notes: task.notes,
        planDate: toDate,
        originDate: toDate,
        status: 'pending' satisfies TaskStatus,
        pushCount: 0,
        sourceInboxItemId: null,
        priority: task.priority ?? false,
        group: task.group ?? null,
        order: baseOrder + i,
        createdAt: serverTimestamp(),
      })
    })
    return batch.commit()
  }

  const duplicateTask = (task: TaskItem, toDate: string) => duplicateTasks([task], toDate)

  const pushTaskToTomorrow = (task: TaskItem, reason: ReplanReason, reasonNote: string) => {
    const toDate = tomorrowDateString(task.planDate)
    const batch = writeBatch(db)
    batch.update(doc(db, 'users', user.uid, 'tasks', task.id), {
      planDate: toDate,
      pushCount: task.pushCount + 1,
    })
    batch.set(doc(collection(db, 'users', user.uid, 'tasks', task.id, 'replanHistory')), {
      fromDate: task.planDate,
      toDate,
      reason,
      reasonNote: capitalizeFirst(reasonNote) || null,
      decidedAt: serverTimestamp(),
    })
    return batch.commit()
  }

  /**
   * Reorders within one visible list (priority, loose or a group). The moved
   * tasks only trade places among the slots that list already occupies.
   */
  const movePendingTask = (list: TaskItem[], fromIndex: number, toIndex: number) => {
    const activeTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress')
    const reordered = [...list]
    const [moved] = reordered.splice(fromIndex, 1)
    if (!moved) return
    reordered.splice(toIndex, 0, moved)
    const inList = new Set(list.map((t) => t.id))
    let next = 0
    const merged = activeTasks.map((t) => (inList.has(t.id) ? reordered[next++] : t))
    const batch = writeBatch(db)
    merged.forEach((t, i) => {
      if (t.order !== i) batch.update(doc(db, 'users', user.uid, 'tasks', t.id), { order: i })
    })
    return batch.commit()
  }

  return {
    tasks,
    loading,
    error,
    addTask,
    addTaskToDates,
    completeTask,
    startTask,
    pauseTask,
    markNotDone,
    setTaskPriority,
    setTaskGroup,
    cancelTask,
    cancelTasks,
    pushTaskToTomorrow,
    duplicateTask,
    duplicateTasks,
    updateTaskNotes,
    updateTaskTitle,
    updateTaskDuration,
    movePendingTask,
  }
}

const UPCOMING_LIMIT = 30

export function useUpcomingTasks(afterDate: string = todayDateString()) {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(
      collection(db, 'users', user.uid, 'tasks'),
      where('status', 'in', ['pending', 'in_progress'] satisfies TaskStatus[]),
      where('planDate', '>', afterDate),
      orderBy('planDate', 'asc'),
      limit(UPCOMING_LIMIT),
    )
    return onSnapshot(q, (snapshot) => {
      setTasks(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as TaskItem))
      setLoading(false)
    })
  }, [user.uid, afterDate])

  return { tasks, loading }
}

const OVERDUE_LIMIT = 50

/** Open tasks planned for a day before `beforeDate` that were never closed. Oldest first. */
export function useOverdueTasks(beforeDate: string = todayDateString()) {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(
      collection(db, 'users', user.uid, 'tasks'),
      where('status', 'in', ['pending', 'in_progress'] satisfies TaskStatus[]),
      where('planDate', '<', beforeDate),
      orderBy('planDate', 'asc'),
      limit(OVERDUE_LIMIT),
    )
    return onSnapshot(
      q,
      (snapshot) => {
        setTasks(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as TaskItem))
        setLoading(false)
      },
      (err) => {
        console.error('useOverdueTasks onSnapshot error', err)
        setLoading(false)
      },
    )
  }, [user.uid, beforeDate])

  return { tasks, loading }
}
