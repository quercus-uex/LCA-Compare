-- AlterTable
ALTER TABLE "Cultivo" ALTER COLUMN "consumoAgua" DROP NOT NULL;

-- AlterTable
ALTER TABLE "ResultadoImpacto" ADD COLUMN     "versionDatos" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "EnvioCapture" (
    "id" TEXT NOT NULL,
    "exportacionId" TEXT NOT NULL,
    "encuestaId" TEXT NOT NULL,
    "encuestaRevision" INTEGER NOT NULL,
    "plantillaCultivo" TEXT NOT NULL,
    "plantillaRevision" INTEGER NOT NULL,
    "plantillaHuella" TEXT NOT NULL,
    "huellaCuerpo" TEXT NOT NULL,
    "cuentaCreada" BOOLEAN NOT NULL DEFAULT false,
    "idCultivo" TEXT NOT NULL,
    "idResultadoImpacto" TEXT,
    "fechaRecepcion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvioCapture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnvioCapture_exportacionId_key" ON "EnvioCapture"("exportacionId");

-- CreateIndex
CREATE UNIQUE INDEX "EnvioCapture_idResultadoImpacto_key" ON "EnvioCapture"("idResultadoImpacto");

-- CreateIndex
CREATE INDEX "EnvioCapture_idCultivo_idx" ON "EnvioCapture"("idCultivo");

-- AddForeignKey
ALTER TABLE "EnvioCapture" ADD CONSTRAINT "EnvioCapture_idCultivo_fkey" FOREIGN KEY ("idCultivo") REFERENCES "Cultivo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvioCapture" ADD CONSTRAINT "EnvioCapture_idResultadoImpacto_fkey" FOREIGN KEY ("idResultadoImpacto") REFERENCES "ResultadoImpacto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

