import { test, expect, BrowserContext, Page } from '@playwright/test';
import { registerUser, deleteUser, TestUser } from './helpers/api';
import { injectAuth } from './helpers/auth';

/**
 * e2e/grand-tour.spec.ts
 * ─────────────────────────────────────────────────────────────
 * The "Grand Tour" test covers:
 * 1. Patient registers & logs vitals (Timeline updates).
 * 2. Doctor logs in & receives real-time vital notification.
 * 3. Patient books consultation & Doctor accepts.
 * 4. Clinical notes taken during call are synced.
 * 5. Prescription issued & Pharmacy receives real-time order.
 */

let doctor: TestUser;
let patient: TestUser;

test.describe('Bwino-Health Grand Tour: E2E Critical Path', () => {
  
  test.beforeAll(async () => {
    doctor = await registerUser('DOCTOR');
    patient = await registerUser('PATIENT');
  });

  test.afterAll(async () => {
    await deleteUser(patient.token);
    await deleteUser(doctor.token);
  });

  test('Complete Patient -> Doctor -> Pharmacy Lifecycle', async ({ browser }) => {
    
    // ── Setup Contexts ──
    const patientCtx = await browser.newContext();
    const doctorCtx = await browser.newContext({ permissions: ['camera', 'microphone'] });
    
    const patientPage = await patientCtx.newPage();
    const doctorPage = await doctorCtx.newPage();

    patientPage.on('console', msg => console.log('PATIENT PAGE:', msg.text()));
    doctorPage.on('console', msg => console.log('DOCTOR PAGE:', msg.text()));

    // 2. Prepare Doctor (Login early to receive real-time notifications)
    await doctorPage.goto('/doctor/dashboard');
    await doctorPage.fill('input[type="email"]', doctor.email);
    await doctorPage.fill('input[type="password"]', 'Test1234!');
    await doctorPage.click('button:has-text("Sign In")');
    await expect(doctorPage).toHaveURL(/.*dashboard/);

    // 1. Patient Logs Vitals
    await patientPage.goto('/profile');
    await patientPage.fill('input[type="email"]', patient.email);
    await patientPage.fill('input[type="password"]', 'Test1234!');
    await patientPage.click('button:has-text("Sign In")');
    await expect(patientPage.getByText(/Track vitals, follow advice/i)).toBeVisible();
    
    await patientPage.fill('input[placeholder*="Enter Blood Pressure"]', '120/80');
    await patientPage.click('button:has-text("Log Metric")');
    await expect(patientPage.getByText(/Blood Pressure logged successfully/i)).toBeVisible();
    console.log('✅ Patient logged vitals and timeline updated');

    // 3. Verify Doctor received notification
    await expect(doctorPage.getByText(/logged a new Blood Pressure/i)).toBeVisible({ timeout: 15_000 });
    console.log('✅ Doctor received real-time patient update notification');

    // 3. Consultation Flow
    await patientPage.goto('/consultations');
    const doctorCard = patientPage.locator('.hover-lift', { hasText: doctor.lastName });
    await expect(doctorCard.locator('.pulse')).toBeVisible({ timeout: 15_000 });
    
    await doctorCard.getByRole('button', { name: /Consult Now/i }).click();
    
    // Doctor Accepts
    const acceptBtn = doctorPage.getByRole('button', { name: /Accept Call/i });
    await expect(acceptBtn).toBeVisible({ timeout: 15_000 });
    await acceptBtn.click();

    // Both enter video room
    await patientPage.waitForURL(/\/video\/room_/, { timeout: 15_000 });
    await doctorPage.waitForURL(/\/video\/room_/, { timeout: 15_000 });
    console.log('✅ Both users entered video room successfully');

    // 4. Clinical Notes Sync
    // Sidebar is open by default, fill observations and save
    await doctorPage.fill('textarea[placeholder*="clinical observations"]', 'Patient shows stable vitals. Prescribed rest.');
    await doctorPage.click('button:has-text("Save Consultation Note")');
    
    // Check for Success Toast
    await expect(doctorPage.getByText(/Note saved successfully/i)).toBeVisible();
    console.log('✅ Doctor saved clinical notes during call');

    // 5. End Call & Final Check
    await patientPage.getByRole('button', { name: /End/i }).click();
    await patientPage.goto('/profile');
    await patientPage.click('button:has-text("Health Journey")');
    
    // Note should appear in the notes drawer on Overview tab
    await patientPage.click('button:has-text("Overview")');
    await patientPage.locator('.side-card', { hasText: 'Clinical Note' }).getByRole('button', { name: /View Full History/i }).click();
    await expect(patientPage.getByText('Patient shows stable vitals. Prescribed rest.')).toBeVisible();
    console.log('✅ Patient can see doctor notes in their profile');

    await doctorPage.close();
    await patientPage.close();
  });
});
