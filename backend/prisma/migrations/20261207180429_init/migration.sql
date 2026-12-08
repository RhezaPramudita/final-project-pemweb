-- CreateEnum
CREATE TYPE "StatusPesanan" AS ENUM ('MENUNGGU', 'DIPROSES', 'SELESAI', 'DIBATALKAN', 'REFUND');

-- CreateEnum
CREATE TYPE "MetodeBayar" AS ENUM ('QRIS', 'TRANSFER_BANK', 'EWALLET');

-- CreateTable
CREATE TABLE "Game" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "deskripsi" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProdukTopUp" (
    "id" SERIAL NOT NULL,
    "gameId" INTEGER NOT NULL,
    "nama" TEXT NOT NULL,
    "harga" INTEGER NOT NULL,
    "stok" INTEGER NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProdukTopUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pesanan" (
    "id" SERIAL NOT NULL,
    "kodePesanan" TEXT NOT NULL,
    "namaPembeli" TEXT NOT NULL,
    "kontakPembeli" TEXT NOT NULL,
    "metodeBayar" "MetodeBayar" NOT NULL,
    "status" "StatusPesanan" NOT NULL DEFAULT 'MENUNGGU',
    "totalHarga" INTEGER NOT NULL,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pesanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DetailPesanan" (
    "id" SERIAL NOT NULL,
    "pesananId" INTEGER NOT NULL,
    "produkId" INTEGER NOT NULL,
    "gameUserId" TEXT NOT NULL,
    "gameZoneId" TEXT,
    "jumlah" INTEGER NOT NULL,
    "hargaSatuan" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,

    CONSTRAINT "DetailPesanan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogPesanan" (
    "id" SERIAL NOT NULL,
    "pesananId" INTEGER NOT NULL,
    "statusSebelum" "StatusPesanan",
    "statusSesudah" "StatusPesanan" NOT NULL,
    "aksi" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogPesanan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Game_nama_key" ON "Game"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "Game_slug_key" ON "Game"("slug");

-- CreateIndex
CREATE INDEX "ProdukTopUp_gameId_idx" ON "ProdukTopUp"("gameId");

-- CreateIndex
CREATE UNIQUE INDEX "Pesanan_kodePesanan_key" ON "Pesanan"("kodePesanan");

-- CreateIndex
CREATE INDEX "Pesanan_status_createdAt_idx" ON "Pesanan"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DetailPesanan_pesananId_produkId_key" ON "DetailPesanan"("pesananId", "produkId");

-- CreateIndex
CREATE INDEX "LogPesanan_pesananId_createdAt_idx" ON "LogPesanan"("pesananId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProdukTopUp" ADD CONSTRAINT "ProdukTopUp_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetailPesanan" ADD CONSTRAINT "DetailPesanan_pesananId_fkey" FOREIGN KEY ("pesananId") REFERENCES "Pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetailPesanan" ADD CONSTRAINT "DetailPesanan_produkId_fkey" FOREIGN KEY ("produkId") REFERENCES "ProdukTopUp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogPesanan" ADD CONSTRAINT "LogPesanan_pesananId_fkey" FOREIGN KEY ("pesananId") REFERENCES "Pesanan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
