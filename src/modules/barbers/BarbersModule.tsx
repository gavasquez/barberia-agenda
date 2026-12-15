import React, { useState } from 'react';
import { Camera, Plus, Trash2, Upload } from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import type { Barber } from '../../domain/entities/types';
import { BarberAvatar } from '../../shared/components/BarberAvatar';

interface Props {
  barbers: Barber[];
  onChanged: () => Promise<void>;
  onNotify: (msg: string) => void;
}

function compressImageToDataUrl(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function BarbersModule({ barbers, onChanged, onNotify }: Props) {
  const { configService } = useAppServices();
  const [form, setForm] = useState({
    name: '',
    role: 'Barbero',
    bio: '',
    photoUrl: '',
    avatarColor: '#d97706',
  });

  const handleUploadNewPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
      onNotify('Foto cargada lista para guardar');
    } catch {
      onNotify('No se pudo procesar la foto');
    }
    e.target.value = '';
  };

  const handleUploadExistingPhoto = async (
    b: Barber,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await configService.updateBarber(b.id, { photoUrl: dataUrl });
      await onChanged();
      onNotify(`Foto de ${b.name} actualizada`);
    } catch {
      onNotify('No se pudo actualizar la foto');
    }
    e.target.value = '';
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await configService.addBarber({
      name: form.name.trim(),
      role: form.role.trim() || 'Barbero',
      bio: form.bio.trim(),
      whatsapp: '',
      photoUrl: form.photoUrl.trim(),
      avatarColor: form.avatarColor,
    });
    setForm({ name: '', role: 'Barbero', bio: '', photoUrl: '', avatarColor: '#d97706' });
    await onChanged();
    onNotify('Barbero agregado');
  };

  const handleToggle = async (b: Barber) => {
    await configService.updateBarber(b.id, { active: b.active === false });
    await onChanged();
    onNotify(b.active === false ? 'Barbero activado' : 'Barbero pausado');
  };

  const handleDelete = async (id: string) => {
    if (barbers.length <= 1) {
      onNotify('Debe existir al menos un barbero');
      return;
    }
    await configService.deleteBarber(id);
    await onChanged();
    onNotify('Barbero eliminado');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-white text-sm">
            Barberos configurados ({barbers.length})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Cada barbero tiene agenda y bloqueos independientes. Puedes subir su foto desde tu
            celular o computador.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {barbers.map((b) => (
            <div
              key={b.id}
              className="border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 rounded-2xl p-3.5 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="relative group shrink-0">
                  <BarberAvatar barber={b} size="md" />
                  <label
                    title="Cambiar foto del barbero"
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 flex items-center justify-center cursor-pointer shadow"
                  >
                    <Camera className="w-3 h-3" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadExistingPhoto(b, e)}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-zinc-900 dark:text-white text-sm truncate">
                    {b.name}
                  </div>
                  <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {b.role}
                  </div>
                  {b.bio && <p className="text-xs text-zinc-500 mt-0.5">{b.bio}</p>}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggle(b)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    b.active !== false
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                  }`}
                >
                  {b.active !== false ? 'Activo' : 'Pausado'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b.id)}
                  className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleCreate}
          className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3"
        >
          <div className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            Agregar nuevo barbero
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Nombre completo"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="text"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              placeholder="Rol / Especialidad"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={form.photoUrl}
                onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
                placeholder="URL foto o subir →"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
              <label
                title="Cargar foto desde el dispositivo"
                className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Foto
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadNewPhoto}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {form.photoUrl && (
            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
              <img
                src={form.photoUrl}
                alt="Vista previa"
                className="w-9 h-9 rounded-full object-cover border border-emerald-500/40"
              />
              <span>Foto cargada</span>
              <button
                type="button"
                onClick={() => setForm({ ...form, photoUrl: '' })}
                className="text-rose-500 underline ml-1 cursor-pointer"
              >
                Quitar
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Descripción breve"
              className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="color"
              value={form.avatarColor}
              onChange={(e) => setForm({ ...form, avatarColor: e.target.value })}
              className="w-10 h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 cursor-pointer"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
