/**
 * e2e/telemedicine-flow.spec.ts
 * ─────────────────────────────────────────────────────────────
 * Full E2E test: Patient discovers online doctor → calls →
 * doctor accepts → both join video room → teardown restores
 * doctor availability.
 *
 * Uses TWO simultaneous BrowserContexts (patient + doctor)
 * coordinating through the Socket.IO signaling server.
 */

import { test, expect, BrowserContext, Page, Browser } from '@playwright/test';
import { registerUser, deleteUser, TestUser } from './helpers/api';
import { injectAuth } from './helpers/auth';

/* ──────────────── Fixtures ──────────────── */

let doctor: TestUser;
let patient: TestUser;

test.describe('Telemedicine Consultation Flow', () => {
  /* ── Setup: Register both users via API ── */
  test.beforeAll(async () => {
    doctor = await registerUser('DOCTOR');
    patient = await registerUser('PATIENT');
    console.log(`✅ Doctor registered: ${doctor.userId} (${doctor.email})`);
    console.log(`✅ Patient registered: ${patient.userId} (${patient.email})`);
  });

  /* ── Cleanup: Delete test users ── */
  test.afterAll(async () => {
    await deleteUser(patient.token);
    await deleteUser(doctor.token);
    console.log('🧹 Test users cleaned up');
  });

  /**
   * TEST 1 — Patient sees online doctor
   * ────────────────────────────────────
   * Doctor opens dashboard (socket registers → doctor-online).
   * Patient opens consultations page and sees the doctor card
   * with the green online indicator and an enabled "Consult Now" button.
   */
  test('Patient sees online doctor', async ({ browser }) => {
    // ── Doctor context ──
    const doctorCtx = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    await injectAuth(doctorCtx, doctor);
    const doctorPage = await doctorCtx.newPage();

    // Navigate to doctor dashboard (triggers socket register → doctor-online)
    await doctorPage.goto('/doctor/dashboard');
    await doctorPage.waitForLoadState('networkidle');
    // Give the socket time to connect and register
    await doctorPage.waitForTimeout(2000);

    // ── Patient context ──
    const patientCtx = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    await injectAuth(patientCtx, patient);
    const patientPage = await patientCtx.newPage();

    // Navigate to consultations (Find a Doctor page)
    await patientPage.goto('/consultations');
    await patientPage.waitForLoadState('networkidle');

    // Wait for doctors list to load (the loading spinner disappears)
    await expect(patientPage.getByText('Find a Healthcare Professional')).toBeVisible({ timeout: 10_000 });

    // Wait for the doctor card to appear with their name
    await expect(patientPage.getByText(doctor.lastName, { exact: false })).toBeVisible({
      timeout: 15_000,
    });

    // Verify the online indicator is present (green pulsing dot — has class "pulse")
    const doctorCard = patientPage.locator('.hover-lift', {
      has: patientPage.getByText(doctor.lastName, { exact: false }),
    });
    await expect(doctorCard).toBeVisible();

    // The online dot is rendered when onlineDoctorIds.has(doctor.userId)
    const onlineDot = doctorCard.locator('.pulse');
    await expect(onlineDot).toBeVisible({ timeout: 10_000 });

    // The "Consult Now" button should be enabled (not showing "Offline")
    const consultBtn = doctorCard.getByRole('button', { name: /Consult Now/i });
    await expect(consultBtn).toBeVisible();
    await expect(consultBtn).toBeEnabled();

    console.log('✅ Patient sees doctor online with enabled Consult Now button');

    await doctorPage.close();
    await patientPage.close();
    await doctorCtx.close();
    await patientCtx.close();
  });

  /**
   * TEST 2 — Patient calls doctor, doctor accepts, both join video room
   * ────────────────────────────────────────────────────────────────────
   * Patient clicks "Consult Now" → doctor's incoming call modal appears →
   * doctor clicks "Accept Call" → both contexts navigate to /video/:roomId.
   */
  test('Patient calls doctor and doctor accepts', async ({ browser }) => {
    // ── Doctor context ──
    const doctorCtx = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    await injectAuth(doctorCtx, doctor);
    const doctorPage = await doctorCtx.newPage();
    doctorPage.on('console', msg => console.log('DOCTOR PAGE (Test 2):', msg.text()));
    await doctorPage.goto('/doctor/dashboard');
    await doctorPage.waitForLoadState('networkidle');
    await doctorPage.waitForTimeout(2000); // Socket registration

    // ── Patient context ──
    const patientCtx = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    await injectAuth(patientCtx, patient);
    const patientPage = await patientCtx.newPage();
    patientPage.on('console', msg => console.log('PATIENT PAGE (Test 2):', msg.text()));
    await patientPage.goto('/consultations');
    await patientPage.waitForLoadState('networkidle');

    // Wait for doctor card to be visible and online
    const doctorCard = patientPage.locator('.hover-lift', {
      has: patientPage.getByText(doctor.lastName, { exact: false }),
    });
    await expect(doctorCard).toBeVisible({ timeout: 15_000 });

    // Wait for online indicator
    await expect(doctorCard.locator('.pulse')).toBeVisible({ timeout: 10_000 });

    // ── Patient initiates call ──
    const consultBtn = doctorCard.getByRole('button', { name: /Consult Now/i });
    await expect(consultBtn).toBeEnabled({ timeout: 5_000 });
    await consultBtn.click();

    // Patient should see "Calling doctor now" notice
    await expect(patientPage.getByText(/Calling doctor now/i)).toBeVisible({ timeout: 5_000 });
    console.log('📞 Patient initiated call');

    // ── Doctor receives incoming call modal ──
    const acceptBtn = doctorPage.getByRole('button', { name: /Accept Call/i });
    await expect(acceptBtn).toBeVisible({ timeout: 15_000 });
    await expect(doctorPage.getByText(patient.firstName, { exact: false }).first()).toBeVisible();
    console.log('🔔 Doctor sees incoming call from patient');

    // ── Doctor accepts call ──
    await acceptBtn.click();
    console.log('✅ Doctor accepted the call');

    // ── Both should navigate to /video/:roomId ──
    // Patient should navigate to the video room
    await patientPage.waitForURL(/\/video\/room_/, { timeout: 15_000 });
    const patientVideoUrl = patientPage.url();
    console.log(`📹 Patient navigated to: ${patientVideoUrl}`);

    // Doctor should navigate to the video room
    await doctorPage.waitForURL(/\/video\/room_/, { timeout: 15_000 });
    const doctorVideoUrl = doctorPage.url();
    console.log(`📹 Doctor navigated to: ${doctorVideoUrl}`);

    // Both should be in the same room
    const patientRoomId = patientVideoUrl.split('/video/')[1];
    const doctorRoomId = doctorVideoUrl.split('/video/')[1];
    expect(patientRoomId).toBe(doctorRoomId);
    console.log(`🏠 Both in room: ${patientRoomId}`);

    // Verify the video call page is showing status indicator
    await expect(
      patientPage.getByText(/CONNECTING|LIVE CONSULTATION/i),
    ).toBeVisible({ timeout: 10_000 });

    console.log('✅ Both users are in the video room');

    await doctorPage.close();
    await patientPage.close();
    await doctorCtx.close();
    await patientCtx.close();
  });

  /**
   * TEST 3 — Call teardown restores doctor availability
   * ──────────────────────────────────────────────────
   * After a call ends, the doctor should become available again.
   * The patient navigates back to /consultations and sees
   * the "Consult Now" button is enabled (not disabled).
   */
  test('Call teardown restores doctor availability', async ({ browser }) => {
    // ── Doctor context ──
    const doctorCtx = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    await injectAuth(doctorCtx, doctor);
    const doctorPage = await doctorCtx.newPage();
    doctorPage.on('console', msg => console.log('DOCTOR PAGE (Test 3):', msg.text()));
    await doctorPage.goto('/doctor/dashboard');
    await doctorPage.waitForLoadState('networkidle');
    await doctorPage.waitForTimeout(2000);

    // ── Patient context ──
    const patientCtx = await browser.newContext({
      permissions: ['camera', 'microphone'],
    });
    await injectAuth(patientCtx, patient);
    const patientPage = await patientCtx.newPage();
    patientPage.on('console', msg => console.log('PATIENT PAGE (Test 3):', msg.text()));
    await patientPage.goto('/consultations');
    await patientPage.waitForLoadState('networkidle');

    // Wait for doctor to be online
    const doctorCard = patientPage.locator('.hover-lift', {
      has: patientPage.getByText(doctor.lastName, { exact: false }),
    });
    await expect(doctorCard.locator('.pulse')).toBeVisible({ timeout: 10_000 });

    // ── Initiate and accept call ──
    const consultBtn = doctorCard.getByRole('button', { name: /Consult Now/i });
    await consultBtn.click();

    // Doctor accepts
    const acceptBtn = doctorPage.getByRole('button', { name: /Accept Call/i });
    await expect(acceptBtn).toBeVisible({ timeout: 15_000 });
    await acceptBtn.click();

    // Both arrive in video room
    await patientPage.waitForURL(/\/video\/room_/, { timeout: 15_000 });
    await doctorPage.waitForURL(/\/video\/room_/, { timeout: 15_000 });
    console.log('📹 Both in video room — now testing teardown');

    // ── Patient ends the call ──
    // Click the "End" button on the video call controls bar
    const endBtn = patientPage.getByRole('button', { name: /End/i });
    await expect(endBtn).toBeVisible({ timeout: 5_000 });
    await endBtn.click();
    console.log('📴 Patient ended the call');

    // Patient should navigate away from the video room
    await patientPage.waitForURL((url) => !url.pathname.includes('/video/'), {
      timeout: 10_000,
    });

    // ── Verify doctor becomes available again ──
    // Navigate patient back to consultations
    await patientPage.goto('/consultations');
    await patientPage.waitForLoadState('networkidle');

    // Doctor card should still be online
    const doctorCardAfter = patientPage.locator('.hover-lift', {
      has: patientPage.getByText(doctor.lastName, { exact: false }),
    });
    await expect(doctorCardAfter).toBeVisible({ timeout: 15_000 });

    // Online indicator should be present (doctor is still on the dashboard)
    await expect(doctorCardAfter.locator('.pulse')).toBeVisible({ timeout: 10_000 });

    // The "Consult Now" button should be enabled again (doctor is no longer busy)
    const consultBtnAfter = doctorCardAfter.getByRole('button', { name: /Consult Now/i });
    await expect(consultBtnAfter).toBeEnabled({ timeout: 15_000 });

    console.log('✅ Doctor availability restored — Consult Now button is enabled');

    await doctorPage.close();
    await patientPage.close();
    await doctorCtx.close();
    await patientCtx.close();
  });
});
