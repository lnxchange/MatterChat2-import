import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('should redirect to auth page when not logged in', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should be redirected to auth page
    await expect(page).toHaveURL(/.*auth/);
  });

  test('should show login form', async ({ page }) => {
    await page.goto('/auth');
    
    // Check for login form elements
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button:has-text("Sign In")')).toBeVisible();
  });

  test('should show signup form when switching tabs', async ({ page }) => {
    await page.goto('/auth');
    
    // Click on sign up tab
    await page.click('button:has-text("Sign Up")');
    
    // Check for signup form elements
    await expect(page.locator('input[placeholder*="First"]')).toBeVisible();
    await expect(page.locator('input[placeholder*="Last"]')).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('should handle login form validation', async ({ page }) => {
    await page.goto('/auth');
    
    // Try to submit empty form
    await page.click('button:has-text("Sign In")');
    
    // Should show validation errors or remain on auth page
    await expect(page).toHaveURL(/.*auth/);
  });
});