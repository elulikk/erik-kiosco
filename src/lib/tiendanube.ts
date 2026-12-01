// Respaldo sin servidor: si la tablet no llega a ERIK (PC apagada, sin wifi ni túnel), el catálogo, las fichas y
// el escáner le preguntan directo a la API de Tiendanube. El token viene en el QR de ERIK y es de una app que
// solo lee productos (ERIK rechaza uno que vea pedidos o clientes). Devuelve lo mismo que el cliente de ERIK:
// nunca cantidades en stock, solo «hay» / «no hay». La charla con ERIK, las promos y el stock del modo admin
// no existen sin servidor.
import {
  ErrorApi,
  type ClienteApi,
  type Ficha,
  type PaginaCatalogo,
  type Producto,
  type RespaldoTiendanube,
} from './api';

const API = 'https://api.tiendanube.com/v1';
const POR_PAGINA = 12;
const SIN_TIENDA = 'No se pudo consultar la tienda online en este momento.';
export const SIN_ERIK = 'Sin conexión con el local: ERIK no puede responder ahora.';

type Texto = string | Record<string, string | null> | null | undefined;

type VarianteTN = {
  sku?: string | null;
  barcode?: string | null;
  price?: string | number | null;
  promotional_price?: string | number | null;
  stock?: number | null;
  stock_management?: boolean;
};

type ProductoTN = {
  id: number;
  name?: Texto;
  description?: Texto;
  brand?: string | null;
  canonical_url?: string | null;
  published?: boolean;
  images?: { src?: string | null; position?: number | null }[];
  categories?: { name?: Texto }[];
  variants?: VarianteTN[];
};

/** Los textos de Tiendanube vienen por idioma ({ es: '…' }). */
function texto(valor: Texto): string {
  if (!valor) return '';
  if (typeof valor === 'string') return valor;
  return valor.es ?? Object.values(valor).find((v) => typeof v === 'string' && v.trim()) ?? '';
}

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í',
  oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', ntilde: 'ñ',
  Ntilde: 'Ñ', uuml: 'ü', iquest: '¿', iexcl: '¡', deg: '°', ordm: 'º', ordf: 'ª', middot: '·', bull: '•',
  ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘',
};

/** La descripción de Tiendanube es HTML: se pasa a texto con sus saltos de línea. */
export function textoDeHtml(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (todo, nombre) => ENTIDADES[nombre] ?? todo)
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function numero(valor: string | number | null | undefined): number {
  const n = typeof valor === 'number' ? valor : parseFloat(String(valor ?? ''));
  return Number.isFinite(n) ? n : 0;
}

/** Precio de venta de la variante: el promocional si tiene, si no el de lista. */
function precioVariante(v: VarianteTN): number {
  const promo = numero(v.promotional_price);
  return Math.round(promo > 0 ? promo : numero(v.price));
}

function hayVariante(v: VarianteTN): boolean {
  // stock null = la tienda no controla stock de esa variante (siempre se puede comprar)
  return v.stock_management === false || v.stock == null || v.stock > 0;
}

/** En la tienda el SKU es el código de MAGNETO: así la ficha y el escáner usan el mismo código que con ERIK. */
function codigoDe(variantes: VarianteTN[]): number | null {
  for (const v of variantes) {
    const sku = String(v.sku ?? '').trim();
    if (/^\d{1,9}$/.test(sku)) return Number(sku);
  }
  return null;
}

/** URL https de una foto de Tiendanube («//d2r9…» → «https://d2r9…»); null si no sirve. */
function urlFoto(src: string | null | undefined): string | null {
  const url = String(src ?? '').trim();
  if (url.startsWith('//')) return `https:${url}`;
  return url.toLowerCase().startsWith('https://') ? url : null;
}

