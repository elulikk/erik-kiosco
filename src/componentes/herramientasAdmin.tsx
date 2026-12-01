// Herramientas del escáner para el modo admin: guardar la lista con un nombre, exportarla en PDF o Excel (menú de
// compartir de Android) e ir a las listas guardadas. Con el modo admin apagado no se ve nada.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useKiosco, type Escaneado } from '@/lib/kiosco';
import { guardarLista } from '@/lib/listas';
import { exportarLista, type Formato } from '@/lib/exportar';
import { Boton } from './ui';
import { colores, espacio, letra, radio } from '@/lib/tema';

function nombrePorDefecto(): string {
  return `Escaneados ${new Date().toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`;
}

export function HerramientasAdmin({ escaneados }: { escaneados: Escaneado[] }) {
  const router = useRouter();
  const { modoAdmin, registrarActividad } = useKiosco();
  const [nombrando, setNombrando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null);

  if (!modoAdmin) return null;
  const vacia = escaneados.length === 0;

  const hacer = async (trabajo: () => Promise<string | null>) => {
    setOcupado(true);
    setMensaje(null);
    registrarActividad();
    try {
      const texto = await trabajo();
      if (texto) setMensaje({ texto, error: false });
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : 'No se pudo hacer.', error: true });
    } finally {
      setOcupado(false);
      registrarActividad();
    }
  };

  const guardar = () =>
    hacer(async () => {
      const lista = await guardarLista(nombre || nombrePorDefecto(), escaneados);
      setNombrando(false);
      setNombre('');
      return `Guardada: «${lista.nombre}»`;
    });

  const exportar = (formato: Formato) =>
    hacer(async () => {
      await exportarLista(nombre.trim() || nombrePorDefecto(), escaneados, formato);
      return null;
    });

  return (
    <View style={estilosAdmin.caja}>
      <View style={estilosAdmin.botones}>
        <Boton texto="Guardar" icono="save-outline" variante="secundario" deshabilitado={vacia || ocupado}
          onPress={() => setNombrando((n) => !n)} />
        <Boton texto="PDF" icono="document-text-outline" variante="secundario" deshabilitado={vacia || ocupado}
          onPress={() => exportar('pdf')} />
        <Boton texto="Excel" icono="grid-outline" variante="secundario" deshabilitado={vacia || ocupado}
          onPress={() => exportar('xlsx')} />
        <Boton texto="Listas" icono="folder-open-outline" variante="secundario" deshabilitado={ocupado}
          onPress={() => router.push('/listas')} />
      </View>
      {nombrando ? (
        <View style={estilosAdmin.botones}>
          <TextInput
            value={nombre}
            onChangeText={setNombre}
            onSubmitEditing={guardar}
            placeholder={nombrePorDefecto()}
            placeholderTextColor={colores.textoTenue}
            autoFocus
            maxLength={60}
            style={estilosAdmin.campo}
          />
          <Boton texto="OK" icono="checkmark" onPress={guardar} deshabilitado={ocupado} />
        </View>
      ) : null}
      {mensaje ? (
        <Text style={{ color: mensaje.error ? colores.aviso : colores.hay, fontSize: letra.chica - 1, fontWeight: '600' }}>
          {mensaje.texto}
        </Text>
      ) : null}
    </View>
  );
}

const estilosAdmin = StyleSheet.create({
  caja: {
    gap: espacio.s,
    marginHorizontal: espacio.m,
    marginTop: espacio.s,
    padding: espacio.s,
    borderRadius: radio.m,
    borderWidth: 1,
    borderColor: colores.magClaro,
  },
  botones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.s },
  campo: {
    flex: 1,
    minWidth: 120,
    color: colores.texto,
    fontSize: letra.chica,
    backgroundColor: colores.superficieAlta,
    borderRadius: radio.m,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: espacio.m,
    paddingVertical: espacio.s,
  },
});
