import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Calendar, Clock, AlertTriangle, Image as ImageIcon,
  Briefcase, FileText, Search, CheckCircle2, XCircle, RefreshCw, X, ChevronDown, Filter, ChevronLeft, ChevronRight
} from 'lucide-react';
import { fetchAppData, executeAction } from '../services/api';

const formatPrice = (n) =>
  Number(n).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

const extractDriveId = (url) => {
  if (!url || typeof url !== 'string') return null;
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/,
    /id=([a-zA-Z0-9_-]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
};

const getImageUrls = (url) => {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) return null;
  if (url.includes('drive.google.com')) {
    const id = extractDriveId(url);
    if (id) return {
      thumb:   `https://lh3.googleusercontent.com/d/$${id}`,
      embed:   `https://drive.google.com/file/d/${id}/preview`,
    };
  }
  return { thumb: url, embed: url };
};

const ESTADOS_DISPONIBLES = ['Pendiente', 'En Proceso', 'Entregado'];

const ESTADO_STYLES = {
  'ENTREGADO':  { select: 'bg-slate-100 text-slate-500 border-slate-300',                  dot: 'bg-slate-400'        },
  'EN PROCESO': { select: 'bg-brand-bright/10 text-brand-bright border-brand-bright/40',      dot: 'bg-brand-bright'     },
  'TERMINADO':  { select: 'bg-system-success/10 text-system-success border-system-success/40', dot: 'bg-system-success'   },
  'DEFAULT':    { select: 'bg-system-warning/10 text-system-warning border-system-warning/40', dot: 'bg-system-warning'   },
};

const getStatusStyle = (status) => {
  const s = String(status).toUpperCase();
  if (s.includes('ENTREGADO'))                    return ESTADO_STYLES['ENTREGADO'];
  if (s.includes('PROCESO') || s.includes('LAB')) return ESTADO_STYLES['EN PROCESO'];
  if (s.includes('TERMINADO'))                    return ESTADO_STYLES['TERMINADO'];
  return ESTADO_STYLES['DEFAULT'];
};

const parseDate = (dateStr) => {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? null : parsed;
};

const getDaysDiff = (dateStr) => {
  const targetDate = parseDate(dateStr);
  if (!targetDate) return Infinity;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  targetDate.setHours(0, 0, 0, 0);
  return Math.ceil((targetDate - today) / 86400000);
};

const calculateUrgency = (dateStr, estado) => {
  if (String(estado).toUpperCase().includes('ENTREGADO')) {
    return { text: 'Entregado', bg: 'bg-slate-50', border: 'border-slate-200', textClass: 'text-slate-400', icon: CheckCircle2 };
  }
  
  const diffDays = getDaysDiff(dateStr);

  if (diffDays === Infinity) {
    return { text: 'Sin Fecha', bg: 'bg-slate-50', border: 'border-slate-200', textClass: 'text-slate-400', icon: Calendar };
  }

  if (diffDays < 0)   return { text: `Atrasado ${Math.abs(diffDays)}d`, bg: 'bg-system-error/10',   border: 'border-system-error/50',   textClass: 'text-system-error font-bold',   icon: AlertTriangle };
  if (diffDays === 0) return { text: 'Entrega Hoy',                     bg: 'bg-system-error/10',   border: 'border-system-error/50',   textClass: 'text-system-error font-bold',   icon: AlertTriangle };
  if (diffDays <= 2)  return { text: `Faltan ${diffDays}d`,             bg: 'bg-system-warning/10', border: 'border-system-warning/50', textClass: 'text-system-warning font-bold', icon: Clock };
  
  return               { text: `Faltan ${diffDays}d`,                   bg: 'bg-brand-bright/8',    border: 'border-brand-bright/30',   textClass: 'text-brand-bright',             icon: Calendar };
};

const sortTrabajos = (list) =>
  [...list].sort((a, b) => {
    const aEnt = String(a.estado).toUpperCase().includes('ENTREGADO') ? 1 : 0;
    const bEnt = String(b.estado).toUpperCase().includes('ENTREGADO') ? 1 : 0;
    if (aEnt !== bEnt) return aEnt - bEnt;
    const dA = parseDate(a.fecha_entrega) ?? new Date('9999-12-31');
    const dB = parseDate(b.fecha_entrega) ?? new Date('9999-12-31');
    return dA - dB;
  });

