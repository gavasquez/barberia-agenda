import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Plus, Shield, Trash2, UserCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Barber, UserRole } from '../../domain/entities/types';

interface ManagedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  barberId?: string | null;
  active: boolean;
}

interface Props {
  barbers: Barber[];
  onNotify: (msg: string) => void;
}

export function UsersModule({ barbers, onNotify }: Props) {
  const { user: currentUser, token, changePassword } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isStaticDemo, setIsStaticDemo] = useState(false);

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'barber' as UserRole,
    barberId: barbers[0]?.id || '',
  });

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdError, setPwdError] = useState('');

  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [resetError, setResetError] = useState('');
  const [savingReset, setSavingReset] = useState(false);

  const openResetModal = (u: ManagedUser) => {
    setResetTarget(u);
    setResetPassword('');
    setResetConfirm('');
    setShowResetPwd(false);
    setResetError('');
  };

  const generateTempPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let pwd = '';
    for (let i = 0; i < 8; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setResetPassword(pwd);
    setResetConfirm(pwd);
    setShowResetPwd(true);
    setResetError('');
  };

  const handleAssignPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !token) return;
    setResetError('');
    if (resetPassword.length < 6) {
      setResetError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (resetPassword !== resetConfirm) {
      setResetError('Las contraseñas no coinciden.');
      return;
    }
    setSavingReset(true);
    try {
      const res = await fetch(`/api/users/${resetTarget.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password: resetPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(data.error || 'No se pudo asignar la contraseña.');
        return;
      }
      onNotify(`Nueva clave asignada a ${resetTarget.name}`);
      setResetTarget(null);
    } finally {
      setSavingReset(false);
    }
  };

  const loadUsers = useCallback(async () => {
    if (currentUser?.role !== 'admin') {
      setLoading(false);
      return;
    }
    if (!token || token === 'static-demo-token') {
      setIsStaticDemo(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setIsStaticDemo(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } finally {
      setLoading(false);
    }
  }, [token, currentUser?.role]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || token === 'static-demo-token') return;
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newUser),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(data.error || 'Error creando usuario');
      return;
    }
    setNewUser({
      name: '',
      email: '',
      password: '',
      role: 'barber',
      barberId: barbers[0]?.id || '',
    });
    onNotify('Usuario creado');
    loadUsers();
  };

  const handleChangeUserBarber = async (u: ManagedUser, barberId: string) => {
    if (!token) return;
    await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ barberId: barberId || null }),
    });
    onNotify('Barbero asociado actualizado');
    loadUsers();
  };

  const handleToggleActive = async (u: ManagedUser) => {
    if (!token || u.id === currentUser?.id) return;
    await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ active: !u.active }),
    });
    onNotify(u.active ? 'Usuario desactivado' : 'Usuario activado');
    loadUsers();
  };

  const handleDeleteUser = async (u: ManagedUser) => {
    if (!token || u.id === currentUser?.id) return;
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onNotify('Usuario eliminado');
      loadUsers();
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (pwdForm.newPassword.length < 6) {
      setPwdError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError('Las contraseñas nuevas no coinciden.');
      return;
    }
    try {
      await changePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onNotify('Contraseña actualizada correctamente');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Error al cambiar contraseña');
    }
  };

  return (
    <div className="space-y-4">
      {/* CHANGE OWN PASSWORD */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3"
      >
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-amber-500" />
            Cambiar mi contraseña ({currentUser?.email})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Las contraseñas se almacenan encriptadas con bcrypt.
          </p>
        </div>

        {pwdError && <div className="text-xs text-rose-500 font-semibold">{pwdError}</div>}

        <div className="grid sm:grid-cols-3 gap-2">
          <input
            type="password"
            required
            value={pwdForm.currentPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
            placeholder="Contraseña actual"
            className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
          <input
            type="password"
            required
            value={pwdForm.newPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
            placeholder="Nueva contraseña (mín. 6)"
            className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
          <input
            type="password"
            required
            value={pwdForm.confirmPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
            placeholder="Confirmar nueva contraseña"
            className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold cursor-pointer"
        >
          Actualizar contraseña
        </button>
      </form>

      {/* MULTI-USER RBAC MANAGEMENT */}
      {currentUser?.role === 'admin' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-amber-500" />
              Usuarios y roles del sistema
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Crea accesos individuales para administradores, barberos o recepcionistas.
            </p>
          </div>

          {isStaticDemo ? (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
              La gestión multiusuario está activa en el servidor con PostgreSQL (Render). En modo
              estático (GitHub Pages) se usa solo el usuario demo local.
            </div>
          ) : loading ? (
            <div className="py-6 text-center text-xs text-zinc-400">Cargando usuarios...</div>
          ) : (
            <>
              <div className="space-y-2">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs"
                  >
                    <div>
                      <div className="font-bold text-zinc-900 dark:text-white flex items-center gap-2 flex-wrap">
                        {u.name}
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] uppercase font-bold">
                          {u.role}
                        </span>
                        {u.role === 'barber' && u.barberId && (
                          <span className="px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] font-semibold">
                            Barbero: {barbers.find((b) => b.id === u.barberId)?.name || u.barberId}
                          </span>
                        )}
                      </div>
                      <div className="text-zinc-500">{u.email}</div>
                    </div>

                    {u.id !== currentUser.id && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {u.role === 'barber' && (
                          <select
                            value={u.barberId || ''}
                            onChange={(e) => handleChangeUserBarber(u, e.target.value)}
                            className="px-2 py-1 text-[11px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 rounded-lg"
                            title="Cambiar barbero asociado"
                          >
                            <option value="">Sin barbero...</option>
                            {barbers.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => openResetModal(u)}
                          title="Asignar nueva contraseña"
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          Asignar clave
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                            u.active
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                          }`}
                        >
                          {u.active ? 'Activo' : 'Inactivo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {u.id === currentUser.id && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        <UserCheck className="w-3.5 h-3.5" /> Sesión actual
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleCreateUser}
                className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5"
              >
                <div className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Crear nuevo usuario
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    placeholder="Nombre"
                    className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                  <input
                    type="email"
                    required
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    placeholder="correo@ejemplo.com"
                    className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder="Contraseña (mín. 6)"
                    className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={newUser.role}
                      onChange={(e) =>
                        setNewUser({ ...newUser, role: e.target.value as UserRole })
                      }
                      className="flex-1 px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                    >
                      <option value="admin">Admin</option>
                      <option value="barber">Barbero</option>
                      <option value="receptionist">Recepción</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 font-bold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {newUser.role === 'barber' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Barbero asociado (solo verá su agenda e ingresos):
                    </label>
                    <select
                      required
                      value={newUser.barberId}
                      onChange={(e) => setNewUser({ ...newUser, barberId: e.target.value })}
                      className="px-3 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                    >
                      <option value="">Selecciona un barbero...</option>
                      {barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.role})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      )}
      {/* ASSIGN PASSWORD MODAL */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setResetTarget(null)}
        >
          <form
            onSubmit={handleAssignPassword}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-500" />
                  Asignar nueva clave
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {resetTarget.name} ({resetTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetError && <div className="text-xs text-rose-500 font-semibold">{resetError}</div>}

            <div className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Nueva contraseña (mín. 6 caracteres)
                  </label>
                  <button
                    type="button"
                    onClick={generateTempPassword}
                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    Generar clave temporal
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showResetPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="Ingresa la nueva clave"
                    className="w-full pr-10 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPwd((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Confirmar contraseña
                </label>
                <input
                  type={showResetPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  placeholder="Repite la nueva clave"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingReset}
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {savingReset ? 'Guardando...' : 'Asignar contraseña'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
