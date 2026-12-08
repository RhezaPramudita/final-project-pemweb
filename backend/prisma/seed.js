import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function buildLogs(status, baseTime) {
  const t = (mins) => new Date(baseTime.getTime() + mins * 60_000);
  const logs = [
    {
      statusSebelum: null,
      statusSesudah: 'MENUNGGU',
      aksi: 'BUAT_PESANAN',
      keterangan: 'Pesanan dibuat dari etalase',
      createdAt: t(0),
    },
  ];

  if (status === 'DIBATALKAN') {
    logs.push({
      statusSebelum: 'MENUNGGU',
      statusSesudah: 'DIBATALKAN',
      aksi: 'BATALKAN',
      keterangan: 'Pesanan dibatalkan sebelum diproses',
      createdAt: t(10),
    });
    return logs;
  }

  if (status === 'DIPROSES' || status === 'SELESAI' || status === 'REFUND') {
    logs.push({
      statusSebelum: 'MENUNGGU',
      statusSesudah: 'DIPROSES',
      aksi: 'PROSES',
      keterangan: 'Stok diverifikasi & dikurangi, top-up diproses',
      createdAt: t(15),
    });
  }

  if (status === 'SELESAI') {
    logs.push({
      statusSebelum: 'DIPROSES',
      statusSesudah: 'SELESAI',
      aksi: 'SELESAI',
      keterangan: 'Top-up selesai dikirim ke akun tujuan',
      createdAt: t(30),
    });
  } else if (status === 'REFUND') {
    logs.push({
      statusSebelum: 'DIPROSES',
      statusSesudah: 'REFUND',
      aksi: 'REFUND',
      keterangan: 'Top-up gagal, pesanan direfund dan stok dikembalikan',
      createdAt: t(30),
    });
  }

  return logs;
}

