-- AlterTable: campos del remito proveedor (R1213), teléfono y flag esNoHabil en feriados
ALTER TABLE "remitos"
ADD COLUMN "remitoProveedor" VARCHAR(16),
ADD COLUMN "fechaRemitoProveedor" DATE,
ADD COLUMN "telefono" VARCHAR(30);

-- CreateIndex
CREATE UNIQUE INDEX "remitos_remitoProveedor_key" ON "remitos"("remitoProveedor");

-- AlterTable
ALTER TABLE "feriados"
ADD COLUMN "esNoHabil" BOOLEAN NOT NULL DEFAULT true;
