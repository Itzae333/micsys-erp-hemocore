import { test, expect } from '@playwright/test';

test.describe('Formulario de alta de paciente', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pacientes/nuevo');
  });

  test('muestra el stepper con los 5 pasos', async ({ page }) => {
    await expect(page.getByText('Identidad y contacto')).toBeVisible();
    await expect(page.getByText('Datos clínicos')).toBeVisible();
    await expect(page.getByText('Serología y acceso')).toBeVisible();
    await expect(page.getByText('Datos fiscales')).toBeVisible();
    await expect(page.getByText('Revisión y alta')).toBeVisible();
  });

  test('el paso 1 bloquea avance si nombre está vacío', async ({ page }) => {
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('Nombre requerido')).toBeVisible();
  });

  test('avanza al paso 2 con datos mínimos válidos', async ({ page }) => {
    await page.getByLabel('Nombre(s) *').fill('Juan');
    await page.getByLabel('Apellidos *').fill('Hernández García');
    await page.getByLabel('Fecha de nacimiento *').fill('1968-03-12');
    await page.locator('select').first().selectOption('M'); // género
    await page.getByLabel('Teléfono principal *').fill('5512345678');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('Datos clínicos generales')).toBeVisible();
  });

  test('CURP inválido muestra error en tiempo real', async ({ page }) => {
    await page.getByLabel('Nombre(s) *').fill('Juan');
    await page.getByLabel('Apellidos *').fill('Hernández');
    await page.getByLabel('Fecha de nacimiento *').fill('1968-03-12');
    await page.locator('select').first().selectOption('M');
    await page.getByLabel('Teléfono principal *').fill('5512345678');
    // CURP inválida
    await page.getByPlaceholder('HEGJ670312HDFRRN05').fill('INVALIDA123');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('CURP no válida')).toBeVisible();
  });

  test('breadcrumb tiene enlace a lista de pacientes', async ({ page }) => {
    const link = page.getByRole('link', { name: 'Pacientes' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '/pacientes');
  });
});
