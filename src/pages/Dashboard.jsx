import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  TrendingUp, TrendingDown, DollarSign,
  ClipboardList, AlertCircle, BarChart2,
  FileDown, Calendar, Server, Activity,
  ChevronLeft, ChevronRight, AlertTriangle, Clock, Filter
} from 'lucide-react';
import { fetchAppData } from '../services/api';

const toDateStr = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
  return Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24));
};

const formatPrice = (n) =>
  Number(n).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

const ESTADO_CONFIG = {
  'Pendiente':  { bg: 'bg-system-warning/15', text: 'text-system-warning', dot: 'bg-system-warning' },
  'En Proceso': { bg: 'bg-brand-bright/15',   text: 'text-brand-bright',   dot: 'bg-brand-bright' },
  'Entregado':  { bg: 'bg-content-muted/15',  text: 'text-content-muted',  dot: 'bg-content-muted' },
};

const TOP_COLORS = ['#3FA7D6', '#34D399', '#FBBF24', '#64748B'];

const INPUT_CLASSES = "bg-dark-main border border-dark-border rounded-lg px-3 py-2 text-content-main text-sm font-medium outline-none cursor-pointer transition-colors focus:border-brand focus:ring-1 focus:ring-brand shadow-sm print:hidden";

const hoy = new Date();
const hoyStr = toDateStr(hoy);
const primerDiaMes = toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1));

