// Escáner: el cliente le muestra a la cámara un producto atrás de otro sin tocar la tablet. Cada uno queda en
// la lista del costado (el último arriba) y tocándolo se abre su ficha; al volver, la lista sigue ahí.
// Arranca con la cámara de adelante (la tablet va parada en un atril y la gente le acerca los productos); el
// interruptor de la cabecera pasa a la de atrás, y se recuerda la última cámara usada.
// Arriba de la lista se puede escribir el número de artículo (o el código de barras) si no se puede escanear.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ErrorApi, type Producto } from '@/lib/api';
import { guardar, leer as leerAlmacen } from '@/lib/almacen';
import { useKiosco, type Escaneado } from '@/lib/kiosco';
import { useVertical } from '@/lib/pantalla';
import { precioProducto } from '@/lib/formato';
import { CamaraLectora } from '@/componentes/camara';
import { CantidadStock } from '@/componentes/stock';
import { HerramientasAdmin } from '@/componentes/herramientasAdmin';
import { Boton, Cabecera, EtiquetaStock, FotoProducto, estilos } from '@/componentes/ui';
import { colores, compacto, espacio, letra, radio, tam } from '@/lib/tema';

const SEGUNDOS_RESULTADO = 3;
const CLAVE_CAMARA_FRONTAL = 'escaner.camara_frontal';

type Resultado = { tipo: 'agregado' | 'repetido' | 'aviso'; texto: string };

