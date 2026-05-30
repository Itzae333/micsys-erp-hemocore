import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MedicationsService } from '../medications.service';

const mockPrisma = {
  medication: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
  },
  medicationBatch: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    aggregate: vi.fn(),
  },
  medicationAdministration: {
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  patient: { findUniqueOrThrow: vi.fn() },
};
const mockAudit = { log: vi.fn() };

const baseMed = {
  id: 'med-001',
  clinicId: 'c1',
  genericName: 'Eritropoyetina alfa',
  commercialName: 'Eprex',
  activeIngredient: 'Epoetina alfa',
  controlled: false,
  stockMin: 10,
  unitPrice: 485,
  unit: 'UI',
  route: 'SC',
};

const baseBatch = {
  id: 'bat-001',
  clinicId: 'c1',
  medicationId: 'med-001',
  batchNumber: 'EP-001',
  expirationDate: new Date(Date.now() + 120 * 86_400_000), // 120 días
  currentQuantity: 24,
  initialQuantity: 24,
  unitCost: 320,
  receivedAt: new Date(),
  active: true,
};

describe('MedicationsService', () => {
  let service: MedicationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MedicationsService(mockPrisma as any, mockAudit as any);
  });

  describe('FEFO — selectBatchFEFO', () => {
    it('selecciona el lote con caducidad más próxima', async () => {
      mockPrisma.medicationBatch.findFirst.mockResolvedValue(baseBatch);
      const batch = await service.selectBatchFEFO('c1', 'med-001', 4000);
      expect(batch.id).toBe('bat-001');
      // Verifica que ordena por expirationDate asc
      expect(mockPrisma.medicationBatch.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { expirationDate: 'asc' },
        }),
      );
    });

    it('lanza BadRequestException si no hay stock', async () => {
      mockPrisma.medicationBatch.findFirst.mockResolvedValue(null);
      mockPrisma.medicationBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 0 } });
      await expect(service.selectBatchFEFO('c1', 'med-001', 4000)).rejects.toThrow(BadRequestException);
    });

    it('lanza BadRequestException con total si hay stock pero insuficiente', async () => {
      mockPrisma.medicationBatch.findFirst.mockResolvedValue(null);
      mockPrisma.medicationBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 2000 } });
      await expect(service.selectBatchFEFO('c1', 'med-001', 4000)).rejects.toThrow(
        expect.objectContaining({ message: expect.stringContaining('2000') }),
      );
    });
  });

  describe('administerInSession — validación alergias', () => {
    it('lanza BadRequestException si el medicamento coincide con alergia del paciente', async () => {
      mockPrisma.medication.findFirst.mockResolvedValue(baseMed);
      mockPrisma.patient.findUniqueOrThrow.mockResolvedValue({
        id: 'pat-001',
        allergies: 'Eritropoyetina alfa — reacción anafiláctica',
      });
      await expect(
        service.administerInSession('c1', 'ses-001', 'pat-001', {
          medicationId: 'med-001', dose: 4000, doseUnit: 'UI', route: 'SC',
        }, 'user-001'),
      ).rejects.toThrow(expect.objectContaining({ message: expect.stringContaining('ALERTA DE ALERGIA') }));
    });

    it('no alerta si no hay alergia registrada', async () => {
      mockPrisma.medication.findFirst.mockResolvedValue(baseMed);
      mockPrisma.patient.findUniqueOrThrow.mockResolvedValue({ id: 'pat-001', allergies: null });
      mockPrisma.medicationBatch.findFirst.mockResolvedValue(baseBatch);
      mockPrisma.medicationBatch.update.mockResolvedValue(baseBatch);
      mockPrisma.medicationAdministration.create.mockResolvedValue({ id: 'admin-001', chargeAmount: 485 });
      mockPrisma.medicationBatch.aggregate.mockResolvedValue({ _sum: { currentQuantity: 20 } });

      const result = await service.administerInSession('c1', 'ses-001', 'pat-001', {
        medicationId: 'med-001', dose: 1, doseUnit: 'UI', route: 'SC',
      }, 'user-001');
      expect(result.chargeAmount).toBe(485);
    });
  });

  describe('administerInSession — medicamento controlado', () => {
    it('lanza BadRequestException si controlado sin doble verificación', async () => {
      mockPrisma.medication.findFirst.mockResolvedValue({ ...baseMed, controlled: true });
      mockPrisma.patient.findUniqueOrThrow.mockResolvedValue({ id: 'pat-001', allergies: null });
      await expect(
        service.administerInSession('c1', 'ses-001', 'pat-001', {
          medicationId: 'med-001', dose: 3000, doseUnit: 'UI', route: 'IV',
        }, 'user-001'),
      ).rejects.toThrow(expect.objectContaining({ message: expect.stringContaining('doble verificación') }));
    });
  });

  describe('voidAdministration', () => {
    it('devuelve la cantidad al inventario al anular', async () => {
      mockPrisma.medicationAdministration.findFirst.mockResolvedValue({
        id: 'admin-001', voided: false, batchId: 'bat-001', dose: 4000,
      });
      mockPrisma.medicationBatch.update.mockResolvedValue({});
      mockPrisma.medicationAdministration.update.mockResolvedValue({ voided: true });
      await service.voidAdministration('c1', 'admin-001', 'Error de captura', 'user-001');
      expect(mockPrisma.medicationBatch.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { currentQuantity: { increment: 4000 } } }),
      );
    });

    it('lanza BadRequestException si ya fue anulada', async () => {
      mockPrisma.medicationAdministration.findFirst.mockResolvedValue({ id: 'admin-001', voided: true });
      await expect(service.voidAdministration('c1', 'admin-001', 'ya anulada', 'u1')).rejects.toThrow(BadRequestException);
    });
  });
});
