import {
  calcularCambios,
  calcularDemoraDias,
  calcularDuracionHabiles,
  calcularKpis,
  calcularTopFarmaciasDuracion,
  calcularTopFarmaciasInconvenientes,
  cumpleFiltroRemito,
  derivarEstado,
  derivarEstadoGeneral,
  diasHabilesEntre,
  esFechaIsoValida,
  estadoEfectivo,
  expandirRemito,
  normalizarNumeroRemito,
  normalizarTelefono,
  parsearBusquedaRemito,
  REGEX_REMITO_INTERCOMPANY_DEFAULT,
  REGEX_REMITO_PROVEEDOR_DEFAULT,
  resolverBaseMedicion,
  resolverEstadosFiltro,
  tipoConformidad,
  validarCoherencia,
} from '../src/domain';

describe('formato de remito (intercompany R1209 y proveedor R1213)', () => {
  it('normaliza espacios, guiones y minúsculas', () => {
    expect(normalizarNumeroRemito(' r1209-10000365 ')).toBe('R120910000365');
    expect(normalizarNumeroRemito(' r1213 00000001 ')).toBe('R121300000001');
  });
  it('acepta R1209 + 1 + 7 dígitos', () => {
    expect(REGEX_REMITO_INTERCOMPANY_DEFAULT.test('R120910000365')).toBe(true);
    expect(REGEX_REMITO_INTERCOMPANY_DEFAULT.test('R120900000365')).toBe(false);
  });
  it('acepta R1213 + 8 dígitos', () => {
    expect(REGEX_REMITO_PROVEEDOR_DEFAULT.test('R121300000025')).toBe(true);
    expect(REGEX_REMITO_PROVEEDOR_DEFAULT.test('R120910000025')).toBe(false);
  });
  it.each(['EMILIANO', 'R1209123', 'R1209100000365', 'X120910000365'])(
    'rechaza %s como R1209',
    (v) => expect(REGEX_REMITO_INTERCOMPANY_DEFAULT.test(v)).toBe(false),
  );
  it('expande últimos dígitos para intercompany y proveedor', () => {
    expect(expandirRemito('25', 'intercompany')).toBe('R120910000025');
    expect(expandirRemito('R1209-25', 'intercompany')).toBe('R120910000025');
    expect(expandirRemito('10000025', 'intercompany')).toBe('R120910000025');
    expect(expandirRemito('25', 'proveedor')).toBe('R121300000025');
    expect(expandirRemito('R1213-25', 'proveedor')).toBe('R121300000025');
  });
  it('parsea búsquedas por sufijo, prefijo solo, prefijo corto y exacta', () => {
    expect(parsearBusquedaRemito('25')).toEqual({ tipo: 'sufijo', sufijo: '25', prefijo: '' });
    expect(parsearBusquedaRemito('R1213')).toEqual({
      tipo: 'sufijo',
      sufijo: '',
      prefijo: 'R1213',
    });
    expect(parsearBusquedaRemito('r1213-25')).toEqual({
      tipo: 'sufijo',
      sufijo: '25',
      prefijo: 'R1213',
    });
    expect(parsearBusquedaRemito('R1209 0025')).toEqual({
      tipo: 'sufijo',
      sufijo: '0025',
      prefijo: 'R1209',
    });
    expect(parsearBusquedaRemito('121300000025')).toEqual({
      tipo: 'exacta',
      query: 'R121300000025',
    });
    expect(parsearBusquedaRemito('R1213-00000025')).toEqual({
      tipo: 'exacta',
      query: 'R121300000025',
    });
  });
  it('cumpleFiltroRemito filtra por sufijo, prefijo+cortos o parcial', () => {
    expect(cumpleFiltroRemito('R120910000025', '25')).toBe(true);
    expect(cumpleFiltroRemito('R120910000025', '26')).toBe(false);
    expect(cumpleFiltroRemito('R121300000025', 'R1213-25')).toBe(true);
    expect(cumpleFiltroRemito('R120910000025', 'R1213-25')).toBe(false);
    expect(cumpleFiltroRemito('R120910000025', 'R1209-10000025')).toBe(true);
  });
});

describe('teléfono', () => {
  it('limpia y valida teléfonos válidos', () => {
    expect(normalizarTelefono(' +54 9  3584 123456 ')).toBe('+54 9 3584 123456');
    expect(normalizarTelefono('(0358) 412-3456')).toBe('(0358) 412-3456');
  });
  it('rechaza letras o teléfonos muy cortos', () => {
    expect(normalizarTelefono('abc')).toBeNull();
    expect(normalizarTelefono('123')).toBeNull();
  });
});

