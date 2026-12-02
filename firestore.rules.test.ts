import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');

test('Phase 0 Dirty Dozen & Eight Pillars verification on firestore.rules (including Bangladesh collections)', () => {
  // 1. Default deny catch-all
  assert.ok(
    rulesContent.includes('match /{document=**} {\n      allow read, write: if false;\n    }')
  );

  // 2. All 14 required collections (including countries, divisions, districts, locations) are explicitly matched
  const collections = [
    '/countries/{countryId}',
    '/divisions/{divisionId}',
    '/districts/{districtId}',
    '/locations/{locationId}',
    '/users/{userId}',
    '/patientProfiles/{profileId}',
    '/doctorProfiles/{doctorId}',
    '/appointments/{appointmentId}',
    '/medicalReports/{reportId}',
    '/medicineReminders/{reminderId}',
    '/hospitals/{hospitalId}',
    '/notifications/{notificationId}',
    '/conversations/{conversationId}',
    '/adminLogs/{logId}',
  ];
  for (const col of collections) {
    assert.ok(rulesContent.includes(`match ${col}`), `Missing match block for ${col}`);
  }

  // 3. Verified email requirement and bootstrapped admin check
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes("request.auth.token.email == 'rsacanva@gmail.com'"));

  // 4. Temporal integrity (request.time)
  assert.ok(rulesContent.includes('incoming().createdAt == request.time'));
  assert.ok(rulesContent.includes('incoming().updatedAt == request.time'));

  // 5. Terminal state lock for appointments
  assert.ok(
    rulesContent.includes("existing().status != 'Completed' && existing().status != 'Cancelled'")
  );
});

test('Role-Based Access Control (RBAC): Patient, Doctor, and Admin permission verification', () => {
  assert.ok(
    rulesContent.includes("isOwner(userId) && incoming().uid == request.auth.uid && incoming().role != 'admin'"),
    'Patient/Doctor users must be blocked from self-assigning admin role on user creation'
  );
  assert.ok(
    rulesContent.includes(
      "isOwner(userId) && incoming().role == existing().role && incoming().diff(existing()).affectedKeys().hasOnly(['displayName', 'phone', 'country', 'division', 'district', 'area', 'postalCode', 'consentAccepted', 'updatedAt'])"
    ),
    'Users must not be able to escalate role on update'
  );
  assert.ok(
    rulesContent.includes('existing().patientId == request.auth.uid'),
    'Medical reports and reminders must be scoped to patientId == request.auth.uid'
  );

  // Doctor permissions:
  assert.ok(
    rulesContent.includes(
      'isOwner(doctorId) && incoming().userId == request.auth.uid && incoming().verified == false'
    ),
    'Self-registered doctors must start with verified == false'
  );
  assert.ok(
    rulesContent.includes('incoming().verified == existing().verified'),
    'Doctors must not be allowed to modify verified status on their own profile'
  );
  assert.ok(
    rulesContent.includes(
      "existing().doctorId == request.auth.uid && incoming().diff(existing()).affectedKeys().hasOnly(['status', 'updatedAt'])"
    ),
    'Doctors must be allowed to update status on appointments assigned to their doctorId'
  );

  // Admin permissions:
  assert.ok(
    rulesContent.includes('allow delete: if isValidId(hospitalId) && isAdmin();'),
    'Only admin can delete hospitals'
  );
  assert.ok(
    rulesContent.includes('match /adminLogs/{logId}') &&
      rulesContent.includes('allow update, delete: if false;'),
    'Admin logs must be restricted to admin and immutable'
  );

  // Pillar 8 Cost-Optimization: Zero get() or exists() calls inside allow list blocks
  const listLines = rulesContent
    .split('\n')
    .filter((line) => line.trim().startsWith('allow list:'));
  assert.ok(listLines.length >= 14, 'All collections must have explicit allow list rules');
  for (const listRule of listLines) {
    assert.ok(
      !listRule.includes('exists(') && !listRule.includes('get(') && !listRule.includes('isAdmin()'),
      `allow list rule must not invoke get() or exists(): ${listRule}`
    );
  }
});
