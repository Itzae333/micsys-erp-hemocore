import { PrismaClient } from '../src/generated/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  // Roles del sistema
  const roles = [
    { code: 'super_admin', name: 'Super Administrador', description: 'Acceso total al sistema' },
    { code: 'admin_clinica', name: 'Administrador de Clínica', description: 'Todo dentro de su clínica' },
    { code: 'doctor', name: 'Doctor / Nefrólogo', description: 'Sesiones, plantillas, prescripciones' },
    { code: 'enfermeria', name: 'Enfermería', description: 'Captura de sesión y signos vitales' },
    { code: 'recepcion', name: 'Recepción', description: 'Check-in, peso, agendamiento' },
    { code: 'almacen', name: 'Almacén', description: 'Inventario y recepción de OC' },
    { code: 'compras', name: 'Compras', description: 'Proveedores y órdenes de compra' },
    { code: 'contabilidad', name: 'Contabilidad', description: 'Facturación, cobranza y abonos' },
    { code: 'paciente', name: 'Paciente', description: 'Portal del paciente' },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: {},
      create: role,
    });
  }
  console.log('✓ Roles creados');

  // Clínica demo
  const clinic = await prisma.clinic.upsert({
    where: { id: 'demo-clinic-001' },
    update: {},
    create: {
      id: 'demo-clinic-001',
      name: 'Clínica HemoCore Demo',
      email: 'admin@hemocore.mx',
      phone: '5512345678',
      timezone: 'America/Mexico_City',
    },
  });
  console.log(`✓ Clínica: ${clinic.name}`);

  // Admin inicial
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: 'admin_clinica' } });
  const hash = await argon2.hash('Admin@HemoCore2026!');

  const admin = await prisma.user.upsert({
    where: { clinicId_email: { clinicId: clinic.id, email: 'admin@hemocore.mx' } },
    update: {},
    create: {
      clinicId: clinic.id,
      email: 'admin@hemocore.mx',
      passwordHash: hash,
      fullName: 'Administrador HemoCore',
      roles: { create: { roleId: adminRole.id } },
    },
  });
  console.log(`✓ Admin: ${admin.email} / Admin@HemoCore2026!`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
