import { test, expect } from '@playwright/test';

test.describe('Bwino Health Admin Portal E2E Flow', () => {
  test('Admin Login, Dashboard, Settings, and Logs Walkthrough', async ({ page }) => {
    page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
    // 1. Visit admin login page
    await page.goto('http://localhost:5174/admin/login');
    
    // Check page title / header
    await expect(page.getByText('Bwino Health')).toBeVisible();
    await expect(page.getByText('Admin Portal')).toBeVisible();

    // 2. Try invalid credentials
    await page.fill('input[type="email"]', 'wrong@bwinohealth.com');
    await page.fill('input[type="password"]', 'WrongPassword123');
    await page.click('button:has-text("Sign In")');
    await expect(page.getByText(/Invalid credentials/i)).toBeVisible();

    // 3. Login with seeded credentials
    await page.fill('input[type="email"]', process.env.SEED_ADMIN_EMAIL ?? '');
    await page.fill('input[type="password"]', process.env.SEED_ADMIN_PASSWORD ?? '');
    await page.click('button:has-text("Sign In")');

    // 4. Verify redirect to Dashboard
    await expect(page).toHaveURL(/\/admin\/?$/);
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(page.getByText('System Health')).toBeVisible();

    // 5. Navigate to User Management
    await page.click('a[href="/admin/users"]');
    await expect(page).toHaveURL(/.*users/);
    await expect(page.getByRole('heading', { name: 'User Management', exact: true })).toBeVisible();
    
    // We should see our admin user listed in the table
    await expect(page.locator('.data-table').getByText(process.env.SEED_ADMIN_EMAIL ?? '')).toBeVisible();

    // 6. Navigate to Analytics
    await page.click('a[href="/admin/analytics"]');
    await expect(page).toHaveURL(/.*analytics/);
    await expect(page.getByRole('heading', { name: 'Platform Analytics', exact: true })).toBeVisible();

    // 7. Navigate to System Settings
    await page.click('a[href="/admin/settings"]');
    await expect(page).toHaveURL(/.*settings/);
    await expect(page.getByRole('heading', { name: 'System Settings', exact: true })).toBeVisible();

    // Change platform name setting
    const platformNameInput = page.locator('.setting-row', { hasText: 'Platform Name' }).locator('input');
    const originalValue = await platformNameInput.inputValue();
    const testValue = originalValue === 'Bwino Health' ? 'Bwino Health (Admin E2E)' : 'Bwino Health';
    
    await platformNameInput.fill(testValue);
    await expect(platformNameInput).toHaveValue(testValue);
    await page.click('button.btn-primary');
    
    // Verify saved button text
    await expect(page.getByText('Saved')).toBeVisible();

    // Revert it back
    await platformNameInput.fill(originalValue);
    await expect(platformNameInput).toHaveValue(originalValue);
    await page.click('button.btn-primary');
    await expect(page.getByText('Saved')).toBeVisible();

    // 8. Navigate to Audit Logs
    await page.click('a[href="/admin/audit-logs"]');
    await expect(page).toHaveURL(/.*audit-logs/);
    await expect(page.getByRole('heading', { name: 'Audit Logs', exact: true })).toBeVisible();

    // 9. Navigate to Content Management
    await page.click('a[href="/admin/content"]');
    await expect(page).toHaveURL(/.*content/);
    await expect(page.getByRole('heading', { name: 'Content Management', exact: true })).toBeVisible();

    // 10. Navigate to Integrations / Health Check
    await page.click('a[href="/admin/integrations"]');
    await expect(page).toHaveURL(/.*integrations/);
    await expect(page.getByText('System Infrastructure')).toBeVisible();
    await expect(page.getByText('PostgreSQL Database')).toBeVisible();

    // 11. Logout
    await page.click('button:has-text("Sign Out")');
    await expect(page).toHaveURL(/.*login/);
    await expect(page.getByText('Admin Portal')).toBeVisible();
  });
});
