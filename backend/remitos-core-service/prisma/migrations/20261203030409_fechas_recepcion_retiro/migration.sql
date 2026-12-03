/*
  Warnings:

  - The `recepcionFarmacia` column on the `remitos` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `retiroAfiliado` column on the `remitos` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "remitos" DROP COLUMN "recepcionFarmacia",
ADD COLUMN     "recepcionFarmacia" DATE,
DROP COLUMN "retiroAfiliado",
ADD COLUMN     "retiroAfiliado" DATE;
