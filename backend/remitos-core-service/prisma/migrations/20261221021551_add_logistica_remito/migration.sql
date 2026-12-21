-- AlterTable
ALTER TABLE "remitos" ADD COLUMN     "logistica_estado" VARCHAR(32),
ADD COLUMN     "logistica_etiqueta_url" TEXT,
ADD COLUMN     "logistica_numero_envio" VARCHAR(64),
ADD COLUMN     "logistica_operador" VARCHAR(20),
ADD COLUMN     "logistica_orden_retiro" VARCHAR(64);