export default function Escaner() {
  const router = useRouter();
  const { cliente, conexion, escaneados, agregarEscaneado, vaciarEscaneados, modoAdmin } = useKiosco();
  const vertical = useVertical();
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // null mientras se lee del almacén cuál fue la última cámara usada (así no arranca con una y salta a la otra)
  const [frontalGuardada, setFrontalGuardada] = useState<boolean | null>(null);
  const frontal = frontalGuardada ?? true;

  useEffect(() => {
    leerAlmacen(CLAVE_CAMARA_FRONTAL)
      .then((valor) => setFrontalGuardada(valor === null ? true : valor === 'si'))
      .catch((e) => {
        console.warn('[escaner] No se pudo leer la última cámara usada', e);
        setFrontalGuardada(true);
      });
  }, []);

  const cambiarCamara = (esFrontal: boolean) => {
    setFrontalGuardada(esFrontal);
    guardar(CLAVE_CAMARA_FRONTAL, esFrontal ? 'si' : 'no').catch((e) =>
      console.warn('[escaner] No se pudo guardar la cámara elegida', e),
    );
  };

  // El cartel de lo último que se leyó se va solo, para que no confunda con el próximo producto
  useEffect(() => {
    if (!resultado) return;
    const reloj = setTimeout(() => setResultado(null), SEGUNDOS_RESULTADO * 1000);
    return () => clearTimeout(reloj);
  }, [resultado]);

  const [numeroEscrito, setNumeroEscrito] = useState('');

  // Destello verde en toda la pantalla cuando un código se encontró: se ve de reojo sin leer el cartel
  const [destello] = useState(() => new Animated.Value(0));
  const destellar = () => {
    destello.stopAnimation();
    destello.setValue(0);
    Animated.sequence([
      Animated.timing(destello, { toValue: 0.45, duration: 90, useNativeDriver: true }),
      Animated.timing(destello, { toValue: 0, duration: 380, useNativeDriver: true }),
    ]).start();
  };

  /** Busca un código (leído o escrito) y lo suma a la lista. Devuelve true si lo encontró. */
  const agregar = async (clave: string, buscar: () => Promise<Producto>): Promise<boolean> => {
    if (!cliente || buscando) return false;
    // Si ya está en la lista no hace falta preguntarle a ERIK de nuevo: se sube arriba
    const yaEstaba = escaneados.find((e) => e.codigoBarras === clave);
    if (yaEstaba) {
      agregarEscaneado(clave, yaEstaba.producto);
      setResultado({ tipo: 'repetido', texto: `${yaEstaba.producto.nombre} ya está en la lista` });
      destellar();
      return true;
    }
    setBuscando(true);
    try {
      const ficha = await buscar();
      agregarEscaneado(clave, ficha);
      setResultado({ tipo: 'agregado', texto: ficha.nombre });
      destellar();
      return true;
    } catch (e) {
      setResultado({
        tipo: 'aviso',
        texto:
          e instanceof ErrorApi && e.estado === 404
            ? conexion === 'respaldo'
              ? 'No encontramos ese código en la tienda online. Consultá en el mostrador.'
              : 'No encontramos ese código. Probá de nuevo o consultá en el mostrador.'
            : `No pudimos consultar ese código. ${e instanceof Error ? e.message : ''}`.trim(),
      });
    } finally {
      setBuscando(false);
    }
    return false;
  };

  const leer = (codigoBarras: string) => {
    void agregar(codigoBarras, () => cliente!.codigoBarras(codigoBarras));
  };

  // Escrito a mano: un número corto es el número de artículo; si no está como artículo (o es largo, como un
  // EAN de 13), se prueba como código de barras
  const buscarEscrito = async () => {
    const numero = numeroEscrito.trim();
    if (!cliente || !/^\d{1,20}$/.test(numero)) return;
    const buscar = async (): Promise<Producto> => {
      if (numero.length <= 9) {
        try {
          return await cliente.ficha(Number(numero));
        } catch (e) {
          if (!(e instanceof ErrorApi && (e.estado === 404 || e.estado === 400))) throw e;
        }
      }
      return cliente.codigoBarras(numero);
    };
    if (await agregar(`escrito-${numero}`, buscar)) setNumeroEscrito('');
  };

  const abrir = (escaneado: Escaneado) => {
    const codigo = escaneado.producto.codigo;
    if (codigo) router.push({ pathname: '/producto/[codigo]', params: { codigo: String(codigo) } });
  };

  return (
    <View style={estilos.pantalla}>
      <Cabecera
        titulo="Escanear productos"
        derecha={
          <View style={estilosEscaner.botonesCabecera}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
              <Text style={[estilos.textoSuave, compacto && { fontSize: letra.chica }]}>Cámara de adelante</Text>
              <Switch value={frontal} onValueChange={cambiarCamara} trackColor={{ true: colores.mag }} />
            </View>
            <Boton texto="Inicio" icono="home-outline" variante="secundario" onPress={() => router.push('/inicio')} />
            <Boton
              texto="Volver"
              icono="arrow-back"
              variante="secundario"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/inicio'))}
            />
          </View>
        }
      />
      {/* Acostada: cámara a la izquierda y lista a la derecha. Parada: cámara arriba y lista abajo. */}
      <View style={{ flex: 1, flexDirection: vertical ? 'column' : 'row' }}>
        <View style={{ flex: vertical ? 1.25 : 1 }}>
          {frontalGuardada === null ? null : (
            <CamaraLectora
              tipos={['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39']}
              indicacion={buscando ? 'Buscando…' : 'Acercá el código de barras de cada producto'}
              onLeido={leer}
              pausada={buscando}
              frontal={frontal}
              controles={modoAdmin}
            />
          )}
          {resultado ? <CartelResultado resultado={resultado} /> : null}
        </View>
        <ListaEscaneados
          escaneados={escaneados}
          onAbrir={abrir}
          onVaciar={vaciarEscaneados}
          vertical={vertical}
          arriba={
            <>
            <View style={estilosEscaner.escribir}>
              <TextInput
                value={numeroEscrito}
                onChangeText={(t) => setNumeroEscrito(t.replace(/\D/g, ''))}
                onSubmitEditing={buscarEscrito}
                placeholder="N° de artículo"
                placeholderTextColor={colores.textoTenue}
                keyboardType="number-pad"
                returnKeyType="search"
                maxLength={20}
                editable={!buscando}
                style={estilosEscaner.campo}
              />
              <Boton
                texto="Buscar"
                icono="search"
                onPress={buscarEscrito}
                deshabilitado={buscando || !numeroEscrito}
              />
            </View>
            <HerramientasAdmin escaneados={escaneados} />
            </>
          }
        />
      </View>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colores.hay, opacity: destello }]}
      />
    </View>
  );
}

function CartelResultado({ resultado }: { resultado: Resultado }) {
  const aviso = resultado.tipo === 'aviso';
  return (
    <View
      pointerEvents="none"
      style={[estilosEscaner.cartel, { backgroundColor: aviso ? colores.avisoSuave : colores.haySuave }]}
    >
      <Ionicons
        name={aviso ? 'alert-circle-outline' : resultado.tipo === 'repetido' ? 'arrow-up-circle-outline' : 'checkmark-circle'}
        size={tam(30)}
        color={aviso ? colores.aviso : colores.hay}
      />
      <Text style={[estilos.texto, { flex: 1, color: aviso ? colores.aviso : colores.texto, fontWeight: '700' }]} numberOfLines={2}>
        {resultado.texto}
      </Text>
    </View>
  );
}

