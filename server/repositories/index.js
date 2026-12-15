import { JsonBackendRepository } from './JsonBackendRepository.js';
import { PrismaBackendRepository } from './PrismaBackendRepository.js';

/**
 * Selects PostgreSQL (Prisma) automatically when DATABASE_URL is configured;
 * falls back cleanly to local JSON storage for zero-config demos.
 */
export async function createBackendRepository() {
  if (process.env.DATABASE_URL) {
    const prismaRepo = new PrismaBackendRepository();
    await prismaRepo.init();
    return prismaRepo;
  }
  const jsonRepo = new JsonBackendRepository();
  await jsonRepo.init();
  return jsonRepo;
}
