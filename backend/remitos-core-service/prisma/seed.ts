/**
 * Datos de ejemplo 100% FICTICIOS (aptos para portfolio público).
 * Ejecutar: npm run prisma:seed
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ESTADOS_MANUALES = [
  'MAL PRESENTADO',
  'DOC EN SB CON PROBLEMAS DE RECETA - EN RESOLUCION',
  'DOC EN SB CON PROBLEMAS DE RECETA - ESTANCADO',
  'ANULADO / DEVOLUCIÓN',
  'DOCUMENTACIÓN EN VIAJE',
  'CONFORMADO POR PACIENTE EN VIAJE',
  'DOCUMENTACIÓN DEMORADA',
  'DOCUMENTACIÓN EXTRAVIADA',
];

// provincia -> localidades
const GEOGRAFIA: Record<string, string[]> = {
  'Buenos Aires': ['Localidad Uno', 'Localidad Dos'],
  Córdoba: ['Localidad Tres'],
  'Santa Fe': ['Localidad Cuatro'],
  Mendoza: ['Localidad Cinco'],
};

// nombre, localidad
const FARMACIAS: Array<[string, string]> = [
  ['Farmacia Central', 'Localidad Uno'],
  ['Farmacia del Plata', 'Localidad Dos'],
  ['Farmacia San Martín', 'Localidad Tres'],
  ['Farmacia Norte', 'Localidad Cuatro'],
  ['Hospital Ejemplo', 'Localidad Cinco'],
];

const OBRAS_SOCIALES = ['OS Ejemplo A', 'OS Ejemplo B', 'OS Ejemplo C'];

const MEDICAMENTOS: Array<[string, string]> = [
  ['SKU-0001', 'Medicamento X 10mg'],
  ['SKU-0002', 'Medicamento Y 50mg'],
  ['SKU-0003', 'Insumo Z'],
  ['SKU-0004', 'Medicamento W 5mg'],
];

// [fecha, descripción, ¿cuenta como no hábil?]
// Calendario oficial 2026 de Argentina. Los "días no laborables con fines turísticos"
// vienen en false (cuentan como hábiles); pasarlos a true si no se trabaja esos días.
const FERIADOS: Array<[string, string, boolean]> = [
  ['2026-01-01', 'Año Nuevo', true],
  ['2026-02-16', 'Carnaval', true],
  ['2026-02-17', 'Carnaval', true],
  ['2026-03-23', 'Día no laborable con fines turísticos', false],
  ['2026-03-24', 'Día Nacional de la Memoria por la Verdad y la Justicia', true],
  ['2026-04-02', 'Día del Veterano y de los Caídos en Malvinas / Jueves Santo', true],
  ['2026-04-03', 'Viernes Santo', true],
  ['2026-05-01', 'Día del Trabajador', true],
  ['2026-05-25', 'Día de la Revolución de Mayo', true],
  ['2026-06-15', 'Paso a la Inmortalidad del Gral. Güemes (trasladado)', true],
  ['2026-07-09', 'Día de la Independencia', true],
  ['2026-07-10', 'Día no laborable con fines turísticos', false],
  ['2026-08-17', 'Paso a la Inmortalidad del Gral. San Martín', true],
  ['2026-10-12', 'Día del Respeto a la Diversidad Cultural', true],
  ['2026-11-23', 'Día de la Soberanía Nacional', true],
  ['2026-12-07', 'Día no laborable con fines turísticos', false],
  ['2026-12-08', 'Día de la Inmaculada Concepción de María', true],
  ['2026-12-25', 'Navidad', true],
];

function iso(base: Date, dias: number): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + dias);
  return d;
}

// Usuarios de DEMOSTRACIÓN (ficticios). Las claves salen de DEMO_ADMIN_PASSWORD y
// DEMO_LECTURA_PASSWORD; sin esas variables se usa 'Demo1234!' (solo para desarrollo).
const USUARIOS = [
  { email: 'admin@demo.com', nombre: 'Administrador Demo', rol: 'ADMIN' as const, clave: process.env.DEMO_ADMIN_PASSWORD ?? 'Demo1234!' },
  { email: 'lectura@demo.com', nombre: 'Usuario Lectura Demo', rol: 'LECTURA' as const, clave: process.env.DEMO_LECTURA_PASSWORD ?? 'Demo1234!' },
];

async function main() {
  for (const u of USUARIOS) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        nombre: u.nombre,
        rol: u.rol,
        passwordHash: bcrypt.hashSync(u.clave, 10),
      },
    });
  }

  for (const nombre of ESTADOS_MANUALES) {
    await prisma.estadoManual.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }

  const localidadId = new Map<string, number>();
  for (const [provincia, localidades] of Object.entries(GEOGRAFIA)) {
    const p = await prisma.provincia.upsert({
      where: { nombre: provincia },
      update: {},
      create: { nombre: provincia },
    });
    for (const nombre of localidades) {
      const l = await prisma.localidad.upsert({
        where: { nombre_provinciaId: { nombre, provinciaId: p.id } },
        update: {},
        create: { nombre, provinciaId: p.id },
      });
      localidadId.set(nombre, l.id);
    }
  }

  const farmaciaId = new Map<string, number>();
  for (const [nombre, loc] of FARMACIAS) {
    const f = await prisma.farmacia.upsert({
      where: { nombre },
      update: { localidadId: localidadId.get(loc) },
      create: { nombre, localidadId: localidadId.get(loc) },
    });
    farmaciaId.set(nombre, f.id);
  }

  const obraId: number[] = [];
  for (const nombre of OBRAS_SOCIALES) {
    const o = await prisma.obraSocial.upsert({ where: { nombre }, update: {}, create: { nombre } });
    obraId.push(o.id);
  }

  const medId: number[] = [];
  for (const [sku, nombre] of MEDICAMENTOS) {
    const m = await prisma.medicamento.upsert({
      where: { sku },
      update: { nombre },
      create: { sku, nombre },
    });
    medId.push(m.id);
  }

  for (const [fecha, descripcion, esNoHabil] of FERIADOS) {
    const f = new Date(`${fecha}T00:00:00.000Z`);
    await prisma.feriado.upsert({
      where: { fecha: f },
      update: { descripcion, esNoHabil },
      create: { fecha: f, descripcion, esNoHabil },
    });
  }

  // 12 afiliados ficticios repartidos entre las obras sociales.
  // Solo se crean si la tabla está vacía (el seed es repetible).
  if ((await prisma.afiliado.count()) === 0) {
    await prisma.afiliado.createMany({
      data: Array.from({ length: 12 }, (_, i) => ({
        nombre: `Afiliado ${1001 + i}`,
        obraSocialId: obraId[i % obraId.length],
      })),
    });
  }
  const afiliados = await prisma.afiliado.findMany({ orderBy: { id: 'asc' } });

  const hoy = new Date();
  hoy.setUTCHours(0, 0, 0, 0);
  const nombresFarmacias = FARMACIAS.map(([n]) => n);

  // El estado NO se guarda: se calcula con los datos. Cada escenario
  // completa los campos que producen cada estado (ver src/domain/estados.ts).
  for (let i = 1; i <= 40; i++) {
    const numero = `R12091${String(i).padStart(7, '0')}`;
    if (await prisma.remito.findUnique({ where: { numero } })) continue;

    const escenario = i % 8;
    const fechaRemito = iso(hoy, -(5 + ((i * 7) % 60)));
    const datos: Record<string, unknown> = {};
    // Los pedidos impares tienen remito del proveedor (R1213); los pares simulan pedidos anteriores sin R1213
    if (i % 2 === 1) {
      datos.remitoProveedor = `R1213${String(i).padStart(8, '0')}`;
      datos.fechaRemitoProveedor = iso(fechaRemito, 1);
    }
    let nombreFarmacia = nombresFarmacias[i % 4]; // solo farmacias
    switch (escenario) {
      case 0: // PEDIDO NUEVO
        break;
      case 1: // EN FARMACIA
        datos.recepcionFarmacia = iso(fechaRemito, 1);
        break;
      case 2: // ENTREGADO AL PACIENTE
        datos.recepcionFarmacia = iso(fechaRemito, 1);
        datos.retiroAfiliado = iso(fechaRemito, 2);
        break;
      case 3: // PARA PRESENTAR
        datos.recepcionFarmacia = iso(fechaRemito, 1);
        datos.fechaConfPaciente = iso(fechaRemito, 3);
        break;
      case 4:
      case 5: // PRESENTADO
        datos.recepcionFarmacia = iso(fechaRemito, 1);
        datos.fechaConfPaciente = iso(fechaRemito, 3);
        datos.fechaPresentacion = iso(fechaRemito, 4 + (i % 9));
        break;
      case 6: // DOCUMENTACION CON PROBLEMAS
        datos.recepcionFarmacia = iso(fechaRemito, 1);
        datos.inconvenientes = true;
        datos.detalleInconvenientes = 'Falta firma en la documentación';
        break;
      case 7: // CONFORMADO POR PUNTO DE DISPENSA EN VIAJE
        nombreFarmacia = 'Hospital Ejemplo';
        datos.recepcionFarmacia = iso(fechaRemito, 1);
        break;
    }

    // 1 a 3 medicamentos por remito, cada uno con su serie de trazabilidad.
    const cantidadItems = 1 + (i % 3);
    const items = Array.from({ length: cantidadItems }, (_, k) => ({
      medicamentoId: medId[(i + k) % medId.length],
      cantidad: 1 + ((i + k) % 4),
      serieTrazabilidad: `SER-${String(i).padStart(4, '0')}-${k + 1}`,
    }));

    await prisma.remito.create({
      data: {
        numero,
        fechaRemito,
        oc: `OC-${2000 + i}`,
        telefono: `+54 9 3584 ${String(100000 + i)}`,
        farmaciaId: farmaciaId.get(nombreFarmacia)!,
        afiliadoId: afiliados[i % afiliados.length].id,
        items: { create: items },
        ...datos,
      },
    });
  }
  console.log('Seed completo: usuarios demo, catálogos, 12 afiliados y 40 remitos ficticios con sus ítems.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
