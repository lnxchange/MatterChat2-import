import { test, expect } from '@playwright/test';

test.describe('Authentication E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth');
  });

  test.describe('Sign In Flow', () => {
    test('should complete full sign in flow', async ({ page }) => {
      // Fill in credentials
      await page.fill('input[type="email"]', 'test@example.com');
      await page.fill('input[type="password"]', 'password123');
      
      // Submit form
      await page.click('button:has-text("Sign In")');
      
      // Should either redirect to dashboard or show auth state
      await page.waitForTimeout(2000);
      
      // Check for either success redirect or auth feedback
      const isOnDashboard = page.url().includes('/dashboard');
      const hasAuthFeedback = await page.locator('[data-testid="auth-status"]').isVisible();
      
      expect(isOnDashboard || hasAuthFeedback).toBeTruthy();
    });

    test('should handle invalid credentials', async ({ page }) => {
      await page.fill('input[type="email"]', 'invalid@example.com');
      await page.fill('input[type="password"]', 'wrongpassword');
      
      await page.click('button:has-text("Sign In")');
      
      // Should show error message
      await expect(page.locator('text=invalid')).toBeVisible({ timeout: 5000 });
    });

    test('should validate email format', async ({ page }) => {
      await page.fill('input[type="email"]', 'invalid-email');
      await page.fill('input[type="password"]', 'password123');
      
      await page.click('button:has-text("Sign In")');
      
      // Should show validation error
      const hasValidationError = await page.locator('text=invalid').or(page.locator('text=email')).isVisible();
      expect(hasValidationError).toBeTruthy();
    });

    test('should handle rate limiting', async ({ page }) => {
      // Make multiple rapid attempts
      for (let i = 0; i < 6; i++) {
        await page.fill('input[type="email"]', 'test@example.com');
        await page.fill('input[type="password"]', 'wrongpassword');
        await page.click('button:has-text("Sign In")');
        await page.waitForTimeout(500);
      }
      
      // Should eventually show rate limit message
      const hasRateLimitMessage = await page.locator('text=too many').or(page.locator('text=rate limit')).isVisible();
      expect(hasRateLimitMessage).toBeTruthy();
    });
  });

  test.describe('Sign Up Flow', () => {
    test('should complete sign up flow', async ({ page }) => {
      // Switch to sign up tab
      await page.click('button:has-text("Sign Up")');
      
      // Fill sign up form
      await page.fill('input[placeholder*="First"]', 'John');
      await page.fill('input[placeholder*="Last"]', 'Doe');
      await page.fill('input[type="email"]', 'newuser@example.com');
      await page.fill('input[type="password"]', 'StrongPassword123!');
      
      await page.click('button:has-text("Create Account")');
      
      // Should show success message or redirect
      await page.waitForTimeout(2000);
      
      const hasSuccessMessage = await page.locator('text=success').or(page.locator('text=created')).isVisible();
      const isRedirected = !page.url().includes('/auth');
      
      expect(hasSuccessMessage || isRedirected).toBeTruthy();
    });

    test('should validate password strength', async ({ page }) => {
      await page.click('button:has-text("Sign Up")');
      
      await page.fill('input[type="email"]', 'test@example.com');
      await page.fill('input[type="password"]', 'weak');
      
      await page.click('button:has-text("Create Account")');
      
      // Should show password strength error
      await expect(page.locator('text=password').and(page.locator('text=strong'))).toBeVisible();
    });

    test('should handle existing email', async ({ page }) => {
      await page.click('button:has-text("Sign Up")');
      
      await page.fill('input[type="email"]', 'existing@example.com');
      await page.fill('input[type="password"]', 'StrongPassword123!');
      
      await page.click('button:has-text("Create Account")');
      
      // Should show error about existing email
      await expect(page.locator('text=already').or(page.locator('text=exists'))).toBeVisible();
    });
  });

  test.describe('Form Interactions', () => {
    test('should switch between sign in and sign up tabs', async ({ page }) => {
      // Should start on sign in
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('button:has-text("Sign In")')).toBeVisible();
      
      // Switch to sign up
      await page.click('button:has-text("Sign Up")');
      
      await expect(page.locator('input[placeholder*="First"]')).toBeVisible();
      await expect(page.locator('button:has-text("Create Account")')).toBeVisible();
      
      // Switch back to sign in
      await page.click('button:has-text("Sign In")');
      
      await expect(page.locator('button:has-text("Sign In")')).toBeVisible();
      expect(await page.locator('input[placeholder*="First"]').isVisible()).toBeFalsy();
    });

    test('should preserve form state when switching tabs', async ({ page }) => {
      // Fill sign in form
      await page.fill('input[type="email"]', 'test@example.com');
      
      // Switch to sign up and back
      await page.click('button:has-text("Sign Up")');
      await page.click('button:has-text("Sign In")');
      
      // Email should be preserved
      const emailValue = await page.inputValue('input[type="email"]');
      expect(emailValue).toBe('test@example.com');
    });

    test('should show/hide password', async ({ page }) => {
      const passwordInput = page.locator('input[type="password"]');
      const toggleButton = page.locator('[data-testid="password-toggle"]');
      
      if (await toggleButton.isVisible()) {
        await toggleButton.click();
        await expect(page.locator('input[type="text"]')).toBeVisible();
        
        await toggleButton.click();
        await expect(passwordInput).toBeVisible();
      }
    });
  });

  test.describe('Responsive Design', () => {
    test('should work on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      
      // Form should be visible and usable
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('input[type="password"]')).toBeVisible();
      await expect(page.locator('button:has-text("Sign In")')).toBeVisible();
      
      // Should be able to interact with form
      await page.fill('input[type="email"]', 'mobile@example.com');
      await page.fill('input[type="password"]', 'password123');
      
      const emailValue = await page.inputValue('input[type="email"]');
      expect(emailValue).toBe('mobile@example.com');
    });

    test('should work on tablet viewport', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('button:has-text("Sign In")')).toBeVisible();
      
      // Tab switching should work
      await page.click('button:has-text("Sign Up")');
      await expect(page.locator('button:has-text("Create Account")')).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should be keyboard navigable', async ({ page }) => {
      // Tab through form elements
      await page.keyboard.press('Tab');
      await expect(page.locator('input[type="email"]')).toBeFocused();
      
      await page.keyboard.press('Tab');
      await expect(page.locator('input[type="password"]')).toBeFocused();
      
      await page.keyboard.press('Tab');
      await expect(page.locator('button:has-text("Sign In")')).toBeFocused();
    });

    test('should support screen readers', async ({ page }) => {
      // Check for proper labels
      const emailInput = page.locator('input[type="email"]');
      const passwordInput = page.locator('input[type="password"]');
      
      await expect(emailInput).toHaveAttribute('aria-label');
      await expect(passwordInput).toHaveAttribute('aria-label');
    });
  });

  test.describe('Security Features', () => {
    test('should sanitize input', async ({ page }) => {
      // Try to input malicious content
      await page.fill('input[type="email"]', '<script>alert("xss")</script>test@example.com');
      
      const emailValue = await page.inputValue('input[type="email"]');
      expect(emailValue).not.toContain('<script>');
      expect(emailValue).toContain('test@example.com');
    });

    test('should handle session timeout redirect', async ({ page }) => {
      // If user lands on protected page without auth
      await page.goto('/dashboard');
      
      // Should redirect to auth
      await page.waitForTimeout(1000);
      expect(page.url()).toContain('/auth');
    });
  });
});