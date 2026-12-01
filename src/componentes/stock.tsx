// Cantidades en stock para el personal. Solo aparece con el «modo admin» prendido (Ajustes, con el PIN):
// al cliente nunca se le muestran cantidades, solo «Disponible» / «Consultá disponibilidad».
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Stock } from '@/lib/api';
import { useKiosco } from '@/lib/kiosco';
import { colores, espacio, letra, radio, tam } from '@/lib/tema';

function textoStock(s: Stock): string {
  const partes: string[] = [];
  if (s.stock_local !== null) partes.push(`local ${s.stock_local}`);
  if (s.stock_online !== null) partes.push(`online ${s.stock_online}`);
  const total = s.stock === null ? 'sin dato' : String(s.stock);
  return partes.length ? `Stock: ${total} (${partes.join(' · ')})` : `Stock: ${total}`;
}

/** Los códigos del artículo para el admin: número de artículo (es el SKU de la tienda), el código de barras
 * si se escaneó y si está publicado en la tienda online. Salen de lo que la tablet ya tiene. */
function textoCodigos(codigo: number, codigoBarras?: string | null, link?: string | null): string {
  const partes = [`Art. ${codigo}`];
  if (codigoBarras) partes.push(`Cód. barras ${codigoBarras}`);
  partes.push(link ? 'En la tienda online' : 'No está en la tienda online');
  return partes.join(' · ');
}

export function CantidadStock({
  codigo,
  chica = false,
  codigoBarras,
  link,
}: {
  codigo: number | null;
  chica?: boolean;
  codigoBarras?: string | null;
  link?: string | null;
}) {
  const { cliente, modoAdmin } = useKiosco();
  const [resultado, setResultado] = useState<{ codigo: number; texto: string; error: boolean } | null>(null);

  useEffect(() => {
    if (!modoAdmin || !cliente || codigo === null) return;
    let vigente = true;
    cliente
      .stock(codigo)
      .then((s) => vigente && setResultado({ codigo, texto: textoStock(s), error: false }))
      // Si ERIK o MAGNETO no responden (o ERIK es viejo y no tiene la ruta), se dice que no se pudo consultar
      .catch(() => vigente && setResultado({ codigo, texto: 'No se pudo consultar el stock', error: true }));
    return () => {
      vigente = false;
    };
  }, [cliente, codigo, modoAdmin]);

  if (!modoAdmin || codigo === null) return null;
  const actual = resultado?.codigo === codigo ? resultado : null;
  const color = actual?.error ? colores.aviso : colores.magClaro;
  return (
    <View style={{ alignSelf: 'flex-start', gap: 2 }}>
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: espacio.xs,
        paddingHorizontal: espacio.s,
        paddingVertical: 3,
        borderRadius: radio.s,
        borderWidth: 1,
        borderColor: color,
        marginTop: espacio.xs,
      }}
    >
      <Ionicons name="cube-outline" size={tam(chica ? 16 : 20)} color={color} />
      <Text style={{ color, fontSize: chica ? letra.chica - 2 : letra.chica, fontWeight: '700' }}>
        {actual ? actual.texto : 'Consultando stock…'}
      </Text>
    </View>
    <Text style={{ color: colores.textoSuave, fontSize: chica ? letra.chica - 3 : letra.chica - 1 }} selectable>
      {textoCodigos(codigo, codigoBarras, link)}
    </Text>
    </View>
  );
}
