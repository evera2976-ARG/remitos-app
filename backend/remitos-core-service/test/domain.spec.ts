import {
  calcularCambios,
  calcularDemoraDias,
  calcularDuracionHabiles,
  calcularKpis,
  diasHabilesEntre,
  esFechaIsoValida,
  derivarEstado,
  derivarEstadoGeneral,
  estadoEfectivo,
  normalizarNumeroRemito,
  tipoConformidad,
  resolverEstadosFiltro,
  validarCoherencia,
} from '../src/domain';

const REGEX = /^R1209\d{8}$/;

describe('formato de remito', () => {
  it('normaliza espacios y minúsculas', () => {
    expect(normalizarNumeroRemito(' r1209 00000365 ')).toBe('R120900000365');
  });
  it('acepta R1209 + 8 dígitos', () => {
    expect(REGEX.test('R120900000365')).toBe(true);
  });
  it.each(['EMILIANO', 'R1209123', 'R12090000036599', 'X120900000365'])(
    'rechaza %s',
    (v) => expect(REGEX.test(v)).toBe(false),
  );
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

describe('demora y duración', () => {
  it('demora corre solo si NO está presentado', () => {
    expect(
      calcularDemoraDias({ estado: 'EN FARMACIA', fechaRemito: '2026-03-01' }, '2026-03-11'),
    ).toBe(10);
    expect(
      calcularDemoraDias({ estado: 'PRESENTADO', fechaRemito: '2026-03-01' }, '2026-03-11'),
    ).toBeNull();
  });
  it('duración solo para presentados con ambas fechas', () => {
    const f = new Set<string>();
    expect(
      calcularDuracionHabiles(
        { estado: 'PRESENTADO', fechaRemito: '2026-03-02', fechaPresentacion: '2026-03-06' },
        f,
      ),
    ).toBe(4);
    expect(
      calcularDuracionHabiles(
        { estado: 'PRESENTADO', fechaRemito: '2026-03-02', fechaPresentacion: null },
        f,
      ),
    ).toBeNull();
    expect(
      calcularDuracionHabiles(
        { estado: 'CONFORMADO POR AFILIADO EN VIAJE', fechaRemito: '2026-03-02', fechaPresentacion: '2026-03-06' },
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
  it('caso válido sin errores', () => {
    expect(
      validarCoherencia({ estado: 'EN FARMACIA', fechaRemito: null, fechaPresentacion: null }),
    ).toEqual([]);
  });
});

describe('kpis', () => {
  it('ignora nulos', () => {
    expect(calcularKpis([2, 4, null, 9])).toEqual({ cantidad: 3, promedio: 5, maximo: 9 });
  });
  it('sin datos', () => {
    expect(calcularKpis([null])).toEqual({ cantidad: 0, promedio: null, maximo: null });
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
