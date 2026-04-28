import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  ClipboardList, User, Calendar, PlusCircle, Upload, 
  CheckSquare, Server, RefreshCw, CheckCircle2, XCircle,
  Search, Filter, ChevronLeft, ChevronRight
} from 'lucide-react';
import { fetchAppData, executeAction } from '../services/api';

const MATERIALES = ['Zirconio', 'Disilicato', 'PMMA', 'Metal Cerámica', 'Acrílico', 'Otro'];
const TIPOS_TRABAJO = ['Coronas', 'Carillas', 'Puente', 'Implantes', 'Placa', 'Perno', 'Reparación'];
const ESTADOS_FILTRO = ['Todos', 'Pendiente', 'En Proceso', 'Entregado'];

const todayStr = new Date().toISOString().split('T')[0];

const FORM_INITIAL = {
  odontologo: '', paciente: '', fecha_inicio: todayStr, fecha_entrega: '',
  material: '', tipo_trabajo: '', pieza: '', elementos: 1, color: '',
  fotos: false, escaneo: false, modelo: false, tomografia: false,
  observaciones: '', valor_trabajo: '', adelanto: '', saldo: 0,
  fotoBase64: null, estado: 'Pendiente'
};

const formatPrice = (n) => 
  Number(n).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

const getStatusConfig = (status) => {
  const s = String(status).toUpperCase();
  if (s.includes('ENTREGADO')) return 'bg-content-muted/15 text-content-muted border-content-muted/30';
  if (s.includes('LAB') || s.includes('PROCESO')) return 'bg-brand-bright/15 text-brand-bright border-brand-bright/30';
  if (s.includes('TERMINADO')) return 'bg-system-success/15 text-system-success border-system-success/30';
  return 'bg-system-warning/15 text-system-warning border-system-warning/30';
};

