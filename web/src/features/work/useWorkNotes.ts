import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc, type Timestamp } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthGate'
import { db } from '../../firebase'

export type NoteColor = 'yellow' | 'violet' | 'green' | 'rose' | 'sky'

export type WorkNote = {
  id: string
  text: string
  color: NoteColor
  pinned: boolean
  createdAt: Timestamp | null
}

/** Free-form transient notes ("don't forget…"): not tasks, no status, no date. */
export function useWorkNotes() {
  const { user } = useAuth()
  const [notes, setNotes] = useState<WorkNote[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    return onSnapshot(
      collection(db, 'users', user.uid, 'workNotes'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as WorkNote)
        // Pinned first, then newest first (a note still being written has no timestamp yet).
        const ms = (n: WorkNote) => n.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER
        list.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || ms(b) - ms(a))
        setNotes(list)
        setLoading(false)
      },
      (err) => {
        console.error('useWorkNotes onSnapshot error', err)
        setLoading(false)
      },
    )
  }, [user.uid])

  const col = () => collection(db, 'users', user.uid, 'workNotes')

  const addNote = (text: string, color: NoteColor, pinned: boolean) => {
    const clean = text.trim()
    if (!clean) return
    return addDoc(col(), { text: clean, color, pinned, createdAt: serverTimestamp() })
  }
  const updateNote = (id: string, patch: Partial<Pick<WorkNote, 'text' | 'color' | 'pinned'>>) =>
    updateDoc(doc(db, 'users', user.uid, 'workNotes', id), patch)
  const deleteNote = (id: string) => deleteDoc(doc(db, 'users', user.uid, 'workNotes', id))

  return { notes, loading, addNote, updateNote, deleteNote }
}
