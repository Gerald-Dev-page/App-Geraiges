// src/pages/Odontologos.jsx
import { useState, useEffect, useCallback, useRef } from 'react';
import { Users, Phone, PlusCircle, Server, RefreshCw, Mail, Award, CheckCircle2, XCircle } from 'lucide-react';
import { fetchAppData, executeAction } from '../services/api';

const FORM_INITIAL = { nombre: '', telefono: '', email: '', especialidad: '' };

const checkIsActive = (val) => val === undefined || val === true || String(val).toLowerCase() === 'true';

export default function Odontologos() {
  const [odontologos, setOdontologos] = useState([]);
  const [formData, setFormData] = useState(FORM_INITIAL);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, text: '', type: 'success' });
  const toastTimeout = useRef(null);

  const mostrarToast = useCallback((text, type = 'success') => {
    setToast({ show: true, text, type });
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    toastTimeout.current = setTimeout(() => {
      setToast({ show: false, text: '', type: 'success' });
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeout.current) clearTimeout(toastTimeout.current);
    };
  }, []);

  const cargarOdontologos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAppData(true);
      setOdontologos(Array.isArray(data?.odontologos) ? data.odontologos : []);
    } catch {
      mostrarToast('Error conectando a la base de datos.', 'error');
      setOdontologos([]);
    } finally {
      setLoading(false);
    }
  }, [mostrarToast]);

  useEffect(() => {
    cargarOdontologos();
  }, [cargarOdontologos]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        nombre: formData.nombre.trim(),
        telefono: formData.telefono.trim(),
        email: formData.email.trim(),
        especialidad: formData.especialidad.trim(),
        activo: true
      };

      const response = await executeAction('insertOdontologo', payload);
      
      if (response?.status === 'success' || response?.result === 'success') {
        mostrarToast('Odontólogo registrado exitosamente.');
        setFormData(FORM_INITIAL);
        await cargarOdontologos();
      } else {
        throw new Error(response?.message || 'Error en el servidor');
      }
    } catch (error) {
      mostrarToast(error.message || 'Error al guardar. Verifique la conexión.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const activos = odontologos.filter(o => checkIsActive(o.activo)).length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] text-content-muted w-full md:ml-[220px] md:w-[calc(100%-220px)]">
        <div className="w-8 h-8 border-4 border-brand-bright/30 border-t-brand-bright rounded-full animate-spin" />
        <span className="font-medium animate-pulse text-sm">Sincronizando Odontólogos...</span>
      </div>
    );
  }

  return (
    <main className="w-full min-h-screen bg-dark-main px-4 py-6 md:ml-[220px] md:w-[calc(100%-220px)] md:p-8 animate-fade-in-up pb-24 md:pb-8">
      
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-content-heading tracking-tight mb-1">Gestión de Odontólogos</h1>
          <p className="text-content-muted text-sm font-medium">Visualizá y administrá la cartera de profesionales.</p>
        </div>
        <div className="flex items-center gap-2 bg-brand-bright/10 border border-brand-bright/20 text-brand-bright text-sm font-semibold px-4 py-2 rounded-lg shadow-sm-custom">
          <Users size={16} />
          <span>{activos} Registrados</span>
        </div>
      </header>

      {toast.show && (
        <div
          role="alert"
          aria-live="polite"
          className={`flex items-center gap-2.5 text-sm font-medium px-4 py-3 rounded-lg mb-6 animate-fade-in-up border shadow-sm-custom ${
            toast.type === 'error'
              ? 'bg-system-error/10 border-system-error/20 text-system-error'
              : 'bg-system-success/10 border-system-success/20 text-system-success'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          {toast.text}
        </div>
      )}

      <div className="flex items-center gap-2.5 bg-brand-bright/10 border border-brand-bright/20 text-brand-bright text-xs font-semibold px-4 py-3 rounded-lg mb-6 shadow-sm-custom">
        <Server size={16} className="animate-pulse" />
        <span>Conectado al motor de base de datos de Google Sheets.</span>
      </div>

      <section className="bg-dark-card rounded-xl border border-dark-border p-5 md:p-6 shadow-sm-custom mb-8">
        <h2 className="text-base font-bold text-content-heading mb-5 flex items-center gap-2 border-b border-dark-border pb-3">
          <PlusCircle size={18} className="text-brand" />
          Registrar Nuevo Profesional
        </h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="nombre" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                Nombre del Odontólogo o Clínica <span className="text-system-error">*</span>
              </label>
              <input
                id="nombre"
                name="nombre"
                type="text"
                className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors"
                placeholder="Ej: Dra. Andrea Arrua / Clínica Dental Cuyo"
                value={formData.nombre}
                onChange={handleChange}
                required
              />
            </div>
            
            <div className="space-y-1.5">
              <label htmlFor="especialidad" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                Especialidad
              </label>
              <input
                id="especialidad"
                name="especialidad"
                type="text"
                className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors"
                placeholder="Ej: Implantología, Ortodoncia"
                value={formData.especialidad}
                onChange={handleChange}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="telefono" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                Teléfono de Contacto <span className="text-system-error">*</span>
              </label>
              <input
                id="telefono"
                name="telefono"
                type="tel"
                className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors"
                placeholder="Ej: 2664123456"
                value={formData.telefono}
                onChange={handleChange}
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="email" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                Correo Electrónico
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors"
                placeholder="Ej: contacto@clinica.com"
                value={formData.email}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button 
              type="submit" 
              disabled={saving}
              className="flex items-center justify-center gap-2 w-full md:w-auto px-6 py-2.5 bg-brand hover:bg-brand-hover text-white text-sm font-medium rounded-lg transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm-custom active:scale-[0.98]"
            >
              {saving ? <RefreshCw size={18} className="animate-spin" /> : <PlusCircle size={18} />}
              {saving ? 'Guardando Registro...' : 'Registrar Profesional'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-dark-card rounded-xl border border-dark-border shadow-sm-custom overflow-hidden">
        <div className="p-5 md:p-6 border-b border-dark-border bg-dark-main/40">
          <h2 className="text-base font-bold text-content-heading flex items-center gap-2">
            <Users size={18} className="text-brand-bright" />
            Directorio de Profesionales
          </h2>
        </div>
        
        {odontologos.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center">
            <Users size={48} className="text-dark-border mb-3" />
            <p className="text-content-heading font-medium">No hay odontólogos registrados</p>
            <p className="text-content-muted text-sm mt-1">Utiliza el formulario superior para añadir el primer registro.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-dark-main text-[11px] text-content-muted uppercase tracking-wider font-semibold border-b border-dark-border">
                <tr>
                  <th className="py-4 px-5 whitespace-nowrap">ID</th>
                  <th className="py-4 px-5 whitespace-nowrap">Nombre / Clínica</th>
                  <th className="py-4 px-5 whitespace-nowrap hidden sm:table-cell">
                    <div className="flex items-center gap-1.5"><Award size={14} /> Especialidad</div>
                  </th>
                  <th className="py-4 px-5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5"><Phone size={14} /> Contacto</div>
                  </th>
                  <th className="py-4 px-5 whitespace-nowrap text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/60">
                {odontologos.map((o, index) => {
                  const isActive = checkIsActive(o.activo);
                  return (
                    <tr key={o.id_odontologo ?? index} className="hover:bg-dark-hover/70 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center bg-brand-bright/10 text-brand-bright px-2 py-1 rounded text-[10px] font-bold font-mono border border-brand-bright/20">
                          {o.id_odontologo ?? `O-${index + 1}`}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-medium text-content-heading whitespace-nowrap">
                        {o.nombre}
                      </td>
                      <td className="py-3.5 px-5 text-content-muted hidden sm:table-cell">
                        {o.especialidad ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-dark-main border border-dark-border">
                            {o.especialidad}
                          </span>
                        ) : (
                          <span className="italic opacity-50 text-xs">Sin especificar</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-content-muted whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-content-main font-medium">{o.telefono || '—'}</span>
                          {o.email && (
                            <span className="flex items-center gap-1 text-[11px] opacity-80">
                              <Mail size={10} /> {o.email}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide border ${
                            isActive
                              ? 'bg-system-success/10 text-system-success border-system-success/20'
                              : 'bg-system-error/10 text-system-error border-system-error/20'
                          }`}
                        >
                          {isActive ? 'ACTIVO' : 'INACTIVO'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}