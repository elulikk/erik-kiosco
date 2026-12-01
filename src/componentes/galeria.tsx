// Fotos de la ficha: la grande arriba y, si hay más de una, miniaturas tocables abajo. Las fotos salen de la ficha
// (el respaldo de Tiendanube ya las trae todas) y, si la tablet tiene el respaldo configurado, se completan con las
// de la tienda online por el número de artículo (con ERIK la ficha trae solo la portada).
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import type { Ficha } from '@/lib/api';
import { useKiosco } from '@/lib/kiosco';
import { fotosTiendanube } from '@/lib/tiendanube';
import { FotoProducto } from './ui';
import { colores, espacio, radio, tam } from '@/lib/tema';

function juntar(...listas: (string | null | undefined)[][]): string[] {
  return [...new Set(listas.flat().filter((u): u is string => Boolean(u)))];
}

export function GaleriaFotos({ ficha, alto }: { ficha: Ficha; alto: number }) {
  const { vinculo } = useKiosco();
  const propias = juntar([ficha.imagen_url], ficha.imagenes ?? []);
  // Las de la tienda quedan con el código del que son: si cambia el producto, no se mezclan
  const [deLaTienda, setDeLaTienda] = useState<{ codigo: number; fotos: string[] } | null>(null);
  const [elegida, setElegida] = useState<{ codigo: number | null; url: string } | null>(null);

  const respaldo = vinculo?.tiendanube ?? null;
  const yaTraeTodas = Boolean(ficha.imagenes?.length); // la ficha del respaldo ya viene con todas
  useEffect(() => {
    if (!respaldo || ficha.codigo === null || yaTraeTodas) return;
    let vigente = true;
    const codigo = ficha.codigo;
    fotosTiendanube(respaldo, codigo).then((fotos) => vigente && setDeLaTienda({ codigo, fotos }));
    return () => {
      vigente = false;
    };
  }, [respaldo, ficha.codigo, yaTraeTodas]);

  const fotos = juntar(propias, deLaTienda?.codigo === ficha.codigo ? deLaTienda.fotos : []);
  const actual = elegida?.codigo === ficha.codigo && fotos.includes(elegida.url) ? elegida.url : (fotos[0] ?? null);
  const lado = tam(72);

  if (fotos.length < 2) return <FotoProducto url={actual} alto={alto} />;
  return (
    <View style={{ gap: espacio.s }}>
      <FotoProducto url={actual} alto={alto - lado - espacio.s} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: espacio.s }}>
        {fotos.map((url) => (
          <Pressable
            key={url}
            onPress={() => setElegida({ codigo: ficha.codigo, url })}
            style={{
              width: lado,
              height: lado,
              borderRadius: radio.s,
              overflow: 'hidden',
              backgroundColor: '#ffffff',
              borderWidth: 3,
              borderColor: url === actual ? colores.magClaro : 'transparent',
            }}
          >
            <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
