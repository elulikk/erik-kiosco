// Ficha de un producto: foto grande, precio, si hay en el local, descripción y «Preguntarle a ERIK».
import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorApi, type Ficha } from '@/lib/api';
import { useKiosco } from '@/lib/kiosco';
import { useVertical } from '@/lib/pantalla';
import { Aviso, Boton, Cabecera, Cargando, estilos } from '@/componentes/ui';
import { GaleriaFotos } from '@/componentes/galeria';
import { DetalleProducto } from '@/componentes/detalle';
import { espacio, tam } from '@/lib/tema';

export default function Producto() {
  const router = useRouter();
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const { cliente, conexion } = useKiosco();
  const vertical = useVertical();
  const { height } = useWindowDimensions();
  // Que la foto entre entera: parada deja lugar abajo para el precio; acostada, para la cabecera
  const altoFoto = vertical ? Math.min(tam(340), height * 0.32) : Math.min(tam(460), height - tam(190));
  // El resultado queda con el código que se pidió: si cambia el código, lo viejo no se muestra
  const [resultado, setResultado] = useState<{
    codigo: string;
    ficha?: Ficha;
    error?: { estado: number; texto: string };
  } | null>(null);

  useEffect(() => {
    const numero = Number(codigo);
    if (!cliente || !Number.isFinite(numero)) return;
    let vigente = true;
    cliente
      .ficha(numero)
      .then((ficha) => vigente && setResultado({ codigo, ficha }))
      .catch(
        (e) =>
          vigente &&
          setResultado({
            codigo,
            error: { estado: e instanceof ErrorApi ? e.estado : 0, texto: e instanceof Error ? e.message : String(e) },
          }),
      );
    return () => {
      vigente = false;
    };
  }, [cliente, codigo]);

  const actual = resultado?.codigo === codigo ? resultado : null;
  const ficha = actual?.ficha ?? null;
  const error = actual?.error ?? null;

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/inicio'));
  const cabecera = <Cabecera titulo="Producto" derecha={<Boton texto="Volver" icono="arrow-back" variante="secundario" onPress={volver} />} />;

  if (error) {
    return (
      <View style={estilos.pantalla}>
        {cabecera}
        <Aviso
          icono={error.estado === 404 ? 'help-circle-outline' : 'cloud-offline-outline'}
          titulo={
            error.estado !== 404
              ? 'No pudimos consultar el producto'
              : // Sin ERIK solo se ve la tienda online: que no esté ahí no quiere decir que no esté en el local
                conexion === 'respaldo'
                ? 'No lo encontramos en la tienda online'
                : 'Ese producto no está en el catálogo'
          }
          detalle={error.estado === 404 ? 'Consultá en el mostrador.' : `${error.texto} Consultá en el mostrador.`}
        />
      </View>
    );
  }
  if (!ficha) {
    return (
      <View style={estilos.pantalla}>
        {cabecera}
        <Cargando />
      </View>
    );
  }

  return (
    <View style={estilos.pantalla}>
      {cabecera}
      <View style={{ flex: 1, flexDirection: vertical ? 'column' : 'row', padding: espacio.xl, gap: espacio.xl }}>
        <View style={vertical ? undefined : { flex: 1 }}>
          <GaleriaFotos ficha={ficha} alto={altoFoto} />
        </View>
        <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: espacio.l }}>
          <DetalleProducto ficha={ficha} />
        </ScrollView>
      </View>
    </View>
  );
}
