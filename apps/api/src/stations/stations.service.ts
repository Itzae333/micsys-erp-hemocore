import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface CreateStationDto {
  code: string;
  name: string;
  machineModel?: string;
  serialNumber?: string;
  notes?: string;
}

@Injectable()
export class StationsService {
  constructor(private prisma: PrismaService) {}

  findAll(clinicId: string) {
    return this.prisma.dialysisStation.findMany({
      where: { clinicId },
      orderBy: { code: 'asc' },
    });
  }

  async findOne(clinicId: string, id: string) {
    const s = await this.prisma.dialysisStation.findFirst({ where: { id, clinicId } });
    if (!s) throw new NotFoundException('Sillón no encontrado.');
    return s;
  }

  async create(clinicId: string, dto: CreateStationDto) {
    const exists = await this.prisma.dialysisStation.findUnique({
      where: { clinicId_code: { clinicId, code: dto.code } },
    });
    if (exists) throw new ConflictException(`Ya existe el sillón con código "${dto.code}".`);
    return this.prisma.dialysisStation.create({ data: { clinicId, ...dto } });
  }

  async update(clinicId: string, id: string, dto: Partial<CreateStationDto> & { active?: boolean }) {
    await this.findOne(clinicId, id);
    return this.prisma.dialysisStation.update({ where: { id }, data: dto });
  }

  async seedDefaults(clinicId: string) {
    const exists = await this.prisma.dialysisStation.count({ where: { clinicId } });
    if (exists > 0) return;
    const stations = Array.from({ length: 8 }, (_, i) => ({
      clinicId,
      code: `S${i + 1}`,
      name: `Sillón ${i + 1}`,
    }));
    await this.prisma.dialysisStation.createMany({ data: stations });
  }
}
