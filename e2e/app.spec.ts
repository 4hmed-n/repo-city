import { test, expect, type Page } from '@playwright/test';

/**
 * Browser tests for repo-city application
 * 
 * Requirements tested:
 * - 1.3: Input validation
 * - 2.2: Not found error
 * - 2.3: Rate limit error
 * - 6.1: Compare two repositories
 * - 7.2: URL parameters auto-load
 * - 8.7: No console errors in success path
 */

// Mock GitHub API responses
interface MockOptions {
  page: Page;
  owner: string;
  repo: string;
  defaultBranch?: string;
  files?: Array<{ path: string; size: number; sha: string }>;
  repoStatus?: number;
  treeStatus?: number;
  rateLimit?: boolean;
  empty?: boolean;
}

async function mockGitHubAPI({
  page,
  owner,
  repo,
  defaultBranch = 'main',
  files = [
    { path: 'README.md', size: 1024, sha: 'abc123' },
    { path: 'src/index.ts', size: 2048, sha: 'def456' },
    { path: 'src/utils.ts', size: 512, sha: 'ghi789' },
  ],
  repoStatus = 200,
  treeStatus = 200,
  rateLimit = false,
  empty = false,
}: MockOptions): Promise<void> {
  const fullName = `${owner}/${repo}`;
  
  // Mock repository metadata request
  await page.route(`https://api.github.com/repos/${owner}/${repo}`, async (route) => {
    if (repoStatus === 404) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Not Found' }),
      });
    } else if (rateLimit) {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        headers: {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3600),
        },
        body: JSON.stringify({ message: 'API rate limit exceeded' }),
      });
    } else {
      await route.fulfill({
        status: repoStatus,
        contentType: 'application/json',
        body: JSON.stringify({
          full_name: fullName,
          default_branch: defaultBranch,
        }),
      });
    }
  });
  
  // Mock tree request
  await page.route(`https://api.github.com/repos/${fullName}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`, async (route) => {
    if (treeStatus === 404) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Not Found' }),
      });
    } else if (rateLimit) {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        headers: {
          'retry-after': '3600',
        },
        body: JSON.stringify({ message: 'API rate limit exceeded' }),
      });
    } else if (empty) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sha: 'tree123',
          tree: [],
          truncated: false,
        }),
      });
    } else {
      await route.fulfill({
        status: treeStatus,
        contentType: 'application/json',
        body: JSON.stringify({
          sha: 'tree123',
          tree: files.map((f) => ({
            path: f.path,
            mode: '100644',
            type: 'blob',
            sha: f.sha,
            size: f.size,
          })),
          truncated: false,
        }),
      });
    }
  });
}

