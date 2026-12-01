// Inicio: las tres cosas que se pueden hacer, más un buscador y los rubros que se eligen en ERIK.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useKiosco } from '@/lib/kiosco';
import { useVertical } from '@/lib/pantalla';
import { Boton, Cabecera, Chip, Columna, LOGO_ERIK, estilos } from '@/componentes/ui';
import { colores, espacio, letra, radio, tam } from '@/lib/tema';
import type { ComponentProps } from 'react';

type Icono = ComponentProps<typeof Ionicons>['name'];

function Opcion({ titulo, detalle, icono, logo, onPress, color, vertical }: {
  titulo: string;
  detalle: string;
  icono?: Icono;
  logo?: boolean;
  onPress: () => void;
  color: string;
  vertical: boolean;
}) {
  const imagen = logo ? (
    <Image source={LOGO_ERIK} style={{ width: tam(84), height: tam(84) }} contentFit="contain" />
  ) : (
    <Ionicons name={icono!} size={tam(72)} color={color} />
  );
  // Parada: ícono a la izquierda y texto a la derecha, para que las tres entren una abajo de la otra
  if (vertical) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          estilosInicio.opcion,
          estilosInicio.opcionFila,
          { borderLeftColor: color },
          pressed && { opacity: 0.8 },
        ]}
      >
        {imagen}
        <View style={{ flex: 1, gap: espacio.xs }}>
          <Text style={[estilosInicio.opcionTitulo, { textAlign: 'left' }]}>{titulo}</Text>
          <Text style={[estilosInicio.opcionDetalle, { textAlign: 'left' }]}>{detalle}</Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [estilosInicio.opcion, estilosInicio.opcionColumna, { borderTopColor: color }, pressed && { opacity: 0.8 }]}
    >
      {imagen}
      <Text style={estilosInicio.opcionTitulo}>{titulo}</Text>
      <Text style={estilosInicio.opcionDetalle}>{detalle}</Text>
    </Pressable>
  );
}

export default function Inicio() {
  const router = useRouter();
  const { estado, reiniciar } = useKiosco();
  const [busqueda, setBusqueda] = useState('');
  const vertical = useVertical();

  const buscar = (q: string) => {
    const limpia = q.trim();
    if (limpia) router.push({ pathname: '/catalogo', params: { q: limpia } });
  };

  return (
    <View style={estilos.pantalla}>
      <Cabecera derecha={<Boton texto="Terminar" icono="close" variante="fantasma" onPress={reiniciar} />} />
      <ScrollView contentContainerStyle={{ padding: espacio.xl }} keyboardShouldPersistTaps="handled">
        <Columna estilo={{ gap: espacio.xl }}>
        <View style={{ flexDirection: vertical ? 'column' : 'row', gap: espacio.l }}>
          <Opcion
            logo
            titulo="Preguntale a ERIK"
            detalle="Contale qué necesitás y te muestra lo que tenemos."
            color={colores.erik}
            onPress={() => router.push('/chat')}
            vertical={vertical}
          />
          <Opcion
            icono="grid-outline"
            titulo="Ver productos"
            detalle="Recorré el catálogo por rubro, con precio y foto."
            color={colores.mag}
            onPress={() => router.push({ pathname: '/catalogo', params: { q: estado?.rubros?.[0] ?? '' } })}
            vertical={vertical}
          />
          <Opcion
            icono="barcode-outline"
            titulo="Escanear un producto"
            detalle="Apuntá el código de barras a la cámara y mirá el precio."
            color={colores.hay}
            onPress={() => router.push('/escaner')}
            vertical={vertical}
          />
        </View>

        <View style={estilosInicio.buscador}>
          <Ionicons name="search" size={tam(30)} color={colores.textoSuave} />
          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            onSubmitEditing={() => buscar(busqueda)}
            placeholder="¿Qué estás buscando? Ej: cargador para Samsung"
            placeholderTextColor={colores.textoTenue}
            returnKeyType="search"
            style={estilosInicio.buscadorTexto}
          />
          <Boton texto="Buscar" onPress={() => buscar(busqueda)} deshabilitado={!busqueda.trim()} />
        </View>

        {estado?.rubros?.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s }}>
            {estado.rubros.map((r) => (
              <Chip key={r} texto={r} onPress={() => buscar(r)} />
            ))}
          </View>
        ) : null}
        </Columna>
      </ScrollView>
    </View>
  );
}

const estilosInicio = StyleSheet.create({
  opcion: {
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: colores.superficie,
    borderRadius: radio.l,
    paddingVertical: espacio.xl,
    paddingHorizontal: espacio.l,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  opcionColumna: { flex: 1, borderTopWidth: 6 },
  opcionFila: { flexDirection: 'row', gap: espacio.l, paddingVertical: espacio.l, borderLeftWidth: 6 },
  opcionTitulo: { color: colores.texto, fontSize: letra.grande, fontWeight: '800', textAlign: 'center' },
  opcionDetalle: { color: colores.textoSuave, fontSize: letra.chica + 1, textAlign: 'center', lineHeight: (letra.chica + 1) * 1.4 },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: colores.superficie,
    borderRadius: radio.l,
    paddingLeft: espacio.l,
    paddingRight: espacio.s,
    paddingVertical: espacio.s,
    borderWidth: 2,
    borderColor: colores.borde,
  },
  buscadorTexto: { flex: 1, minWidth: 0, color: colores.texto, fontSize: letra.grande, paddingVertical: espacio.s },
});
