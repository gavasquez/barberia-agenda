import type { IBarberRepository } from '../../domain/ports/IBarberRepository';
import { HttpApiRepository } from './HttpApiRepository';
import { LocalStorageRepository } from './LocalStorageRepository';

export function createRepository(): IBarberRepository {
  const staticMode = import.meta.env.VITE_STATIC_MODE === 'true';
  return staticMode ? new LocalStorageRepository() : new HttpApiRepository();
}
