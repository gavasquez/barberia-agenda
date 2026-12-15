import { PrismaClient } from '@prisma/client';
import { createSeedData } from '../server/store.js';

const prisma = new PrismaClient();

export async function seedDatabase(client = prisma) {
  const existing = await client.businessConfig.findUnique({ where: { id: 'default' } });
  if (existing) return;

  const seed = createSeedData();

  await client.businessConfig.create({
    data: {
      id: 'default',
      ...seed.business,
    },
  });

  for (const b of seed.barbers) {
    await client.barber.upsert({
      where: { id: b.id },
      update: {},
      create: b,
    });
  }

  for (const acc of seed.paymentAccounts) {
    await client.paymentAccount.upsert({
      where: { id: acc.id },
      update: {},
      create: acc,
    });
  }

  for (const srv of seed.services) {
    await client.service.upsert({
      where: { id: srv.id },
      update: {},
      create: srv,
    });
  }

  for (const apt of seed.appointments) {
    const cleanPhone = apt.clientPhone.replace(/\D/g, '') || apt.clientPhone;
    const dbClient = await client.client.upsert({
      where: { phone: cleanPhone },
      update: { name: apt.clientName },
      create: { phone: cleanPhone, name: apt.clientName },
    });

    await client.appointment.upsert({
      where: { id: apt.id },
      update: {},
      create: {
        id: apt.id,
        code: apt.code,
        date: apt.date,
        time: apt.time,
        barberId: apt.barberId,
        barberName: apt.barberName,
        serviceId: apt.serviceId,
        serviceName: apt.serviceName,
        clientId: dbClient.id,
        duration: apt.duration,
        price: apt.price,
        depositRequired: apt.depositRequired,
        depositPercentage: apt.depositPercentage,
        depositAmount: apt.depositAmount,
        remainingAmount: apt.remainingAmount,
        depositPaid: apt.depositPaid,
        paymentAccountLabel: apt.paymentAccountLabel || '',
        paymentReference: apt.paymentReference || '',
        clientName: apt.clientName,
        clientPhone: apt.clientPhone,
        notes: apt.notes || '',
        status: apt.status,
        activeSlotKey: apt.status === 'cancelled' ? null : `${apt.barberId}__${apt.date}__${apt.time}`,
      },
    });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase()
    .then(() => {
      console.log('Seed PostgreSQL completado.');
      return prisma.$disconnect();
    })
    .catch((err) => {
      console.error(err);
      prisma.$disconnect();
      process.exit(1);
    });
}
