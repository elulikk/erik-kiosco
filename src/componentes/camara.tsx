// Cámara que lee un código (de barras o QR) y avisa una sola vez por lectura.
// Con `controles` (modo admin) suma zoom, foco continuo o fijo y «Reenfocar». expo-camera no deja elegir la
// distancia de foco en Android: «fijo» enfoca una vez y lo traba; «Reenfocar» lo vuelve a hacer.
import { useRef, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import { Aviso, Boton, Cargando } from './ui';
import { colores, espacio, letra, radio, tam } from '@/lib/tema';

export function CamaraLectora({
  tipos,
  indicacion,
  onLeido,
  pausada = false,
  frontal = false,
  controles = false,
}: {
  tipos: BarcodeType[];
  indicacion: string;
  onLeido: (dato: string) => void;
  pausada?: boolean;
  frontal?: boolean;
  controles?: boolean;
}) {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [zoom, setZoom] = useState(0);
  // 'off' = enfoca solo todo el tiempo; 'on' = enfoca una vez y traba el foco (en expo-camera es así)
  const [foco, setFoco] = useState<'on' | 'off'>('off');
  const reenfocar = () => {
    // Pasar a continuo y volver a fijo hace que enfoque de nuevo lo que tiene adelante
    setFoco('off');
    if (foco === 'on') setTimeout(() => setFoco('on'), 600);
  };
  const cambiarZoom = (paso: number) => setZoom((z) => Math.round(Math.min(1, Math.max(0, z + paso)) * 10) / 10);
  const ultimo = useRef<{ dato: string; cuando: number } | null>(null);

  if (!permiso) return <Cargando />;
  if (!permiso.granted) {
    return (
      <Aviso
        icono="camera-outline"
        titulo="Hace falta la cámara"
        detalle="Para leer el código hay que permitir el uso de la cámara."
        accion={<Boton texto="Permitir la cámara" onPress={pedirPermiso} />}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing={frontal ? 'front' : 'back'}
        zoom={controles ? zoom : 0}
        autofocus={controles ? foco : 'off'}
        barcodeScannerSettings={{ barcodeTypes: tipos }}
        onBarcodeScanned={
          pausada
            ? undefined
            : ({ data }) => {
                // La cámara dispara la lectura varias veces por segundo: el mismo código se toma una vez cada 3 s
                const ahora = Date.now();
                if (!data || (ultimo.current?.dato === data && ahora - ultimo.current.cuando < 3000)) return;
                ultimo.current = { dato: data, cuando: ahora };
                onLeido(data);
              }
        }
      />
      <View pointerEvents="none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={estilosCamara.marco} />
        <Text style={estilosCamara.indicacion}>{indicacion}</Text>
      </View>
      {controles ? (
        <View style={estilosCamara.controles}>
          <BotonCamara icono="remove" onPress={() => cambiarZoom(-0.1)} deshabilitado={zoom <= 0} />
          <Text style={estilosCamara.controlTexto}>Zoom {Math.round(zoom * 100)}%</Text>
          <BotonCamara icono="add" onPress={() => cambiarZoom(0.1)} deshabilitado={zoom >= 1} />
          <BotonCamara
            icono={foco === 'on' ? 'lock-closed-outline' : 'sync-outline'}
            texto={foco === 'on' ? 'Foco fijo' : 'Foco automático'}
            onPress={() => setFoco((f) => (f === 'on' ? 'off' : 'on'))}
          />
          <BotonCamara icono="scan-outline" texto="Reenfocar" onPress={reenfocar} />
        </View>
      ) : null}
    </View>
  );
}

function BotonCamara({ icono, texto, onPress, deshabilitado = false }: {
  icono: ComponentProps<typeof Ionicons>['name'];
  texto?: string;
  onPress: () => void;
  deshabilitado?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado}
      hitSlop={8}
      style={({ pressed }) => [estilosCamara.boton, (pressed || deshabilitado) && { opacity: 0.5 }]}
    >
      <Ionicons name={icono} size={tam(22)} color={colores.texto} />
      {texto ? <Text style={estilosCamara.controlTexto}>{texto}</Text> : null}
    </Pressable>
  );
}

const estilosCamara = StyleSheet.create({
  controles: {
    position: 'absolute',
    top: espacio.m,
    left: espacio.m,
    right: espacio.m,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio.s,
  },
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.xs,
    backgroundColor: '#000b',
    paddingHorizontal: espacio.m,
    paddingVertical: espacio.s,
    borderRadius: radio.m,
    borderWidth: 1,
    borderColor: colores.magClaro,
  },
  controlTexto: { color: colores.texto, fontSize: letra.chica, fontWeight: '700' },
  marco: { width: '50%', aspectRatio: 1.8, borderWidth: 4, borderColor: colores.erik, borderRadius: radio.l },
  indicacion: {
    color: colores.texto,
    fontSize: letra.grande,
    fontWeight: '700',
    marginTop: espacio.l,
    backgroundColor: '#000b',
    paddingHorizontal: espacio.l,
    paddingVertical: espacio.s,
    borderRadius: radio.s,
  },
});
