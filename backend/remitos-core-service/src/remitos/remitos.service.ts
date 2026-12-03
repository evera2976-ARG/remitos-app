import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { AuditoriaService } from '../auditoria/auditoria.service';
import {
  CambioCampo,
  calcularCambios,
  crearRegexRemito,
  dateAIso,
  EntradaEstado,
  estadoEfectivo,
  esFechaIsoValida,
  normalizarNumeroRemito,
  validarCoherencia,
} from '../domain';
import { CatalogosService } from '../catalogos/catalogos.service';
import { FeriadosService } from '../feriados/feriados.service';
import { ActualizarRemitoDto } from './dto/actualizar-remito.dto';
import { CrearRemitoDto } from './dto/crear-remito.dto';
import { RemitoVistaModel } from './model/remito-service.model';
import { aVista, CAMPOS_FECHA, fechasADate, RemitoCompleto } from './remito.mapper';
import { ItemEntrada, RemitosRepository } from './remitos.repository';

const ETIQUETAS_CAMPOS: Record<string, string> = {
  estadoManual: 'Estado manual',
  fechaRemito: 'Fecha remito',
  fechaRecupero: 'Fecha recupero',
  fechaPv: 'Fecha PV',
  fechaConfFarmacia: 'Fecha conf. farmacia',
  fechaConfPaciente: 'Fecha conf. paciente',
  fechaPresentacion: 'Fecha presentación',
  obsRed: 'Obs. red',
  observacionesPresentar: 'Observaciones para presentar',
  afiliadoId: 'Afiliado',
  oc: 'OC',
  farmaciaId: 'Farmacia',
  recepcionFarmacia: 'Recepción farmacia',
  retiroAfiliado: 'Retiro afiliado',
  inconvenientes: 'Tiene inconvenientes',
  detalleInconvenientes: 'Detalle inconvenientes',
};

/** Datos que intervienen en las reglas de negocio (estado y coherencia de fechas). */
type DatosNegocio = EntradaEstado & {
  fechaRemito?: string | null;
  fechaPresentacion?: string | null;
};

@Injectable()
export class RemitosService {
  private readonly regex: RegExp;

  constructor(
    private readonly repo: RemitosRepository,
    private readonly feriados: FeriadosService,
    private readonly auditoria: AuditoriaService,
    private readonly catalogos: CatalogosService,
    config: ConfigService,
  ) {
    this.regex = crearRegexRemito(
      config.get<string>('REMITO_REGEX') ?? '^R1209\\d{8}$',
    );
  }

  async buscar(numeroCrudo: string): Promise<RemitoVistaModel> {
    const numero = normalizarNumeroRemito(numeroCrudo);
    const remito = await this.repo.buscarPorNumero(numero);
    if (!remito) throw new NotFoundException(`No existe el remito ${numero}`);
    return this.vista(remito);
  }

  /** Búsqueda por los últimos dígitos: "365" encuentra R120900000365. */
  async sugerir(textoCrudo: string): Promise<RemitoVistaModel[]> {
    // Solo letras y números: evita comodines en la consulta.
    const q = normalizarNumeroRemito(textoCrudo ?? '').replace(/[^A-Z0-9]/g, '');
    if (q.length < 2) return [];
    const filas = await this.repo.buscarPorTerminacion(q, 10);
    const { feriados, hoy } = await this.feriados.contextoTiempo();
    return filas.map((r) => aVista(r, feriados, hoy));
  }

  async crear(dto: CrearRemitoDto, usuarioId?: number): Promise<RemitoVistaModel> {
    const numero = normalizarNumeroRemito(dto.numero);
    if (!this.regex.test(numero)) {
      throw new BadRequestException(
        'Formato de remito inválido. Debe ser R1209 seguido de 8 dígitos.',
      );
    }
    if (await this.repo.existe(numero)) {
      throw new ConflictException(`El remito ${numero} ya existe`);
    }

    const { numero: _omitido, items, ...resto } = dto;
    this.validarFechas(resto);
    const farmacia = await this.nombreFarmacia(resto.farmaciaId);
    this.validarNegocio(resto, resto.estadoManual, farmacia);

    // El remito y su registro de auditoría se guardan juntos: o ambos o ninguno.
    const creado = await this.conRefs(() =>
      this.repo.enTransaccion(async (tx) => {
        const nuevo = await this.repo.crear(
          { ...(fechasADate(resto) as Prisma.RemitoUncheckedCreateInput), numero },
          items ?? [],
          tx,
        );
        await this.auditoria.registrar(
          'CREAR',
          nuevo.id,
          {
            estado: estadoEfectivo({ ...resto, farmacia }, resto.estadoManual),
            items: (items ?? []).length,
          },
          usuarioId,
          tx,
        );
        return nuevo;
      }),
    );

    return this.vista(creado);
  }

