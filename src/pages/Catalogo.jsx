// src/pages/Catalogo.jsx
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  Search, User, FileText, DollarSign, CheckCircle2, 
  XCircle, RefreshCw, ChevronDown, CreditCard, Wallet, Receipt
} from 'lucide-react';
import { fetchAppData, executeAction } from '../services/api';

const formatPrice = (n) =>
  Number(n).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

const METODOS_PAGO = ['Efectivo', 'Tarjeta de Débito', 'Tarjeta de Crédito', 'Transferencia', 'Mercado Pago'];

export default function Catalogo() {
  const [trabajos, setTrabajos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPaciente, setSelectedPaciente] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  
  const [paymentModal, setPaymentModal] = useState({ show: false, trabajo: null, amount: '', method: '' });
  const [savingPayment, setSavingPayment] = useState(false);

  const [toast, setToast] = useState({ show: false, text: '', type: 'success' });
  const toastTimeout = useRef(null);
  const searchRef = useRef(null);

  const mostrarToast = useCallback((text, type = 'success') => {
    setToast({ show: true, text, type });
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    toastTimeout.current = setTimeout(() => {
      setToast({ show: false, text: '', type: 'success' });
    }, 4000);
  }, []);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAppData(true);
      setTrabajos(Array.isArray(data?.trabajos) ? data.trabajos : []);
    } catch {
      mostrarToast('Error al conectar con la base de datos.', 'error');
    } finally {
      setLoading(false);
    }
  }, [mostrarToast]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const pacientesUnicos = useMemo(() => {
    const set = new Set(trabajos.map(t => t.paciente?.trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [trabajos]);

  const filteredPacientes = useMemo(() => {
    if (!searchTerm) return pacientesUnicos;
    return pacientesUnicos.filter(p => p.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [pacientesUnicos, searchTerm]);

  const pacienteTrabajos = useMemo(() => {
    if (!selectedPaciente) return [];
    return trabajos
      .filter(t => t.paciente?.trim() === selectedPaciente)
      .sort((a, b) => new Date(b.fecha_inicio || 0) - new Date(a.fecha_inicio || 0));
  }, [trabajos, selectedPaciente]);

  const metricasPaciente = useMemo(() => {
    let deudaTotal = 0;
    let pagadoTotal = 0;
    let valorTotal = 0;

    pacienteTrabajos.forEach(t => {
      const saldo = Math.max(0, Number(t.saldo) || 0);
      deudaTotal += saldo;
      pagadoTotal += Number(t.adelanto) || 0;
      valorTotal += Number(t.valor_trabajo) || 0;
    });

    return { deudaTotal, pagadoTotal, valorTotal, cantidad: pacienteTrabajos.length };
  }, [pacienteTrabajos]);

  const handleSelectPaciente = (paciente) => {
    setSelectedPaciente(paciente);
    setSearchTerm(paciente);
    setIsDropdownOpen(false);
  };

  const openPaymentModal = (trabajo) => {
    const saldoRestante = Math.max(0, Number(trabajo.saldo || 0));
    setPaymentModal({
      show: true,
      trabajo,
      amount: saldoRestante,
      method: ''
    });
  };

  const closePaymentModal = () => {
    if (savingPayment) return;
    setPaymentModal({ show: false, trabajo: null, amount: '', method: '' });
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!paymentModal.method) {
      mostrarToast('Seleccione un método de pago.', 'error');
      return;
    }

    setSavingPayment(true);
    try {
      const valorTrabajoActual = Number(paymentModal.trabajo.valor_trabajo || 0);
      const adelantoActual = Number(paymentModal.trabajo.adelanto || 0);
      const montoPago = Number(paymentModal.amount);
      
      const nuevoAdelanto = adelantoActual + montoPago;
      let nuevoSaldo = valorTrabajoActual - nuevoAdelanto;

      // Aseguramos que el saldo no quede en negativo si paga de más o cancela exacto
      if (nuevoSaldo < 0) {
        nuevoSaldo = 0;
      }

      // Procesamiento de métodos de pago múltiples (evitar duplicados idénticos)
      const currentMethods = (paymentModal.trabajo.metodo_pago || '').split(' / ').map(s => s.trim()).filter(Boolean);
      if (!currentMethods.includes(paymentModal.method)) {
        currentMethods.push(paymentModal.method);
      }
      const newMethodStr = currentMethods.join(' / ');

      const payload = {
        id_trabajo: paymentModal.trabajo.id_trabajo,
        valor_trabajo: valorTrabajoActual,
        adelanto: nuevoAdelanto,
        metodo_pago: newMethodStr
      };

      const response = await executeAction('updateTrabajo', payload);

      if (response?.status === 'success' || response?.result === 'updated') {
        setTrabajos(prev => prev.map(t => 
          t.id_trabajo === payload.id_trabajo 
            ? { ...t, adelanto: nuevoAdelanto, saldo: nuevoSaldo, metodo_pago: newMethodStr } 
            : t
        ));
        mostrarToast('Pago registrado correctamente.', 'success');
        closePaymentModal();
      } else {
        throw new Error('Error en el servidor');
      }
    } catch (error) {
      mostrarToast('Error al registrar el pago.', 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] text-content-muted w-full md:ml-[220px] md:w-[calc(100%-220px)]">
        <div className="w-8 h-8 border-4 border-brand-bright/30 border-t-brand-bright rounded-full animate-spin" />
        <span className="font-medium animate-pulse text-sm">Cargando historial clínico...</span>
      </div>
    );
  }

  return (
    <main className="w-full min-h-screen bg-dark-main px-4 py-6 md:ml-[220px] md:w-[calc(100%-220px)] md:p-8 animate-fade-in-up pb-24 md:pb-8">
      
      {paymentModal.show && paymentModal.trabajo && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4 animate-fade-in-up">
          <div className="bg-dark-card border border-dark-border rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-dark-border bg-dark-main flex items-center justify-between">
              <h3 className="font-bold text-content-heading flex items-center gap-2">
                <Receipt size={18} className="text-brand-bright" />
                Registrar Pago
              </h3>
              <button onClick={closePaymentModal} className="text-content-muted hover:text-system-error transition-colors">
                <XCircle size={20} />
              </button>
            </div>
            
            <form onSubmit={submitPayment} className="p-5 space-y-5">
              <div className="bg-dark-main border border-dark-border rounded-lg p-3 text-sm">
                <p className="text-content-muted mb-1">Trabajo: <span className="font-bold text-content-main">{paymentModal.trabajo.id_trabajo}</span></p>
                <p className="text-content-muted mb-1">Servicio: <span className="font-semibold text-content-main">{paymentModal.trabajo.tipo_trabajo} ({paymentModal.trabajo.material})</span></p>
                <p className="text-content-muted">Saldo Pendiente: <span className="font-bold text-system-error">{formatPrice(Math.max(0, paymentModal.trabajo.saldo))}</span></p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Monto a Pagar (ARS) <span className="text-system-error">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted font-medium">$</span>
                  <input 
                    type="number" 
                    min="1"
                    className="w-full pl-8 pr-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand font-bold transition-colors"
                    value={paymentModal.amount}
                    onChange={(e) => setPaymentModal(prev => ({ ...prev, amount: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-content-muted uppercase tracking-wide">
                  Método de Pago <span className="text-system-error">*</span>
                </label>
                <select
                  className="w-full px-3 py-2.5 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-colors cursor-pointer"
                  value={paymentModal.method}
                  onChange={(e) => setPaymentModal(prev => ({ ...prev, method: e.target.value }))}
                  required
                >
                  <option value="" disabled>Seleccionar método...</option>
                  {METODOS_PAGO.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={closePaymentModal}
                  disabled={savingPayment}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold text-content-muted hover:bg-dark-hover transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={savingPayment}
                  className="flex items-center gap-2 px-6 py-2.5 bg-system-success hover:bg-system-success/90 text-white text-sm font-bold rounded-lg transition-all shadow-sm-custom disabled:opacity-60"
                >
                  {savingPayment ? <RefreshCw size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Confirmar Pago
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-content-heading tracking-tight mb-1">Historial Clínico y Financiero</h1>
          <p className="text-content-muted text-sm font-medium">Buscador global de pacientes y estado de cuentas.</p>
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

      <section className="bg-dark-card rounded-xl border border-dark-border p-5 shadow-sm-custom mb-6 relative" ref={searchRef}>
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-content-muted uppercase tracking-wider flex items-center gap-2">
            <Search size={14} /> Buscar y Seleccionar Paciente
          </label>
          <div className="relative">
            <input
              type="text"
              className="w-full px-4 py-3 bg-dark-main border border-dark-border rounded-lg text-sm text-content-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all shadow-sm"
              placeholder="Escribe el nombre del paciente..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsDropdownOpen(true);
                if (selectedPaciente && e.target.value !== selectedPaciente) {
                  setSelectedPaciente(null);
                }
              }}
              onFocus={() => setIsDropdownOpen(true)}
            />
            <ChevronDown size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-content-muted pointer-events-none" />
            
            {isDropdownOpen && (
              <ul className="absolute z-50 top-full left-0 w-full mt-2 bg-dark-card border border-dark-border rounded-lg shadow-xl max-h-60 overflow-y-auto animate-fade-in-up">
                {filteredPacientes.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-content-muted text-center">No se encontraron pacientes.</li>
                ) : (
                  filteredPacientes.map(p => (
                    <li 
                      key={p} 
                      className="px-4 py-3 text-sm text-content-main hover:bg-brand hover:text-white cursor-pointer transition-colors border-b border-dark-border/50 last:border-0"
                      onClick={() => handleSelectPaciente(p)}
                    >
                      {p}
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </div>
      </section>

      {selectedPaciente ? (
        <div className="animate-fade-in-up">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="flex items-center gap-4 bg-dark-card rounded-xl border border-dark-border p-5 shadow-sm-custom">
              <div className="w-12 h-12 rounded-lg bg-brand-bright/10 text-brand-bright flex items-center justify-center shrink-0">
                <User size={24} strokeWidth={2.5} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-content-muted uppercase tracking-wide">Paciente</p>
                <p className="text-base font-bold text-content-heading mt-0.5 truncate" title={selectedPaciente}>
                  {selectedPaciente}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4 bg-dark-card rounded-xl border border-dark-border p-5 shadow-sm-custom">
              <div className="w-12 h-12 rounded-lg bg-content-muted/10 text-content-muted flex items-center justify-center shrink-0">
                <FileText size={24} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-xs font-semibold text-content-muted uppercase tracking-wide">Trabajos Totales</p>
                <p className="text-xl font-bold text-content-heading mt-0.5">{metricasPaciente.cantidad}</p>
              </div>
            </div>

            <div className={`flex items-center gap-4 bg-dark-card rounded-xl border p-5 shadow-sm-custom transition-colors ${metricasPaciente.deudaTotal > 0 ? 'border-system-error/40 bg-system-error/5' : 'border-system-success/40 bg-system-success/5'}`}>
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${metricasPaciente.deudaTotal > 0 ? 'bg-system-error/20 text-system-error' : 'bg-system-success/20 text-system-success'}`}>
                <DollarSign size={24} strokeWidth={2.5} />
              </div>
              <div>
                <p className={`text-xs font-bold uppercase tracking-wide ${metricasPaciente.deudaTotal > 0 ? 'text-system-error' : 'text-system-success'}`}>
                  Deuda Pendiente
                </p>
                <p className={`text-2xl font-extrabold tracking-tight mt-0.5 ${metricasPaciente.deudaTotal > 0 ? 'text-system-error' : 'text-system-success'}`}>
                  {formatPrice(metricasPaciente.deudaTotal)}
                </p>
              </div>
            </div>
          </div>

          <section className="bg-dark-card rounded-xl border border-dark-border shadow-sm-custom overflow-hidden">
            <div className="p-5 border-b border-dark-border bg-dark-main/40 flex items-center justify-between">
              <h2 className="text-base font-bold text-content-heading flex items-center gap-2">
                <FileText size={18} className="text-brand-bright" />
                Historial Detallado de Trabajos
              </h2>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-dark-main text-[11px] text-content-muted uppercase tracking-wider font-semibold border-b border-dark-border">
                  <tr>
                    <th className="py-4 px-5 whitespace-nowrap">ID / Fecha</th>
                    <th className="py-4 px-5 whitespace-nowrap">Odontólogo</th>
                    <th className="py-4 px-5 whitespace-nowrap">Detalle Clínico</th>
                    <th className="py-4 px-5 whitespace-nowrap text-right">Valor Total</th>
                    <th className="py-4 px-5 whitespace-nowrap text-right">Pagado</th>
                    <th className="py-4 px-5 whitespace-nowrap text-right">Saldo</th>
                    <th className="py-4 px-5 whitespace-nowrap text-center">Estado / Pago</th>
                    <th className="py-4 px-5 whitespace-nowrap text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-border/60">
                  {pacienteTrabajos.map(t => {
                    const saldoVisual = Math.max(0, Number(t.saldo) || 0);
                    const isPaid = saldoVisual <= 0;
                    return (
                      <tr key={t.id_trabajo} className="hover:bg-dark-hover/70 transition-colors">
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center w-fit bg-dark-main border border-dark-border text-content-muted px-2 py-0.5 rounded text-[10px] font-bold font-mono">
                              {t.id_trabajo}
                            </span>
                            <span className="text-xs font-medium text-content-muted">
                              {t.fecha_inicio ? String(t.fecha_inicio).split('T')[0] : '—'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-content-heading whitespace-nowrap">
                          {t.odontologo || '—'}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium text-content-main">
                              {t.tipo_trabajo} <span className="opacity-70 font-normal">({t.material})</span>
                            </span>
                            <span className="text-[11px] text-content-muted tracking-wide">
                              Pz: {t.pieza || '—'} • Elem: {t.elementos || 1}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap font-medium text-content-main">
                          {formatPrice(t.valor_trabajo || 0)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap font-medium text-system-success">
                          {formatPrice(t.adelanto || 0)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <span className={`font-bold tabular-nums ${!isPaid ? 'text-system-error' : 'text-content-muted'}`}>
                            {formatPrice(saldoVisual)}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center gap-1.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-dark-main border border-dark-border rounded text-content-muted">
                              {t.estado || 'PENDIENTE'}
                            </span>
                            {t.metodo_pago && (
                              <span className="flex items-center justify-center gap-1 text-[9px] font-semibold uppercase text-brand-bright bg-brand-bright/10 px-1.5 py-0.5 rounded max-w-[120px] truncate">
                                <Wallet size={10} className="shrink-0" /> <span className="truncate">{t.metodo_pago}</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-center whitespace-nowrap">
                          {!isPaid ? (
                            <button
                              onClick={() => openPaymentModal(t)}
                              className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 bg-system-success/10 hover:bg-system-success/20 text-system-success border border-system-success/30 hover:border-system-success/50 rounded-lg text-[11px] font-bold transition-colors"
                            >
                              <CreditCard size={14} /> Cobrar
                            </button>
                          ) : (
                            <span className="flex items-center justify-center gap-1 w-full px-3 py-1.5 bg-dark-main border border-dark-border text-content-muted rounded-lg text-[11px] font-bold">
                              <CheckCircle2 size={14} className="text-system-success" /> Pagado
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center text-center p-10 h-64 border-2 border-dashed border-dark-border rounded-xl bg-dark-card/50">
          <Search size={48} className="text-dark-border mb-4" />
          <p className="text-lg font-bold text-content-muted mb-1">Ningún paciente seleccionado</p>
          <p className="text-sm text-content-muted opacity-80">Utiliza el buscador superior para acceder al historial clínico y financiero.</p>
        </div>
      )}
    </main>
  );
}