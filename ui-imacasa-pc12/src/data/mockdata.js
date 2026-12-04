export const ESTACIONES = [
  { code: 'PC08', name: 'Enderezado', active: false },
  { code: 'PC10', name: 'Montaje', active: false },
  { code: 'PC12', name: 'Inyectado', active: true },
];

export const DEFECT_LABELS = {
  burr: 'Rebaba (burr)',
  dent: 'Golpe / rayón (dent)',
  rust: 'Óxido (rust)',
};

export const ESCENARIOS_PC12 = [
  {
    id: 'OK-01',
    piezaId: 'MCH-2026-8841',
    veredicto: 'OK',
    defecto: 'Ninguno',
    confianza: '98.7%',
    iluminacion: 'Difusa Polarizada + Backlight',
    zona: 'Mango Polipropileno / Espiga',
    bbox: null,
  },
  {
    id: 'DEF-01',
    piezaId: 'MCH-2026-8842',
    veredicto: 'DEFECTO',
    defecto: 'burr',
    confianza: '95.4%',
    iluminacion: 'Backlight Alto Contraste',
    zona: 'Línea de partición inferior',
    bbox: { x: 85, y: 118, w: 65, h: 24, label: 'burr (rebaba)' },
  },
  {
    id: 'DEF-02',
    piezaId: 'MCH-2026-8843',
    veredicto: 'DEFECTO',
    defecto: 'dent',
    confianza: '97.1%',
    iluminacion: 'Cenital Calibrada (px→mm)',
    zona: 'Orificio / Pasador de mango',
    bbox: { x: 42, y: 86, w: 30, h: 28, label: 'dent (golpe/rayón)' },
  },
  {
    id: 'DEF-03',
    piezaId: 'MCH-2026-8844',
    veredicto: 'DEFECTO',
    defecto: 'rust',
    confianza: '93.8%',
    iluminacion: 'Luz Rasante (Dark Field)',
    zona: 'Superficie de hoja',
    bbox: { x: 165, y: 74, w: 42, h: 52, label: 'rust (óxido)' },
  },
];

export const HISTORIAL_INICIAL = [
  { id: 'MCH-8844', fecha: '2026-11-14', hora: '10:38:12', estacion: 'PC12', veredicto: 'DEFECTO', defecto: 'rust', confianza: '93.8%' },
  { id: 'MCH-8843', fecha: '2026-11-14', hora: '10:36:45', estacion: 'PC12', veredicto: 'DEFECTO', defecto: 'dent', confianza: '97.1%' },
  { id: 'MCH-8842', fecha: '2026-11-14', hora: '10:35:10', estacion: 'PC12', veredicto: 'DEFECTO', defecto: 'burr', confianza: '95.4%' },
  { id: 'MCH-8841', fecha: '2026-11-14', hora: '10:33:04', estacion: 'PC12', veredicto: 'OK', defecto: '—', confianza: '98.7%' },
  { id: 'MCH-8792', fecha: '2026-11-13', hora: '16:15:30', estacion: 'PC12', veredicto: 'DEFECTO', defecto: 'rust', confianza: '95.9%' },
  { id: 'MCH-8750', fecha: '2026-11-13', hora: '14:20:05', estacion: 'PC08', veredicto: 'DEFECTO', defecto: 'dent', confianza: '92.4%' },
  { id: 'MCH-8748', fecha: '2026-11-13', hora: '14:18:40', estacion: 'PC08', veredicto: 'OK', defecto: '—', confianza: '99.1%' },
];