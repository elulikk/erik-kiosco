// Estética de Mag Tecnología: grafito, el logo blanco de MAG, el azul de Mag y el imán rojo de ERIK.
// Mismo azul que los PDF de ERIK (erik/comandos_pdf.py) y el verde de ERIK del escritorio (ui/theme.py).
import { Dimensions } from 'react-native';

export const colores = {
  fondo: '#14181f',
  superficie: '#1c2430', // franja de los PDF de Mag
  superficieAlta: '#263040',
  borde: '#33404f',
  texto: '#f1f4f8',
  textoSuave: '#a9b4c2',
  textoTenue: '#7d8897',
  mag: '#2f6fd6', // azul de Mag: botones principales
  magClaro: '#5b93ec',
  erik: '#e2312f', // rojo del imán de ERIK: acentos
  erikSuave: '#3a1f24',
  hay: '#4fd38e',
  haySuave: '#1d4232',
  aviso: '#f2c063',
  avisoSuave: '#4a3d22',
  peligro: '#ff8a96',
  burbujaCliente: '#2f6fd6',
  burbujaErik: '#263040',
  burbujaVendedor: '#1d4232',
};

// Las medidas están pensadas para la tablet del mostrador (~600 dp de lado corto). Se mira el lado corto, que no
// cambia al girar la pantalla, y la escala va de a poco: un celular chico (360 dp) queda con lo mínimo, la tablet
// del mostrador igual que siempre y una tablet grande (800 dp o más) un poco más grande, con tope.
const ladoCorto = Math.min(Dimensions.get('window').width, Dimensions.get('window').height);
/** Pantalla de celular: menos de 520 dp de lado corto. */
export const compacto = ladoCorto < 520;

const LADO_CELULAR = 360;
const LADO_TABLET = 600;
const LADO_TABLET_GRANDE = 800;

/** Factor entre `enCelular` (360 dp o menos) y 1 (la tablet del mostrador); arriba de eso crece hasta `enGrande`. */
function escalaSegunLado(enCelular: number, enGrande: number): number {
  if (ladoCorto <= LADO_TABLET) {
    const t = Math.max(0, (ladoCorto - LADO_CELULAR) / (LADO_TABLET - LADO_CELULAR));
    return enCelular + (1 - enCelular) * t;
  }
  const t = Math.min(1, (ladoCorto - LADO_TABLET) / (LADO_TABLET_GRANDE - LADO_TABLET));
  return 1 + (enGrande - 1) * t;
}

const escalaLetra = escalaSegunLado(0.8, 1.12);
const escalaEspacio = escalaSegunLado(0.62, 1.15);
const escalaTamanio = escalaSegunLado(0.72, 1.15);

/** Lo mínimo que tiene que medir algo que se toca con el dedo (pauta de Android: 48 dp). */
export const TOQUE_MINIMO = 48;

/** Ancho máximo del contenido de texto (charla, inicio, ajustes): en pantallas anchas no se estira de punta a punta. */
export const ANCHO_LECTURA = 1100;
/** Ancho máximo de las grillas (catálogo): pueden ir más anchas que el texto. */
export const ANCHO_GRILLA = 1500;

/** Ajusta un tamaño fijo (fotos, íconos, logos, anchos) al tamaño de la pantalla; en la tablet del mostrador queda igual. */
export function tam(n: number): number {
  return Math.round(n * escalaTamanio);
}

const escalar = <T extends Record<string, number>>(medidas: T, factor: number): T =>
  Object.fromEntries(Object.entries(medidas).map(([k, v]) => [k, Math.round(v * factor)])) as T;

export const espacio = escalar({ xs: 4, s: 8, m: 12, l: 18, xl: 28, xxl: 44 }, escalaEspacio);
export const radio = escalar({ s: 10, m: 16, l: 24, xl: 32 }, Math.min(1, escalaSegunLado(0.75, 1)));

// Tablet a un metro de distancia: letra grande (en el celular, un poco más chica)
export const letra = escalar({ chica: 16, normal: 20, grande: 26, titulo: 34, enorme: 52 }, escalaLetra);
