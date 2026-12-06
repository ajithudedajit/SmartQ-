'use strict';

const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
require('dotenv').config({ quiet: true });

const { createPersistentStore } = require('../services/persistentStore');

async function migrate() {
  const source = process.argv[2];
  if (!source) throw new Error('Usage: node backend/scripts/migrateStorage.js <directory-with-legacy-json>');
  const perUser = { perUser: true, defaultUser: 'guest' };
  const stores = [
    ['classroom_store', {
      sharedNotes: [], sharedPapers: [], quizzes: [], quizSubmissions: [], classrooms: [], quizAttempts: [],
    }, {}],
    ['student_records', {}, perUser],
    ['simple_notes_learning_store', {}, perUser],
  ];
  for (const [name, defaults, options] of stores) {
    const file = path.join(source, name + '.json');
    if (!existsSync(file)) continue;
    const records = JSON.parse(readFileSync(file, 'utf8'));
    const result = await createPersistentStore(name, defaults, options).importToFirestore(records);
    console.log(name, result);
  }
}

migrate().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