export default function Trabajos() {
  const [trabajos, setTrabajos] = useState([]);
  const [odontologos, setOdontologos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fileName, setFileName] = useState('');
  const [formData, setFormData] = useState(FORM_INITIAL);
  const [toast, setToast] = useState({ show: false, text: '', type: 'success' });
  const toastTimeout = useRef(null);

  // Estados para filtros y paginación
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);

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

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAppData(true);
      setTrabajos(Array.isArray(data?.trabajos) ? data.trabajos : []);
      setOdontologos(Array.isArray(data?.odontologos) ? data.odontologos : []);
    } catch {
      mostrarToast('Error al sincronizar con Google Sheets.', 'error');
    } finally {
      setLoading(false);
    }
  }, [mostrarToast]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Resetear página al cambiar filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterEstado, rowsPerPage]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let next = { ...formData, [name]: type === 'checkbox' ? checked : value };

    if (name === 'valor_trabajo' || name === 'adelanto') {
      const valor = parseFloat(next.valor_trabajo) || 0;
      const adelanto = parseFloat(next.adelanto) || 0;
      next.saldo = valor - adelanto;
    }
    
    if (name === 'fecha_inicio' && next.fecha_entrega && next.fecha_entrega < value) {
      next.fecha_entrega = value;
    }

    setFormData(next);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result.replace("data:", "").replace(/^.+,/, "");
        setFormData(prev => ({ ...prev, fotoBase64: base64String }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.odontologo || !formData.paciente) return;

    setSaving(true);
    try {
      const payload = {
        ...formData,
        valor_trabajo: parseFloat(formData.valor_trabajo) || 0,
        adelanto: parseFloat(formData.adelanto) || 0,
        elementos: parseInt(formData.elementos) || 1,
      };

      const response = await executeAction('insertTrabajo', payload);
      
      if (response?.status === 'success' || response?.result === 'success') {
        mostrarToast('Orden generada y guardada correctamente.');
        setFormData(FORM_INITIAL);
        setFileName('');
        await cargarDatos();
      } else {
        throw new Error('Respuesta inválida del servidor');
      }
    } catch (error) {
      mostrarToast('Error al generar la orden. Verifique la conexión.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Lógica de Filtrado y Paginación
  const filteredTrabajos = useMemo(() => {
    return trabajos
      .filter(t => {
        const matchesSearch = 
          (t.odontologo?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
          (t.paciente?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
          (t.id_trabajo?.toLowerCase() || '').includes(searchTerm.toLowerCase());
        
        const matchesEstado = filterEstado === 'Todos' || t.estado === filterEstado;

        return matchesSearch && matchesEstado;
      })
      .sort((a, b) => new Date(b.fecha_inicio || 0) - new Date(a.fecha_inicio || 0));
  }, [trabajos, searchTerm, filterEstado]);

  const totalPages = Math.ceil(filteredTrabajos.length / rowsPerPage) || 1;
  const paginatedTrabajos = filteredTrabajos.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] text-content-muted w-full md:ml-[220px] md:w-[calc(100%-220px)]">
        <div className="w-8 h-8 border-4 border-brand-bright/30 border-t-brand-bright rounded-full animate-spin" />
        <span className="font-medium animate-pulse text-sm">Sincronizando Laboratorio...</span>
      </div>
    );
  }

  return (
    <main className="w-full min-h-screen bg-dark-main px-4 py-6 md:ml-[220px] md:w-[calc(100%-220px)] md:p-8 animate-fade-in-up pb-24 md:pb-8">
      
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-content-heading tracking-tight mb-1">Nueva Orden</h1>
          <p className="text-content-muted text-sm font-medium">Carga de nuevos trabajos al laboratorio.</p>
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
        <span>Sincronizado con Google Sheets. Modificaciones de estado en panel de Entregas.</span>
      </div>

      <section className="bg-dark-card rounded-xl border border-dark-border p-5 md:p-6 shadow-sm-custom mb-8">
        <h2 className="text-base font-bold text-content-heading mb-6 flex items-center gap-2 border-b border-dark-border pb-3">
          <PlusCircle size={18} className="text-brand" />
          Registrar Nueva Orden de Laboratorio
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-8">
          <div>
            <h3 className="text-[11px] font-bold text-content-muted uppercase tracking-wider mb-4 flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-dark-main border border-dark-border flex items-center justify-center text-content-main">1</span>
              Datos Generales
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="odontologo" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Odontólogo <span className="text-system-error">*</span>
                </label>
                <select 
                  id="odontologo" 
                  name="odontologo" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors cursor-pointer" 
                  value={formData.odontologo} 
                  onChange={handleChange} 
                  required
                >
                  <option value="" disabled>Seleccionar...</option>
                  {odontologos.filter(o => o.activo !== false).map((o, i) => (
                    <option key={o.id_odontologo || i} value={o.nombre}>{o.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="paciente" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Paciente <span className="text-system-error">*</span>
                </label>
                <input 
                  id="paciente" 
                  name="paciente" 
                  type="text" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                  placeholder="Apellido, Nombre" 
                  value={formData.paciente} 
                  onChange={handleChange} 
                  required 
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fecha_inicio" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Fecha Inicio <span className="text-system-error">*</span>
                </label>
                <input 
                  id="fecha_inicio" 
                  name="fecha_inicio" 
                  type="date" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                  value={formData.fecha_inicio} 
                  onChange={handleChange} 
                  required 
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fecha_entrega" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Posible Entrega <span className="text-system-error">*</span>
                </label>
                <input 
                  id="fecha_entrega" 
                  name="fecha_entrega" 
                  type="date"
                  min={formData.fecha_inicio || todayStr}
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                  value={formData.fecha_entrega} 
                  onChange={handleChange} 
                  required 
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold text-content-muted uppercase tracking-wider mb-4 flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-dark-main border border-dark-border flex items-center justify-center text-content-main">2</span>
              Especificaciones Clínicas
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-5">
              <div className="space-y-1.5 lg:col-span-1">
                <label htmlFor="material" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Material <span className="text-system-error">*</span>
                </label>
                <select 
                  id="material" 
                  name="material" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors cursor-pointer" 
                  value={formData.material} 
                  onChange={handleChange} 
                  required
                >
                  <option value="" disabled>Seleccionar...</option>
                  {MATERIALES.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="space-y-1.5 lg:col-span-1">
                <label htmlFor="tipo_trabajo" className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Trabajo <span className="text-system-error">*</span>
                </label>
                <select 
                  id="tipo_trabajo" 
                  name="tipo_trabajo" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors cursor-pointer" 
                  value={formData.tipo_trabajo} 
                  onChange={handleChange} 
                  required
                >
                  <option value="" disabled>Seleccionar...</option>
                  {TIPOS_TRABAJO.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1.5 lg:col-span-1">
                <label htmlFor="pieza" className="text-xs font-semibold text-content-muted uppercase tracking-wide">Pieza(s)</label>
                <input 
                  id="pieza" 
                  name="pieza" 
                  type="text" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                  placeholder="Ej: 11, 12" 
                  value={formData.pieza} 
                  onChange={handleChange} 
                />
              </div>
              <div className="space-y-1.5 lg:col-span-1">
                <label htmlFor="elementos" className="text-xs font-semibold text-content-muted uppercase tracking-wide">N° Elem.</label>
                <input 
                  id="elementos" 
                  name="elementos" 
                  type="number" 
                  min="1" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                  value={formData.elementos} 
                  onChange={handleChange} 
                />
              </div>
              <div className="space-y-1.5 lg:col-span-1">
                <label htmlFor="color" className="text-xs font-semibold text-content-muted uppercase tracking-wide">Color</label>
                <input 
                  id="color" 
                  name="color" 
                  type="text" 
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                  placeholder="Ej: A3" 
                  value={formData.color} 
                  onChange={handleChange} 
                />
              </div>
            </div>
          </div>

          <div className="bg-dark-main border border-dark-border rounded-xl p-5">
            <h3 className="text-[11px] font-bold text-content-muted uppercase tracking-wider mb-4 flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-dark-card border border-dark-border flex items-center justify-center text-content-main">3</span>
              Archivos y Requisitos
            </h3>
            <div className="flex flex-col md:flex-row gap-6">
              <div className="grid grid-cols-2 gap-3 md:w-1/2">
                {['fotos', 'escaneo', 'modelo', 'tomografia'].map(req => (
                  <label key={req} className="flex items-center gap-2.5 cursor-pointer p-2.5 rounded-lg hover:bg-dark-hover transition-colors border border-transparent hover:border-dark-border">
                    <input 
                      type="checkbox" 
                      name={req} 
                      checked={formData[req]} 
                      onChange={handleChange} 
                      className="w-4 h-4 rounded border-dark-border text-brand focus:ring-brand accent-brand cursor-pointer" 
                    />
                    <span className="text-sm font-medium text-content-main capitalize">{req}</span>
                  </label>
                ))}
              </div>

              <div className="md:w-1/2 flex flex-col gap-2">
                <label className="flex flex-col items-center justify-center gap-2 w-full h-[84px] border-2 border-dashed border-dark-border rounded-lg bg-dark-card cursor-pointer hover:border-brand-bright/50 hover:bg-dark-hover transition-all group">
                  <Upload size={18} className="text-content-muted group-hover:text-brand-bright transition-colors" />
                  <span className="text-xs font-medium text-content-muted group-hover:text-content-main transition-colors">
                    {fileName ? fileName : 'Subir imagen de referencia (.jpg, .png)'}
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                {formData.fotoBase64 && (
                  <span className="text-[11px] text-system-success font-semibold flex items-center gap-1 mt-1">
                    <CheckCircle2 size={12} /> Imagen cargada y optimizada
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="observaciones" className="text-xs font-semibold text-content-muted uppercase tracking-wide">Observaciones (Opcional)</label>
            <textarea 
              id="observaciones" 
              name="observaciones" 
              className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors min-h-[80px] resize-y" 
              placeholder="Detalles adicionales, indicaciones del odontólogo..." 
              value={formData.observaciones} 
              onChange={handleChange} 
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 bg-gradient-to-br from-dark-main to-dark-hover border border-dark-border rounded-xl p-6 shadow-sm-custom">
            <div className="space-y-1.5">
              <label htmlFor="valor_trabajo" className="text-[11px] font-bold text-content-muted uppercase tracking-wider">Valor de Trabajo (ARS) <span className="text-system-error">*</span></label>
              <input 
                id="valor_trabajo" 
                name="valor_trabajo" 
                type="number" 
                min="0"
                className="w-full px-3 py-2.5 bg-dark-card border border-dark-border rounded-lg text-sm font-bold text-brand focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                placeholder="0" 
                value={formData.valor_trabajo} 
                onChange={handleChange} 
                required 
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adelanto" className="text-[11px] font-bold text-content-muted uppercase tracking-wider">Adelanto (ARS)</label>
              <input 
                id="adelanto" 
                name="adelanto" 
                type="number" 
                min="0"
                className="w-full px-3 py-2.5 bg-dark-card border border-dark-border rounded-lg text-sm font-bold text-system-success focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors" 
                placeholder="0" 
                value={formData.adelanto} 
                onChange={handleChange} 
              />
            </div>
            <div className="flex flex-col justify-center sm:pl-4 sm:border-l border-dark-border">
              <span className="text-[11px] font-bold text-content-muted uppercase tracking-wider mb-1">Saldo Pendiente</span>
              <span className={`text-2xl font-extrabold tracking-tight ${formData.saldo > 0 ? 'text-system-error' : 'text-content-heading'}`}>
                {formatPrice(formData.saldo)}
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || !formData.odontologo || !formData.paciente}
              className="flex items-center justify-center gap-2 w-full sm:w-auto px-8 py-3 bg-brand hover:bg-brand-hover text-white text-sm font-semibold rounded-lg transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm-custom active:scale-[0.98]"
            >
              {saving ? <RefreshCw size={18} className="animate-spin" /> : <CheckSquare size={18} />}
              {saving ? 'Procesando Orden...' : 'Confirmar Orden'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-dark-card rounded-xl border border-dark-border shadow-sm-custom overflow-hidden">
        
        {/* Encabezado y Filtros */}
        <div className="p-4 md:p-6 border-b border-dark-border bg-dark-main/40 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-content-heading flex items-center gap-2">
              <ClipboardList size={18} className="text-brand-bright" />
              Directorio de Órdenes
            </h2>
            <span className="text-xs font-semibold text-content-muted bg-dark-main border border-dark-border px-2.5 py-1 rounded-md">
              {filteredTrabajos.length} resultados
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted" />
              <input
                type="text"
                placeholder="Buscar paciente, odontólogo o ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors"
              />
            </div>
            
            <div className="flex gap-3">
              <div className="relative flex-1 sm:w-40 shrink-0">
                <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted pointer-events-none" />
                <select
                  value={filterEstado}
                  onChange={(e) => setFilterEstado(e.target.value)}
                  className="w-full pl-8 pr-4 py-2 bg-dark-main border border-dark-border rounded-lg text-sm font-medium text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand appearance-none cursor-pointer"
                >
                  {ESTADOS_FILTRO.map(est => <option key={est} value={est}>{est}</option>)}
                </select>
              </div>
              
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="w-20 px-3 py-2 bg-dark-main border border-dark-border rounded-lg text-sm font-medium text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand appearance-none cursor-pointer text-center"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
              </select>
            </div>
          </div>
        </div>
        
        {paginatedTrabajos.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center">
            <ClipboardList size={48} className="text-dark-border mb-3" />
            <p className="text-content-heading font-medium">No hay órdenes para mostrar</p>
            <p className="text-content-muted text-sm mt-1">Ajusta los filtros o crea una nueva orden.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-dark-main text-[11px] text-content-muted uppercase tracking-wider font-semibold border-b border-dark-border">
                <tr>
                  <th className="py-4 px-5 whitespace-nowrap">ID</th>
                  <th className="py-4 px-5 whitespace-nowrap">Odontólogo / Paciente</th>
                  <th className="py-4 px-5 whitespace-nowrap">Detalle Clínico</th>
                  <th className="py-4 px-5 whitespace-nowrap">Entrega</th>
                  <th className="py-4 px-5 whitespace-nowrap text-right">Saldo</th>
                  <th className="py-4 px-5 whitespace-nowrap text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/60">
                {paginatedTrabajos.map(t => {
                  const badgeClass = getStatusConfig(t.estado || 'Pendiente');
                  
                  return (
                    <tr key={t.id_trabajo} className="hover:bg-dark-hover/70 transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center bg-dark-main border border-dark-border text-content-muted px-2 py-1 rounded text-[10px] font-bold font-mono">
                          {t.id_trabajo}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-content-heading">{t.odontologo}</span>
                          <span className="text-xs font-medium text-content-muted flex items-center gap-1.5">
                            <User size={12} className="opacity-70" /> {t.paciente}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium text-content-main">
                            {t.tipo_trabajo} <span className="opacity-70 font-normal">({t.material})</span>
                          </span>
                          <span className="text-[11px] text-content-muted tracking-wide">
                            Pz: {t.pieza || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-content-muted text-xs font-medium whitespace-nowrap">
                        {t.fecha_entrega ? String(t.fecha_entrega).split('T')[0] : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span className={`font-bold tabular-nums ${Number(t.saldo) > 0 ? 'text-system-error' : 'text-content-muted'}`}>
                          {formatPrice(Math.max(0, t.saldo || 0))}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center justify-center text-[10px] font-bold px-2.5 py-1 border rounded-full tracking-wide ${badgeClass}`}>
                          {t.estado || 'PENDIENTE'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-dark-border bg-dark-main flex items-center justify-between">
            <span className="text-[11px] font-medium text-content-muted uppercase tracking-wider">
              Página {currentPage} de {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-md border border-dark-border text-content-main hover:bg-dark-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-md border border-dark-border text-content-main hover:bg-dark-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}