describe('diasHabilesEntre', () => {
  it('mismo día = 0', () => {
    expect(diasHabilesEntre('2026-03-10', '2026-03-10')).toBe(0);
  });
  it('viernes a lunes = 1 (excluye inicio, incluye fin, salta fin de semana)', () => {
    expect(diasHabilesEntre('2026-03-06', '2026-03-09')).toBe(1);
  });
  it('lunes a viernes de la misma semana = 4', () => {
    expect(diasHabilesEntre('2026-03-02', '2026-03-06')).toBe(4);
  });
  it('descuenta feriados', () => {
    const feriados = new Set(['2026-03-24']); // martes
    expect(diasHabilesEntre('2026-03-23', '2026-03-25', feriados)).toBe(1);
  });
  it('devuelve null si las fechas están invertidas', () => {
    expect(diasHabilesEntre('2026-03-10', '2026-03-09')).toBeNull();
  });
});

describe('base de medición, demora en días hábiles y duración', () => {
  it('prioriza R1213 y usa R1209 como respaldo cuando está habilitado', () => {
    expect(
      resolverBaseMedicion({ fechaRemito: '2026-11-23', fechaRemitoProveedor: '2026-11-25' }),
    ).toBe('R1213');
    expect(resolverBaseMedicion({ fechaRemito: '2026-11-23', fechaRemitoProveedor: null })).toBe(
      'R1209',
    );
    expect(
      resolverBaseMedicion({ fechaRemito: '2026-11-23', fechaRemitoProveedor: null }, false),
    ).toBe('');
  });

  it('demora en días hábiles corre solo si NO está presentado y descuenta fines de semana/feriados', () => {
    const feriados = new Set(['2026-11-25']);
    // 23/11 (lun) -> 30/11 (lun) = 5 días hábiles; con feriado 25/11 = 4 días hábiles
    expect(
      calcularDemoraDias({ estado: 'EN FARMACIA', fechaRemito: '2026-11-23' }, '2026-11-30'),
    ).toBe(5);
    expect(
      calcularDemoraDias(
        { estado: 'EN FARMACIA', fechaRemito: '2026-11-23' },
        '2026-11-30',
        feriados,
      ),
    ).toBe(4);
    // con fecha del proveedor, mide desde el R1213 (25/11 -> 30/11 = 3 días hábiles)
    expect(
      calcularDemoraDias(
        {
          estado: 'EN FARMACIA',
          fechaRemito: '2026-11-23',
          fechaRemitoProveedor: '2026-11-25',
        },
        '2026-11-30',
      ),
    ).toBe(3);
    // fecha futura = 0
    expect(
      calcularDemoraDias({ estado: 'EN FARMACIA', fechaRemito: '2026-11-23' }, '2026-11-20'),
    ).toBe(0);
    // presentado = null
    expect(
      calcularDemoraDias({ estado: 'PRESENTADO', fechaRemito: '2026-11-23' }, '2026-11-30'),
    ).toBeNull();
  });

  it('duración mide desde R1213 (o respaldo R1209) a presentación', () => {
    const f = new Set<string>();
    expect(
      calcularDuracionHabiles(
        {
          estado: 'PRESENTADO',
          fechaRemito: '2026-11-23',
          fechaRemitoProveedor: '2026-11-25',
          fechaPresentacion: '2026-11-27',
        },
        f,
      ),
    ).toBe(2);
    expect(
      calcularDuracionHabiles(
        { estado: 'PRESENTADO', fechaRemito: '2026-11-23', fechaPresentacion: '2026-11-27' },
        f,
      ),
    ).toBe(4);
    expect(
      calcularDuracionHabiles(
        { estado: 'PRESENTADO', fechaRemito: '2026-11-23', fechaPresentacion: null },
        f,
      ),
    ).toBeNull();
    expect(
      calcularDuracionHabiles(
        {
          estado: 'CONFORMADO POR AFILIADO EN VIAJE',
          fechaRemito: '2026-11-23',
          fechaPresentacion: '2026-11-27',
        },
        f,
      ),
    ).toBeNull();
  });
});

