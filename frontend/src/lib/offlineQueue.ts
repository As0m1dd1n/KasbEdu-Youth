import { openDB, type IDBPDatabase } from 'idb'

interface PendingEdit {
  achievementId: number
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
    dbPromise = openDB(DB_NAME, 2, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore(STORE, { keyPath: 'recordId' })
        }
        if (oldVersion < 2) {
          // v1 keyed drafts by registry row; a row can now hold several
          // achievements, each saved independently — rebuild keyed by achievement.
          db.deleteObjectStore(STORE)
          db.createObjectStore(STORE, { keyPath: 'achievementId' })
        }
      },
    })
  }
  return dbPromise
}

export async function saveDraft(edit: PendingEdit): Promise<void> {
  const db = await getDb()
  await db.put(STORE, edit)
}

export async function getDraft(achievementId: number): Promise<PendingEdit | undefined> {
  const db = await getDb()
  return db.get(STORE, achievementId)
}

export async function getAllDrafts(): Promise<PendingEdit[]> {
  const db = await getDb()
  return db.getAll(STORE)
}

export async function deleteDraft(achievementId: number): Promise<void> {
  const db = await getDb()
  await db.delete(STORE, achievementId)
}

export type { PendingEdit }
