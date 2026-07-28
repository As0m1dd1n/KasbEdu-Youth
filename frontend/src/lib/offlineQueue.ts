import { openDB, type IDBPDatabase } from 'idb'

interface PendingEdit {
  recordId: number
  version: number
  direction?: number
  field?: number
  level?: number
  result?: number
  note?: string
  savedAt: number
}

const DB_NAME = 'kta-registry'
const STORE = 'pending_edits'

let dbPromise: Promise<IDBPDatabase> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore(STORE, { keyPath: 'recordId' })
      },
    })
  }
  return dbPromise
}

export async function saveDraft(edit: PendingEdit): Promise<void> {
  const db = await getDb()
  await db.put(STORE, edit)
}

export async function getDraft(recordId: number): Promise<PendingEdit | undefined> {
  const db = await getDb()
  return db.get(STORE, recordId)
}

export async function getAllDrafts(): Promise<PendingEdit[]> {
  const db = await getDb()
  return db.getAll(STORE)
}

export async function deleteDraft(recordId: number): Promise<void> {
  const db = await getDb()
  await db.delete(STORE, recordId)
}

export type { PendingEdit }
