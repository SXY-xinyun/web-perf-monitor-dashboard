import type { SessionSnapshot, Thresholds } from './types'

const DB_VERSION = 1
const STORE_SESSIONS = 'sessions'
const STORE_SETTINGS = 'settings'

function openDb(dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const store = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt', { unique: false })
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export class PerfStore {
  constructor(private dbName: string) {}

  /** Max historical sessions retained in IndexedDB */
  static readonly MAX_SESSIONS = 50

  async saveSession(session: SessionSnapshot): Promise<void> {
    const db = await openDb(this.dbName)
    const tx = db.transaction(STORE_SESSIONS, 'readwrite')
    const store = tx.objectStore(STORE_SESSIONS)
    store.put(session)
    await txDone(tx)
    db.close()
    // Trim after write — separate tx so put is not aborted by prune errors
    await this.trimSessions(PerfStore.MAX_SESSIONS)
  }

  /**
   * Keep only the newest `limit` sessions. Does not notify SDK listeners
   * (IndexedDB only) — safe from auto-persist subscribe loops.
   */
  async trimSessions(limit = PerfStore.MAX_SESSIONS): Promise<void> {
    const list = await this.listSessions()
    if (list.length <= limit) return
    const drop = list.slice(limit)
    const db = await openDb(this.dbName)
    const tx = db.transaction(STORE_SESSIONS, 'readwrite')
    const store = tx.objectStore(STORE_SESSIONS)
    for (const s of drop) store.delete(s.id)
    await txDone(tx)
    db.close()
  }

  async getSession(id: string): Promise<SessionSnapshot | null> {
    const db = await openDb(this.dbName)
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readonly')
      const req = tx.objectStore(STORE_SESSIONS).get(id)
      req.onsuccess = () => {
        db.close()
        resolve((req.result as SessionSnapshot) ?? null)
      }
      req.onerror = () => {
        db.close()
        reject(req.error)
      }
    })
  }

  async listSessions(): Promise<SessionSnapshot[]> {
    const db = await openDb(this.dbName)
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readonly')
      const req = tx.objectStore(STORE_SESSIONS).getAll()
      req.onsuccess = () => {
        db.close()
        const list = (req.result as SessionSnapshot[]) ?? []
        list.sort((a, b) => b.createdAt - a.createdAt)
        resolve(list)
      }
      req.onerror = () => {
        db.close()
        reject(req.error)
      }
    })
  }

  async deleteSession(id: string): Promise<void> {
    const db = await openDb(this.dbName)
    const tx = db.transaction(STORE_SESSIONS, 'readwrite')
    tx.objectStore(STORE_SESSIONS).delete(id)
    await txDone(tx)
    db.close()
  }

  async getThresholds(): Promise<Thresholds | null> {
    const db = await openDb(this.dbName)
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly')
      const req = tx.objectStore(STORE_SETTINGS).get('thresholds')
      req.onsuccess = () => {
        db.close()
        const row = req.result as { key: string; value: Thresholds } | undefined
        resolve(row?.value ?? null)
      }
      req.onerror = () => {
        db.close()
        reject(req.error)
      }
    })
  }

  async setThresholds(thresholds: Thresholds): Promise<void> {
    const db = await openDb(this.dbName)
    const tx = db.transaction(STORE_SETTINGS, 'readwrite')
    tx.objectStore(STORE_SETTINGS).put({ key: 'thresholds', value: thresholds })
    await txDone(tx)
    db.close()
  }
}
