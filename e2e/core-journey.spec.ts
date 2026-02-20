import { expect, test } from '@playwright/test';

function uniqueEmail() {
  return `pw-${Date.now()}@test.local`;
}

test('signup -> login -> create/edit/delete flow', async ({ page }) => {
  const email = uniqueEmail();
  const password = 'password123';
  const key = `P${String(Date.now()).slice(-5)}`;

  await page.goto('/login');
  await page.getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByPlaceholder('Jane Doe').fill('Playwright User');
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('Create a password').fill(password);
  await page.getByPlaceholder('Repeat your password').fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole('button', { name: 'Add project' }).click();
  await page.getByPlaceholder('e.g. Website Redesign').fill('PW Project');
  await page.getByPlaceholder('e.g. WEB001').fill(key);
  await page.getByRole('button', { name: 'Create Project' }).click();
  await page.getByText('PW Project').first().click();
  await page.getByRole('button', { name: 'Open Board' }).click();

  await page.getByRole('button', { name: '+ Create Task' }).click();
  await page.getByPlaceholder('Task title').fill('PW Task');
  await page.locator('input[type="date"]').nth(1).fill('2026-12-31');
  await page.getByRole('button', { name: 'Create Task', exact: true }).click();
  await expect(page.getByText('PW Task')).toBeVisible();

  await page.getByText('PW Task').first().click();
  await page.getByRole('button', { name: 'Delete Task' }).click();
  await expect(page).toHaveURL(/\/tasks$/);
});
