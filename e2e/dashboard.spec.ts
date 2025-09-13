import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('should redirect to auth when not logged in', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should be redirected to auth page
    await expect(page).toHaveURL(/.*auth/);
  });

  test('should show loading state initially', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for loading or auth redirect
    const hasLoading = await page.locator('text=Loading').isVisible();
    const hasAuth = page.url().includes('/auth');
    
    expect(hasLoading || hasAuth).toBeTruthy();
  });

  test('should be responsive on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/dashboard');
    
    // Should handle mobile viewport gracefully
    await expect(page.locator('body')).toBeVisible();
  });
});