import { test, expect } from '@playwright/test';

test.describe('Navigation', () => {
  test('should show main navigation elements', async ({ page }) => {
    await page.goto('/');
    
    // Check for main navigation
    await expect(page.locator('nav')).toBeVisible();
  });

  test('should handle 404 pages gracefully', async ({ page }) => {
    await page.goto('/non-existent-page');
    
    // Should show 404 page or redirect appropriately
    const isNotFoundPage = await page.locator('text=404').isVisible();
    const isRedirected = !page.url().includes('/non-existent-page');
    
    expect(isNotFoundPage || isRedirected).toBeTruthy();
  });

  test('should be responsive on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    
    // Check that the page renders properly on mobile
    await expect(page.locator('body')).toBeVisible();
  });
});