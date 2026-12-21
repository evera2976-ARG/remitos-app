import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { normalizarNumeroRemito } from '../domain';
import { LogisticaService } from '../logistica/logistica.service';
import { PrismaService } from '../prisma/prisma.service';
import { RemitosRepository } from '../remitos/remitos.repository';
import {
  ConfirmarCoordinacionDto,
  ContactarFarmaciaDto,
} from './agente-retiro.dto';
import {
  NOTIFICACION_PROVIDER,
  NotificacionProvider,
} from './notificacion.port';

/**
 * Agente autónomo de coordinación de retiro documental:
 * 1. Verifica que el remito haya sido dispensado al paciente.
 * 2. Contacta a la farmacia por WhatsApp o Email para coordinar el retiro.
 * 3. Al recibir confirmación, genera automáticamente la orden de retiro + etiqueta PDF
 *    en OCA/Andreani y se la envía a la farmacia por el mismo canal.
 */
@Injectable()
export class AgenteRetiroService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: RemitosRepository,
    private readonly logistica: LogisticaService,
    @Inject(NOTIFICACION_PROVIDER)
    private readonly notificador: NotificacionProvider,
  ) {}

  async obtenerEstado(numero: string) {
    const limpio = normalizarNumeroRemito(numero);
    const remito = await this.repo.buscarPorNumero(limpio);
    if (!remito) {
      throw new NotFoundException(`No existe el remito ${limpio}.`);
    }

    const coordinacion = await this.prisma.coordinacionRetiro.findFirst({
      where: { remitoId: remito.id },
      orderBy: { id: 'desc' },
    });

    return {
      numeroInterno: remito.numero,
      dispensadoAPaciente: this.estaDispensado(remito),
      coordinacion,
    };
  }

  async contactarFarmacia(numero: string, dto: ContactarFarmaciaDto) {
    const limpio = normalizarNumeroRemito(numero);
    const remito = await this.repo.buscarPorNumero(limpio);
    if (!remito) {
      throw new NotFoundException(`No existe el remito ${limpio}.`);
    }
    if (!this.estaDispensado(remito)) {
      throw new BadRequestException(
        `El remito ${remito.numero} todavía no registra dispensa/entrega al paciente.`,
      );
    }

    const farmacia = remito.farmacia?.nombre ?? 'Farmacia';
    const destinatario =
      dto.destinatario?.trim() ||
      remito.telefono?.trim() ||
      (dto.canal === 'EMAIL'
        ? `${farmacia.toLowerCase().replace(/\s+/g, '.')}@farmacia.demo.com`
        : '+5491100000000');

    const operador = dto.operadorLogistico ?? 'OCA';
    const mensaje = `Hola ${farmacia}, el remito ${remito.numero} ya fue dispensado al paciente${
      remito.afiliado?.nombre ? ` (${remito.afiliado.nombre})` : ''
    }. ¿Confirmás disponibilidad para coordinar el retiro de la documentación por ${operador}?`;

    const envio = await this.notificador.enviar({
      canal: dto.canal,
      destinatario,
      asunto: `Coordinación de retiro documental - Remito ${remito.numero}`,
      cuerpo: mensaje,
    });

    const coordinacion = await this.prisma.coordinacionRetiro.create({
      data: {
        remitoId: remito.id,
        canal: dto.canal,
        destinatario,
        operadorLogistico: operador,
        estado: 'CONTACTADA',
        mensajeEnviado: mensaje,
      },
    });

    return { coordinacion, envio };
  }

  async confirmarYGenerarRetiro(numero: string, dto: ConfirmarCoordinacionDto) {
    const limpio = normalizarNumeroRemito(numero);
    const remito = await this.repo.buscarPorNumero(limpio);
    if (!remito) {
      throw new NotFoundException(`No existe el remito ${limpio}.`);
    }

    const coordinacion = await this.prisma.coordinacionRetiro.findFirst({
      where: { remitoId: remito.id },
      orderBy: { id: 'desc' },
    });
    if (!coordinacion) {
      throw new BadRequestException(
        `Primero debés contactar a la farmacia para el remito ${remito.numero}.`,
      );
    }

    const operador = (dto.operadorLogistico ??
      coordinacion.operadorLogistico) as 'OCA' | 'ANDREANI';

    const retiro = await this.logistica.crearRetiro(remito.numero, {
      operador,
      bultos: 1,
      pesoKg: 1,
      observaciones: dto.respuestaFarmacia ?? 'Confirmado por farmacia vía agente',
    });

    const canal = coordinacion.canal as 'WHATSAPP' | 'EMAIL';
    const envioOrden = await this.notificador.enviar({
      canal,
      destinatario: coordinacion.destinatario,
      asunto: `Orden de retiro ${retiro.ordenRetiro} generada - Remito ${remito.numero}`,
      cuerpo: `¡Gracias por confirmar! Generamos la orden de retiro ${retiro.ordenRetiro} (${retiro.operador}, envío ${retiro.numeroEnvio}). Podés descargar la etiqueta desde ${retiro.etiquetaUrl}.`,
      adjuntoUrl: retiro.etiquetaUrl,
    });

    const actualizada = await this.prisma.coordinacionRetiro.update({
      where: { id: coordinacion.id },
      data: {
        estado: 'ORDEN_ENVIADA',
        respuestaFarmacia:
          dto.respuestaFarmacia?.trim() || 'Confirmado por la farmacia.',
        confirmadoEn: new Date(),
      },
    });

    return {
      coordinacion: actualizada,
      retiro,
      envioOrden,
    };
  }

  private estaDispensado(remito: {
    retiroAfiliado: Date | null;
    fechaConfPaciente: Date | null;
    fechaPresentacion: Date | null;
    estadoManual: string | null;
  }): boolean {
    return Boolean(
      remito.retiroAfiliado ||
        remito.fechaConfPaciente ||
        remito.fechaPresentacion ||
        remito.estadoManual === 'ENTREGADO AL PACIENTE',
    );
  }
}
