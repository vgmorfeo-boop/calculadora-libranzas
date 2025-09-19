import React, { useMemo, useState } from "react";

// Reglas por segmento (puedes ajustar márgenes y plazos)
const REGLAS_DEFAULT = {
  segmentos: [
    { id: "pensionado", nombre: "Pensionado", margen: 0.5, plazoMaxMeses: 144 },
    { id: "policia", nombre: "Policía / FF.MM.", margen: 0.45, plazoMaxMeses: 120 },
    { id: "docente", nombre: "Docente (FOMAG)", margen: 0.4, plazoMaxMeses: 120 },
    { id: "servidor", nombre: "Servidor público", margen: 0.35, plazoMaxMeses: 120 },
    { id: "privado", nombre: "Empleado privado", margen: 0.3, plazoMaxMeses: 84 },
  ],
};

// Utilidades
function formatoCOP(value) {
  if (isNaN(value)) return "";
  return value.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
}
function parseNumber(str) {
  if (typeof str === "number") return str;
  if (!str) return 0;
  const clean = String(str).replace(/[^0-9.-]/g, "");
  const n = Number(clean);
  return isNaN(n) ? 0 : n;
}
function annuityPayment(P, i, n) {
  if (i <= 0) return P / Math.max(n, 1);
  const denom = 1 - Math.pow(1 + i, -n);
  return P * (i / denom);
}
function annuityPrincipalFromPayment(cuota, i, n) {
  if (i <= 0) return cuota * Math.max(n, 1);
  const factor = (1 - Math.pow(1 + i, -n)) / i;
  return cuota * factor;
}
function buildAmortization(P, i, n) {
  const rows = [];
  let saldo = P;
  const cuotaConstante = Math.round(annuityPayment(P, i, n));
  for (let k = 1; k <= n; k++) {
    const interes = Math.round(saldo * i);
    const abono = Math.max(0, cuotaConstante - interes);
    saldo = Math.max(0, saldo - abono);
    rows.push({ cuotaN: k, cuota: cuotaConstante, interes, abono, saldo: Math.round(saldo) });
  }
  return rows;
}
function downloadCSV(filename, rows) {
  const headers = ["#", "Cuota", "Interés", "Abono", "Saldo"];
  const lines = [headers.join(",")].concat(rows.map((r) => [r.cuotaN, r.cuota, r.interes, r.abono, r.saldo].join(",")));
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// UI helpers
const Field = ({ label, children, hint }) => (
  <div className="flex flex-col gap-1">
    <label className="text-sm text-slate-300">{label}</label>
    {children}
    {hint && <p className="text-xs text-slate-400">{hint}</p>}
  </div>
);
const Card = ({ title, children, right }) => (
  <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-4 md:p-6 shadow">
    <div className="flex items-center justify-between mb-3">
      <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
      {right}
    </div>
    <div className="grid gap-4">{children}</div>
  </div>
);

export default function App() {
  const [modo, setModo] = useState("cliente"); // cliente | bancario
  const [reglas] = useState(REGLAS_DEFAULT);
  const [segmento, setSegmento] = useState(reglas.segmentos[0].id);
  const seg = useMemo(() => reglas.segmentos.find((s) => s.id === segmento), [reglas, segmento]);

  // Entradas
  const [ingresoNeto, setIngresoNeto] = useState(2000000);
  const [deduccionesObligatorias, setDeduccionesObligatorias] = useState(0);
  const [otrosDescuentos, setOtrosDescuentos] = useState(0);
  const [plazoMeses, setPlazoMeses] = useState(84);
  const [tasaNMV, setTasaNMV] = useState(0.02); // 2% mensual
  const [montoDeseado, setMontoDeseado] = useState(0);

  const i = Number(tasaNMV);
  const n = Math.min(Number(plazoMeses), seg.plazoMaxMeses);

  // Cálculos
  const netoBase = Math.max(0, Number(ingresoNeto) - Number(deduccionesObligatorias) - Number(otrosDescuentos));
  const cuotaMax = Math.max(0, Math.floor(netoBase * seg.margen));
  const prestamoMax = Math.max(0, Math.floor(annuityPrincipalFromPayment(cuotaMax, i, n)));
  const cuotaParaMonto = Math.max(0, Math.floor(annuityPayment(Number(montoDeseado), i, n)));
  const amort = useMemo(() => buildAmortization(prestamoMax, i, n), [prestamoMax, i, n]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <header className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl md:text-2xl font-bold">Calculadora de Libranza</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModo("cliente")}
              className={`px-3 py-1 rounded-full text-sm border ${
                modo === "cliente" ? "bg-slate-100 text-slate-900 border-slate-100" : "border-slate-600"
              }`}
            >
              Modo Cliente
            </button>
            <button
              onClick={() => setModo("bancario")}
              className={`px-3 py-1 rounded-full text-sm border ${
                modo === "bancario" ? "bg-slate-100 text-slate-900 border-slate-100" : "border-slate-600"
              }`}
            >
              Modo Bancario
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 grid gap-6 md:grid-cols-2">
        <Card title="Entradas" right={<span className="text-xs text-slate-400">Segmento: {seg.nombre}</span>}>
          <Field label="Segmento">
            <select
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
              value={segmento}
              onChange={(e) => setSegmento(e.target.value)}
            >
              {reglas.segmentos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-400">
              Margen: {(seg.margen * 100).toFixed(0)}% · Plazo máx: {seg.plazoMaxMeses} meses
            </p>
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Ingreso neto mensual">
              <input
                type="text"
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                value={ingresoNeto}
                onChange={(e) => setIngresoNeto(parseNumber(e.target.value))}
              />
            </Field>
            <Field label="Deducciones obligatorias (salud, pensión, etc.)">
              <input
                type="text"
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                value={deduccionesObligatorias}
                onChange={(e) => setDeduccionesObligatorias(parseNumber(e.target.value))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Otros descuentos por nómina (si aplica)">
              <input
                type="text"
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                value={otrosDescuentos}
                onChange={(e) => setOtrosDescuentos(parseNumber(e.target.value))}
              />
            </Field>
            <Field label="Plazo (meses)">
              <input
                type="number"
                min={6}
                max={seg.plazoMaxMeses}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                value={plazoMeses}
                onChange={(e) => setPlazoMeses(parseNumber(e.target.value))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Tasa nominal mensual (NMV)">
              <input
                type="number"
                step="0.0001"
                min={0}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                value={tasaNMV}
                onChange={(e) => setTasaNMV(Number(e.target.value))}
              />
              <p className="text-xs text-slate-400">Ej: 0.02 = 2% mensual.</p>
            </Field>
            <Field label="Monto deseado (opcional)">
              <input
                type="text"
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2"
                value={montoDeseado}
                onChange={(e) => setMontoDeseado(parseNumber(e.target.value))}
              />
            </Field>
          </div>
        </Card>

        <Card
          title="Resultados"
          right={
            <button
              onClick={() => downloadCSV("amortizacion.csv", buildAmortization(prestamoMax, i, n))}
              className="text-xs border border-slate-600 rounded-full px-3 py-1 hover:bg-slate-700"
            >
              Descargar CSV
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-900/60 border border-slate-700 p-3">
              <p className="text-sm text-slate-400">Neto base</p>
              <p className="text-xl font-semibold">{formatoCOP(netoBase)}</p>
            </div>
            <div className="rounded-xl bg-slate-900/60 border border-slate-700 p-3">
              <p className="text-sm text-slate-400">Cuota máxima por libranza</p>
              <p className="text-xl font-semibold">{formatoCOP(cuotaMax)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-900/60 border border-slate-700 p-3">
              <p className="text-sm text-slate-400">Préstamo máximo estimado</p>
              <p className="text-2xl font-bold">{formatoCOP(prestamoMax)}</p>
              <p className="text-xs text-slate-400">Plazo usado: {n} meses · Tasa: {(i * 100).toFixed(2)}% NMV</p>
            </div>
            <div className="rounded-xl bg-slate-900/60 border border-slate-700 p-3">
              <p className="text-sm text-slate-400">Cuota para el monto deseado</p>
              <p className="text-2xl font-bold">{formatoCOP(cuotaParaMonto)}</p>
              <p className="text-xs text-slate-400">Compara contra la cuota máxima</p>
            </div>
          </div>

          {modo === "bancario" && (
            <div className="rounded-xl bg-slate-900/60 border border-slate-700 p-3">
              <p className="text-sm text-slate-400 mb-2">Semáforo de viabilidad</p>
              <div className="flex gap-3 items-center">
                {cuotaParaMonto <= cuotaMax ? (
                  <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-300 text-sm border border-green-600">
                    Viable
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-300 text-sm border border-red-600">
                    Excede capacidad
                  </span>
                )}
                <span className="text-xs text-slate-400">
                  {cuotaParaMonto <= cuotaMax ? "La cuota cabe en el margen de libranza." : "Ajusta plazo, tasa o monto."}
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card title="Amortización (vista rápida)">
          <div className="max-h-72 overflow-auto rounded-xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-800 sticky top-0">
                <tr>
                  <th className="text-left p-2">#</th>
                  <th className="text-right p-2">Cuota</th>
                  <th className="text-right p-2">Interés</th>
                  <th className="text-right p-2">Abono</th>
                  <th className="text-right p-2">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {amort.slice(0, 12).map((r) => (
                  <tr key={r.cuotaN} className="odd:bg-slate-900/40">
                    <td className="p-2">{r.cuotaN}</td>
                    <td className="p-2 text-right">{formatoCOP(r.cuota)}</td>
                    <td className="p-2 text-right">{formatoCOP(r.interes)}</td>
                    <td className="p-2 text-right">{formatoCOP(r.abono)}</td>
                    <td className="p-2 text-right">{formatoCOP(r.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400">Descarga el CSV para ver el plan completo.</p>
        </Card>

        <Card title="Notas y controles (para producción)">
          <ul className="list-disc list-inside text-sm text-slate-300 space-y-1">
            <li>Validaciones de política: tope de edad, monto mínimo, ingreso mínimo por segmento.</li>
            <li>Conversor de tasas: E.A. ↔ NMV según producto.</li>
            <li>Campos por modo: en Cliente menos fricción; en Bancario, todo.</li>
            <li>Registro de simulaciones y generación de PDF de oferta (con consentimiento).</li>
            <li>Reglas y márgenes desde API segura para modificar sin redeploy.</li>
            <li>Perfiles y permisos (asesor, coordinador, administrador).</li>
          </ul>
        </Card>
      </main>

      <footer className="max-w-6xl mx-auto px-4 pb-8 text-xs text-slate-500">
        <p>Prototipo UX — Calculadora de Libranza. Ajusta reglas, tasas y textos según política y normatividad vigente.</p>
      </footer>
    </div>
  );
}
