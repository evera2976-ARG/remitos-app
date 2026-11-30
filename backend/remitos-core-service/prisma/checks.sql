-- Restricciones que Prisma no puede expresar en schema.prisma.
-- Es repetible: se puede ejecutar varias veces (npm run db:checks, o desde DBeaver).
-- Prisma crea las columnas en camelCase, por eso van entre comillas.
ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_numero_formato;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_numero_formato CHECK (numero ~ '^R1209[0-9]{8}$');

ALTER TABLE remitos DROP CONSTRAINT IF EXISTS remitos_presentacion_posterior;
ALTER TABLE remitos
  ADD CONSTRAINT remitos_presentacion_posterior
  CHECK ("fechaPresentacion" IS NULL OR "fechaRemito" IS NULL OR "fechaPresentacion" >= "fechaRemito");
