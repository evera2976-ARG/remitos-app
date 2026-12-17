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
  expandirRemito,
  normalizarNumeroRemito,
  normalizarTelefono,
  parsearBusquedaRemito,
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
  remitoProveedor: 'Remito proveedor (R1213)',
  fechaRemitoProveedor: 'Fecha remito proveedor (R1213)',
  telefono: 'Teléfono',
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
  fechaRemitoProveedor?: string | null;
  fechaPresentacion?: string | null;
  remitoProveedor?: string | null;
};

@Injectable()
export class RemitosService {
  private readonly regex: RegExp;
  private readonly regexProveedor: RegExp;
  private readonly usarIntercompanySiFalta: boolean;
  private readonly exigirProveedorParaPresentar: boolean;

  constructor(
    private readonly repo: RemitosRepository,
    private readonly feriados: FeriadosService,
    private readonly auditoria: AuditoriaService,
    private readonly catalogos: CatalogosService,
    config: ConfigService,
  ) {
    this.regex = crearRegexRemito(
      config.get<string>('REMITO_REGEX') ?? '^R12091\\d{7}$',
    );
    this.regexProveedor = crearRegexRemito(
      config.get<string>('REMITO_PROVEEDOR_REGEX') ?? '^R1213\\d{8}$',
    );
    this.usarIntercompanySiFalta =
      config.get<string>('USAR_FECHA_INTERCOMPANY_SI_FALTA_PROVEEDOR') !== 'false';
    this.exigirProveedorParaPresentar =
      config.get<string>('EXIGIR_REMITO_PROVEEDOR_PARA_PRESENTAR') === 'true';
  }

  async buscar(numeroCrudo: string): Promise<RemitoVistaModel> {
    let numero = normalizarNumeroRemito(numeroCrudo);
    if (/^(1209|1213)\d{8}$/.test(numero)) numero = `R${numero}`;
    const remito = await this.repo.buscarPorNumero(numero);
    if (!remito) {
      throw new NotFoundException(
        `El remito '${numero}' no existe (se busca por R1209 y R1213).`,
      );
    }
    return this.vista(remito);
  }

  /**
   * Búsqueda flexible por R1209, R1213, últimos dígitos ('25') o prefijo + cortos ('R1213-25').
   */
  async sugerir(textoCrudo: string): Promise<RemitoVistaModel[]> {
    const busqueda = parsearBusquedaRemito(textoCrudo ?? '');
    if (!busqueda) return [];

    const { feriados, hoy } = await this.feriados.contextoTiempo();
    if (busqueda.tipo === 'exacta') {
      const encontrado = await this.repo.buscarPorNumero(busqueda.query);
      return encontrado
        ? [aVista(encontrado, feriados, hoy, this.usarIntercompanySiFalta)]
        : [];
    }

    const filas = await this.repo.buscarPorSufijo(busqueda.sufijo, busqueda.prefijo, 20);
    return filas.map((r) => aVista(r, feriados, hoy, this.usarIntercompanySiFalta));
  }