  async actualizar(
    numeroCrudo: string,
    dtoCompleto: ActualizarRemitoDto,
    usuarioId?: number,
  ): Promise<RemitoVistaModel> {
    const { items, ...dto } = dtoCompleto;
    const numero = normalizarNumeroRemito(numeroCrudo);
    const actual = await this.repo.buscarPorNumero(numero);
    if (!actual) throw new NotFoundException(`No existe el remito ${numero}`);

    this.validarFechas(dto);
    await this.validarResultadoFinal(actual, dto);

    const cambios = this.cambiosDe(actual, dto, items);
    if (cambios.length === 0) return this.vista(actual);

    // El cambio y su registro de auditoría se guardan juntos: o ambos o ninguno.
    const actualizado = await this.conRefs(() =>
      this.repo.enTransaccion(async (tx) => {
        const resultado = await this.repo.actualizar(
          numero,
          fechasADate(dto) as Prisma.RemitoUncheckedUpdateInput,
          items,
          tx,
        );
        await this.auditoria.registrar(
          'ACTUALIZAR',
          actual.id,
          { cambios: cambios.map((c) => ({ ...c })) },
          usuarioId,
          tx,
        );
        return resultado;
      }),
    );

    const respuesta = await this.vista(actualizado);
    respuesta.cambios = cambios;
    return respuesta;
  }

  /** Remito + campos calculados (estado, demora, duración). */
  private async vista(remito: RemitoCompleto): Promise<RemitoVistaModel> {
    const { feriados, hoy } = await this.feriados.contextoTiempo();
    return aVista(remito, feriados, hoy);
  }

  /** Se valida el resultado FINAL (lo existente + lo que cambia). */
  private async validarResultadoFinal(
    actual: RemitoCompleto,
    dto: Omit<ActualizarRemitoDto, 'items'>,
  ) {
    const farmacia =
      dto.farmaciaId !== undefined
        ? await this.nombreFarmacia(dto.farmaciaId)
        : (actual.farmacia?.nombre ?? null);
    this.validarNegocio(
      {
        ...(actual as object),
        ...dto,
        // `null` significa "vaciar el campo": no debe caer al valor anterior.
        fechaRemito: dto.fechaRemito !== undefined ? dto.fechaRemito : this.aIso(actual.fechaRemito),
        fechaPresentacion:
          dto.fechaPresentacion !== undefined
            ? dto.fechaPresentacion
            : this.aIso(actual.fechaPresentacion),
      },
      dto.estadoManual !== undefined ? dto.estadoManual : actual.estadoManual,
      farmacia,
    );
  }

  /** Campos que realmente cambian (incluye medicamentos), para auditar. */
  private cambiosDe(
    actual: RemitoCompleto,
    dto: Omit<ActualizarRemitoDto, 'items'>,
    items?: ItemEntrada[],
  ): CambioCampo[] {
    const cambios = calcularCambios(
      actual as unknown as Record<string, unknown>,
      fechasADate(dto),
      ETIQUETAS_CAMPOS,
    );
    if (items) {
      const antes = this.resumenItems(actual.items);
      const despues = this.resumenItems(items);
      if (antes !== despues) cambios.push({ campo: 'Medicamentos', anterior: antes, nuevo: despues });
    }
    return cambios;
  }

  private validarFechas(dto: object) {
    const campos = dto as Record<string, unknown>;
    for (const campo of CAMPOS_FECHA) {
      const valor = campos[campo];
      if (typeof valor === 'string' && !esFechaIsoValida(valor)) {
        throw new BadRequestException(`${campo}: fecha inexistente (${valor})`);
      }
    }
  }

  /** "medicamentoId x cantidad [serie]" por ítem, para comparar y auditar. */
  private resumenItems(
    items: Array<{ medicamentoId: number; cantidad: number; serieTrazabilidad?: string | null }>,
  ) {
    return items
      .map((i) => `${i.medicamentoId} x${i.cantidad}${i.serieTrazabilidad ? ` [${i.serieTrazabilidad}]` : ''}`)
      .sort()
      .join(', ');
  }

  /** Traduce el error de clave foránea de la base (afiliado/farmacia/medicamento inexistente). */
  private async conRefs<T>(accion: () => Promise<T>): Promise<T> {
    try {
      return await accion();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
        throw new BadRequestException(
          'Referencia inválida: farmacia, afiliado, medicamento o estado manual inexistente.',
        );
      }
      throw e;
    }
  }

  private aIso(d: Date | null) {
    return d ? dateAIso(d) : undefined;
  }

  private async nombreFarmacia(id?: number | null): Promise<string | null> {
    if (!id) return null;
    const f = await this.catalogos.buscarFarmaciaPorId(id);
    if (!f) throw new BadRequestException(`No existe la farmacia ${id}`);
    return f.nombre;
  }

  /** El estado se calcula con los datos ya fusionados; después se valida su coherencia. */
  private validarNegocio(
    datos: DatosNegocio,
    estadoManual: string | null | undefined,
    farmacia: string | null,
  ) {
    const estado = estadoEfectivo({ ...datos, farmacia }, estadoManual);
    const errores = validarCoherencia({
      estado,
      fechaRemito: datos.fechaRemito ?? null,
      fechaPresentacion: datos.fechaPresentacion ?? null,
    });
    if (errores.length) throw new BadRequestException(errores);
  }
}
