import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync } from 'expo-keep-awake';
import * as NavigationBar from 'expo-navigation-bar';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProveedorKiosco, useKiosco } from '@/lib/kiosco';
import { Aviso, Boton, Cargando, LOGO_ERIK, LOGO_MAG, estilos } from '@/componentes/ui';
import { colores, espacio, letra, tam } from '@/lib/tema';

// Pantallas que usa el personal: ahí no se tapan con la pausa ni con «sin conexión»
const RUTAS_DEL_PERSONAL = ['/ajustes', '/vincular'];

function LogoQueAbreAjustes() {
  const router = useRouter();
  return (
    <Pressable onLongPress={() => router.push('/ajustes')} delayLongPress={3000} hitSlop={20}>
      <Image source={LOGO_MAG} style={{ width: tam(260), height: tam(85) }} contentFit="contain" />
    </Pressable>
  );
}

function Tapa() {
  const { conexion, estado, reconectar } = useKiosco();
  const ruta = usePathname();
  const router = useRouter();
  const delPersonal = RUTAS_DEL_PERSONAL.some((r) => ruta.startsWith(r));

  // Sin vincular todavía: directo a escanear el QR de ERIK
  useEffect(() => {
    if (conexion === 'sin-vinculo' && !delPersonal) router.replace('/vincular');
  }, [conexion, delPersonal, router]);

  if (delPersonal) return null;
  if (conexion === 'cargando' || conexion === 'sin-vinculo') {
    return (
      <View style={StyleSheet.absoluteFill}>
        <Cargando />
      </View>
    );
  }
  if (conexion === 'conectando' && !estado) {
    return (
      <View style={StyleSheet.absoluteFill}>
        <Cargando texto="Conectando con el local…" />
      </View>
    );
  }
  if (conexion === 'rechazado') {
    return (
      <View style={[StyleSheet.absoluteFill, estilos.centro]}>
        <LogoQueAbreAjustes />
        <Aviso icono="key-outline" titulo="Esta tablet no está vinculada" detalle="Pedile a alguien del local que la vuelva a vincular desde ERIK." />
      </View>
    );
  }
  if (conexion === 'sin-conexion') {
    return (
      <View style={[StyleSheet.absoluteFill, estilos.centro]}>
        <LogoQueAbreAjustes />
        <Aviso
          icono="cloud-offline-outline"
          titulo="Sin conexión con el local"
          detalle="Estamos reconectando. Mientras tanto, consultá en el mostrador."
          accion={<Boton texto="Probar de nuevo" icono="refresh" variante="secundario" onPress={reconectar} />}
        />
      </View>
    );
  }
  if (estado && !estado.activo) {
    return (
      <View style={[StyleSheet.absoluteFill, estilos.centro, { gap: espacio.xl }]}>
        <LogoQueAbreAjustes />
        <Image source={LOGO_ERIK} style={{ width: tam(140), height: tam(140) }} contentFit="contain" />
        <Text style={{ color: colores.texto, fontSize: letra.titulo, fontWeight: '700', textAlign: 'center', maxWidth: 800 }}>
          {estado.texto_pausa}
        </Text>
      </View>
    );
  }
  return null;
}

// Sin ERIK los precios salen de la tienda online: pueden no ser los del local, así que se avisa siempre
function FranjaRespaldo() {
  const { conexion } = useKiosco();
  if (conexion !== 'respaldo') return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: espacio.s,
        paddingHorizontal: espacio.l,
        paddingVertical: espacio.s,
        backgroundColor: colores.superficie,
        borderTopWidth: 2,
        borderTopColor: colores.aviso,
      }}
    >
      <Ionicons name="cloud-offline-outline" size={tam(22)} color={colores.aviso} />
      <Text style={{ color: colores.texto, fontSize: letra.chica, fontWeight: '600', flexShrink: 1 }}>
        Sin conexión con el local: precios e info de la tienda online. Confirmalos en el mostrador.
      </Text>
    </View>
  );
}

function Contenido() {
  const { registrarActividad } = useKiosco();
  // En un celular con muesca o bordes curvos, nada queda tapado (en la tablet del mostrador es todo cero)
  const bordes = useSafeAreaInsets();
  return (
    // Cualquier toque cuenta como actividad (el reinicio por inactividad lo usa)
    <View
      style={{
        flex: 1,
        backgroundColor: colores.fondo,
        paddingTop: bordes.top,
        paddingBottom: bordes.bottom,
        paddingLeft: bordes.left,
        paddingRight: bordes.right,
      }}
      onTouchStart={registrarActividad}
    >
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo }, animation: 'fade' }}
        />
        <Tapa />
      </View>
      <FranjaRespaldo />
    </View>
  );
}

export default function Raiz() {
  useEffect(() => {
    if (Platform.OS !== 'android') return; // en la web (solo para probar) no hace falta
    // La tablet está siempre a la vista: la pantalla no se apaga y no se ven las barras del sistema
    activateKeepAwakeAsync('erik-kiosco').catch((e) => console.warn('[kiosco] No se pudo mantener la pantalla prendida', e));
    NavigationBar.setVisibilityAsync('hidden').catch((e) => console.warn('[kiosco] No se pudo ocultar la barra de navegación', e));
  }, []);
  return (
    <ProveedorKiosco>
      <StatusBar hidden style="light" />
      <Contenido />
    </ProveedorKiosco>
  );
}
