// Ajustes del personal (se abren manteniendo apretado el logo de MAG 3 segundos). Piden un PIN que se elige
// la primera vez: así un cliente no puede desvincular la tablet.
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useKiosco } from '@/lib/kiosco';
import { Boton, Cabecera, estilos } from '@/componentes/ui';
import { colores, espacio, letra, radio, tam } from '@/lib/tema';
import {
  buscarActualizacion,
  descargarEInstalar,
  puedeActualizarse,
  versionInstalada,
  type ResultadoBusqueda,
} from '@/lib/actualizacion';

const LARGO_PIN = 4;
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

function Teclado({ titulo, detalle, error, onCompleto }: {
  titulo: string;
  detalle?: string;
  error?: string | null;
  onCompleto: (pin: string) => void;
}) {
  const [digitos, setDigitos] = useState('');
  const tocar = (tecla: string) => {
    if (tecla === '⌫') return setDigitos((d) => d.slice(0, -1));
    if (!tecla) return;
    const nuevo = (digitos + tecla).slice(0, LARGO_PIN);
    setDigitos(nuevo);
    if (nuevo.length === LARGO_PIN) {
      onCompleto(nuevo);
      setDigitos('');
    }
  };
  return (
    <View style={{ alignItems: 'center', gap: espacio.l }}>
      <Text style={estilos.titulo}>{titulo}</Text>
      {detalle ? <Text style={estilos.textoSuave}>{detalle}</Text> : null}
      <View style={{ flexDirection: 'row', gap: espacio.m }}>
        {Array.from({ length: LARGO_PIN }, (_, i) => (
          <View key={i} style={[estilosAjustes.punto, i < digitos.length && { backgroundColor: colores.texto }]} />
        ))}
      </View>
      {error ? <Text style={[estilos.texto, { color: colores.peligro }]}>{error}</Text> : null}
      <View style={estilosAjustes.teclado}>
        {TECLAS.map((t, i) => (
          <Pressable
            key={i}
            onPress={() => tocar(t)}
            disabled={!t}
            style={({ pressed }) => [estilosAjustes.tecla, !t && { opacity: 0 }, pressed && { backgroundColor: colores.borde }]}
          >
            <Text style={estilosAjustes.teclaTexto}>{t}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: espacio.m }}>
      <Text style={[estilos.textoSuave, { width: tam(200) }]}>{etiqueta}</Text>
      <Text style={[estilos.texto, { flex: 1 }]}>{valor}</Text>
    </View>
  );
}

// Bloque «Versión de la app»: consulta GitHub al abrirse y deja bajar e instalar la versión nueva.
function BloqueActualizacion() {
  const [busqueda, setBusqueda] = useState<ResultadoBusqueda | null>(null);
  const [buscando, setBuscando] = useState(puedeActualizarse);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [errorInstalar, setErrorInstalar] = useState<string | null>(null);

  const buscar = useCallback(async () => {
    setBuscando(true);
    setErrorInstalar(null);
    setBusqueda(await buscarActualizacion());
    setBuscando(false);
  }, []);

  // Al abrir los ajustes consulta una vez (el setState va dentro del .then, no directo en el efecto)
  useEffect(() => {
    if (!puedeActualizarse) return;
    let vigente = true;
    buscarActualizacion().then((resultado) => {
      if (!vigente) return;
      setBusqueda(resultado);
      setBuscando(false);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const instalar = async () => {
    if (busqueda?.tipo !== 'hay-nueva') return;
    setErrorInstalar(null);
    setProgreso(0);
    const error = await descargarEInstalar(busqueda.nueva, setProgreso);
    setProgreso(null);
    if (error) setErrorInstalar(error);
  };

  let estadoTexto = 'Buscando…';
  if (!puedeActualizarse) estadoTexto = 'Las actualizaciones se instalan solo desde la tablet.';
  else if (!buscando && busqueda?.tipo === 'al-dia') estadoTexto = 'Está al día.';
  else if (!buscando && busqueda?.tipo === 'hay-nueva') estadoTexto = `Hay una versión nueva: ${busqueda.nueva.version}`;
  else if (!buscando && busqueda?.tipo === 'no-se-pudo') estadoTexto = `No se pudo consultar: ${busqueda.motivo}`;

  return (
    <View style={estilosAjustes.bloque}>
      <Text style={estilosAjustes.titulo}>Versión de la app</Text>
      <Fila etiqueta="Instalada" valor={versionInstalada} />
      <Fila etiqueta="Estado" valor={estadoTexto} />
      {busqueda?.tipo === 'hay-nueva' && busqueda.nueva.notas ? (
        <Text style={estilos.textoSuave}>{busqueda.nueva.notas}</Text>
      ) : null}
      {progreso !== null ? <Text style={estilos.texto}>Bajando… {Math.round(progreso * 100)} %</Text> : null}
      {errorInstalar ? <Text style={[estilos.texto, { color: colores.peligro }]}>{errorInstalar}</Text> : null}
      {puedeActualizarse ? (
        <View style={{ flexDirection: 'row', gap: espacio.m, marginTop: espacio.s }}>
          <Boton texto="Buscar actualización" icono="refresh" variante="secundario" onPress={buscar} />
          {busqueda?.tipo === 'hay-nueva' && progreso === null ? (
            <Boton texto={`Actualizar a ${busqueda.nueva.version}`} icono="cloud-download-outline" onPress={instalar} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Ajustes() {
  const router = useRouter();
  const { pin, guardarPin, conexion, cliente, estado, vinculo, reconectar, desvincular, modoAdmin, cambiarModoAdmin } =
    useKiosco();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinNuevo, setPinNuevo] = useState<string | null>(null);
  const [cambiandoPin, setCambiandoPin] = useState(false);

  const salir = () => router.replace('/');

  const cabecera = <Cabecera titulo="Ajustes de la tablet" derecha={<Boton texto="Volver al kiosco" icono="arrow-back" variante="secundario" onPress={salir} />} />;

  // Primera vez (o cambio): elegir el PIN dos veces
  if (!pin || cambiandoPin) {
    return (
      <View style={estilos.pantalla}>
        {cabecera}
        <View style={estilos.centro}>
          <Teclado
            titulo={pinNuevo ? 'Repetí el PIN' : 'Elegí un PIN para el personal'}
            detalle={`${LARGO_PIN} números. Se pide para entrar a estos ajustes.`}
            error={error}
            onCompleto={async (p) => {
              if (!pinNuevo) {
                setPinNuevo(p);
                setError(null);
                return;
              }
              if (p !== pinNuevo) {
                setPinNuevo(null);
                setError('No coinciden. Empezá de nuevo.');
                return;
              }
              await guardarPin(p);
              setPinNuevo(null);
              setCambiandoPin(false);
              setAbierto(true);
              setError(null);
            }}
          />
        </View>
      </View>
    );
  }

  if (!abierto) {
    return (
      <View style={estilos.pantalla}>
        {cabecera}
        <View style={estilos.centro}>
          <Teclado
            titulo="PIN del personal"
            error={error}
            onCompleto={(p) => {
              if (p === pin) {
                setAbierto(true);
                setError(null);
              } else setError('PIN incorrecto.');
            }}
          />
        </View>
      </View>
    );
  }

  const textoConexion = {
    cargando: 'Leyendo…',
    'sin-vinculo': 'Sin vincular',
    conectando: 'Conectando…',
    conectado: 'Conectada',
    respaldo: 'Sin ERIK: usando la tienda online (Tiendanube)',
    'sin-conexion': 'Sin conexión',
    rechazado: 'ERIK no reconoce esta tablet (volvé a vincularla)',
  }[conexion];

  return (
    <View style={estilos.pantalla}>
      {cabecera}
      <ScrollView contentContainerStyle={{ padding: espacio.xl, gap: espacio.l, width: '100%', maxWidth: 1000, alignSelf: 'center' }}>
        <View style={estilosAjustes.bloque}>
          <Text style={estilosAjustes.titulo}>Conexión con ERIK</Text>
          <Fila etiqueta="Estado" valor={textoConexion} />
          <Fila etiqueta="Conectada a" valor={cliente?.origen === 'erik' ? cliente.base : '—'} />
          <Fila etiqueta="Wifi del local" valor={vinculo?.local.join(', ') || '—'} />
          <Fila etiqueta="Túnel" valor={vinculo?.tunel ?? 'sin túnel'} />
          <Fila
            etiqueta="Respaldo sin servidor"
            valor={vinculo?.tiendanube ? `Tiendanube (tienda ${vinculo.tiendanube.tienda})` : 'sin respaldo (se configura en ERIK)'}
          />
          <Fila etiqueta="En pausa desde ERIK" valor={estado ? (estado.activo ? 'No' : 'Sí') : '—'} />
          <View style={{ flexDirection: 'row', gap: espacio.m, marginTop: espacio.s }}>
            <Boton texto="Reconectar" icono="refresh" variante="secundario" onPress={reconectar} />
            <Boton texto="Volver a vincular" icono="qr-code-outline" variante="secundario" onPress={() => router.replace('/vincular')} />
          </View>
        </View>

        <View style={estilosAjustes.bloque}>
          <Text style={estilosAjustes.titulo}>Modo kiosco</Text>
          <Text style={estilos.textoSuave}>
            Para que nadie salga de la app, usá «Fijar pantalla» de Android (Ajustes → Seguridad → Fijar apps). Para
            desfijarla, mantené apretados Atrás y Recientes, o deslizá según el modelo de la tablet.
          </Text>
          <View style={{ flexDirection: 'row', gap: espacio.m }}>
            <Boton texto="Cambiar PIN" icono="keypad-outline" variante="secundario" onPress={() => setCambiandoPin(true)} />
            <Boton
              texto="Desvincular"
              icono="unlink-outline"
              variante="fantasma"
              onPress={async () => {
                await desvincular();
                router.replace('/vincular');
              }}
            />
          </View>
        </View>

        <View style={estilosAjustes.bloque}>
          <Text style={estilosAjustes.titulo}>Modo admin</Text>
          <Text style={estilos.textoSuave}>
            Para el personal: en la ficha y en el escáner se ve la cantidad en stock (del local y online) y los códigos
            (artículo, código de barras escaneado, si está en la tienda online). En el escáner suma guardar listas,
            exportarlas en PDF o Excel y el zoom y el foco de la cámara. Arriba se ve «Modo admin» mientras está
            prendido. No lo dejes prendido en la tablet del mostrador: los clientes verían las cantidades.
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.m }}>
            <Switch value={modoAdmin} onValueChange={cambiarModoAdmin} trackColor={{ true: colores.mag }} />
            <Text style={estilos.texto}>{modoAdmin ? 'Prendido: se ven las cantidades' : 'Apagado: solo «Disponible»'}</Text>
          </View>
        </View>

        <BloqueActualizacion />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio.s }}>
          <Ionicons name="information-circle-outline" size={tam(22)} color={colores.textoTenue} />
          <Text style={{ color: colores.textoTenue, fontSize: letra.chica }}>
            ERIK Kiosco · API de ERIK {estado?.version ?? '—'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const estilosAjustes = StyleSheet.create({
  punto: { width: tam(22), height: 22, borderRadius: 11, borderWidth: 2, borderColor: colores.texto },
  teclado: { width: 3 * tam(100) + 2 * espacio.m, flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  tecla: {
    width: tam(100),
    height: tam(76),
    borderRadius: radio.m,
    backgroundColor: colores.superficieAlta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teclaTexto: { color: colores.texto, fontSize: letra.titulo, fontWeight: '700' },
  bloque: { backgroundColor: colores.superficie, borderRadius: radio.m, padding: espacio.l, gap: espacio.m },
  titulo: { color: colores.texto, fontSize: letra.grande, fontWeight: '800' },
});
