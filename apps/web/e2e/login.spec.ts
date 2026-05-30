import { test, expect } from '@playwright/test';

test.describe('Login', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('muestra el wordmark HemoCore correctamente', async ({ page }) => {
    await expect(page.getByText('HemoCore')).toBeVisible();
    await expect(page.getByText('El núcleo de tu clínica')).toBeVisible();
  });

  test('muestra error con credenciales vacías', async ({ page }) => {
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByText(/correo electrónico/i).first()).toBeVisible();
  });

  test('muestra error con correo inválido', async ({ page }) => {
    await page.getByLabel('Correo electrónico').fill('no-es-un-correo');
    await page.getByLabel('Contraseña').fill('password123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByText(/correo electrónico no válido/i)).toBeVisible();
  });

  test('muestra enlace a recuperar contraseña', async ({ page }) => {
    await expect(page.getByRole('link', { name: /olvidaste tu contraseña/i })).toBeVisible();
  });
});