/** Todas las fotos del producto, en el orden de la tienda (la primera es la portada). */
export function fotosDe(p: ProductoTN): string[] {
  const ordenadas = [...(p.images ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return [...new Set(ordenadas.map((i) => urlFoto(i.src)).filter((u): u is string => Boolean(u)))];
}

export function tarjetaTiendanube(p: ProductoTN): Producto {
  const variantes = p.variants ?? [];
  const conPrecio = variantes.map(precioVariante).filter((n) => n > 0);
  const precio = conPrecio.length ? Math.min(...conPrecio) : 0;
  const hasta = conPrecio.length ? Math.max(...conPrecio) : 0;
  const link = String(p.canonical_url ?? '').trim();
  return {
    codigo: codigoDe(variantes),
    nombre: texto(p.name).replace(/\s+/g, ' ').trim(),
    precio,
    precio_hasta: hasta > precio ? hasta : null,
    hay_stock: variantes.some(hayVariante),
    imagen_url: fotosDe(p)[0] ?? null,
    link: link || null,
  };
}

export function fichaTiendanube(p: ProductoTN): Ficha {
  const descripcion = textoDeHtml(texto(p.description));
  const categoria = texto(p.categories?.[0]?.name).trim();
  return {
    ...tarjetaTiendanube(p),
    marca: p.brand?.trim() || null,
    categoria: categoria || null,
    descripcion: descripcion || null,
    especificaciones: null,
    imagenes: fotosDe(p),
  };
}

// Función de fotos del último cliente armado, con la tienda y el token para los que sirve
let fotosPorCodigo: { respaldo: string; pedir: (codigo: number) => Promise<string[]> } | null = null;
const claveRespaldo = (r: RespaldoTiendanube) => `${r.tienda}:${r.token}`;
const fotosGuardadas = new Map<string, Promise<string[]>>();

/**
 * Todas las fotos de un artículo en la tienda online, por su SKU (= número de artículo de MAGNETO). Sirve con ERIK
 * conectado o sin él, si la tablet tiene el respaldo de Tiendanube. Se guardan en memoria para no pedirlas de nuevo.
 * Si algo falla devuelve [] (la ficha sigue con la foto que ya tenía).
 */
export function fotosTiendanube(respaldo: RespaldoTiendanube, codigo: number): Promise<string[]> {
  const clave = `${respaldo.tienda}:${codigo}`;
  const guardada = fotosGuardadas.get(clave);
  if (guardada) return guardada;
  if (fotosPorCodigo?.respaldo !== claveRespaldo(respaldo)) crearClienteTiendanube(respaldo);
  const pedido = fotosPorCodigo!.pedir(codigo).catch((e) => {
    console.info('[tiendanube] No se pudieron traer las fotos de', codigo, e);
    fotosGuardadas.delete(clave); // que se pueda volver a intentar
    return [] as string[];
  });
  fotosGuardadas.set(clave, pedido);
  return pedido;
}

export function crearClienteTiendanube(respaldo: RespaldoTiendanube): ClienteApi {
  const base = `${API}/${respaldo.tienda}`;

  async function pedir(ruta: string, params: Record<string, string>): Promise<{ productos: ProductoTN[]; total: number | null }> {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), 12000);
    let respuesta: Response;
    try {
      respuesta = await fetch(`${base}${ruta}?${new URLSearchParams(params)}`, {
        headers: {
          Authentication: `bearer ${respaldo.token}`,
          'User-Agent': 'ERIK Kiosco (Mag Tecnologia)',
          Accept: 'application/json',
        },
        signal: control.signal,
      });
    } catch (e) {
      console.info('[tiendanube] Sin respuesta', e);
      throw new ErrorApi(0, SIN_TIENDA);
    } finally {
      clearTimeout(reloj);
    }
    // Tiendanube responde 404 cuando la búsqueda no trae nada
    if (respuesta.status === 404) return { productos: [], total: 0 };
    if (respuesta.status === 401 || respuesta.status === 403) {
      throw new ErrorApi(0, 'La tienda online no acepta el token de la tablet: hay que volver a vincularla desde ERIK.');
    }
    if (!respuesta.ok) throw new ErrorApi(0, SIN_TIENDA);
    const datos = (await respuesta.json()) as unknown;
    const total = Number(respuesta.headers.get('x-total-count'));
    return {
      productos: Array.isArray(datos) ? (datos as ProductoTN[]).filter((p) => p && p.published !== false) : [],
      total: Number.isFinite(total) && respuesta.headers.has('x-total-count') ? total : null,
    };
  }

  /** El producto que tiene una variante con ese código (SKU o código de barras). */
  async function buscarPorCodigo(codigo: string, campos: ('sku' | 'barcode')[]): Promise<Ficha> {
    const { productos } = await pedir('/products', { q: codigo, per_page: '30', published: 'true' });
    const limpio = codigo.trim();
    const encontrado = productos.find((p) =>
      (p.variants ?? []).some((v) => campos.some((c) => String(v[c] ?? '').trim() === limpio)),
    );
    if (!encontrado) throw new ErrorApi(404, 'No encontramos ese producto en la tienda online.');
    return fichaTiendanube(encontrado);
  }

  fotosPorCodigo = { respaldo: claveRespaldo(respaldo), pedir: async (codigo: number) => {
    const { productos } = await pedir('/products', { q: String(codigo), per_page: '30', published: 'true' });
    const encontrado = productos.find((p) => (p.variants ?? []).some((v) => String(v.sku ?? '').trim() === String(codigo)));
    return encontrado ? fotosDe(encontrado) : [];
  } };

  const sinServidor = () => Promise.reject(new ErrorApi(0, SIN_ERIK));

  return {
    base,
    origen: 'tiendanube',
    estado: sinServidor,
    promos: () => Promise.resolve({ promos: [] }),
    nuevaSesion: sinServidor,
    enviar: sinServidor,
    mensajes: sinServidor,
    cerrar: () => Promise.resolve({ cerrada: false }),
    productos: async (q: string, offset = 0): Promise<PaginaCatalogo> => {
      const pagina = Math.floor(offset / POR_PAGINA) + 1;
      const { productos, total } = await pedir('/products', {
        q,
        page: String(pagina),
        per_page: String(POR_PAGINA),
        published: 'true',
      });
      const siguiente = (pagina - 1) * POR_PAGINA + productos.length;
      return {
        productos: productos.map(tarjetaTiendanube),
        hay_mas: total !== null ? siguiente < total : productos.length === POR_PAGINA,
        siguiente_offset: pagina * POR_PAGINA,
        parecidos: false,
      };
    },
    ficha: (codigo: number) => buscarPorCodigo(String(codigo), ['sku']),
    // El stock con cantidades es del modo admin y sale de MAGNETO: sin ERIK no se consulta
    stock: sinServidor,
    codigoBarras: (codigo: string) => buscarPorCodigo(codigo, ['barcode', 'sku']),
  };
}
