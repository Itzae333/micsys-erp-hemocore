import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { TemplatesService } from '../templates.service';
import { DEFAULT_TEMPLATE_SCHEMA, validateTemplateNOM } from '../nom.constants';

const mockPrisma = {
  clinicalTemplate: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    count: vi.fn(),
  },
};

describe('NOM validation', () => {
  it('la plantilla default pasa todos los campos NOM-003', () => {
    const missing = validateTemplateNOM(DEFAULT_TEMPLATE_SCHEMA);
    expect(missing).toHaveLength(0);
  });

  it('detecta campos faltantes en una plantilla incompleta', () => {
    const incomplete = { sections: [{ id: 'x', title: 'X', nomKeys: [], fields: [{ key: 'preSesion.pesoPreKg', label: 'Peso', type: 'decimal', required: true }] }] };
    const missing = validateTemplateNOM(incomplete as any);
    expect(missing.length).toBeGreaterThan(0);
    expect(missing).not.toContain('preSesion.pesoPreKg');
    expect(missing).toContain('firmas.medico');
  });
});

describe('TemplatesService', () => {
  let service: TemplatesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TemplatesService(mockPrisma as any);
  });

  describe('create', () => {
    it('rechaza plantilla que no cumple NOM', async () => {
      await expect(
        service.create('c1', 'u1', { name: 'Mala', schema: { sections: [] } }),
      ).rejects.toThrow(BadRequestException);
    });

    it('crea plantilla válida que cumple NOM', async () => {
      mockPrisma.clinicalTemplate.create.mockResolvedValue({ id: 'tpl-001' });
      const result = await service.create('c1', 'u1', {
        name: 'Mi plantilla',
        schema: DEFAULT_TEMPLATE_SCHEMA,
      });
      expect(result.id).toBe('tpl-001');
    });
  });

  describe('validate', () => {
    it('devuelve valid:true con la plantilla default', async () => {
      const result = await service.validate(DEFAULT_TEMPLATE_SCHEMA);
      expect(result.valid).toBe(true);
      expect(result.missingFields).toHaveLength(0);
      expect(result.nomCoverage.percentage).toBe(100);
    });

    it('devuelve valid:false con plantilla vacía', async () => {
      const result = await service.validate({ sections: [] } as any);
      expect(result.valid).toBe(false);
      expect(result.missingFields.length).toBeGreaterThan(0);
    });
  });
});
