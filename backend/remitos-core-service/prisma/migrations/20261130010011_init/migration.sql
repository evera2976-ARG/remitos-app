-- CreateTable
CREATE TABLE "provincias" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "provincias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "localidades" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "provinciaId" INTEGER NOT NULL,

    CONSTRAINT "localidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farmacias" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "localidadId" INTEGER,

    CONSTRAINT "farmacias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "obras_sociales" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "obras_sociales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliados" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "obraSocialId" INTEGER NOT NULL,

    CONSTRAINT "afiliados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicamentos" (
    "id" SERIAL NOT NULL,
    "sku" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "medicamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estados_manuales" (
    "nombre" TEXT NOT NULL,

    CONSTRAINT "estados_manuales_pkey" PRIMARY KEY ("nombre")
);

-- CreateTable
CREATE TABLE "remitos" (
    "id" SERIAL NOT NULL,
    "numero" VARCHAR(16) NOT NULL,
    "estadoManual" TEXT,
    "observacionesPresentar" TEXT,
    "obsRed" TEXT,
    "oc" TEXT,
    "fechaRemito" DATE,
    "fechaRecupero" DATE,
    "fechaPv" DATE,
    "fechaConfFarmacia" DATE,
    "fechaConfPaciente" DATE,
    "fechaPresentacion" DATE,
    "recepcionFarmacia" TEXT,
    "retiroAfiliado" TEXT,
    "inconvenientes" BOOLEAN NOT NULL DEFAULT false,
    "detalleInconvenientes" TEXT,
    "farmaciaId" INTEGER,
    "afiliadoId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "remitos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "remito_items" (
    "id" SERIAL NOT NULL,
    "remitoId" INTEGER NOT NULL,
    "medicamentoId" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 1,
    "serieTrazabilidad" TEXT,

    CONSTRAINT "remito_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feriados" (
    "fecha" DATE NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "feriados_pkey" PRIMARY KEY ("fecha")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" SERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accion" VARCHAR(20) NOT NULL,
    "remitoId" INTEGER NOT NULL,
    "detalle" JSONB,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "provincias_nombre_key" ON "provincias"("nombre");

-- CreateIndex
CREATE INDEX "localidades_provinciaId_idx" ON "localidades"("provinciaId");

-- CreateIndex
CREATE UNIQUE INDEX "localidades_nombre_provinciaId_key" ON "localidades"("nombre", "provinciaId");

-- CreateIndex
CREATE UNIQUE INDEX "farmacias_nombre_key" ON "farmacias"("nombre");

-- CreateIndex
CREATE INDEX "farmacias_localidadId_idx" ON "farmacias"("localidadId");

-- CreateIndex
CREATE UNIQUE INDEX "obras_sociales_nombre_key" ON "obras_sociales"("nombre");

-- CreateIndex
CREATE INDEX "afiliados_obraSocialId_idx" ON "afiliados"("obraSocialId");

-- CreateIndex
CREATE INDEX "afiliados_nombre_idx" ON "afiliados"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "medicamentos_sku_key" ON "medicamentos"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "remitos_numero_key" ON "remitos"("numero");

-- CreateIndex
CREATE INDEX "remitos_farmaciaId_idx" ON "remitos"("farmaciaId");

-- CreateIndex
CREATE INDEX "remitos_afiliadoId_idx" ON "remitos"("afiliadoId");

-- CreateIndex
CREATE INDEX "remitos_fechaRemito_idx" ON "remitos"("fechaRemito");

-- CreateIndex
CREATE INDEX "remito_items_remitoId_idx" ON "remito_items"("remitoId");

-- CreateIndex
CREATE INDEX "remito_items_medicamentoId_idx" ON "remito_items"("medicamentoId");

-- CreateIndex
CREATE INDEX "remito_items_serieTrazabilidad_idx" ON "remito_items"("serieTrazabilidad");

-- CreateIndex
CREATE INDEX "auditoria_remitoId_idx" ON "auditoria"("remitoId");

-- AddForeignKey
ALTER TABLE "localidades" ADD CONSTRAINT "localidades_provinciaId_fkey" FOREIGN KEY ("provinciaId") REFERENCES "provincias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farmacias" ADD CONSTRAINT "farmacias_localidadId_fkey" FOREIGN KEY ("localidadId") REFERENCES "localidades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliados" ADD CONSTRAINT "afiliados_obraSocialId_fkey" FOREIGN KEY ("obraSocialId") REFERENCES "obras_sociales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remitos" ADD CONSTRAINT "remitos_estadoManual_fkey" FOREIGN KEY ("estadoManual") REFERENCES "estados_manuales"("nombre") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remitos" ADD CONSTRAINT "remitos_farmaciaId_fkey" FOREIGN KEY ("farmaciaId") REFERENCES "farmacias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remitos" ADD CONSTRAINT "remitos_afiliadoId_fkey" FOREIGN KEY ("afiliadoId") REFERENCES "afiliados"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remito_items" ADD CONSTRAINT "remito_items_remitoId_fkey" FOREIGN KEY ("remitoId") REFERENCES "remitos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remito_items" ADD CONSTRAINT "remito_items_medicamentoId_fkey" FOREIGN KEY ("medicamentoId") REFERENCES "medicamentos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_remitoId_fkey" FOREIGN KEY ("remitoId") REFERENCES "remitos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
