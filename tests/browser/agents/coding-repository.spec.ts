import { expect, test } from '@playwright/test';
import { expectNoPageOverflow, expectWithinViewport, mockApi, responsiveSizes } from '../fixture-api';

test('Coding repository edits only the selected test directories', async ({ page }) => {
  await mockApi(page, { customerId: 0, agentCommands: true });
  const repository = { id: 9, productKeyName: 'Demo', displayName: 'Backend', isActive: true,
    isProvisioned: true, testRoots: ['Test'] };
  await page.route('**/api/agent/listcodingrepositories', route => route.fulfill({ json: [repository] }));
  await page.route('**/api/agent/updatecodingrepository?id=9', route => {
    repository.testRoots = route.request().postDataJSON().testRoots;
    return route.fulfill({ json: { success: true } });
  });
  await page.goto('/codingrepositorylist');
  const editor = page.getByRole('dialog', { name: 'Coding repository', exact: true });
  const roots = editor.getByRole('textbox', { name: 'Test directories' });
  const save = editor.getByRole('button', { name: 'Save', exact: true });
  async function open() {
    await page.getByText('Demo', { exact: true }).click();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(roots).toHaveValue(repository.testRoots.join('\n'));
  }
  for (const size of responsiveSizes) {
    await page.setViewportSize(size);
    await expectNoPageOverflow(page, size.width);
    await open();
    await expectWithinViewport(editor, size, true);
    await roots.scrollIntoViewIfNeeded();
    await expectWithinViewport(roots, size);
    await expectNoPageOverflow(page, size.width);
    await save.scrollIntoViewIfNeeded();
    await expectWithinViewport(save, size, true);
    await editor.getByRole('button', { name: 'Close', exact: true }).first().click();
  }
  await open();
  await roots.fill('../src');
  await save.click();
  await expect(roots).toHaveAttribute('aria-invalid', 'true');
  for (const paths of [['quality/api', 'quality/ui'], []]) {
    await roots.fill(paths.join('\n'));
    await save.click();
    await expect(editor).toHaveCount(0);
    expect(repository.testRoots).toEqual(paths);
    await open();
  }
});
