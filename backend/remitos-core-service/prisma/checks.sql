-- Restricciones que Prisma no puede expresar en schema.prisma.
-- Es repetible: se puede ejecutar varias veces (npm run db:checks, o desde DBeaver).
-- Prisma crea las columnas en camelCase, por eso van entre comillas.
ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_numero_formato;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_numero_formato CHECK (numero ~ '^R12091[0-9]{7}$') NOT VALID;

ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_proveedor_formato;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_proveedor_formato
  CHECK ("remitoProveedor" IS NULL OR "remitoProveedor" ~ '^R1213[0-9]{8}$');

ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_fecha_prov_requiere_num;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_fecha_prov_requiere_num
  CHECK ("fechaRemitoProveedor" IS NULL OR "remitoProveedor" IS NOT NULL);

ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_fecha_prov_posterior;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_fecha_prov_posterior
  CHECK ("fechaRemitoProveedor" IS NULL OR "fechaRemito" IS NULL OR "fechaRemitoProveedor" >= "fechaRemito");

ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_presentacion_posterior;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_presentacion_posterior
  CHECK ("fechaPresentacion" IS NULL OR "fechaRemito" IS NULL OR "fechaPresentacion" >= "fechaRemito");
