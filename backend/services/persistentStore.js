'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');
const { createHash } = require('node:crypto');
const { existsSync, mkdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { gzipSync, gunzipSync } = require('node:zlib');

const dataDir = path.resolve(process.env.SMARTQ_DATA_DIR || path.join(__dirname, '../data'));
const chunkSize = 700_000;
let sqlite;

function localDatabase() {
  if (!sqlite) {
    const { DatabaseSync } = require('node:sqlite');
    mkdirSync(dataDir, { recursive: true });
    sqlite = new DatabaseSync(path.join(dataDir, 'smartq.sqlite'));
    sqlite.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS stores (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
  }
  return sqlite;
}

function firestoreRequired() {
  return process.env.SMARTQ_STORAGE === 'firestore' || Boolean(process.env.VERCEL);
}

function firestoreDocument(id) {
  const { isConfigured } = require('./firebaseAdmin');
  if (!isConfigured() && !process.env.FIRESTORE_EMULATOR_HOST) {
    throw Object.assign(new Error('Classroom and learning storage requires Firebase Admin configuration.'), { status: 503 });
  }
  const { getFirestore } = require('firebase-admin/firestore');
  const { getApp, getApps, initializeApp } = require('firebase-admin/app');
  const app = getApps().length > 0
    ? getApp()
    : initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-smartq' });
  const collection = process.env.SMARTQ_STORAGE_COLLECTION || 'smartqStores';
  return getFirestore(app).collection(collection).doc(id);
}

function createPersistentStore(name, defaults = {}, options = {}) {
  const context = new AsyncLocalStorage();

  function legacyState(scope) {
    const paths = [path.join(dataDir, 'legacy', name + '.json'), path.join(dataDir, name + '.json')];
    const legacyPath = paths.find(existsSync);
    if (!legacyPath) return structuredClone(defaults);
    const data = JSON.parse(readFileSync(legacyPath, 'utf8'));
    if (!options.perUser) return { ...structuredClone(defaults), ...data };
    return Object.hasOwn(data, scope) ? { [scope]: data[scope] } : {};
  }

  function invoke(state, operation) {
    const snapshot = { state, dirty: false };
    const result = context.run(snapshot, operation);
    return { result, snapshot };
  }

  function runLocal(id, scope, operation) {
    const db = localDatabase();
    db.exec('BEGIN IMMEDIATE');
    try {
      const record = db.prepare('SELECT data FROM stores WHERE id = ?').get(id);
      const { result, snapshot } = invoke(record ? JSON.parse(record.data) : legacyState(scope), operation);
      if (snapshot.dirty) {
        db.prepare('INSERT INTO stores VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data')
          .run(id, JSON.stringify(snapshot.state));
      }
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function runRemote(id, operation, { onlyIfMissing = false } = {}) {
    const ref = firestoreDocument(id);
    const db = ref.firestore;
    const parts = ref.collection('parts');
    for (let attempt = 0; attempt < 8; attempt++) {
      const { manifest, partRefs, state } = await db.runTransaction(async transaction => {
        const manifest = await transaction.get(ref);
        const count = manifest.exists ? manifest.get('parts') : 0;
        const partRefs = Array.from({ length: count }, (_, i) => parts.doc(String(i)));
        const existing = count > 0 ? await transaction.getAll(...partRefs) : [];
        const state = count > 0
          ? JSON.parse(gunzipSync(Buffer.concat(existing.map(part => part.get('data')))).toString('utf8'))
          : structuredClone(defaults);
        return { manifest, partRefs, state };
      }, { readOnly: true });

      if (onlyIfMissing && manifest.exists) return false;
      const { result, snapshot } = invoke(state, operation);
      if (!snapshot.dirty) return result;
      const data = gzipSync(JSON.stringify(snapshot.state));
      const nextCount = Math.ceil(data.length / chunkSize);
      if (data.length > 6_000_000) throw new Error('Storage capacity exceeded for this workspace.');

      // Write the chunks atomically if the manifest still represents the version we read.
      const batch = db.batch();
      const nextManifest = { parts: nextCount, revision: (manifest.get('revision') || 0) + 1 };
      if (manifest.exists) {
        batch.update(ref, nextManifest, { lastUpdateTime: manifest.updateTime });
      } else {
        batch.create(ref, nextManifest);
      }
      for (let i = 0; i < nextCount; i++) {
        const chunk = data.subarray(i * chunkSize, (i + 1) * chunkSize);
        batch.set(parts.doc(String(i)), { data: chunk });
      }
      for (const stale of partRefs.slice(nextCount)) batch.delete(stale);
      try {
        await batch.commit();
        return result;
      } catch (error) {
        if (![6, 9, 10].includes(error.code)) throw error;
        await delay(20 * (attempt + 1) + Math.random() * 30);
      }
    }
    throw Object.assign(new Error('This workspace is busy. Please retry.'), { status: 503 });
  }

  function wrap(operation) {
    return (...args) => {
      const scope = options.perUser ? String(args[0] || options.defaultUser).slice(0, 128) : '';
      const call = () => operation(...args);
      return firestoreRequired() ? runRemote(documentId(scope), call) : runLocal(documentId(scope), scope, call);
    };
  }

  function documentId(scope) {
    return options.perUser ? name + '-' + createHash('sha256').update(scope).digest('hex') : name;
  }

  async function importToFirestore(record) {
    const entries = options.perUser
      ? Object.entries(record).map(([key, value]) => [key, { [key]: value }])
      : [['', { ...structuredClone(defaults), ...record }]];
    let imported = 0;
    for (const [scope, data] of entries) {
      const copied = await runRemote(documentId(scope), () => {
        const snapshot = context.getStore();
        snapshot.state = data;
        snapshot.dirty = true;
        return true;
      }, { onlyIfMissing: true });
      if (copied) imported++;
    }
    return { imported, existing: entries.length - imported };
  }

  return {
    wrap,
    load: () => context.getStore().state,
    save: () => { context.getStore().dirty = true; },
    importToFirestore,
  };
}

module.exports = { createPersistentStore };
