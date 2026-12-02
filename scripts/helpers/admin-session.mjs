/** Test-only credentials for an isolated Playwright browser context.
 * The application ships no default administrator or hard-coded password.
 */
export const testAdmin = { email: 'staff-test@example.com', password: 'local-test-password-42' }

export async function establishAdminSession(page, base) {
  await page.goto(`${base}/pages/admin-login.html`)
  await page.locator('.access-help summary').click()
  await page.locator('#access-setup').click()
  await page.locator('[name="email"]').fill(testAdmin.email)
  await page.locator('[name="password"]').fill(testAdmin.password)
  await page.locator('[name="confirm"]').fill(testAdmin.password)
  await page.locator('[type="submit"]').click()
  await page.waitForURL('**/pages/admin-dashboard.html')
  await page.locator('nav').waitFor()
}
