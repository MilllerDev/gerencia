import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Datos maestros: zonas, tiendas, categorías, productos y proveedores. */
@ApiTags('Catálogo')
@Controller('catalogo')
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('zonas')
  zonas() {
    return this.prisma.zona.findMany({ orderBy: { nombre: 'asc' }, include: { _count: { select: { tiendas: true } } } });
  }

  @Get('tiendas')
  tiendas() {
    return this.prisma.tienda.findMany({ orderBy: { codigo: 'asc' }, include: { zona: { select: { nombre: true } } } });
  }

  @Get('categorias')
  categorias() {
    return this.prisma.categoria.findMany({ orderBy: { nombre: 'asc' } });
  }

  @Get('productos')
  productos() {
    return this.prisma.producto.findMany({
      where: { activo: true },
      orderBy: { nombre: 'asc' },
      include: { categoria: { select: { nombre: true } } },
    });
  }

  @Get('proveedores')
  proveedores() {
    return this.prisma.proveedor.findMany({ where: { activo: true }, orderBy: { razonSocial: 'asc' } });
  }
}

@Module({ controllers: [CatalogController] })
export class CatalogModule {}
