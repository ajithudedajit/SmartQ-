/**
 * provisionTeacher.js — SmartQ Administrative Teacher Provisioning Script
 *
 * Usage:
 *   node backend/scripts/provisionTeacher.js [optional_email]
 *
 * Finds the authorized user in Firebase Auth and assigns the 'teacher' custom claim.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { isConfigured } = require('../services/firebaseAdmin');
const { provisionTeacherAccount, PRIMARY_TEACHER_EMAIL } = require('../services/roleService');

async function run() {
  console.log('=====================================================');
  console.log('   SmartQ Teacher Account Provisioning Utility');
  console.log('=====================================================');

  const targetEmail = process.argv[2] || PRIMARY_TEACHER_EMAIL;
  console.log(`Target Teacher Email: ${targetEmail}`);

  if (!isConfigured()) {
    console.error('\n[ERROR] Firebase Admin SDK is not configured.');
    console.error('Please configure the following in backend/.env:');
    console.error('  - FIREBASE_PROJECT_ID');
    console.error('  - FIREBASE_CLIENT_EMAIL');
    console.error('  - FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_PATH)');
    process.exit(1);
  }

  try {
    const result = await provisionTeacherAccount(targetEmail);
    if (result.success) {
      console.log('\n[SUCCESS]', result.message);
      console.log('User Details:', JSON.stringify(result.user, null, 2));
      process.exit(0);
    } else {
      console.log('\n[INFO]', result.message);
      process.exit(0);
    }
  } catch (err) {
    console.error('\n[FAILED] Error during provisioning:', err.message);
    process.exit(1);
  }
}

run();
