import { test, expect } from '@playwright/test';

// Estos tests asumen sesión ya iniciada. En CI se haría con storageState.
// Aquí probamos la estructura visual sin autenticación real.
test.describe('Sala de hemodiálisis', () => {
  test('tiene sidebar con las 3 secciones correctas', async ({ page }) => {
    await page.goto('/sala');
    await expect(page.getByText('Clínico')).toBeVisible();
    await expect(page.getByText('Operación')).toBeVisible();
    await expect(page.getByText('Administración')).toBeVisible();
  });

  test('muestra las 4 stat cards', async ({ page }) => {
    await page.goto('/sala');
    await expect(page.getByText('EN SESIÓN')).toBeVisible();
    await expect(page.getByText('POR LLEGAR')).toBeVisible();
    await expect(page.getByText('COMPLETADAS')).toBeVisible();
    await expect(page.getByText('ALERTAS ACTIVAS')).toBeVisible();
  });

  test('muestra pacientes con badges de estado', async ({ page }) => {
    await page.goto('/sala');
    await expect(page.getByText('En sesión').first()).toBeVisible();
    await expect(page.getByText('Alerta clínica')).toBeVisible();
    await expect(page.getByText('Por llegar')).toBeVisible();
    await expect(page.getByText('Completada')).toBeVisible();
  });

  test('sidebar marca Sala hoy como activo', async ({ page }) => {
    await page.goto('/sala');
    const salaLink = page.getByRole('link', { name: 'Sala hoy' });
    await expect(salaLink).toHaveClass(/text-white/);
  });
});
