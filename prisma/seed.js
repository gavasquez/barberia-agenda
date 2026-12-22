import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../server/auth/jwt.js';
import { createSeedData } from '../server/store.js';

const prisma = new PrismaClient();

export const DEFAULT_ADMIN_EMAIL =
  process.env.DEFAULT_ADMIN_EMAIL || 'admin@barberiaelclasico.co';
export const DEFAULT_ADMIN_PASSWORD =
  process.env.DEFAULT_ADMIN_PASSWORD || 'Admin123*';

export async function ensureDefaultAdmin(client = prisma) {
  const count = await client.user.count();
  if (count > 0) return;
  const passwordHash = await hashPassword(DEFAULT_ADMIN_PASSWORD);
  await client.user.create({
    data: {
      email: DEFAULT_ADMIN_EMAIL.toLowerCase(),
      name: 'Administrador Principal',
      passwordHash,
      role: 'admin',
      active: true,
    },
  });
}

export async function ensureDefaultCategories(client = prisma) {
  const count = await client.serviceCategory.count();
  if (count > 0) return;
  const existingServices = await client.service.findMany({ select: { category: true } });
  const names = Array.from(
    new Set([
      ...existingServices.map((s) => (s.category || '').trim()).filter(Boolean),
      'Cortes',
      'Barba',
      'Combos',
      'Tratamientos',
    ])
  );
  for (const name of names) {
    await client.serviceCategory.upsert({
      where: { name },
      update: {},
      create: { name, active: true },
    });
  }
}

export async function seedDatabase(client = prisma) {
  // Always ensure at least one admin user & default categories exist (safe on already-seeded DBs)
  await ensureDefaultAdmin(client);
  await ensureDefaultCategories(client);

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
        activeSlotKey:
          apt.status === 'cancelled' ? null : `${apt.barberId}__${apt.date}__${apt.time}`,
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