function ListaEscaneados({
  escaneados,
  onAbrir,
  onVaciar,
  vertical,
  arriba,
}: {
  escaneados: Escaneado[];
  onAbrir: (escaneado: Escaneado) => void;
  onVaciar: () => void;
  vertical: boolean;
  arriba: ReactNode;
}) {
  return (
    <View style={[estilosEscaner.panel, vertical ? estilosEscaner.panelAbajo : estilosEscaner.panelCostado]}>
      {arriba}
      <View style={estilosEscaner.panelCabecera}>
        <Text style={estilosEscaner.panelTitulo}>
          Escaneados{escaneados.length ? ` (${escaneados.length})` : ''}
        </Text>
        {escaneados.length ? (
          <Pressable onPress={onVaciar} hitSlop={12} style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <Text style={estilosEscaner.vaciar}>Vaciar</Text>
          </Pressable>
        ) : null}
      </View>
      {escaneados.length ? (
        <>
          <Text style={[estilos.textoSuave, { fontSize: letra.chica, paddingHorizontal: espacio.m }]}>
            Tocá uno para ver su ficha.
          </Text>
          <FlatList
            data={escaneados}
            keyExtractor={(e) => e.codigoBarras}
            contentContainerStyle={{ padding: espacio.m, gap: espacio.s }}
            renderItem={({ item, index }) => <FilaEscaneado escaneado={item} ultimo={index === 0} onPress={() => onAbrir(item)} />}
          />
        </>
      ) : (
        <View style={[estilos.centro, { backgroundColor: 'transparent' }]}>
          <Ionicons name="barcode-outline" size={tam(56)} color={colores.textoTenue} />
          <Text style={[estilos.textoSuave, { textAlign: 'center', marginTop: espacio.m }]}>
            Lo que escanees va a ir quedando acá.
          </Text>
        </View>
      )}
    </View>
  );
}

function FilaEscaneado({ escaneado, ultimo, onPress }: { escaneado: Escaneado; ultimo: boolean; onPress: () => void }) {
  const { producto } = escaneado;
  const tieneFicha = Boolean(producto.codigo);
  return (
    <Pressable
      onPress={onPress}
      disabled={!tieneFicha}
      style={({ pressed }) => [
        estilosEscaner.fila,
        ultimo && { borderColor: colores.magClaro },
        pressed && { opacity: 0.75 },
      ]}
    >
      <View style={{ width: tam(76) }}>
        <FotoProducto url={producto.imagen_url} alto={tam(76)} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilosEscaner.filaNombre} numberOfLines={2}>
          {producto.nombre}
        </Text>
        {tieneFicha ? (
          <>
            <Text style={estilosEscaner.filaPrecio}>{precioProducto(producto)}</Text>
            <EtiquetaStock hay={producto.hay_stock} />
            <CantidadStock
              codigo={producto.codigo}
              chica
              link={producto.link}
              codigoBarras={escaneado.codigoBarras.startsWith('escrito-') ? null : escaneado.codigoBarras}
            />
          </>
        ) : (
          <Text style={[estilos.textoSuave, { fontSize: letra.chica }]}>Consultá el precio en el mostrador</Text>
        )}
      </View>
      {tieneFicha ? <Ionicons name="chevron-forward" size={tam(26)} color={colores.textoSuave} /> : null}
    </Pressable>
  );
}

const estilosEscaner = StyleSheet.create({
  cartel: {
    position: 'absolute',
    left: espacio.l,
    right: espacio.l,
    bottom: espacio.l,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    padding: espacio.l,
    borderRadius: radio.m,
  },
  escribir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    paddingHorizontal: espacio.m,
    paddingTop: espacio.m,
  },
  campo: {
    flex: 1,
    minWidth: 0,
    color: colores.texto,
    fontSize: letra.normal,
    backgroundColor: colores.superficieAlta,
    borderRadius: radio.m,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: espacio.m,
    paddingVertical: espacio.s,
  },
  botonesCabecera: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: espacio.s },
  panel: { backgroundColor: colores.superficie, borderColor: colores.borde },
  panelCostado: { width: tam(400), borderLeftWidth: 1 },
  panelAbajo: { flex: 1, borderTopWidth: 1 },
  panelCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espacio.m,
    paddingTop: espacio.m,
    paddingBottom: espacio.xs,
  },
  panelTitulo: { color: colores.texto, fontSize: letra.grande, fontWeight: '800' },
  vaciar: { color: colores.magClaro, fontSize: letra.normal, fontWeight: '700' },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    padding: espacio.s,
    borderRadius: radio.m,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colores.superficieAlta,
  },
  filaNombre: { color: colores.texto, fontSize: letra.chica + 1, fontWeight: '700' },
  filaPrecio: { color: colores.texto, fontSize: letra.normal, fontWeight: '800' },
});
