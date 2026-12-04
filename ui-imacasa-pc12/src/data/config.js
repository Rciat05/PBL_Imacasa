// EDITA AQUÍ LOS DATOS DE TU EQUIPO ANTES DE TOMAR LAS CAPTURAS
export const EQUIPO_CONFIG = {
  nombreEquipo: 'Equipo_2_Subgroup3',
  estacionAsignada: 'PC12 — Inyectado',
  integrantes: [
    'Roberto Iglesias',
    'Jafet Rosales',
    'Andres Marroquin',
  ],
};

export const API_CONFIG = {
  baseUrl: (import.meta.env.VITE_API_URL || 'https://judge-habitat-unwed.ngrok-free.dev').replace(/\/+$/, ''),
  username: import.meta.env.VITE_API_USER || 'admin',
  password: import.meta.env.VITE_API_PASS || 'imacasa2026',
};