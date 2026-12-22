import React, { useEffect, useState } from 'react';
import {
  Check,
  Home,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Plus,
  Power,
  Save,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import type { BusinessConfig, ServiceCategory, ServiceItem } from '../../domain/entities/types';
import { DEFAULT_HERO_IMAGE } from '../../domain/rules/availability';
import { formatCOP } from '../../shared/utils/format';

interface Props {
  business: BusinessConfig;
  services: ServiceItem[];
  serviceCategories: ServiceCategory[];
  onChanged: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const DEFAULT_LOGO_URL = `${import.meta.env.BASE_URL}barber-logo.svg`;

function compressLogoToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(32, Math.round(img.width * scale));
        const h = Math.max(32, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No se pudo procesar el logo'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Archivo de imagen inválido'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

export function SettingsModule({
  business,
  services,
  serviceCategories,
  onChanged,
  onNotify,
}: Props) {
  const { configService } = useAppServices();
  const activeCategories = serviceCategories.filter((c) => c.active !== false);
  const defaultCategory = activeCategories[0]?.name || 'Cortes';

  const [form, setForm] = useState<BusinessConfig>(business);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [newSrv, setNewSrv] = useState({
    name: '',
    category: defaultCategory,
    duration: '30',
    price: '25000',
    description: '',
  });

  useEffect(() => {
    if (
      activeCategories.length > 0 &&
      !activeCategories.some((c) => c.name === newSrv.category)
    ) {
      setNewSrv((prev) => ({ ...prev, category: activeCategories[0].name }));
    }
  }, [activeCategories, newSrv.category]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await configService.addServiceCategory(newCategoryName.trim());
      setNewCategoryName('');
      await onChanged();
      onNotify('Categoría creada');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo crear la categoría');
    }
  };

  const handleSaveCategoryEdit = async (id: string) => {
    if (!editingCatName.trim()) return;
    try {
      await configService.updateServiceCategory(id, { name: editingCatName.trim() });
      setEditingCatId(null);
      setEditingCatName('');
      await onChanged();
      onNotify('Categoría actualizada');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo editar la categoría');
    }
  };

  const handleToggleCategory = async (cat: ServiceCategory) => {
    try {
      await configService.updateServiceCategory(cat.id, { active: cat.active === false });
      await onChanged();
      onNotify(cat.active === false ? 'Categoría activada' : 'Categoría inactivada');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo cambiar el estado');
    }
  };
  const [editingSrv, setEditingSrv] = useState<{
    id: string;
    name: string;
    category: string;
    duration: string;
    price: string;
    description: string;
    active: boolean;
  } | null>(null);
  const [savingSrv, setSavingSrv] = useState(false);

  const openEditService = (srv: ServiceItem) => {
    setEditingSrv({
      id: srv.id,
      name: srv.name || '',
      category: srv.category || 'Cortes',
      duration: String(srv.duration || 30),
      price: String(srv.price || 0),
      description: srv.description || '',
      active: srv.active !== false,
    });
  };

  const handleSaveServiceEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSrv || !editingSrv.name.trim()) return;
    setSavingSrv(true);
    try {
      await configService.updateService(editingSrv.id, {
        name: editingSrv.name.trim(),
        category: editingSrv.category.trim() || 'Cortes',
        duration: Math.max(5, Number(editingSrv.duration) || 30),
        price: Math.max(0, Number(editingSrv.price) || 0),
        description: editingSrv.description.trim(),
        active: editingSrv.active,
      });
      await onChanged();
      onNotify(`Servicio "${editingSrv.name.trim()}" actualizado`);
      setEditingSrv(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo actualizar el servicio');
    } finally {
      setSavingSrv(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    await configService.updateBusiness(form);
    await onChanged();
    onNotify('Configuración del negocio y footer guardada');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify('El logo debe pesar menos de 3 MB');
      return;
    }
    try {
      const dataUrl = await compressLogoToDataUrl(file);
      setForm((prev) => ({ ...prev, logoUrl: dataUrl }));
      onNotify('Logo cargado — haz clic en Guardar cambios para aplicarlo');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo cargar el logo');
    } finally {
      e.target.value = '';
    }
  };

  const handleHeroUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      onNotify('La imagen debe pesar menos de 2.5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, heroImageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSrv.name.trim()) return;
    await configService.addService({
      name: newSrv.name.trim(),
      category: newSrv.category.trim() || 'Cortes',
      duration: Number(newSrv.duration) || 30,
      price: Number(newSrv.price) || 0,
      description: newSrv.description.trim(),
    });
    setNewSrv({ name: '', category: 'Cortes', duration: '30', price: '25000', description: '' });
    await onChanged();
    onNotify('Servicio agregado');
  };

  const handleDeleteService = async (id: string) => {
    await configService.deleteService(id);
    await onChanged();
    onNotify('Servicio eliminado');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSaveBusiness}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-6"
      >
        {/* LOGO & FAVICON */}
        <div className="space-y-2.5 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <ImageIcon className="w-4 h-4" />
            Logo de la barbería (Encabezado, Footer y Pestaña del navegador)
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-zinc-950 border border-amber-500/40 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src={form.logoUrl?.trim() || DEFAULT_LOGO_URL}
                alt="Logo de la barbería"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO_URL;
                }}
              />
            </div>
            <div className="flex-1 min-w-[220px] flex flex-wrap gap-2">
              <input
                type="text"
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="Pega URL del logo o sube un archivo PNG/SVG/JPG..."
                className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
              <label className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Subir logo
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => setForm({ ...form, logoUrl: '' })}
                className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
              >
                Por defecto
              </button>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Al guardar, el logo se actualiza automáticamente en la barra superior, el pie de página y el ícono de la pestaña del navegador (favicon).
          </p>
        </div>

        {/* HERO IMAGE */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <ImageIcon className="w-4 h-4" />
            Imagen de fondo de la portada (Full-Width)
          </div>
          <div className="relative h-40 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800">
            <img
              src={form.heroImageUrl || DEFAULT_HERO_IMAGE}
              alt="Vista previa"
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-transparent to-transparent flex items-end p-3">
              <span className="text-xs font-bold text-white">Vista previa de portada</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={form.heroImageUrl}
              onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
              placeholder="Pega URL de foto de la barbería..."
              className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <label className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Subir foto
              <input type="file" accept="image/*" onChange={handleHeroUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => setForm({ ...form, heroImageUrl: DEFAULT_HERO_IMAGE })}
              className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
            >
              Por defecto
            </button>
          </div>
        </div>

        {/* BRAND & FOOTER */}
        <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <MapPin className="w-4 h-4" />
            Datos del negocio y Footer parametrizable
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Nombre de la barbería
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Eslogan
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Descripción de portada
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Ubicación / Ciudad (Footer)
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Dirección exacta (Footer)
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Enlace de Google Maps (Footer)
              </label>
              <input
                type="url"
                value={form.mapsUrl}
                onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })}
                placeholder="https://maps.google.com/..."
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Texto de horarios (Footer)
              </label>
              <input
                type="text"
                value={form.scheduleText}
                onChange={(e) => setForm({ ...form, scheduleText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Teléfono visible (Footer)
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                WhatsApp (con código país, ej. 57310...)
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Correo electrónico (Footer)
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Instagram
              </label>
              <input
                type="text"
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Facebook
              </label>
              <input
                type="text"
                value={form.facebook}
                onChange={(e) => setForm({ ...form, facebook: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                TikTok
              </label>
              <input
                type="text"
                value={form.tiktok}
                onChange={(e) => setForm({ ...form, tiktok: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Nota de pie de página (Footer)
              </label>
              <input
                type="text"
                value={form.footerNote}
                onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Apertura
              </label>
              <input
                type="time"
                value={form.openTime}
                onChange={(e) => setForm({ ...form, openTime: e.target.value })}
                className="w-full px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Cierre
              </label>
              <input
                type="time"
                value={form.closeTime}
                onChange={(e) => setForm({ ...form, closeTime: e.target.value })}
                className="w-full px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Almuerzo ini.
              </label>
              <input
                type="time"
                value={form.lunchStart}
                onChange={(e) => setForm({ ...form, lunchStart: e.target.value })}
                className="w-full px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Almuerzo fin
              </label>
              <input
                type="time"
                value={form.lunchEnd}
                onChange={(e) => setForm({ ...form, lunchEnd: e.target.value })}
                className="w-full px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Margen entre turnos
              </label>
              <select
                value={Number(form.bufferMinutes ?? 10)}
                onChange={(e) => setForm({ ...form, bufferMinutes: Number(e.target.value) })}
                className="w-full px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              >
                <option value={0}>0 min (sin espacio)</option>
                <option value={5}>5 minutos</option>
                <option value={10}>10 minutos</option>
                <option value={15}>15 minutos</option>
                <option value={20}>20 minutos</option>
                <option value={30}>30 minutos</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Home className="w-4 h-4 text-sky-500" />
                <div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-white">
                    Servicio a domicilio
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Permite elegir &quot;A domicilio&quot; al agendar, suma recargo y bloquea tiempo
                    extra de traslado.
                  </div>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.homeServiceEnabled !== false}
                  onChange={(e) =>
                    setForm({ ...form, homeServiceEnabled: e.target.checked })
                  }
                  className="accent-sky-500 w-4 h-4"
                />
                {form.homeServiceEnabled !== false ? 'Habilitado' : 'Deshabilitado'}
              </label>
            </div>

            {form.homeServiceEnabled !== false && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Recargo fijo a domicilio (COP)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={Number(form.homeServiceFee ?? 15000)}
                    onChange={(e) =>
                      setForm({ ...form, homeServiceFee: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Se suma al precio del servicio ({formatCOP(Number(form.homeServiceFee ?? 15000))})
                    y se refleja en abono y saldo.
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Tiempo extra de traslado
                  </label>
                  <select
                    value={Number(form.homeServiceExtraMinutes ?? 30)}
                    onChange={(e) =>
                      setForm({ ...form, homeServiceExtraMinutes: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  >
                    <option value={0}>0 min (solo duración del servicio)</option>
                    <option value={15}>+15 minutos</option>
                    <option value={20}>+20 minutos</option>
                    <option value={30}>+30 minutos</option>
                    <option value={45}>+45 minutos</option>
                    <option value={60}>+60 minutos</option>
                  </select>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Se agrega a la agenda del barbero para su desplazamiento.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Guardar configuración completa
        </button>
      </form>

      {/* SERVICE CATEGORIES */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-amber-500" />
              Categorías de servicios ({serviceCategories.length})
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Crea, edita o inactiva categorías. Solo las categorías activas aparecen al crear un
              servicio.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          {serviceCategories.map((cat) => {
            const count = services.filter((s) => s.category === cat.name).length;
            const isEditing = editingCatId === cat.id;
            return (
              <div
                key={cat.id}
                className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-sm ${
                  cat.active === false
                    ? 'border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-100/70 dark:bg-zinc-950/30 opacity-70'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5 flex-1">
                    <input
                      type="text"
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveCategoryEdit(cat.id);
                        } else if (e.key === 'Escape') {
                          setEditingCatId(null);
                        }
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1 text-xs border border-amber-500 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 rounded-lg"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryEdit(cat.id)}
                      title="Guardar"
                      className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      title="Cancelar"
                      className="p-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span className="truncate">{cat.name}</span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                          {count} {count === 1 ? 'servicio' : 'servicios'}
                        </span>
                        {cat.active === false && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-500">
                            Inactiva
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditingCatName(cat.name);
                        }}
                        title="Editar nombre"
                        className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleCategory(cat)}
                        title={cat.active === false ? 'Reactivar categoría' : 'Inactivar categoría'}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          cat.active === false
                            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                            : 'bg-zinc-200 dark:bg-zinc-800 hover:bg-rose-500/20 text-zinc-600 dark:text-zinc-300 hover:text-rose-500'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        {cat.active === false ? 'Activar' : 'Inactivar'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleAddCategory}
          className="flex gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800"
        >
          <input
            type="text"
            required
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Nueva categoría (ej: Cejas, Colorimetría, Niños...)"
            className="flex-1 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Crear categoría
          </button>
        </form>
      </div>

      {/* SERVICES */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-bold text-zinc-900 dark:text-white text-sm">
          Servicios y precios ({services.length})
        </h3>
        <div className="space-y-2">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="flex items-center justify-between gap-2 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-sm"
            >
              <div>
                <div className="font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                  {srv.name}{' '}
                  <span className="text-[11px] font-normal text-zinc-500">({srv.category})</span>
                  {srv.active === false && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-500">
                      Oculto
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-500">
                  {srv.duration} min · {formatCOP(srv.price)}
                  {srv.description ? ` · ${srv.description}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditService(srv)}
                  title="Editar servicio"
                  className="p-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteService(srv.id)}
                  title="Eliminar servicio"
                  className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddService}
          className="grid sm:grid-cols-5 gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800"
        >
          <input
            type="text"
            required
            value={newSrv.name}
            onChange={(e) => setNewSrv({ ...newSrv, name: e.target.value })}
            placeholder="Nuevo servicio"
            className="sm:col-span-2 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
          <select
            value={newSrv.category}
            onChange={(e) => setNewSrv({ ...newSrv, category: e.target.value })}
            disabled={activeCategories.length === 0}
            className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          >
            {activeCategories.length === 0 ? (
              <option value="Cortes">Sin categorías activas</option>
            ) : (
              activeCategories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))
            )}
          </select>
          <input
            type="number"
            min={5}
            step={5}
            value={newSrv.duration}
            onChange={(e) => setNewSrv({ ...newSrv, duration: e.target.value })}
            placeholder="Min"
            className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
          <div className="flex gap-1.5">
            <input
              type="number"
              min={1000}
              step={1000}
              value={newSrv.price}
              onChange={(e) => setNewSrv({ ...newSrv, price: e.target.value })}
              placeholder="Precio"
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* EDIT SERVICE MODAL */}
      {editingSrv && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveServiceEdit}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-amber-500" />
                Editar servicio y precio
              </h3>
              <button
                type="button"
                onClick={() => setEditingSrv(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nombre del servicio
                </label>
                <input
                  type="text"
                  required
                  value={editingSrv.name}
                  onChange={(e) => setEditingSrv({ ...editingSrv, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Categoría
                  </label>
                  <select
                    value={editingSrv.category}
                    onChange={(e) => setEditingSrv({ ...editingSrv, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  >
                    {activeCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                    {editingSrv.category &&
                      !activeCategories.some((c) => c.name === editingSrv.category) && (
                        <option value={editingSrv.category}>
                          {editingSrv.category} (inactiva)
                        </option>
                      )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Duración (min)
                  </label>
                  <input
                    type="number"
                    required
                    min={5}
                    step={5}
                    value={editingSrv.duration}
                    onChange={(e) => setEditingSrv({ ...editingSrv, duration: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Precio (COP)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={500}
                    value={editingSrv.price}
                    onChange={(e) => setEditingSrv({ ...editingSrv, price: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Descripción (opcional)
                </label>
                <textarea
                  rows={2}
                  value={editingSrv.description}
                  onChange={(e) => setEditingSrv({ ...editingSrv, description: e.target.value })}
                  placeholder="Incluye lavado, perfilado de barba..."
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editingSrv.active}
                  onChange={(e) => setEditingSrv({ ...editingSrv, active: e.target.checked })}
                  className="accent-amber-500"
                />
                Servicio visible para los clientes al agendar
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSrv(null)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingSrv}
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSrv ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