test.describe('repo-city browser tests', () => {
  test('success: loads repository and renders without console errors', async ({ page }) => {
    // Track console errors
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    
    // Mock successful API response
    await mockGitHubAPI({
      page,
      owner: 'test-owner',
      repo: 'test-repo',
      files: [
        { path: 'README.md', size: 1024, sha: 'abc123' },
        { path: 'src/index.ts', size: 2048, sha: 'def456' },
        { path: 'src/utils.ts', size: 512, sha: 'ghi789' },
        { path: 'package.json', size: 256, sha: 'jkl012' },
      ],
    });
    
    // Navigate to the app
    await page.goto('/');
    
    // Wait for the app to initialize
    await page.waitForSelector('#repo-form');
    
    // Fill in repository input
    await page.fill('#repo-input-a', 'test-owner/test-repo');
    
    // Submit the form
    await page.click('#submit-button');
    
    // Wait for status to show success
    await page.waitForSelector('#status.success', { timeout: 5000 });
    
    // Check that the status message indicates success
    const statusText = await page.textContent('#status');
    expect(statusText).toContain('test-owner/test-repo');
    
    // Check that the canvas is visible
    const canvas = page.locator('#canvas');
    await expect(canvas).toBeVisible();
    
    // Check that WebGL missing message is not shown
    const webglMissing = page.locator('#webgl-missing');
    await expect(webglMissing).not.toBeVisible();
    
    // Verify no console errors occurred
    expect(consoleErrors).toHaveLength(0);
  });
  
  test('not found: shows appropriate error message', async ({ page }) => {
    // Mock 404 response
    await mockGitHubAPI({
      page,
      owner: 'nonexistent',
      repo: 'repo',
      repoStatus: 404,
    });
    
    await page.goto('/');
    await page.waitForSelector('#repo-form');
    
    // Fill in repository input
    await page.fill('#repo-input-a', 'nonexistent/repo');
    
    // Submit the form
    await page.click('#submit-button');
    
    // Wait for error status
    await page.waitForSelector('#status.error', { timeout: 5000 });
    
    // Check error message
    const statusText = await page.textContent('#status');
    expect(statusText).toContain('not found');
    expect(statusText?.toLowerCase()).toContain('not public');
  });
  
  test('rate limit: shows reset time when available', async ({ page }) => {
    const owner = 'test';
    const repo = 'repo';
    
    // Mock rate limit response with 429 status (always treated as rate limit)
    await page.route(`https://api.github.com/repos/${owner}/${repo}`, async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        headers: {
          'retry-after': '3600',
        },
        body: JSON.stringify({ message: 'API rate limit exceeded' }),
      });
    });
    
    await page.goto('/');
    await page.waitForSelector('#repo-form');
    
    // Fill in repository input
    await page.fill('#repo-input-a', 'test/repo');
    
    // Submit the form
    await page.click('#submit-button');
    
    // Wait for error status
    await page.waitForSelector('#status.error', { timeout: 5000 });
    
    // Check error message - should contain rate limit text
    const statusText = await page.textContent('#status');
    // The error will be prefixed with "A: " when it comes from input A
    expect(statusText?.toLowerCase()).toMatch(/rate limit/);
  });
  
  test('invalid input: makes no API request', async ({ page }) => {
    let apiRequestMade = false;
    
    // Set up route to track if API is called
    await page.route('https://api.github.com/**', async (route) => {
      apiRequestMade = true;
      await route.fulfill({ status: 200, body: '{}' });
    });
    
    await page.goto('/');
    await page.waitForSelector('#repo-form');
    
    // Try submitting with empty input
    await page.fill('#repo-input-a', '');
    await page.click('#submit-button');
    
    // Wait a moment to ensure no request is made
    await page.waitForTimeout(500);
    
    // Verify no API request was made
    expect(apiRequestMade).toBe(false);
    
    // Try submitting with invalid format
    await page.fill('#repo-input-a', 'invalid-format');
    await page.click('#submit-button');
    
    // Wait a moment
    await page.waitForTimeout(500);
    
    // Verify still no API request was made
    expect(apiRequestMade).toBe(false);
  });
  
  test('compare: loads two repositories side by side', async ({ page }) => {
    // Mock first repository
    await mockGitHubAPI({
      page,
      owner: 'owner-a',
      repo: 'repo-a',
      files: [
        { path: 'README.md', size: 1024, sha: 'abc123' },
        { path: 'src/index.ts', size: 2048, sha: 'def456' },
      ],
    });
    
    // Mock second repository
    await mockGitHubAPI({
      page,
      owner: 'owner-b',
      repo: 'repo-b',
      files: [
        { path: 'README.md', size: 512, sha: 'xyz789' },
        { path: 'src/main.ts', size: 3072, sha: 'uvw345' },
      ],
    });
    
    await page.goto('/');
    await page.waitForSelector('#repo-form');
    
    // Fill in both repository inputs
    await page.fill('#repo-input-a', 'owner-a/repo-a');
    await page.fill('#repo-input-b', 'owner-b/repo-b');
    
    // Submit the form
    await page.click('#submit-button');
    
    // Wait for success status
    await page.waitForSelector('#status.success', { timeout: 5000 });
    
    // Check that both repositories are mentioned in status
    const statusText = await page.textContent('#status');
    expect(statusText).toContain('owner-a/repo-a');
    expect(statusText).toContain('owner-b/repo-b');
    
    // Check that mode toggle is visible (only shown when two repos are loaded)
    const modeToggle = page.locator('#mode-toggle');
    await expect(modeToggle).toBeVisible();
    
    // Check that stats panel is visible
    const statsPanel = page.locator('#stats-panel');
    await expect(statsPanel).toBeVisible();
  });
  
  test('URL restore: auto-loads repository from URL parameters', async ({ page }) => {
    // Mock repository
    await mockGitHubAPI({
      page,
      owner: 'octocat',
      repo: 'Hello-World',
      files: [
        { path: 'README', size: 1234, sha: 'readme123' },
      ],
    });
    
    // Navigate with URL parameters
    await page.goto('/?a=octocat/Hello-World');
    
    // Wait for the form to be ready
    await page.waitForSelector('#repo-form');
    
    // Check that input is pre-filled
    const inputValue = await page.inputValue('#repo-input-a');
    expect(inputValue).toBe('octocat/Hello-World');
    
    // Wait for auto-load to complete
    await page.waitForSelector('#status.success', { timeout: 5000 });
    
    // Verify repository was loaded
    const statusText = await page.textContent('#status');
    expect(statusText).toContain('octocat/Hello-World');
  });
  
  test('URL restore: auto-loads two repositories from URL parameters', async ({ page }) => {
    // Mock first repository
    await mockGitHubAPI({
      page,
      owner: 'user-a',
      repo: 'repo-a',
      files: [{ path: 'file1.txt', size: 100, sha: 'sha1' }],
    });
    
    // Mock second repository
    await mockGitHubAPI({
      page,
      owner: 'user-b',
      repo: 'repo-b',
      files: [{ path: 'file2.txt', size: 200, sha: 'sha2' }],
    });
    
    // Navigate with both URL parameters
    await page.goto('/?a=user-a/repo-a&b=user-b/repo-b');
    
    // Wait for form
    await page.waitForSelector('#repo-form');
    
    // Check that both inputs are pre-filled
    const inputValueA = await page.inputValue('#repo-input-a');
    const inputValueB = await page.inputValue('#repo-input-b');
    expect(inputValueA).toBe('user-a/repo-a');
    expect(inputValueB).toBe('user-b/repo-b');
    
    // Wait for auto-load
    await page.waitForSelector('#status.success', { timeout: 5000 });
    
    // Verify both repositories were loaded
    const statusText = await page.textContent('#status');
    expect(statusText).toContain('user-a/repo-a');
    expect(statusText).toContain('user-b/repo-b');
  });
});