describe('validarCoherencia', () => {
  it('PRESENTADO exige fecha de presentación', () => {
    expect(
      validarCoherencia({ estado: 'PRESENTADO', fechaRemito: '2026-03-01', fechaPresentacion: null }),
    ).toHaveLength(1);
  });
  it('presentación no puede ser anterior al remito', () => {
    expect(
      validarCoherencia({
        estado: 'PRESENTADO',
        fechaRemito: '2026-03-10',
        fechaPresentacion: '2026-03-01',
      }),
    ).toHaveLength(1);
  });
  it('fecha del R1213 exige número de remito del proveedor', () => {
    expect(
      validarCoherencia({
        estado: 'EN FARMACIA',
        fechaRemito: '2026-11-23',
        fechaRemitoProveedor: '2026-11-25',
        remitoProveedor: null,
        fechaPresentacion: null,
      }),
    ).toHaveLength(1);
  });
  it('fecha del R1213 no puede ser anterior al R1209', () => {
    const errores = validarCoherencia({
      estado: 'EN FARMACIA',
      fechaRemito: '2026-11-24',
      fechaRemitoProveedor: '2026-11-23',
      remitoProveedor: 'R121300000001',
      fechaPresentacion: null,
    });
    expect(errores).toHaveLength(1);
    expect(errores[0]).toContain('23/11/2026');
    expect(errores[0]).toContain('24/11/2026');
  });
  it('exige R1213 al presentar cuando la opción está activada', () => {
    expect(
      validarCoherencia(
        {
          estado: 'PRESENTADO',
          fechaRemito: '2026-11-23',
          fechaPresentacion: '2026-11-27',
          remitoProveedor: null,
        },
        { exigirRemitoProveedorParaPresentar: true, controlarProveedorAlPresentar: true },
      ),
    ).toHaveLength(1);
  });
  it('caso válido sin errores', () => {
    expect(
      validarCoherencia({ estado: 'EN FARMACIA', fechaRemito: null, fechaPresentacion: null }),
    ).toEqual([]);
  });
});

describe('kpis y rankings', () => {
  it('calcula promedio, máximo y rankings top 3', () => {
    const filas = [
      { farmacia: 'Farmacia A', duracionHabiles: 10, inconvenientes: true },
      { farmacia: 'FARMACIA  a', duracionHabiles: 20, inconvenientes: false },
      { farmacia: 'Farmacia B', duracionHabiles: 25, inconvenientes: true },
      { farmacia: 'Farmacia C', duracionHabiles: 5, inconvenientes: true },
      { farmacia: 'Farmacia C', duracionHabiles: 5, inconvenientes: true },
      { farmacia: 'Farmacia C', duracionHabiles: 5, inconvenientes: false },
    ];
    const kpis = calcularKpis(
      filas.map((f) => f.duracionHabiles),
      filas,
      3,
    );
    expect(kpis.cantidad).toBe(6);
    expect(kpis.promedio).toBe(11.7);
    expect(kpis.maximo).toBe(25);
    expect(kpis.topFarmacias).toEqual([
      { farmacia: 'Farmacia C', promedio: 5, maximo: 5, cantidad: 3 },
    ]);
    expect(kpis.topInconvenientes[0]).toEqual({
      farmacia: 'Farmacia C',
      inconvenientes: 2,
      total: 3,
      porcentaje: 66.7,
    });
  });

  it('topFarmaciasDuracion sin mínimo equivale a 1', () => {
    const top = calcularTopFarmaciasDuracion(
      [
        { farmacia: 'Farmacia A', duracionHabiles: 10 },
        { farmacia: 'Farmacia B', duracionHabiles: 25 },
      ],
      3,
      1,
    );
    expect(top.map((t) => t.farmacia)).toEqual(['Farmacia B', 'Farmacia A']);
  });

  it('topFarmaciasInconvenientes sin inconvenientes devuelve vacío', () => {
    expect(
      calcularTopFarmaciasInconvenientes([{ farmacia: 'H', inconvenientes: false }], 3),
    ).toEqual([]);
  });

  it('sin datos', () => {
    expect(calcularKpis([null])).toEqual({
      cantidad: 0,
      promedio: null,
      maximo: null,
      minRemitosTop: 3,
      topFarmacias: [],
      topInconvenientes: [],
    });
  });
});

describe('filtros de estado', () => {
  it('SIN_PRESENTAR excluye PRESENTADO', () => {
    expect(resolverEstadosFiltro({ situacion: 'SIN_PRESENTAR' })).not.toContain('PRESENTADO');
  });
  it('filtros contradictorios dan lista vacía', () => {
    expect(resolverEstadosFiltro({ estado: 'PRESENTADO', situacion: 'SIN_PRESENTAR' })).toEqual([]);
  });
  it('sin filtros no restringe', () => {
    expect(resolverEstadosFiltro({})).toBeUndefined();
  });
});

