// Exportar una lista de escaneados en PDF o Excel (.xlsx) y abrir el menú de compartir de Android (WhatsApp, Gmail,
// Drive…). Solo se usa en modo admin. El archivo puede terminar en manos de un cliente: lleva precio y
// «Disponible» / «Consultá disponibilidad», nunca cantidades en stock.
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as SistemaDeArchivos from 'expo-file-system/legacy';
import { strToU8, zipSync } from 'fflate';
import { pesos } from './formato';
import type { Escaneado } from './kiosco';

export type Formato = 'pdf' | 'xlsx';

const MIME: Record<Formato, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

type Fila = { articulo: number | null; nombre: string; precio: number | null; disponible: string; codigoBarras: string };

function filas(items: Escaneado[]): Fila[] {
  return items.map((e) => ({
    articulo: e.producto.codigo,
    nombre: e.producto.nombre,
    // Sin código no hay ficha ni precio confirmado: se deja en blanco
    precio: e.producto.codigo ? e.producto.precio : null,
    disponible: e.producto.hay_stock ? 'Disponible' : 'Consultá disponibilidad',
    codigoBarras: e.codigoBarras.startsWith('escrito-') ? '' : e.codigoBarras,
  }));
}

function fecha(cuando: number): string {
  return new Date(cuando).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Nombre de archivo sin caracteres raros: «Presupuesto Juan» → «Presupuesto_Juan». */
export function nombreDeArchivo(nombre: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return (limpio || 'lista').slice(0, 60);
}

// ─── PDF ──────────────────────────────────────────────────────────────────────

function escaparHtml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function htmlDeLista(nombre: string, items: Escaneado[], cuando = Date.now()): string {
  const datos = filas(items);
  const total = datos.reduce((suma, f) => suma + (f.precio ?? 0), 0);
  const cuerpo = datos
    .map(
      (f) => `<tr>
        <td>${f.articulo ?? '—'}</td>
        <td>${escaparHtml(f.nombre)}</td>
        <td class="num">${f.precio !== null ? pesos(f.precio) : 'Consultar'}</td>
        <td>${f.disponible}</td>
      </tr>`,
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1c2430; margin: 28px; font-size: 12px; }
    h1 { font-size: 20px; margin: 0; } .sub { color: #5b6778; margin: 4px 0 18px; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; background: #1c2430; color: #fff; padding: 7px 8px; font-size: 11px; }
    td { padding: 7px 8px; border-bottom: 1px solid #dde2ea; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; } tfoot td { font-weight: bold; border-bottom: none; font-size: 13px; }
    .nota { color: #5b6778; font-size: 10px; margin-top: 18px; }
  </style></head><body>
    <h1>Mag Tecnología · ${escaparHtml(nombre)}</h1>
    <div class="sub">${fecha(cuando)} · ${datos.length} ${datos.length === 1 ? 'artículo' : 'artículos'}</div>
    <table>
      <thead><tr><th>Art.</th><th>Producto</th><th class="num">Precio</th><th>Disponibilidad</th></tr></thead>
      <tbody>${cuerpo}</tbody>
      <tfoot><tr><td></td><td>Total</td><td class="num">${pesos(total)}</td><td></td></tr></tfoot>
    </table>
    <div class="nota">Precios sujetos a cambio sin previo aviso. Disponibilidad a confirmar en el local.</div>
  </body></html>`;
}

// ─── Excel (.xlsx armado a mano: un zip con unos pocos XML) ───────────────────

function escaparXml(texto: string): string {
  return escaparHtml(texto).replace(/'/g, '&apos;');
}

function letraColumna(indice: number): string {
  return String.fromCharCode(65 + indice);
}

type Celda = { texto: string; estilo?: number } | { numero: number; estilo?: number } | { formula: string; estilo?: number } | null;

function celdaXml(celda: Celda, ref: string): string {
  if (!celda) return '';
  const s = celda.estilo ? ` s="${celda.estilo}"` : '';
  if ('numero' in celda) return `<c r="${ref}"${s}><v>${celda.numero}</v></c>`;
  if ('formula' in celda) return `<c r="${ref}"${s}><f>${escaparXml(celda.formula)}</f></c>`;
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${escaparXml(celda.texto)}</t></is></c>`;
}

// Estilos: 0 normal, 1 negrita, 2 pesos, 3 pesos en negrita
const ESTILOS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export function xlsxDeLista(nombre: string, items: Escaneado[], cuando = Date.now()): Uint8Array {
  const datos = filas(items);
  const tabla: Celda[][] = [
    [{ texto: `Mag Tecnología · ${nombre}`, estilo: 1 }],
    [{ texto: fecha(cuando) }],
    [],
    ['Artículo', 'Producto', 'Precio', 'Disponibilidad', 'Código de barras'].map((t) => ({ texto: t, estilo: 1 })),
    ...datos.map((f): Celda[] => [
      f.articulo !== null ? { numero: f.articulo } : { texto: '—' },
      { texto: f.nombre },
      f.precio !== null ? { numero: f.precio, estilo: 2 } : { texto: 'Consultar' },
      { texto: f.disponible },
      f.codigoBarras ? { texto: f.codigoBarras } : null,
    ]),
  ];
  const primera = 5; // fila de Excel del primer artículo
  const ultima = primera + datos.length - 1;
  tabla.push([null, { texto: 'Total', estilo: 1 }, { formula: datos.length ? `SUM(C${primera}:C${ultima})` : '0', estilo: 3 }]);

  const filasXml = tabla
    .map((fila, i) => `<row r="${i + 1}">${fila.map((c, j) => celdaXml(c, `${letraColumna(j)}${i + 1}`)).join('')}</row>`)
    .join('');
  const hoja = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<cols><col min="1" max="1" width="11" customWidth="1"/><col min="2" max="2" width="60" customWidth="1"/><col min="3" max="3" width="14" customWidth="1"/><col min="4" max="4" width="24" customWidth="1"/><col min="5" max="5" width="18" customWidth="1"/></cols>
<sheetData>${filasXml}</sheetData>
</worksheet>`;

  return zipSync({
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Escaneados" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(hoja),
    'xl/styles.xml': strToU8(ESTILOS_XML),
  });
}

// ─── Guardar y compartir ──────────────────────────────────────────────────────

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64(bytes: Uint8Array): string {
  let salida = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    salida += ALFABETO[(n >> 18) & 63] + ALFABETO[(n >> 12) & 63];
    salida += i + 1 < bytes.length ? ALFABETO[(n >> 6) & 63] : '=';
    salida += i + 2 < bytes.length ? ALFABETO[n & 63] : '=';
  }
  return salida;
}

function descargarEnLaWeb(contenido: BlobPart, nombre: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Arma el archivo y abre el menú de compartir. Lanza Error con un mensaje para mostrar si algo falla. */
export async function exportarLista(nombre: string, items: Escaneado[], formato: Formato): Promise<void> {
  if (!items.length) throw new Error('La lista está vacía.');
  const archivo = `${nombreDeArchivo(nombre)}.${formato}`;
  const html = formato === 'pdf' ? htmlDeLista(nombre, items) : null;
  const bytes = formato === 'xlsx' ? xlsxDeLista(nombre, items) : null;

  if (Platform.OS === 'web') {
    if (html) await Print.printAsync({ html });
    else descargarEnLaWeb(bytes as BlobPart, archivo, MIME.xlsx);
    return;
  }

  const carpeta = SistemaDeArchivos.cacheDirectory;
  if (!carpeta) throw new Error('La tablet no tiene dónde guardar el archivo.');
  const destino = `${carpeta}${archivo}`;
  await SistemaDeArchivos.deleteAsync(destino, { idempotent: true });
  if (html) {
    const { uri } = await Print.printToFileAsync({ html });
    await SistemaDeArchivos.moveAsync({ from: uri, to: destino });
  } else {
    await SistemaDeArchivos.writeAsStringAsync(destino, base64(bytes!), { encoding: SistemaDeArchivos.EncodingType.Base64 });
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Esta tablet no puede compartir archivos.');
  await Sharing.shareAsync(destino, { mimeType: MIME[formato], dialogTitle: `Compartir ${archivo}` });
}
