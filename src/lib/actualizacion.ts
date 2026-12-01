// Autoactualización de la app desde los Releases de GitHub.
//
// Cómo funciona: cada release del repo trae el APK como archivo adjunto y su tag es la versión (`v1.0.1`).
// La tablet compara esa versión con la que tiene instalada; si hay una más nueva, el personal la baja e
// instala desde Ajustes. Android siempre pide una confirmación para instalar (no se puede evitar sin ser
// «device owner»), por eso no se instala sola delante del cliente.
//
// Importante: el repo (o el repo de releases) tiene que ser PÚBLICO, porque la tablet no lleva ningún token
// de GitHub. Si un día se cambia el repo de las versiones, se cambia solo REPO_DE_VERSIONES.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import * as SistemaDeArchivos from 'expo-file-system/legacy';

export const REPO_DE_VERSIONES = 'elulikk/erik-kiosco';
const URL_ULTIMA_VERSION = `https://api.github.com/repos/${REPO_DE_VERSIONES}/releases/latest`;
const ESPERA_CONSULTA_MS = 10_000;

export type VersionDisponible = {
  /** Versión sin la «v», por ejemplo «1.0.1». */
  version: string;
  notas: string;
  urlApk: string;
  tamanoBytes: number;
};

export type ResultadoBusqueda =
  | { tipo: 'al-dia'; versionActual: string }
  | { tipo: 'hay-nueva'; versionActual: string; nueva: VersionDisponible }
  | { tipo: 'no-se-pudo'; motivo: string };

export const versionInstalada: string = Constants.expoConfig?.version ?? '0.0.0';

/** Solo se actualiza en la tablet (Android): en la web, que es para probar, no hay nada que instalar. */
export const puedeActualizarse = Platform.OS === 'android';

function numerosDeVersion(version: string): number[] {
  return version
    .replace(/^v/i, '')
    .split('.')
    .map((parte) => Number.parseInt(parte, 10) || 0);
}

/** true si `a` es una versión más nueva que `b` (1.0.10 > 1.0.9). */
export function esMasNueva(a: string, b: string): boolean {
  const x = numerosDeVersion(a);
  const y = numerosDeVersion(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diferencia = (x[i] ?? 0) - (y[i] ?? 0);
    if (diferencia !== 0) return diferencia > 0;
  }
  return false;
}

type ReleaseDeGitHub = {
  tag_name?: string;
  body?: string | null;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name: string; size: number; browser_download_url: string }[];
};

export async function buscarActualizacion(): Promise<ResultadoBusqueda> {
  const corte = new AbortController();
  const temporizador = setTimeout(() => corte.abort(), ESPERA_CONSULTA_MS);
  try {
    const respuesta = await fetch(URL_ULTIMA_VERSION, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: corte.signal,
    });
    if (respuesta.status === 404) {
      return { tipo: 'no-se-pudo', motivo: 'GitHub no encontró las versiones (¿el repo es privado o todavía no hay ninguna publicada?).' };
    }
    if (!respuesta.ok) return { tipo: 'no-se-pudo', motivo: `GitHub respondió ${respuesta.status}.` };

    const release = (await respuesta.json()) as ReleaseDeGitHub;
    const version = (release.tag_name ?? '').replace(/^v/i, '').trim();
    if (!version) return { tipo: 'no-se-pudo', motivo: 'La última versión publicada no tiene número.' };
    if (!esMasNueva(version, versionInstalada)) return { tipo: 'al-dia', versionActual: versionInstalada };

    const apk = release.assets?.find((a) => a.name.toLowerCase().endsWith('.apk'));
    if (!apk) return { tipo: 'no-se-pudo', motivo: `La versión ${version} no trae el APK adjunto.` };
    return {
      tipo: 'hay-nueva',
      versionActual: versionInstalada,
      nueva: { version, notas: (release.body ?? '').trim(), urlApk: apk.browser_download_url, tamanoBytes: apk.size },
    };
  } catch (e) {
    const sinRed = e instanceof Error && e.name === 'AbortError';
    return { tipo: 'no-se-pudo', motivo: sinRed ? 'GitHub no respondió a tiempo.' : 'No hay internet para consultar GitHub.' };
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Baja el APK y abre el instalador de Android. `alProgreso` recibe un número de 0 a 1.
 * Devuelve un mensaje de error en español si algo falla, o null si el instalador quedó abierto.
 */
export async function descargarEInstalar(nueva: VersionDisponible, alProgreso: (fraccion: number) => void): Promise<string | null> {
  if (!puedeActualizarse) return 'Solo se puede actualizar desde la tablet.';
  const carpeta = SistemaDeArchivos.cacheDirectory;
  if (!carpeta) return 'La tablet no tiene dónde guardar la descarga.';
  const destino = `${carpeta}erik-kiosco-${nueva.version}.apk`;
  try {
    await SistemaDeArchivos.deleteAsync(destino, { idempotent: true });
    const descarga = SistemaDeArchivos.createDownloadResumable(nueva.urlApk, destino, {}, ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
      const total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : nueva.tamanoBytes;
      if (total > 0) alProgreso(Math.min(1, totalBytesWritten / total));
    });
    const resultado = await descarga.downloadAsync();
    if (!resultado || resultado.status !== 200) return `No se pudo bajar la versión (GitHub respondió ${resultado?.status ?? 'nada'}).`;

    // Si el archivo quedó incompleto, el instalador diría «el paquete no es válido»: mejor avisarlo antes.
    const info = await SistemaDeArchivos.getInfoAsync(destino);
    if (!info.exists || (nueva.tamanoBytes > 0 && info.size !== nueva.tamanoBytes)) return 'La descarga quedó incompleta. Probá de nuevo.';

    const uriDeContenido = await SistemaDeArchivos.getContentUriAsync(destino);
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: uriDeContenido,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      type: 'application/vnd.android.package-archive',
    });
    return null;
  } catch (e) {
    console.warn('[actualizacion] Falló la descarga o la instalación', e);
    return 'No se pudo instalar la versión nueva. Si Android lo pide, permití «instalar apps desconocidas» para ERIK Kiosco.';
  }
}