describe('calcularCambios', () => {
  it('solo informa lo que realmente cambia', () => {
    const cambios = calcularCambios(
      { cantidad: 1, producto: 'X' },
      { cantidad: 2, producto: 'X' },
      { cantidad: 'Cantidad' },
    );
    expect(cambios).toEqual([{ campo: 'Cantidad', anterior: '1', nuevo: '2' }]);
  });
});

describe('fechas', () => {
  it('detecta fechas inexistentes', () => {
    expect(esFechaIsoValida('2026-02-30')).toBe(false);
    expect(esFechaIsoValida('2026-02-28')).toBe(true);
  });
});

describe('estado (traducción de la columna H)', () => {
  const FARM = 'Farmacia Central';
  it('sin datos de avance = PEDIDO NUEVO', () => {
    expect(derivarEstado({ farmacia: FARM })).toBe('PEDIDO NUEVO');
  });
  it('fecha de presentación gana sobre todo = PRESENTADO', () => {
    expect(
      derivarEstado({ fechaPresentacion: '2026-03-05', inconvenientes: true, obsRed: 'anular' }),
    ).toBe('PRESENTADO');
  });
  it('obs. red con "anular" = PEDIDO ANULADO (antes que inconvenientes)', () => {
    expect(derivarEstado({ obsRed: 'Para ANULAR', inconvenientes: true })).toBe('PEDIDO ANULADO');
  });
  it('inconvenientes = DOCUMENTACION CON PROBLEMAS', () => {
    expect(derivarEstado({ recepcionFarmacia: 'x', inconvenientes: true })).toBe(
      'DOCUMENTACION CON PROBLEMAS',
    );
  });
  it('conformidad del paciente = PARA PRESENTAR', () => {
    expect(derivarEstado({ fechaConfPaciente: '2026-03-03', farmacia: FARM })).toBe('PARA PRESENTAR');
  });
  it('farmacia: con retiro = ENTREGADO AL PACIENTE, sin retiro = EN FARMACIA', () => {
    expect(derivarEstado({ farmacia: FARM, recepcionFarmacia: 'x', retiroAfiliado: 'x' })).toBe(
      'ENTREGADO AL PACIENTE',
    );
    expect(derivarEstado({ farmacia: FARM, recepcionFarmacia: 'x' })).toBe('EN FARMACIA');
  });
  it('conformidad x afiliado + fecha de recupero = CONFORMADO POR AFILIADO EN VIAJE', () => {
    expect(
      derivarEstado({ farmacia: FARM, recepcionFarmacia: 'x', fechaRecupero: '2026-03-02' }),
    ).toBe('CONFORMADO POR AFILIADO EN VIAJE');
  });
  it('hospital con recepción y sin conf. = CONFORMADO POR PUNTO DE DISPENSA EN VIAJE', () => {
    expect(derivarEstado({ farmacia: 'Hospital X', recepcionFarmacia: 'x' })).toBe(
      'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE',
    );
    expect(
      derivarEstado({ farmacia: 'Hospital X', recepcionFarmacia: 'x', fechaConfFarmacia: '2026-03-02' }),
    ).toBe('PARA PRESENTAR');
  });
  it('el estado manual pisa al calculado', () => {
    expect(estadoEfectivo({ farmacia: FARM }, 'MAL PRESENTADO')).toBe('MAL PRESENTADO');
    expect(estadoEfectivo({ farmacia: FARM }, null)).toBe('PEDIDO NUEVO');
  });
});

describe('estado general (columna C) y conformidad (columna D)', () => {
  it('mapea estados a estado general', () => {
    expect(derivarEstadoGeneral('PRESENTADO')).toBe('PROCESO FINALIZADO');
    expect(derivarEstadoGeneral('EN FARMACIA')).toBe('EN PROCESO');
    expect(derivarEstadoGeneral('DOCUMENTACION CON PROBLEMAS')).toBe('DOC. CON PROBLEMAS');
    expect(derivarEstadoGeneral('PEDIDO NUEVO')).toBe('PEDIDO NUEVO');
    expect(derivarEstadoGeneral(null)).toBeNull();
  });
  it('tipo de conformidad según el punto de dispensa', () => {
    expect(tipoConformidad('Farmacia Norte')).toBe('SE PRESENTA CON CONF. X AFILIADO');
    expect(tipoConformidad('Clínica del Sol')).toBe('SE PRESENTA CON CONF. X CLINICA');
    expect(tipoConformidad('Hospital Ejemplo')).toBe('SE PRESENTA CON CONF. X HOSPITAL');
    expect(tipoConformidad('Droguería Sur')).toBe('SE PRESENTA CON CONF. X DROGUERIA');
    expect(tipoConformidad('Otro')).toBeNull();
  });
});
