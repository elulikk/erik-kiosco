// Lo que se ve de un producto: marca, nombre, precio, si hay, «Preguntarle a ERIK», descripción y
// características. Lo usan la ficha (/producto/[codigo]) y el panel del costado del catálogo con la tablet acostada.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Ficha } from '@/lib/api';
import { precioProducto } from '@/lib/formato';
import { Boton, EtiquetaStock, estilos } from './ui';
import { CantidadStock } from './stock';
import { colores, espacio, letra, radio } from '@/lib/tema';

const LARGO_MAX_DESCRIPCION = 900;

function especificacionesComoLista(spec: Ficha['especificaciones']): [string, string][] {
  if (!spec) return [];
  if (typeof spec === 'string') return [];
  return Object.entries(spec)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim())
    .slice(0, 12)
    .map(([k, v]) => [k, String(v)]);
}

/** Datos del producto. `acciones` se suma al lado de «Preguntarle a ERIK» (por ejemplo, «Ver ficha completa»). */
export function DetalleProducto({ ficha, acciones, chico = false }: { ficha: Ficha; acciones?: ReactNode; chico?: boolean }) {
  const router = useRouter();
  const descripcion =
    ficha.descripcion && ficha.descripcion.length > LARGO_MAX_DESCRIPCION
      ? `${ficha.descripcion.slice(0, LARGO_MAX_DESCRIPCION).trimEnd()}…`
      : ficha.descripcion;
  const specs = especificacionesComoLista(ficha.especificaciones);

  return (
    <View style={{ gap: espacio.m }}>
      {ficha.marca ? <Text style={estilosDetalle.marca}>{ficha.marca}</Text> : null}
      <Text style={[estilosDetalle.nombre, chico && estilosDetalle.nombreChico]}>{ficha.nombre}</Text>
      <Text style={[estilosDetalle.precio, chico && { fontSize: letra.titulo }]}>{precioProducto(ficha)}</Text>
      <EtiquetaStock hay={ficha.hay_stock} />
      <CantidadStock codigo={ficha.codigo} link={ficha.link} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m, marginTop: espacio.m }}>
        <Boton
          texto="Preguntarle a ERIK"
          icono="chatbubble-ellipses-outline"
          grande={!chico}
          onPress={() => router.push({ pathname: '/chat', params: { pregunta: `Contame más sobre «${ficha.nombre}»` } })}
        />
        {acciones}
      </View>
      <Text style={[estilos.textoSuave, { marginTop: espacio.s }]}>
        ¿Lo querés llevar? Acercate al mostrador y te lo preparamos.
      </Text>
      {descripcion ? (
        <View style={estilosDetalle.bloque}>
          <Text style={estilosDetalle.bloqueTitulo}>Descripción</Text>
          <Text style={[estilos.texto, { fontSize: letra.chica + 1 }]}>{descripcion}</Text>
        </View>
      ) : null}
      {specs.length ? (
        <View style={estilosDetalle.bloque}>
          <Text style={estilosDetalle.bloqueTitulo}>Características</Text>
          {specs.map(([k, v]) => (
            <Text key={k} style={[estilos.texto, { fontSize: letra.chica + 1 }]}>
              <Text style={{ color: colores.textoSuave }}>{k}: </Text>
              {v}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const estilosDetalle = StyleSheet.create({
  marca: { color: colores.magClaro, fontSize: letra.normal, fontWeight: '700', textTransform: 'uppercase' },
  nombre: { color: colores.texto, fontSize: letra.titulo, fontWeight: '800', lineHeight: letra.titulo * 1.2 },
  nombreChico: { fontSize: letra.grande, lineHeight: letra.grande * 1.25 },
  precio: { color: colores.texto, fontSize: letra.enorme, fontWeight: '800' },
  bloque: { backgroundColor: colores.superficie, borderRadius: radio.m, padding: espacio.l, gap: espacio.s, marginTop: espacio.m },
  bloqueTitulo: { color: colores.textoSuave, fontSize: letra.chica, fontWeight: '800', textTransform: 'uppercase' },
});