function ImageLightbox({ urls, onClose }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center p-6 cursor-zoom-out animate-fade-in-up"
      onClick={onClose}
    >
      <button
        className="absolute top-5 right-5 text-white/60 hover:text-white bg-white/10 hover:bg-white/20 p-2.5 rounded-full transition-all z-10"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
      >
        <X size={20} />
      </button>

      <div
        className="relative w-full max-w-2xl cursor-default"
        style={{ height: '80vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <iframe
          src={urls.embed}
          className="w-full h-full rounded-xl border border-white/10 shadow-2xl bg-dark-card"
          allow="autoplay"
          title="Vista previa imagen"
        />
      </div>

      <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/25 text-[11px] select-none">
        ESC o click fuera para cerrar
      </p>
    </div>
  );
}

export default function HistorialEntregas() {
  const [trabajos, setTrabajos]           = useState([]);
  const [loading, setLoading]             = useState(true);
  const [searchTerm, setSearchTerm]       = useState('');
  const [filterEstado, setFilterEstado]   = useState('Todos');
  const [itemsPerPage, setItemsPerPage]   = useState(9);
  const [currentPage, setCurrentPage]     = useState(1);
  const [updatingId, setUpdatingId]       = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [toast, setToast]                 = useState({ show: false, text: '', type: 'success' });
  const toastTimeout                      = useRef(null);

  const mostrarToast = useCallback((text, type = 'success') => {
    setToast({ show: true, text, type });
    clearTimeout(toastTimeout.current);
    toastTimeout.current = setTimeout(() => setToast({ show: false, text: '', type: 'success' }), 4000);
  }, []);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAppData(true);
      const ordenes = Array.isArray(data?.trabajos) ? data.trabajos : [];
      setTrabajos(sortTrabajos(ordenes));
    } catch {
      mostrarToast('Error al conectar con la base de datos.', 'error');
    } finally {
      setLoading(false);
    }
  }, [mostrarToast]);

  useEffect(() => {
    cargarDatos();
    return () => clearTimeout(toastTimeout.current);
  }, [cargarDatos]);

  // Resetear paginación al cambiar filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterEstado, itemsPerPage]);

  const handleStatusChange = async (id_trabajo, newEstado) => {
    setUpdatingId(id_trabajo);
    try {
      const t = trabajos.find((t) => t.id_trabajo === id_trabajo);
      const payload = {
        id_trabajo,
        estado:        newEstado,
        odontologo:    t.odontologo    || '',
        fecha_inicio:  t.fecha_inicio  || '',
        fecha_entrega: t.fecha_entrega || '',
        paciente:      t.paciente      || '',
        material:      t.material      || '',
        tipo_trabajo:  t.tipo_trabajo  || '',
        pieza:         t.pieza         || '',
        elementos:     t.elementos     || '',
        escaneo:       t.escaneo       || '',
        modelo:        t.modelo        || '',
        tomografia:    t.tomografia    || '',
        color:         t.color         || '',
        observaciones: t.observaciones || '',
        valor_trabajo: t.valor_trabajo || 0,
        adelanto:      t.adelanto      || 0,
      };
      const response = await executeAction('updateTrabajo', payload);
      if (response?.status === 'success' || response?.result === 'updated') {
        setTrabajos((prev) =>
          sortTrabajos(prev.map((item) => item.id_trabajo === id_trabajo ? { ...item, estado: newEstado } : item))
        );
        mostrarToast('Estado actualizado correctamente.');
      } else {
        throw new Error();
      }
    } catch {
      mostrarToast('Error al actualizar el estado.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredTrabajos = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return trabajos.filter((t) => {
      const matchesSearch = 
        (t.odontologo?.toLowerCase() ?? '').includes(term) ||
        (t.paciente?.toLowerCase()   ?? '').includes(term) ||
        (t.id_trabajo?.toLowerCase() ?? '').includes(term);
      
      const matchesEstado = filterEstado === 'Todos' || t.estado === filterEstado;

      return matchesSearch && matchesEstado;
    });
  }, [trabajos, searchTerm, filterEstado]);

  const stats = useMemo(() => {
    let pendientes = 0, enProceso = 0, entregados = 0, criticos = 0;
    trabajos.forEach(t => {
      const est = String(t.estado).toUpperCase();
      if (est.includes('PENDIENTE')) pendientes++;
      else if (est.includes('PROCESO') || est.includes('LAB')) enProceso++;
      else if (est.includes('ENTREGADO')) entregados++;

      if (!est.includes('ENTREGADO')) {
        const diff = getDaysDiff(t.fecha_entrega);
        if (diff <= 0) criticos++;
      }
    });
    return { total: trabajos.length, pendientes, enProceso, entregados, criticos };
  }, [trabajos]);

  const totalPages = Math.ceil(filteredTrabajos.length / itemsPerPage) || 1;
  const paginatedTrabajos = filteredTrabajos.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] text-content-muted w-full md:ml-[220px] md:w-[calc(100%-220px)]">
        <div className="w-8 h-8 border-4 border-brand-bright/30 border-t-brand-bright rounded-full animate-spin" />
        <span className="font-medium animate-pulse text-sm">Cargando panel de historial...</span>
      </div>
    );
  }

  return (
    <main className="w-full min-h-screen bg-dark-main px-4 py-6 md:ml-[220px] md:w-[calc(100%-220px)] md:p-8 animate-fade-in-up pb-24 md:pb-8">

      {selectedImage && (
        <ImageLightbox urls={selectedImage} onClose={() => setSelectedImage(null)} />
      )}

      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-content-heading tracking-tight mb-1">Historial y Entregas</h1>
          <p className="text-content-muted text-sm font-medium">Seguimiento de órdenes y plazos de entrega.</p>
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

      {/* Tarjetas de Estadísticas Rápidas */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <div className="bg-dark-card border border-dark-border rounded-xl p-3 flex items-center gap-3 shadow-sm-custom">
          <div className="w-10 h-10 rounded-lg bg-brand-bright/10 text-brand-bright flex items-center justify-center shrink-0">
            <Briefcase size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-content-muted uppercase tracking-wider">Órdenes</p>
            <p className="text-lg font-extrabold text-content-heading leading-tight">{stats.total}</p>
          </div>
        </div>
        <div className="bg-dark-card border border-dark-border rounded-xl p-3 flex items-center gap-3 shadow-sm-custom">
          <div className="w-10 h-10 rounded-lg bg-system-warning/10 text-system-warning flex items-center justify-center shrink-0">
            <Clock size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-content-muted uppercase tracking-wider">Pendientes</p>
            <p className="text-lg font-extrabold text-content-heading leading-tight">{stats.pendientes}</p>
          </div>
        </div>
        <div className="bg-dark-card border border-dark-border rounded-xl p-3 flex items-center gap-3 shadow-sm-custom">
          <div className="w-10 h-10 rounded-lg bg-brand-bright/10 text-brand-bright flex items-center justify-center shrink-0">
            <RefreshCw size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-content-muted uppercase tracking-wider">En Proceso</p>
            <p className="text-lg font-extrabold text-content-heading leading-tight">{stats.enProceso}</p>
          </div>
        </div>
        <div className="bg-dark-card border border-dark-border rounded-xl p-3 flex items-center gap-3 shadow-sm-custom">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-content-muted uppercase tracking-wider">Entregados</p>
            <p className="text-lg font-extrabold text-content-heading leading-tight">{stats.entregados}</p>
          </div>
        </div>
        <div className="bg-dark-card border border-system-error/40 rounded-xl p-3 flex items-center gap-3 shadow-sm-custom bg-system-error/5 col-span-2 md:col-span-1">
          <div className="w-10 h-10 rounded-lg bg-system-error/20 text-system-error flex items-center justify-center shrink-0">
            <AlertTriangle size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-system-error uppercase tracking-wider">Críticos</p>
            <p className="text-lg font-extrabold text-system-error leading-tight">{stats.criticos}</p>
          </div>
        </div>
      </div>

      {/* Buscador y Filtros */}
      <div className="bg-dark-card border border-dark-border rounded-xl p-4 shadow-sm-custom mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted" />
          <input
            type="text"
            placeholder="Buscar por ID, Odontólogo o Paciente..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors"
          />
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-40 shrink-0">
            <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted pointer-events-none" />
            <select
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
              className="w-full pl-8 pr-8 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm font-medium text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand appearance-none cursor-pointer"
            >
              <option value="Todos">Todos los estados</option>
              {ESTADOS_DISPONIBLES.map(est => <option key={est} value={est}>{est}</option>)}
            </select>
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted pointer-events-none" />
          </div>
          <select
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
            className="w-24 px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm font-medium text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand appearance-none cursor-pointer text-center"
          >
            <option value={9}>9 filas</option>
            <option value={18}>18 filas</option>
          </select>
        </div>
      </div>

      {paginatedTrabajos.length === 0 ? (
        <div className="bg-dark-card border border-dark-border rounded-xl p-10 text-center flex flex-col items-center shadow-sm-custom">
          <FileText size={48} className="text-dark-border mb-3" />
          <p className="text-content-heading font-medium">No se encontraron órdenes</p>
          <p className="text-content-muted text-sm mt-1">Ajusta los filtros para ver más resultados.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {paginatedTrabajos.map((t) => {
            const urgency     = calculateUrgency(t.fecha_entrega, t.estado);
            const statusStyle = getStatusStyle(t.estado || 'Pendiente');
            const imgUrls     = getImageUrls(t.fotos);
            const UrgencyIcon = urgency.icon;
            const isUpdating  = updatingId === t.id_trabajo;

            return (
              <div
                key={t.id_trabajo}
                className={`flex flex-col bg-dark-card border-2 rounded-2xl overflow-hidden shadow-sm-custom transition-all duration-300 hover:shadow-md-custom hover:-translate-y-1 ${urgency.border}`}
              >
                <div className={`px-4 py-2.5 flex items-center justify-between ${urgency.bg}`}>
                  <span className="font-mono text-[10px] font-bold text-content-muted bg-white/60 px-2 py-0.5 rounded border border-dark-border/50 tracking-wide">
                    {t.id_trabajo}
                  </span>
                  <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${urgency.textClass}`}>
                    <UrgencyIcon size={13} />
                    {urgency.text}
                  </div>
                </div>

                <div className="p-4 flex gap-4">
                  <div
                    className={`w-[88px] h-[88px] shrink-0 rounded-xl overflow-hidden border-2 border-dark-border bg-dark-main relative group ${imgUrls ? 'cursor-zoom-in' : ''}`}
                    onClick={() => imgUrls && setSelectedImage(imgUrls)}
                  >
                    {imgUrls ? (
                      <>
                        <img
                          src={imgUrls.thumb}
                          alt={`Ref. ${t.id_trabajo}`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                          crossOrigin="anonymous"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.nextElementSibling?.classList.remove('hidden');
                          }}
                        />
                        <div className="hidden absolute inset-0 flex-col items-center justify-center bg-dark-main text-content-muted opacity-50">
                          <ImageIcon size={20} />
                          <span className="text-[8px] mt-1 uppercase font-bold">Sin acceso</span>
                        </div>
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors duration-300 flex items-center justify-center">
                          <Search size={16} className="text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full text-content-muted opacity-30">
                        <ImageIcon size={22} />
                        <span className="text-[8px] mt-1 uppercase font-bold">Sin foto</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col flex-1 min-w-0 gap-2">
                    <div className="space-y-1">
                      <p className="text-[12px] text-content-main truncate flex items-baseline gap-1">
                        <span className="text-[9px] font-bold text-content-muted uppercase tracking-wider shrink-0">Odontólogo</span>
                        <span className="font-semibold truncate">{t.odontologo || '—'}</span>
                      </p>
                      <p className="text-[12px] text-content-main truncate flex items-baseline gap-1">
                        <span className="text-[9px] font-bold text-content-muted uppercase tracking-wider shrink-0">Paciente</span>
                        <span className="font-semibold truncate">{t.paciente || '—'}</span>
                      </p>
                    </div>

                    <div className="bg-dark-main/80 border border-dark-border rounded-lg p-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                      {[
                        { label: 'Servicio', value: t.tipo_trabajo },
                        { label: 'Material', value: t.material },
                        { label: 'Pieza(s)', value: t.pieza },
                        { label: 'Color',    value: t.color },
                      ].map(({ label, value }) => (
                        <div key={label} className="flex flex-col">
                          <span className="text-[8px] font-bold text-content-muted uppercase tracking-wider">{label}</span>
                          <span className="text-[11px] font-medium text-content-main truncate">{value || '—'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-auto px-4 py-3 border-t border-dark-border/60 flex items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-[165px]">
                    {isUpdating ? (
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-brand-bright bg-brand-bright/10 border border-brand-bright/30 px-3 py-2 rounded-full">
                        <RefreshCw size={12} className="animate-spin shrink-0" />
                        Actualizando...
                      </div>
                    ) : (
                      <>
                        <div className={`absolute left-3 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full shrink-0 ${statusStyle.dot}`} />
                        <select
                          value={t.estado || 'Pendiente'}
                          onChange={(e) => handleStatusChange(t.id_trabajo, e.target.value)}
                          className={`w-full appearance-none cursor-pointer outline-none text-[11px] font-bold pl-6 pr-7 py-2 border rounded-full tracking-wide transition-all focus:ring-2 focus:ring-brand-bright/40 ${statusStyle.select}`}
                        >
                          {ESTADOS_DISPONIBLES.map((est) => (
                            <option key={est} value={est} className="bg-white text-slate-800 font-semibold">
                              {est}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none opacity-60" />
                      </>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[8px] font-bold text-content-muted uppercase tracking-wider mb-0.5">Saldo</p>
                    <p className={`text-[14px] font-extrabold tabular-nums leading-none ${Number(t.saldo) > 0 ? 'text-system-error' : 'text-system-success'}`}>
                      {formatPrice(t.saldo || 0)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-6 p-4 border border-dark-border rounded-xl bg-dark-card flex items-center justify-between shadow-sm-custom">
          <span className="text-[11px] font-medium text-content-muted uppercase tracking-wider">
            Página {currentPage} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-dark-border text-content-main hover:bg-dark-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-dark-border text-content-main hover:bg-dark-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}