  async crear(dto: CrearRemitoDto, usuarioId?: number): Promise<RemitoVistaModel> {
    const numero = expandirRemito(dto.numero, 'intercompany');
    if (!this.regex.test(numero)) {
      throw new BadRequestException(
        `El remito intercompany '${numero}' no tiene un formato válido. Debe ser R1209 seguido de 8 dígitos empezando con 1 (ej. R120910000001).`,
      );
    }
    if (await this.repo.existe(numero)) {
      throw new ConflictException(`El remito ${numero} ya existe`);
    }

    const { numero: _omitido, items, ...resto } = dto;
    const normalizado = this.normalizarCamposTexto(resto);
    this.validarFechas(normalizado);

    if (normalizado.remitoProveedor) {
      if (await this.repo.existeProveedor(normalizado.remitoProveedor)) {
        throw new ConflictException(
          `El remito del proveedor '${normalizado.remitoProveedor}' ya está cargado en otro pedido.`,
        );
      }
    }

    const farmacia = await this.nombreFarmacia(normalizado.farmaciaId);
    this.validarNegocio(
      normalizado,
      normalizado.estadoManual,
      farmacia,
      Boolean(normalizado.fechaPresentacion),
    );

    // El remito y su registro de auditoría se guardan juntos: o ambos o ninguno.
    const creado = await this.conRefs(() =>
      this.repo.enTransaccion(async (tx) => {
        const nuevo = await this.repo.crear(
          { ...(fechasADate(normalizado) as Prisma.RemitoUncheckedCreateInput), numero },
          items ?? [],
          tx,
        );
        await this.auditoria.registrar(
          'CREAR',
          nuevo.id,
          {
            estado: estadoEfectivo({ ...normalizado, farmacia }, normalizado.estadoManual),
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
    const { items, ...dtoCrudo } = dtoCompleto;
    const numeroBuscado = normalizarNumeroRemito(numeroCrudo);
    const actual = await this.repo.buscarPorNumero(numeroBuscado);
    if (!actual) throw new NotFoundException(`No existe el remito ${numeroBuscado}`);

    const dto = this.normalizarCamposTexto(dtoCrudo);
    this.validarFechas(dto);

    if (dto.remitoProveedor) {
      if (await this.repo.existeProveedor(dto.remitoProveedor, actual.id)) {
        throw new ConflictException(
          `El remito del proveedor '${dto.remitoProveedor}' ya está cargado en otro pedido.`,
        );
      }
    }

    await this.validarResultadoFinal(actual, dto);

    const cambios = this.cambiosDe(actual, dto, items);
    if (cambios.length === 0) return this.vista(actual);

    // El cambio y su registro de auditoría se guardan juntos: o ambos o ninguno.
    const actualizado = await this.conRefs(() =>
      this.repo.enTransaccion(async (tx) => {
        const resultado = await this.repo.actualizar(
          actual.numero,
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

  /** Remito + campos calculados (estado, demora, duración, base de medición). */
  private async vista(remito: RemitoCompleto): Promise<RemitoVistaModel> {
    const { feriados, hoy } = await this.feriados.contextoTiempo();
    return aVista(remito, feriados, hoy, this.usarIntercompanySiFalta);
  }

  /** Normaliza y valida remitoProveedor (R1213) y teléfono; convierte "" a null. */
  private normalizarCamposTexto<T extends { remitoProveedor?: string | null; telefono?: string | null }>(
    dto: T,
  ): T {
    const salida = { ...dto };

    if (salida.remitoProveedor !== undefined) {
      const crudo = salida.remitoProveedor === null ? '' : String(salida.remitoProveedor).trim();
      if (crudo === '') {
        salida.remitoProveedor = null;
      } else {
        const expandido = expandirRemito(crudo, 'proveedor');
        if (!this.regexProveedor.test(expandido)) {
          throw new BadRequestException(
            `El remito del proveedor '${expandido}' no tiene un formato válido. Debe ser R1213 seguido de 8 dígitos (ej. R121300000001).`,
          );
        }
        salida.remitoProveedor = expandido;
      }
    }

    if (salida.telefono !== undefined) {
      const crudo = salida.telefono === null ? '' : String(salida.telefono).trim();
      if (crudo === '') {
        salida.telefono = null;
      } else {
        const limpio = normalizarTelefono(crudo);
        if (!limpio) {
          throw new BadRequestException(
            `El teléfono "${crudo}" no es válido. Usá solo números (puede llevar +, espacios, guiones o paréntesis), entre 8 y 15 dígitos.`,
          );
        }
        salida.telefono = limpio;
      }
    }

    return salida;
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

    // Solo controla el R1213 cuando en esta edición se está cargando fechaPresentacion
    // (permite seguir corrigiendo pedidos viejos ya presentados sin R1213).
    const cargandoPresentacion =
      dto.fechaPresentacion !== undefined && dto.fechaPresentacion !== null;

    this.validarNegocio(
      {
        ...(actual as object),
        ...dto,
        // `null` significa "vaciar el campo": no debe caer al valor anterior.
        remitoProveedor:
          dto.remitoProveedor !== undefined ? dto.remitoProveedor : actual.remitoProveedor,
        fechaRemito: dto.fechaRemito !== undefined ? dto.fechaRemito : this.aIso(actual.fechaRemito),
        fechaRemitoProveedor:
          dto.fechaRemitoProveedor !== undefined
            ? dto.fechaRemitoProveedor
            : this.aIso(actual.fechaRemitoProveedor),
        fechaPresentacion:
          dto.fechaPresentacion !== undefined
            ? dto.fechaPresentacion
            : this.aIso(actual.fechaPresentacion),
      },
      dto.estadoManual !== undefined ? dto.estadoManual : actual.estadoManual,
      farmacia,
      cargandoPresentacion,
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
    controlarProveedorAlPresentar: boolean,
  ) {
    const estado = estadoEfectivo({ ...datos, farmacia }, estadoManual);
    const errores = validarCoherencia(
      {
        estado,
        remitoProveedor: datos.remitoProveedor ?? null,
        fechaRemito: datos.fechaRemito ?? null,
        fechaRemitoProveedor: datos.fechaRemitoProveedor ?? null,
        fechaPresentacion: datos.fechaPresentacion ?? null,
      },
      {
        exigirRemitoProveedorParaPresentar: this.exigirProveedorParaPresentar,
        controlarProveedorAlPresentar,
      },
    );
    if (errores.length) throw new BadRequestException(errores);
  }
}