async function main() {
  // Bersihkan data dengan urutan aman foreign key agar seed bisa dijalankan berulang
  await prisma.logPesanan.deleteMany();
  await prisma.detailPesanan.deleteMany();
  await prisma.pesanan.deleteMany();
  await prisma.produkTopUp.deleteMany();
  await prisma.game.deleteMany();

  const [mlbb, valo, gi, ff] = await Promise.all([
    prisma.game.create({
      data: {
        nama: 'Mobile Legends',
        slug: 'mobile-legends',
        kode: 'MLBB',
        deskripsi: 'Top-up Diamonds & Weekly Pass resmi region Indonesia.',
      },
    }),
    prisma.game.create({
      data: {
        nama: 'Valorant',
        slug: 'valorant',
        kode: 'VALO',
        deskripsi: 'Voucher Valorant Points (VP) pengiriman cepat via Riot ID.',
      },
    }),
    prisma.game.create({
      data: {
        nama: 'Genshin Impact',
        slug: 'genshin-impact',
        kode: 'GI',
        deskripsi: 'Blessing of the Welkin Moon & Genesis Crystals server Asia.',
      },
    }),
    prisma.game.create({
      data: {
        nama: 'Free Fire',
        slug: 'free-fire',
        kode: 'FF',
        deskripsi: 'Top-up Diamonds & Membership Free Fire resmi.',
      },
    }),
  ]);

  const produkData = [
    ['mlWeekly', mlbb.id, 'Weekly Diamond Pass', 28000, 15],
    ['ml86', mlbb.id, '86 Diamonds', 22000, 25],
    ['ml514', mlbb.id, '514 Diamonds', 135000, 1],
    ['valo475', valo.id, '475 VP', 55000, 20],
    ['valo1000', valo.id, '1000 VP', 110000, 12],
    ['valo2050', valo.id, '2050 VP', 215000, 2],
    ['giWelkin', gi.id, 'Blessing of the Welkin Moon', 79000, 18],
    ['gi300', gi.id, '300+30 Genesis Crystals', 79000, 10],
    ['gi980', gi.id, '980+110 Genesis Crystals', 249000, 3],
    ['ff140', ff.id, '140 Diamonds', 20000, 30],
    ['ff355', ff.id, '355 Diamonds', 50000, 14],
    ['ffMember', ff.id, 'Membership Bulanan', 115000, 4],
  ];

  const p = {};
  for (const [key, gameId, nama, harga, stok] of produkData) {
    p[key] = await prisma.produkTopUp.create({
      data: { gameId, nama, harga, stok },
    });
  }

  const orders = [
    {
      kodePesanan: 'TOP-20261201-0001',
      namaPembeli: 'Raka Pratama',
      kontakPembeli: '081234560001',
      metodeBayar: 'QRIS',
      status: 'SELESAI',
      createdAt: new Date('2026-12-01T09:00:00Z'),
      items: [
        { produk: p.mlWeekly, jumlah: 2, gameUserId: '10293847', gameZoneId: '2145' },
        { produk: p.valo1000, jumlah: 1, gameUserId: 'Raka#IDN' },
      ],
    },
    {
      kodePesanan: 'TOP-20261201-0002',
      namaPembeli: 'Nadia Putri',
      kontakPembeli: '081234560002',
      metodeBayar: 'EWALLET',
      status: 'SELESAI',
      createdAt: new Date('2026-12-01T11:30:00Z'),
      items: [
        { produk: p.giWelkin, jumlah: 1, gameUserId: '801234567', gameZoneId: 'Asia' },
        { produk: p.gi300, jumlah: 1, gameUserId: '801234567', gameZoneId: 'Asia' },
      ],
    },
    {
      kodePesanan: 'TOP-20261202-0003',
      namaPembeli: 'Dimas Saputra',
      kontakPembeli: '081234560003',
      metodeBayar: 'TRANSFER_BANK',
      status: 'SELESAI',
      createdAt: new Date('2026-12-02T08:15:00Z'),
      items: [
        { produk: p.ff140, jumlah: 2, gameUserId: '5544332211' },
        { produk: p.ffMember, jumlah: 1, gameUserId: '5544332211' },
      ],
    },
    {
      kodePesanan: 'TOP-20261202-0004',
      namaPembeli: 'Bagas Wijaya',
      kontakPembeli: '081234560004',
      metodeBayar: 'QRIS',
      status: 'SELESAI',
      createdAt: new Date('2026-12-02T14:20:00Z'),
      items: [{ produk: p.ml86, jumlah: 3, gameUserId: '99887766', gameZoneId: '3021' }],
    },
    {
      kodePesanan: 'TOP-20261203-0005',
      namaPembeli: 'Siti Aisyah',
      kontakPembeli: '081234560005',
      metodeBayar: 'EWALLET',
      status: 'SELESAI',
      createdAt: new Date('2026-12-03T07:45:00Z'),
      items: [
        { produk: p.valo475, jumlah: 2, gameUserId: 'Aisyah#777' },
        { produk: p.ff355, jumlah: 1, gameUserId: '7788990011' },
      ],
    },
    {
      kodePesanan: 'TOP-20261203-0006',
      namaPembeli: 'Farhan Hidayat',
      kontakPembeli: '081234560006',
      metodeBayar: 'QRIS',
      status: 'DIPROSES',
      createdAt: new Date('2026-12-03T13:10:00Z'),
      items: [
        { produk: p.mlWeekly, jumlah: 1, gameUserId: '44556677', gameZoneId: '2001' },
        { produk: p.giWelkin, jumlah: 1, gameUserId: '812233445', gameZoneId: 'Asia' },
      ],
    },
    {
      kodePesanan: 'TOP-20261204-0007',
      namaPembeli: 'Kevin Santoso',
      kontakPembeli: '081234560007',
      metodeBayar: 'TRANSFER_BANK',
      status: 'DIPROSES',
      createdAt: new Date('2026-12-04T09:30:00Z'),
      items: [{ produk: p.valo2050, jumlah: 1, gameUserId: 'Kev#SG1' }],
    },
    {
      kodePesanan: 'TOP-20261204-0008',
      namaPembeli: 'Aulia Rahman',
      kontakPembeli: '081234560008',
      metodeBayar: 'EWALLET',
      status: 'DIPROSES',
      createdAt: new Date('2026-12-04T16:00:00Z'),
      items: [
        { produk: p.ff355, jumlah: 2, gameUserId: '6677889900' },
        { produk: p.ml86, jumlah: 1, gameUserId: '33445566', gameZoneId: '4112' },
      ],
    },
    {
      kodePesanan: 'TOP-20261205-0009',
      namaPembeli: 'Bima Kusuma',
      kontakPembeli: '081234560009',
      metodeBayar: 'QRIS',
      status: 'MENUNGGU',
      catatan: 'Tolong diproses cepat ya min',
      createdAt: new Date('2026-12-05T08:00:00Z'),
      items: [
        { produk: p.ml514, jumlah: 1, gameUserId: '11223344', gameZoneId: '2200' },
        { produk: p.mlWeekly, jumlah: 2, gameUserId: '11223344', gameZoneId: '2200' },
      ],
    },
    {
      kodePesanan: 'TOP-20261205-0010',
      namaPembeli: 'Reza Mahendra',
      kontakPembeli: '081234560010',
      metodeBayar: 'QRIS',
      status: 'MENUNGGU',
      createdAt: new Date('2026-12-05T08:10:00Z'),
      items: [
        { produk: p.ml514, jumlah: 1, gameUserId: '55667788', gameZoneId: '3100' },
        { produk: p.valo475, jumlah: 1, gameUserId: 'Reza#MLG' },
      ],
    },
    {
      kodePesanan: 'TOP-20261206-0011',
      namaPembeli: 'Tania Dewi',
      kontakPembeli: '081234560011',
      metodeBayar: 'TRANSFER_BANK',
      status: 'MENUNGGU',
      createdAt: new Date('2026-12-06T10:00:00Z'),
      items: [
        { produk: p.gi980, jumlah: 1, gameUserId: '899001122', gameZoneId: 'Asia' },
        { produk: p.giWelkin, jumlah: 1, gameUserId: '899001122', gameZoneId: 'Asia' },
      ],
    },
    {
      kodePesanan: 'TOP-20261206-0012',
      namaPembeli: 'Gilang Ramadhan',
      kontakPembeli: '081234560012',
      metodeBayar: 'EWALLET',
      status: 'MENUNGGU',
      createdAt: new Date('2026-12-06T15:20:00Z'),
      items: [
        { produk: p.ff140, jumlah: 1, gameUserId: '1100229933' },
        { produk: p.valo1000, jumlah: 1, gameUserId: 'Gilang#001' },
      ],
    },
    {
      kodePesanan: 'TOP-20261206-0013',
      namaPembeli: 'Ilham Fauzi',
      kontakPembeli: '081234560013',
      metodeBayar: 'QRIS',
      status: 'DIBATALKAN',
      createdAt: new Date('2026-12-06T18:00:00Z'),
      items: [{ produk: p.ml86, jumlah: 1, gameUserId: '77665544', gameZoneId: '2020' }],
    },
    {
      kodePesanan: 'TOP-20261207-0014',
      namaPembeli: 'Putri Lestari',
      kontakPembeli: '081234560014',
      metodeBayar: 'EWALLET',
      status: 'DIBATALKAN',
      createdAt: new Date('2026-12-07T06:30:00Z'),
      items: [
        { produk: p.gi300, jumlah: 1, gameUserId: '800112233', gameZoneId: 'Asia' },
        { produk: p.ff140, jumlah: 1, gameUserId: '9900887766' },
      ],
    },
    {
      kodePesanan: 'TOP-20261207-0015',
      namaPembeli: 'Yoga Pratama',
      kontakPembeli: '081234560015',
      metodeBayar: 'TRANSFER_BANK',
      status: 'REFUND',
      catatan: 'Salah input Riot ID, diminta refund',
      createdAt: new Date('2026-12-07T09:15:00Z'),
      items: [
        { produk: p.valo1000, jumlah: 1, gameUserId: 'Yoga#ERR' },
        { produk: p.mlWeekly, jumlah: 1, gameUserId: '66554433', gameZoneId: '2010' },
      ],
    },
  ];

  for (const order of orders) {
    const detailRows = order.items.map((item) => ({
      produkId: item.produk.id,
      gameUserId: item.gameUserId,
      gameZoneId: item.gameZoneId ?? null,
      jumlah: item.jumlah,
      hargaSatuan: item.produk.harga,
      subtotal: item.produk.harga * item.jumlah,
    }));

    const totalHarga = detailRows.reduce((sum, row) => sum + row.subtotal, 0);

    await prisma.pesanan.create({
      data: {
        kodePesanan: order.kodePesanan,
        namaPembeli: order.namaPembeli,
        kontakPembeli: order.kontakPembeli,
        metodeBayar: order.metodeBayar,
        status: order.status,
        totalHarga,
        catatan: order.catatan ?? null,
        createdAt: order.createdAt,
        items: { create: detailRows },
        logs: { create: buildLogs(order.status, order.createdAt) },
      },
    });
  }

  console.log('Seed selesai: 4 game, 12 produk, 15 pesanan (semua 5 status).');
}

main()
  .catch((err) => {
    console.error('Seed gagal:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });