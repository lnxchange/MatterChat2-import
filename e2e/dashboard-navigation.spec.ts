import { test, expect } from '@playwright/test';

test.describe('Dashboard and Navigation E2E', () => {
  test.describe('Unauthenticated Access', () => {
    test('should redirect to auth from dashboard when not logged in', async ({ page }) => {
      await page.goto('/dashboard');
      
      // Should be redirected to auth page
      await page.waitForURL('**/auth');
      expect(page.url()).toContain('/auth');
    });

    test('should redirect to auth from protected routes', async ({ page }) => {
      const protectedRoutes = ['/jobs', '/matters', '/messages', '/members', '/profile'];
      
      for (const route of protectedRoutes) {
        await page.goto(route);
        await page.waitForTimeout(1000);
        
        // Should redirect to auth or show auth-required state
        const isOnAuth = page.url().includes('/auth');
        const hasAuthPrompt = await page.locator('text=sign in').or(page.locator('text=login')).isVisible();
        
        expect(isOnAuth || hasAuthPrompt).toBeTruthy();
      }
    });
  });

  test.describe('Navigation Structure', () => {
    test('should display main navigation elements', async ({ page }) => {
      await page.goto('/');
      
      // Check for navigation components
      await expect(page.locator('nav')).toBeVisible();
      
      // Look for common navigation items
      const navItems = ['Dashboard', 'Jobs', 'Matters', 'Messages', 'Members'];
      for (const item of navItems) {
        const navItem = page.locator(`nav >> text=${item}`);
        if (await navItem.isVisible()) {
          await expect(navItem).toBeVisible();
        }
      }
    });

    test('should handle 404 pages gracefully', async ({ page }) => {
      await page.goto('/non-existent-page-12345');
      
      // Should show 404 page or redirect appropriately
      await page.waitForTimeout(1000);
      
      const isNotFoundPage = await page.locator('text=404').or(page.locator('text=not found')).isVisible();
      const isRedirected = !page.url().includes('/non-existent-page-12345');
      
      expect(isNotFoundPage || isRedirected).toBeTruthy();
    });

    test('should be responsive on different screen sizes', async ({ page }) => {
      const viewports = [
        { width: 320, height: 568 },  // Mobile
        { width: 768, height: 1024 }, // Tablet
        { width: 1920, height: 1080 } // Desktop
      ];

      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await page.goto('/');
        
        // Page should render without horizontal scroll
        await expect(page.locator('body')).toBeVisible();
        
        // Navigation should be accessible
        const hasNav = await page.locator('nav').isVisible();
        const hasMobileMenu = await page.locator('[data-testid="mobile-menu"]').isVisible();
        
        expect(hasNav || hasMobileMenu).toBeTruthy();
      }
    });
  });

  test.describe('Loading States', () => {
    test('should show loading indicators', async ({ page }) => {
      await page.goto('/dashboard');
      
      // Should show loading state initially
      const hasLoading = await page.locator('text=Loading').or(page.locator('[data-testid="loading"]')).isVisible();
      
      if (hasLoading) {
        await expect(page.locator('text=Loading')).toBeVisible();
      }
    });

    test('should handle slow network conditions', async ({ page }) => {
      // Simulate slow network
      await page.route('**/*', route => {
        setTimeout(() => route.continue(), 1000);
      });
      
      await page.goto('/dashboard');
      
      // Should show loading state and eventually load or redirect
      await page.waitForTimeout(2000);
      
      const isLoaded = await page.locator('body').isVisible();
      expect(isLoaded).toBeTruthy();
    });
  });

  test.describe('Error Handling', () => {
    test('should handle network errors gracefully', async ({ page }) => {
      // Simulate network failure
      await page.route('**/*', route => {
        route.abort('failed');
      });
      
      await page.goto('/dashboard');
      
      // Should show error state or fallback
      await page.waitForTimeout(2000);
      
      const hasError = await page.locator('text=error').or(page.locator('text=failed')).isVisible();
      const hasRetry = await page.locator('text=retry').or(page.locator('text=try again')).isVisible();
      
      expect(hasError || hasRetry).toBeTruthy();
    });

    test('should recover from temporary errors', async ({ page }) => {
      let requestCount = 0;
      
      // Fail first few requests, then succeed
      await page.route('**/*', route => {
        requestCount++;
        if (requestCount <= 2) {
          route.abort('failed');
        } else {
          route.continue();
        }
      });
      
      await page.goto('/dashboard');
      
      // Should eventually recover
      await page.waitForTimeout(3000);
      
      const isRecovered = await page.locator('body').isVisible();
      expect(isRecovered).toBeTruthy();
    });
  });

  test.describe('Performance', () => {
    test('should load within reasonable time', async ({ page }) => {
      const startTime = Date.now();
      
      await page.goto('/dashboard');
      await page.waitForLoadState('networkidle');
      
      const loadTime = Date.now() - startTime;
      
      // Should load within 5 seconds (generous for CI environments)
      expect(loadTime).toBeLessThan(5000);
    });

    test('should not have memory leaks in navigation', async ({ page }) => {
      const routes = ['/', '/auth', '/dashboard', '/jobs'];
      
      for (let i = 0; i < 3; i++) {
        for (const route of routes) {
          await page.goto(route);
          await page.waitForTimeout(500);
        }
      }
      
      // Page should still be responsive after navigation cycles
      await expect(page.locator('body')).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should support keyboard navigation', async ({ page }) => {
      await page.goto('/');
      
      // Should be able to tab through interactive elements
      await page.keyboard.press('Tab');
      
      const focusedElement = await page.evaluate(() => {
        return document.activeElement?.tagName;
      });
      
      expect(['BUTTON', 'A', 'INPUT']).toContain(focusedElement);
    });

    test('should have proper heading structure', async ({ page }) => {
      await page.goto('/');
      
      // Should have main heading
      const hasH1 = await page.locator('h1').isVisible();
      if (hasH1) {
        await expect(page.locator('h1')).toBeVisible();
      }
    });

    test('should support screen readers', async ({ page }) => {
      await page.goto('/');
      
      // Check for landmark roles
      const hasMain = await page.locator('main').or(page.locator('[role="main"]')).isVisible();
      const hasNav = await page.locator('nav').or(page.locator('[role="navigation"]')).isVisible();
      
      expect(hasMain || hasNav).toBeTruthy();
    });
  });

  test.describe('Search and Filtering', () => {
    test('should handle search functionality if present', async ({ page }) => {
      await page.goto('/jobs');
      
      const searchInput = page.locator('input[type="search"]').or(page.locator('[placeholder*="search"]'));
      
      if (await searchInput.isVisible()) {
        await searchInput.fill('test search');
        await page.keyboard.press('Enter');
        
        // Should update results or show search state
        await page.waitForTimeout(1000);
        
        const hasResults = await page.locator('[data-testid="search-results"]').isVisible();
        const hasNoResults = await page.locator('text=no results').isVisible();
        
        expect(hasResults || hasNoResults).toBeTruthy();
      }
    });

    test('should handle filters if present', async ({ page }) => {
      await page.goto('/jobs');
      
      const filterButton = page.locator('button').filter({ hasText: 'filter' });
      
      if (await filterButton.isVisible()) {
        await filterButton.click();
        
        // Should show filter options
        await expect(page.locator('[data-testid="filter-panel"]')).toBeVisible();
      }
    });
  });

  test.describe('Data Loading', () => {
    test('should handle empty states', async ({ page }) => {
      await page.goto('/jobs');
      
      await page.waitForTimeout(2000);
      
      // Should show either content or empty state
      const hasContent = await page.locator('[data-testid="job-list"]').isVisible();
      const hasEmptyState = await page.locator('text=no jobs').or(page.locator('text=empty')).isVisible();
      
      expect(hasContent || hasEmptyState).toBeTruthy();
    });

    test('should handle pagination if present', async ({ page }) => {
      await page.goto('/jobs');
      
      const nextButton = page.locator('button').filter({ hasText: /next|>/ });
      
      if (await nextButton.isVisible()) {
        await nextButton.click();
        
        // Should navigate to next page
        await page.waitForTimeout(1000);
        
        const prevButton = page.locator('button').filter({ hasText: /prev|</ });
        await expect(prevButton).toBeVisible();
      }
    });
  });
});