// Catálogo: buscador, rubros (se eligen en ERIK) y grilla de productos con foto, precio y si hay.
// Con la tablet acostada (pantalla ancha), la ficha del producto tocado se ve en un panel al costado sin salir de
// la grilla; desde ahí, «Ver ficha completa» abre la ficha de siempre. Parada o en el celular, se abre la ficha.
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ErrorApi, type Ficha, type Producto } from '@/lib/api';
import { useKiosco } from '@/lib/kiosco';
import { useDosPaneles } from '@/lib/pantalla';
import { Aviso, Boton, Cabecera, Cargando, Chip, TarjetaProducto, estilos } from '@/componentes/ui';
import { GaleriaFotos } from '@/componentes/galeria';
import { DetalleProducto } from '@/componentes/detalle';
import { ANCHO_GRILLA, colores, espacio, letra, radio, tam } from '@/lib/tema';

const ANCHO_TARJETA = tam(250);
/** Panel de la ficha al costado: un 40 % del ancho, entre estos dos topes. */
const PANEL_MINIMO = 360;
const PANEL_MAXIMO = tam(560);

/** La ficha del producto tocado, en el panel del costado. */
function PanelFicha({ codigo }: { codigo: number | null }) {
  const router = useRouter();
  const { cliente } = useKiosco();
  const [resultado, setResultado] = useState<{ codigo: number; ficha?: Ficha; error?: string } | null>(null);

  useEffect(() => {
    if (!cliente || codigo === null) return;
    let vigente = true;
    cliente
      .ficha(codigo)
      .then((ficha) => vigente && setResultado({ codigo, ficha }))
      .catch((e) => vigente && setResultado({ codigo, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      vigente = false;
    };
  }, [cliente, codigo]);

  if (codigo === null) {
    return (
      <View style={[estilos.centro, { backgroundColor: 'transparent' }]}>
        <Ionicons name="hand-left-outline" size={tam(56)} color={colores.textoTenue} />
        <Text style={[estilos.textoSuave, { textAlign: 'center', marginTop: espacio.m }]}>
          Tocá un producto para ver su ficha acá.
        </Text>
      </View>
    );
  }
  const actual = resultado?.codigo === codigo ? resultado : null;
  if (!actual) return <Cargando />;
  if (!actual.ficha) {
    // Si ERIK o MAGNETO no responden, se dice eso
    return (
      <Aviso
        icono="cloud-offline-outline"
        titulo="No pudimos consultar el producto"
        detalle={`${actual.error ?? ''} Consultá en el mostrador.`.trim()}
      />
    );
  }
  const ficha = actual.ficha;
  return (
    <ScrollView contentContainerStyle={{ padding: espacio.l, gap: espacio.l }}>
      <GaleriaFotos ficha={ficha} alto={tam(360)} />
      <DetalleProducto
        ficha={ficha}
        chico
        acciones={
          <Boton
            texto="Ver ficha completa"
            icono="expand-outline"
            variante="secundario"
            onPress={() => router.push({ pathname: '/producto/[codigo]', params: { codigo: String(codigo) } })}
          />
        }
      />
    </ScrollView>
  );
}

export default function Catalogo() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const { cliente, estado, reiniciar } = useKiosco();
  const { width } = useWindowDimensions();
  const dosPaneles = useDosPaneles();
  const anchoPanel = dosPaneles ? Math.round(Math.min(PANEL_MAXIMO, Math.max(PANEL_MINIMO, width * 0.4))) : 0;
  const anchoGrilla = Math.min(width - anchoPanel, ANCHO_GRILLA);
  const columnas = Math.max(2, Math.floor((anchoGrilla - espacio.xl * 2) / ANCHO_TARJETA));
  const [elegido, setElegido] = useState<number | null>(null);

  const [texto, setTexto] = useState(params.q ?? '');
  const [consulta, setConsulta] = useState(params.q ?? '');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [siguiente, setSiguiente] = useState(0);
  const [hayMas, setHayMas] = useState(false);
  const [parecidos, setParecidos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Búsqueda que ya respondió («consulta#intento»): mientras no coincida con la actual, está cargando
  const [respondida, setRespondida] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [cargandoMas, setCargandoMas] = useState(false);
  const clave = `${consulta}#${intento}`;
  const buscandoNueva = Boolean(consulta.trim()) && respondida !== clave;
  const cargando = buscandoNueva || cargandoMas;

  // Si ERIK o MAGNETO no responden, se dice eso: nunca que no hay productos
  const mensajeError = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No pudimos consultar el catálogo en este momento.');

  useEffect(() => {
    const q = consulta.trim();
    if (!cliente || !q) return;
    let vigente = true;
    cliente
      .productos(q, 0)
      .then((r) => {
        if (!vigente) return;
        setProductos(r.productos);
        setSiguiente(r.siguiente_offset);
        setHayMas(r.hay_mas);
        setParecidos(r.parecidos);
        setError(null);
      })
      .catch((e) => {
        if (!vigente) return;
        setProductos([]);
        setError(mensajeError(e));
      })
      .finally(() => vigente && setRespondida(`${consulta}#${intento}`));
    return () => {
      vigente = false;
    };
  }, [cliente, consulta, intento]);

  const verMas = async () => {
    if (!cliente || cargandoMas) return;
    setCargandoMas(true);
    try {
      const r = await cliente.productos(consulta.trim(), siguiente);
      setProductos((previos) => [...previos, ...r.productos]);
      setSiguiente(r.siguiente_offset);
      setHayMas(r.hay_mas);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargandoMas(false);
    }
  };

  const reintentar = () => setIntento((i) => i + 1);

  const buscar = (q: string) => {
    const limpia = q.trim();
    if (!limpia) return;
    setTexto(limpia);
    setConsulta(limpia);
    setElegido(null);
  };

  const preguntarAErik = () =>
    router.push({ pathname: '/chat', params: { pregunta: `¿Tienen ${consulta}?` } });

  const vacio = !cargando && !error && Boolean(consulta) && productos.length === 0;

  return (
    <View style={estilos.pantalla}>
      <Cabecera
        titulo="Productos"
        derecha={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: espacio.s }}>
            <Boton texto="Escanear" icono="barcode-outline" variante="secundario" onPress={() => router.push('/escaner')} />
            <Boton texto="Preguntar a ERIK" icono="chatbubble-ellipses-outline" variante="secundario" onPress={() => router.push('/chat')} />
            <Boton texto="Terminar" icono="close" variante="fantasma" onPress={reiniciar} />
          </View>
        }
      />
      <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: espacio.xl, paddingTop: espacio.l, gap: espacio.m, width: '100%', maxWidth: ANCHO_GRILLA, alignSelf: 'center' }}>
        <View style={estilosCatalogo.buscador}>
          <Ionicons name="search" size={tam(28)} color={colores.textoSuave} />
          <TextInput
            value={texto}
            onChangeText={setTexto}
            onSubmitEditing={() => buscar(texto)}
            placeholder="Buscá por nombre, marca o modelo"
            placeholderTextColor={colores.textoTenue}
            returnKeyType="search"
            style={estilosCatalogo.buscadorTexto}
          />
          <Boton texto="Buscar" onPress={() => buscar(texto)} deshabilitado={!texto.trim()} />
        </View>
        {estado?.rubros?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: espacio.s }}>
            {estado.rubros.map((r) => (
              <Chip key={r} texto={r} activo={r.toLowerCase() === consulta.toLowerCase()} onPress={() => buscar(r)} />
            ))}
          </ScrollView>
        ) : null}
        {parecidos && productos.length ? (
          <Text style={estilos.textoSuave}>No encontramos exactamente «{consulta}». Esto es lo más parecido que tenemos:</Text>
        ) : null}
      </View>

      {!consulta ? (
        <Aviso icono="search-outline" titulo="¿Qué estás buscando?" detalle="Escribilo arriba o tocá un rubro." />
      ) : buscandoNueva ? (
        <Cargando texto="Buscando…" />
      ) : error ? (
        <Aviso
          icono="cloud-offline-outline"
          titulo="No pudimos consultar el catálogo"
          detalle={`${error} Consultá en el mostrador.`}
          accion={<Boton texto="Probar de nuevo" icono="refresh" variante="secundario" onPress={reintentar} />}
        />
      ) : vacio ? (
        <Aviso
          icono="help-circle-outline"
          titulo={`No encontramos «${consulta}»`}
          detalle="Probá con otra palabra o preguntale a ERIK: a veces está con otro nombre."
          accion={<Boton texto="Preguntarle a ERIK" icono="chatbubble-ellipses-outline" onPress={preguntarAErik} />}
        />
      ) : (
        <FlatList
          key={columnas}
          data={productos}
          numColumns={columnas}
          keyExtractor={(p, i) => `${p.codigo ?? 'x'}-${i}`}
          contentContainerStyle={{ padding: espacio.xl, gap: espacio.m, width: '100%', maxWidth: ANCHO_GRILLA, alignSelf: 'center' }}
          columnWrapperStyle={{ gap: espacio.m }}
          renderItem={({ item }) => (
            <View style={{ flex: 1 / columnas }}>
              <TarjetaProducto
                producto={item}
                onPress={dosPaneles && item.codigo ? () => setElegido(item.codigo) : undefined}
                seleccionada={dosPaneles && item.codigo !== null && item.codigo === elegido}
              />
            </View>
          )}
          ListFooterComponent={
            hayMas ? (
              <View style={{ alignItems: 'center', paddingTop: espacio.m }}>
                <Boton
                  texto={cargandoMas ? 'Cargando…' : 'Ver más productos'}
                  variante="secundario"
                  deshabilitado={cargandoMas}
                  onPress={verMas}
                />
              </View>
            ) : undefined
          }
        />
      )}
      </View>
      {dosPaneles ? (
        <View style={[estilosCatalogo.panel, { width: anchoPanel }]}>
          <PanelFicha codigo={elegido} />
        </View>
      ) : null}
      </View>
    </View>
  );
}

const estilosCatalogo = StyleSheet.create({
  panel: { backgroundColor: colores.superficie, borderLeftWidth: 1, borderLeftColor: colores.borde },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: colores.superficie,
    borderRadius: radio.l,
    paddingLeft: espacio.l,
    paddingRight: espacio.s,
    paddingVertical: espacio.xs,
    borderWidth: 2,
    borderColor: colores.borde,
  },
  buscadorTexto: { flex: 1, minWidth: 0, color: colores.texto, fontSize: letra.normal + 2, paddingVertical: espacio.s },
});
