-- CreateTable
CREATE TABLE "coordinaciones_retiro" (
    "id" SERIAL NOT NULL,
    "remitoId" INTEGER NOT NULL,
    "canal" VARCHAR(20) NOT NULL,
    "destinatario" VARCHAR(160) NOT NULL,
    "operadorLogistico" VARCHAR(20) NOT NULL,
    "estado" VARCHAR(32) NOT NULL,
    "mensajeEnviado" TEXT NOT NULL,
    "respuestaFarmacia" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmadoEn" TIMESTAMP(3),

    CONSTRAINT "coordinaciones_retiro_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coordinaciones_retiro_remitoId_idx" ON "coordinaciones_retiro"("remitoId");

-- CreateIndex
CREATE INDEX "coordinaciones_retiro_estado_idx" ON "coordinaciones_retiro"("estado");

-- AddForeignKey
ALTER TABLE "coordinaciones_retiro" ADD CONSTRAINT "coordinaciones_retiro_remitoId_fkey" FOREIGN KEY ("remitoId") REFERENCES "remitos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