export default function Dashboard() {
  const [trabajos, setTrabajos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tipoFiltro, setTipoFiltro] = useState('dia');
  const [fechaSeleccionada, setFechaSel] = useState(hoyStr);
  const [fechaInicio, setFechaInicio] = useState(primerDiaMes);
  const [fechaFin, setFechaFin] = useState(hoyStr);

  // Estados locales para la tabla de Prioridad
  const [tblEstado, setTblEstado] = useState('Activos');
  const [tblDeuda, setTblDeuda] = useState('Todas');
  const [tblUrgencia, setTblUrgencia] = useState('Todas');
  const [tblPage, setTblPage] = useState(1);

  const cargarDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAppData();
      setTrabajos(Array.isArray(data?.trabajos) ? data.trabajos : []);
    } catch {
      setError('No se pudo conectar con la base de datos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDashboard();
  }, [cargarDashboard]);

  // Resetear paginación si cambian los filtros de la tabla
  useEffect(() => {
    setTblPage(1);
  }, [tblEstado, tblDeuda, tblUrgencia]);

  const parseFechaStr = (fecha) => (fecha ? String(fecha).substring(0, 10) : '');

  const enRango = useCallback((f) => {
    if (!f) return false;
    return tipoFiltro === 'dia'
      ? f === fechaSeleccionada
      : f >= fechaInicio && f <= fechaFin;
  }, [tipoFiltro, fechaSeleccionada, fechaInicio, fechaFin]);

  const metricas = useMemo(() => {
    const diasRango = tipoFiltro === 'dia'
      ? 1
      : Math.max(1, Math.round((new Date(fechaFin) - new Date(fechaInicio)) / 86400000) + 1);

    const refInicio = new Date(tipoFiltro === 'dia' ? fechaSeleccionada : fechaInicio);
    const refFin = new Date(tipoFiltro === 'dia' ? fechaSeleccionada : fechaFin);
    
    refInicio.setDate(refInicio.getDate() - diasRango);
    refFin.setDate(refFin.getDate() - diasRango);
    
    const inicioAntStr = toDateStr(refInicio);
    const finAntStr = toDateStr(refFin);
    const enRangoAnt = (f) => f >= inicioAntStr && f <= finAntStr;

    let valorTotal = 0, valorAnt = 0, saldoPendiente = 0;
    let cantTrabajos = 0, cantTrabajosAnt = 0;
    const porTipo = {};

    for (const t of trabajos) {
      const valor = Number(t.valor_trabajo) || 0;
      const saldo = Number(t.saldo) || 0;
      const fecha = parseFechaStr(t.fecha_inicio);

      if (enRango(fecha)) {
        valorTotal += valor;
        saldoPendiente += Math.max(0, saldo);
        cantTrabajos += 1;
        const tipo = t.tipo_trabajo || 'Sin especificar';
        porTipo[tipo] = (porTipo[tipo] || 0) + 1;
      }
      if (enRangoAnt(fecha)) {
        valorAnt += valor;
        cantTrabajosAnt += 1;
      }
    }

    const pctIngresos = valorAnt > 0 ? Math.round(((valorTotal - valorAnt) / valorAnt) * 100) : null;
    const pctTrabajos = cantTrabajosAnt > 0 ? Math.round(((cantTrabajos - cantTrabajosAnt) / cantTrabajosAnt) * 100) : null;
    const totalUnidades = Object.values(porTipo).reduce((a, b) => a + b, 0) || 1;
    const categoriasOrdenadas = Object.entries(porTipo).sort((a, b) => b[1] - a[1]).slice(0, 4);

    return {
      valorTotal, pctIngresos, saldoPendiente,
      cantTrabajos, pctTrabajos,
      ticketPromedio: cantTrabajos > 0 ? Math.round(valorTotal / cantTrabajos) : 0,
      categoriasOrdenadas, totalUnidades,
    };
  }, [trabajos, tipoFiltro, fechaSeleccionada, fechaInicio, fechaFin, enRango]);

  const tendencia7d = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const str = toDateStr(d);
      const total = trabajos
        .filter((t) => parseFechaStr(t.fecha_inicio) === str)
        .reduce((acc, t) => acc + (Number(t.valor_trabajo) || 0), 0);
      return { str, total, label: d.toLocaleDateString('es-AR', { weekday: 'short' }) };
    });
  }, [trabajos]);

  const maxBar = Math.max(...tendencia7d.map((d) => d.total), 1);

  // Lógica para la tabla de Órdenes con Prioridad (No afectada por el filtro global de fecha)
  const tablaPrioridad = useMemo(() => {
    let filtrados = trabajos.filter(t => {
      const estado = String(t.estado).toUpperCase();
      const isEntregado = estado.includes('ENTREGADO');

      // 1. Filtro de Estado
      if (tblEstado === 'Activos') {
        if (isEntregado) return false;
      } else if (tblEstado !== 'Todos') {
        if (!estado.includes(tblEstado.toUpperCase())) return false;
      }

      // 2. Filtro de Deuda
      if (tblDeuda === 'Con Deuda' && Number(t.saldo) <= 0) return false;

      // 3. Filtro de Urgencia
      const diff = getDaysDiff(t.fecha_entrega);
      if (tblUrgencia === 'Atrasadas' && diff >= 0) return false;
      if (tblUrgencia === 'Próximas' && (diff < 0 || diff > 7)) return false;

      return true;
    });

    // Ordenar por fecha de entrega (las más próximas o atrasadas primero)
    filtrados.sort((a, b) => getDaysDiff(a.fecha_entrega) - getDaysDiff(b.fecha_entrega));

    return filtrados;
  }, [trabajos, tblEstado, tblDeuda, tblUrgencia]);

  const tblTotalPages = Math.ceil(tablaPrioridad.length / 5) || 1;
  const tblPaginado = tablaPrioridad.slice((tblPage - 1) * 5, tblPage * 5);

  const renderUrgencyBadge = (dateStr) => {
    const diff = getDaysDiff(dateStr);
    if (diff === Infinity) return <span className="text-content-muted text-xs">Sin fecha</span>;
    if (diff < 0) return <span className="text-system-error font-bold text-[11px] flex items-center gap-1 bg-system-error/10 px-2 py-0.5 rounded-full w-fit"><AlertTriangle size={10}/> Atrasado {Math.abs(diff)}d</span>;
    if (diff === 0) return <span className="text-system-error font-bold text-[11px] flex items-center gap-1 bg-system-error/10 px-2 py-0.5 rounded-full w-fit"><AlertTriangle size={10}/> Entrega Hoy</span>;
    if (diff <= 3) return <span className="text-system-warning font-bold text-[11px] flex items-center gap-1 bg-system-warning/10 px-2 py-0.5 rounded-full w-fit"><Clock size={10}/> En {diff} días</span>;
    return <span className="text-brand-bright font-medium text-[11px] flex items-center gap-1 bg-brand-bright/10 px-2 py-0.5 rounded-full w-fit"><Calendar size={10}/> En {diff} días</span>;
  };

  const labelPeriodo = tipoFiltro === 'dia'
    ? `Fecha: ${fechaSeleccionada}`
    : `${fechaInicio} → ${fechaFin}`;

  if (loading) return (
    <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] text-content-muted w-full md:ml-[220px] md:w-[calc(100%-220px)]">
      <div className="w-8 h-8 border-4 border-brand-bright/30 border-t-brand-bright rounded-full animate-spin" />
      <span className="font-medium animate-pulse text-sm">Calculando métricas...</span>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center gap-3 min-h-[60vh] w-full md:ml-[220px] md:w-[calc(100%-220px)]">
      <AlertCircle size={36} className="text-system-error opacity-80" />
      <p className="text-content-muted text-sm font-medium">{error}</p>
      <button 
        onClick={cargarDashboard} 
        className="px-4 py-2 mt-2 bg-dark-card border border-dark-border rounded-lg text-brand-bright text-sm font-semibold hover:bg-dark-hover transition-colors shadow-sm-custom"
      >
        Reintentar
      </button>
    </div>
  );

  return (
    <main className="w-full min-h-screen bg-dark-main px-4 py-6 md:ml-[220px] md:w-[calc(100%-220px)] md:p-8 animate-fade-in-up pb-24 md:pb-8 print:m-0 print:p-0 print:w-full">
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-content-heading tracking-tight mb-1">Rendimiento del Laboratorio</h1>
          <p className="text-content-muted text-sm font-medium">Análisis financiero y volumen de trabajos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <select className={INPUT_CLASSES} value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value)}>
            <option value="dia">Día específico</option>
            <option value="rango">Rango de fechas</option>
          </select>

          {tipoFiltro === 'rango' ? (
            <div className="flex items-center gap-2">
              <input type="date" className={INPUT_CLASSES} value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
              <span className="text-content-muted text-sm font-bold">→</span>
              <input type="date" className={INPUT_CLASSES} value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
            </div>
          ) : (
            <input type="date" className={INPUT_CLASSES} value={fechaSeleccionada} onChange={(e) => setFechaSel(e.target.value)} />
          )}

          <button
            className="inline-flex items-center gap-2 bg-brand text-white text-sm font-semibold px-4 py-2 rounded-lg transition-all hover:bg-brand-hover shadow-sm-custom active:scale-[0.98]"
            onClick={() => window.print()}
          >
            <FileDown size={16} /> 
            <span className="hidden sm:inline">Exportar PDF</span>
          </button>
        </div>
      </header>

      <div className="flex items-center gap-2.5 bg-brand-bright/10 border border-brand-bright/20 text-brand-bright text-xs font-semibold px-4 py-3 rounded-lg mb-6 shadow-sm-custom print:hidden">
        <Activity size={16} className="animate-pulse" />
        <span>Métricas sincronizadas en tiempo real.</span>
        <button onClick={cargarDashboard} className="ml-auto underline decoration-brand-bright/40 hover:decoration-brand-bright transition-all">Actualizar</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-6">
        <div className="bg-gradient-to-br from-brand to-brand-hover rounded-xl p-5 lg:p-6 flex flex-col gap-1.5 shadow-md-custom hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center justify-center w-10 h-10 bg-white/15 rounded-lg text-white mb-2 shadow-sm">
            <DollarSign size={20} strokeWidth={2.5} />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/70">Valor Facturado</div>
          <div className="text-3xl font-extrabold text-white tabular-nums tracking-tight leading-tight">
            {formatPrice(metricas.valorTotal)}
          </div>
          <div className="text-xs text-white/60 font-medium mt-1">{labelPeriodo}</div>
          {metricas.pctIngresos !== null && (
            <div className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full mt-2 w-fit shadow-sm ${metricas.pctIngresos >= 0 ? 'bg-white/20 text-white' : 'bg-system-error text-white'}`}>
              {metricas.pctIngresos >= 0 ? <TrendingUp size={12} strokeWidth={3} /> : <TrendingDown size={12} strokeWidth={3} />}
              {Math.abs(metricas.pctIngresos)}% vs anterior
            </div>
          )}
        </div>

        <div className="bg-dark-card border border-dark-border rounded-xl p-5 lg:p-6 flex flex-col gap-1.5 shadow-sm-custom relative overflow-hidden group hover:border-system-success/40 transition-colors">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 h-[60%] w-[3px] bg-system-success rounded-r-sm opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-center w-10 h-10 bg-system-success/10 rounded-lg text-system-success mb-2">
            <ClipboardList size={20} strokeWidth={2.5} />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-content-muted">Órdenes Ingresadas</div>
          <div className="text-3xl font-extrabold text-content-heading tabular-nums tracking-tight leading-tight">
            {metricas.cantTrabajos}
          </div>
          <div className="text-xs text-content-muted font-medium mt-1">Ticket prom: {formatPrice(metricas.ticketPromedio)}</div>
          {metricas.pctTrabajos !== null && (
            <div className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full mt-2 w-fit ${metricas.pctTrabajos >= 0 ? 'bg-system-success/15 text-system-success' : 'bg-system-error/15 text-system-error'}`}>
              {metricas.pctTrabajos >= 0 ? <TrendingUp size={12} strokeWidth={3} /> : <TrendingDown size={12} strokeWidth={3} />}
              {Math.abs(metricas.pctTrabajos)}% vs anterior
            </div>
          )}
        </div>

        <div className="bg-dark-card border border-dark-border rounded-xl p-5 lg:p-6 flex flex-col gap-1.5 shadow-sm-custom relative overflow-hidden group hover:border-system-error/40 transition-colors sm:col-span-2 lg:col-span-1">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 h-[60%] w-[3px] bg-system-error rounded-r-sm opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-center w-10 h-10 bg-system-error/10 rounded-lg text-system-error mb-2">
            <AlertCircle size={20} strokeWidth={2.5} />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-content-muted">Saldos Pendientes</div>
          <div className="text-3xl font-extrabold text-content-heading tabular-nums tracking-tight leading-tight">
            {formatPrice(metricas.saldoPendiente)}
          </div>
          <div className="text-xs text-content-muted font-medium mt-1">Del período seleccionado</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-5 mb-5 print:hidden">
        <section className="bg-dark-card border border-dark-border rounded-xl p-5 lg:p-6 shadow-sm-custom">
          <h2 className="flex items-center gap-2 text-sm font-bold text-content-heading mb-6 border-b border-dark-border pb-3">
            <BarChart2 size={18} className="text-brand-bright" /> 
            Facturación Últimos 7 días
          </h2>
          <div className="flex items-end gap-2 sm:gap-4 h-[160px] pt-4">
            {tendencia7d.map((d) => {
              const pct = Math.round((d.total / maxBar) * 100) || 0;
              const esHoy = d.str === hoyStr;
              return (
                <div className="flex-1 flex flex-col items-center gap-2 h-full group" key={d.str}>
                  <div className={`text-[10px] sm:text-xs font-semibold whitespace-nowrap overflow-hidden text-ellipsis max-w-full transition-colors ${esHoy ? 'text-brand-bright' : 'text-content-muted group-hover:text-content-heading'}`}>
                    {d.total > 0 ? formatPrice(d.total) : '—'}
                  </div>
                  <div className="flex-1 w-full max-w-[40px] bg-dark-main border border-dark-border rounded-t-lg flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-700 ease-custom-ease ${esHoy ? 'bg-gradient-to-t from-brand to-brand-bright' : 'bg-brand-bright/40 group-hover:bg-brand-bright/60'}`}
                      style={{ height: `${Math.max(pct, 2)}%` }}
                    />
                  </div>
                  <div className={`text-[10px] sm:text-xs uppercase tracking-wide ${esHoy ? 'text-brand-bright font-extrabold' : 'text-content-muted font-semibold'}`}>
                    {d.label}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-dark-card border border-dark-border rounded-xl p-5 lg:p-6 shadow-sm-custom">
          <h2 className="flex items-center gap-2 text-sm font-bold text-content-heading mb-6 border-b border-dark-border pb-3">
            <ClipboardList size={18} className="text-brand-bright" /> 
            Top Servicios
          </h2>
          <div className="flex flex-col gap-5">
            {metricas.categoriasOrdenadas.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-content-muted">
                <Server size={24} className="opacity-20 mb-2" />
                <p className="text-xs font-medium">Sin datos en el período</p>
              </div>
            ) : metricas.categoriasOrdenadas.map(([tipo, cant], i) => {
              const pct = Math.round((cant / metricas.totalUnidades) * 100);
              return (
                <div className="flex flex-col gap-1.5" key={tipo}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <div className="flex items-center gap-2 text-content-heading truncate">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: TOP_COLORS[i] }} />
                      <span className="truncate" title={tipo}>{tipo}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-content-muted">{cant} u.</span>
                      <span className="text-content-heading w-8 text-right">{pct}%</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-dark-main border border-dark-border rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-700 ease-custom-ease" 
                      style={{ width: `${pct}%`, background: TOP_COLORS[i] }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="bg-dark-card border border-dark-border rounded-xl shadow-sm-custom overflow-hidden print:shadow-none">
        <div className="p-4 border-b border-dark-border bg-dark-main/40 flex flex-col gap-4 sm:flex-row sm:items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-content-heading flex items-center gap-2">
              <Calendar size={18} className="text-brand-bright" />
              Órdenes con Prioridad
            </h2>
            <p className="text-[11px] text-content-muted font-medium mt-1">Órdenes próximas a vencer o con deuda.</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-dark-main border border-dark-border px-2.5 py-1.5 rounded-lg">
              <Filter size={12} className="text-content-muted" />
              <select 
                className="bg-transparent text-xs font-medium text-content-main outline-none cursor-pointer"
                value={tblEstado} 
                onChange={(e) => setTblEstado(e.target.value)}
              >
                <option value="Activos">Solo Activos</option>
                <option value="Pendiente">Pendientes</option>
                <option value="En Proceso">En Proceso</option>
                <option value="Todos">Todos</option>
              </select>
            </div>
            
            <div className="flex items-center gap-1.5 bg-dark-main border border-dark-border px-2.5 py-1.5 rounded-lg">
              <DollarSign size={12} className="text-content-muted" />
              <select 
                className="bg-transparent text-xs font-medium text-content-main outline-none cursor-pointer"
                value={tblDeuda} 
                onChange={(e) => setTblDeuda(e.target.value)}
              >
                <option value="Todas">Saldos: Todos</option>
                <option value="Con Deuda">Con Deuda</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-dark-main border border-dark-border px-2.5 py-1.5 rounded-lg">
              <Clock size={12} className="text-content-muted" />
              <select 
                className="bg-transparent text-xs font-medium text-content-main outline-none cursor-pointer"
                value={tblUrgencia} 
                onChange={(e) => setTblUrgencia(e.target.value)}
              >
                <option value="Todas">Urgencia: Todas</option>
                <option value="Atrasadas">Atrasadas</option>
                <option value="Próximas">Próximas (7 días)</option>
              </select>
            </div>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm text-left">
            <thead className="bg-dark-main">
              <tr className="border-b border-dark-border text-[11px] font-bold text-content-muted uppercase tracking-wider">
                <th className="px-5 py-3.5 whitespace-nowrap">ID</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Entrega</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Odontólogo / Trabajo</th>
                <th className="px-5 py-3.5 whitespace-nowrap text-center">Estado</th>
                <th className="px-5 py-3.5 whitespace-nowrap text-right">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border/60">
              {tblPaginado.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-content-muted py-10 text-sm font-medium">
                    No hay órdenes que coincidan con los filtros de prioridad.
                  </td>
                </tr>
              ) : tblPaginado.map((t) => {
                const cfg = ESTADO_CONFIG[t.estado] ?? { bg: 'bg-dark-main', text: 'text-content-muted', dot: 'bg-dark-border' };
                return (
                  <tr key={t.id_trabajo} className="hover:bg-dark-hover/70 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center bg-brand-bright/10 text-brand-bright text-[11px] font-bold font-mono border border-brand-bright/20 px-2.5 py-1 rounded-md">
                        {t.id_trabajo}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {renderUrgencyBadge(t.fecha_entrega)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-content-heading whitespace-nowrap">
                          {t.odontologo || '—'}
                        </span>
                        <span className="text-[11px] text-content-muted truncate max-w-[250px]" title={`${t.tipo_trabajo} (${t.material})`}>
                          {t.tipo_trabajo} {t.material && `(${t.material})`}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-center">
                      <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wide px-2.5 py-1 rounded-full border border-current/10 ${cfg.bg} ${cfg.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                        {t.estado || 'Pendiente'}
                      </span>
                    </td>
                    <td className={`px-5 py-3.5 font-bold tabular-nums text-right whitespace-nowrap ${Number(t.saldo) > 0 ? 'text-system-error' : 'text-system-success'}`}>
                      {formatPrice(Math.max(0, t.saldo))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
        {/* Controles de Paginación */}
        {tblTotalPages > 1 && (
          <div className="p-4 border-t border-dark-border bg-dark-main flex items-center justify-between">
            <span className="text-[11px] font-medium text-content-muted uppercase tracking-wider">
              Página {tblPage} de {tblTotalPages}
            </span>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setTblPage(p => Math.max(1, p - 1))}
                disabled={tblPage === 1}
                className="p-1.5 rounded-md border border-dark-border text-content-main hover:bg-dark-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                onClick={() => setTblPage(p => Math.min(tblTotalPages, p + 1))}
                disabled={tblPage === tblTotalPages}
                className="p-1.5 rounded-md border border-dark-border text-content-main hover:bg-dark-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="hidden print:block text-xs font-medium text-content-muted text-center mt-10 pt-4 border-t border-dark-border">
        Reporte analítico generado el {new Date().toLocaleDateString('es-AR')} — {labelPeriodo}
      </div>
    </main>
  );
}