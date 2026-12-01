// Listas de escaneados guardadas con nombre (solo en modo admin). Quedan en la tablet aunque se reinicie por
// inactividad: un archivo JSON en la carpeta de documentos de la app (en la web, para probar, en localStorage).
// No llevan cantidades en stock: son los productos tal como se ven en la lista del escáner.
import { Platform } from 'react-native';
import * as SistemaDeArchivos from 'expo-file-system/legacy';
import type { Escaneado } from './kiosco';

export type ListaGuardada = { id: string; nombre: string; creada: number; items: Escaneado[] };

const CLAVE_WEB = 'erik_kiosco_listas';
const archivo = () => (SistemaDeArchivos.documentDirectory ? `${SistemaDeArchivos.documentDirectory}listas_escaneados.json` : null);

async function leerTexto(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(CLAVE_WEB) ?? null;
  const ruta = archivo();
  if (!ruta) return null;
  const info = await SistemaDeArchivos.getInfoAsync(ruta);
  return info.exists ? SistemaDeArchivos.readAsStringAsync(ruta) : null;
}

async function escribirTexto(texto: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(CLAVE_WEB, texto);
    return;
  }
  const ruta = archivo();
  if (!ruta) throw new Error('La tablet no tiene dónde guardar las listas.');
  await SistemaDeArchivos.writeAsStringAsync(ruta, texto);
}

export async function leerListas(): Promise<ListaGuardada[]> {
  try {
    const texto = await leerTexto();
    const datos: unknown = texto ? JSON.parse(texto) : [];
    if (!Array.isArray(datos)) return [];
    return (datos as ListaGuardada[])
      .filter((l) => l && typeof l.id === 'string' && typeof l.nombre === 'string' && Array.isArray(l.items))
      .sort((a, b) => b.creada - a.creada);
  } catch (e) {
    console.warn('[listas] No se pudieron leer las listas guardadas', e);
    return [];
  }
}

/** Guarda la lista con ese nombre. Si ya hay una con el mismo nombre, la reemplaza. */
export async function guardarLista(nombre: string, items: Escaneado[]): Promise<ListaGuardada> {
  const limpio = nombre.replace(/\s+/g, ' ').trim();
  if (!limpio) throw new Error('Poné un nombre para la lista.');
  if (!items.length) throw new Error('La lista está vacía.');
  const nueva: ListaGuardada = { id: `${Date.now()}`, nombre: limpio, creada: Date.now(), items };
  const otras = (await leerListas()).filter((l) => l.nombre.toLowerCase() !== limpio.toLowerCase());
  await escribirTexto(JSON.stringify([nueva, ...otras]));
  return nueva;
}

export async function borrarLista(id: string): Promise<void> {
  const quedan = (await leerListas()).filter((l) => l.id !== id);
  await escribirTexto(JSON.stringify(quedan));
}
