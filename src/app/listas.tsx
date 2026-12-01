// Listas de escaneados guardadas (solo modo admin): abrir una en el escáner, exportarla en PDF o Excel, o borrarla.
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useKiosco } from '@/lib/kiosco';
import { borrarLista, leerListas, type ListaGuardada } from '@/lib/listas';
import { exportarLista, type Formato } from '@/lib/exportar';
import { pesos } from '@/lib/formato';
import { Aviso, Boton, Cabecera, Cargando, estilos } from '@/componentes/ui';
import { colores, espacio, letra, radio } from '@/lib/tema';

export default function Listas() {
  const router = useRouter();
  const { modoAdmin, reemplazarEscaneados, registrarActividad } = useKiosco();
  const [listas, setListas] = useState<ListaGuardada[] | null>(null);
  const [aBorrar, setABorrar] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);

  const cargar = useCallback(() => {
    leerListas().then(setListas);
  }, []);
  useEffect(cargar, [cargar]);

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/escaner'));
  const cabecera = <Cabecera titulo="Listas guardadas" derecha={<Boton texto="Volver" icono="arrow-back" variante="secundario" onPress={volver} />} />;

  if (!modoAdmin) {
    return (
      <View style={estilos.pantalla}>
        {cabecera}
        <Aviso icono="lock-closed-outline" titulo="Solo con el modo admin" detalle="Se prende en Ajustes, con el PIN." />
      </View>
    );
  }

  const abrir = (lista: ListaGuardada) => {
    reemplazarEscaneados(lista.items);
    router.replace('/escaner');
  };

  const exportar = async (lista: ListaGuardada, formato: Formato) => {
    registrarActividad();
    setMensaje(null);
    try {
      await exportarLista(lista.nombre, lista.items, formato);
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : 'No se pudo exportar.', error: true });
    }
  };

  const borrar = async (lista: ListaGuardada) => {
    // Primer toque pide confirmación; el segundo borra
    if (aBorrar !== lista.id) {
      setABorrar(lista.id);
      return;
    }
    setABorrar(null);
    try {
      await borrarLista(lista.id);
      setMensaje({ texto: `Se borró «${lista.nombre}».`, error: false });
      cargar();
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : 'No se pudo borrar.', error: true });
    }
  };

  return (
    <View style={estilos.pantalla}>
      {cabecera}
      {mensaje ? (
        <Text style={[estilosListas.mensaje, { color: mensaje.error ? colores.aviso : colores.hay }]}>{mensaje.texto}</Text>
      ) : null}
      {listas === null ? (
        <Cargando />
      ) : listas.length === 0 ? (
        <Aviso icono="folder-open-outline" titulo="No hay listas guardadas" detalle="En el escáner, con el modo admin, tocá «Guardar»." />
      ) : (
        <FlatList
          data={listas}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ padding: espacio.xl, gap: espacio.m, width: '100%', maxWidth: 1000, alignSelf: 'center' }}
          renderItem={({ item }) => {
            const total = item.items.reduce((suma, e) => suma + (e.producto.codigo ? e.producto.precio : 0), 0);
            return (
              <View style={estilosListas.fila}>
                <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
                  <Text style={estilosListas.nombre}>{item.nombre}</Text>
                  <Text style={estilos.textoSuave}>
                    {new Date(item.creada).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    {' · '}
                    {item.items.length} {item.items.length === 1 ? 'artículo' : 'artículos'} · {pesos(total)}
                  </Text>
                </View>
                <View style={estilosListas.botones}>
                  <Boton texto="Abrir" icono="barcode-outline" onPress={() => abrir(item)} />
                  <Boton texto="PDF" icono="document-text-outline" variante="secundario" onPress={() => exportar(item, 'pdf')} />
                  <Boton texto="Excel" icono="grid-outline" variante="secundario" onPress={() => exportar(item, 'xlsx')} />
                  <Boton
                    texto={aBorrar === item.id ? '¿Borrar?' : 'Borrar'}
                    icono="trash-outline"
                    variante={aBorrar === item.id ? 'secundario' : 'fantasma'}
                    onPress={() => borrar(item)}
                  />
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const estilosListas = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: espacio.m,
    padding: espacio.l,
    borderRadius: radio.m,
    backgroundColor: colores.superficie,
  },
  nombre: { color: colores.texto, fontSize: letra.grande, fontWeight: '800' },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  mensaje: { fontSize: letra.normal, fontWeight: '600', textAlign: 'center', paddingTop: espacio.m },
});
