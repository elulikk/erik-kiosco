# ERIK Kiosco

La app de la tablet del mostrador: el cliente que espera charla con ERIK, recorre el catálogo y escanea
productos para ver el precio. Habla solo con la API de ERIK (`/api/v1/kiosco/*`, puerto 8710); ERIK es quien
le pide los datos a MAGNETO. Diseño completo en el repo de ERIK: `C:\ERIK\docs\kiosco_tablet.md`.

Es un proyecto aparte, con su propio repo: ERIK (`C:\ERIK`) tiene el canal, las rutas y la pestaña «Tablet»;
acá está solo la app.

## Pantallas

| Ruta | Qué hace |
| :--- | :--- |
| `/` | Espera: promos que se eligen en ERIK (o lo que se puede hacer: tres botones que abren el chat, el catálogo y el escáner) y «Tocá la pantalla para empezar». Vuelve acá sola por inactividad. |
| `/inicio` | Preguntale a ERIK, Ver productos, Escanear; buscador y rubros. |
| `/chat` | Charla con ERIK. Si llega con `?pregunta=` (desde una ficha o el catálogo), la deja escrita para editarla y enviarla; no se manda sola. Los productos salen como tarjetas tocables. Si la toma un vendedor desde ERIK, se ve «Te atiende un vendedor del local». |
| `/catalogo?q=` | Grilla con foto, precio y si hay. Si no hay exactamente eso, avisa que muestra lo más parecido. |
| `/producto/[codigo]` | Ficha con foto grande, descripción y «Preguntarle a ERIK». Si hay más de una foto, miniaturas abajo para elegir (`componentes/galeria.tsx`): el respaldo de Tiendanube trae todas; con ERIK, que manda solo la portada, se completan desde Tiendanube por el SKU si la tablet tiene el respaldo. |
| `/escaner` | Cámara que lee códigos de barras uno atrás de otro sin tocar la tablet: cada producto queda en la lista (el último arriba, sin repetidos) con su precio, y tocándolo se abre su ficha. La lista se borra con «Vaciar» o cuando la tablet se reinicia por inactividad o «Terminar». Arranca con la cámara de adelante (la tablet va en un atril); el interruptor «Cámara de adelante» pasa a la de atrás. Arriba de la lista se puede escribir el **número de artículo** (si no está, se prueba como código de barras). Cada código encontrado hace un **destello verde**. |
| `/listas` | Solo modo admin: listas de escaneados guardadas con nombre (archivo JSON en la tablet). Abrir en el escáner, exportar en PDF o Excel, o borrar (dos toques). |
| `/vincular` | Escanear el QR de la pestaña «Tablet» de ERIK (con la cámara de atrás o la de adelante). Si la cámara no puede, «Escribir el código a mano» acepta lo que copia «Copiar código» en ERIK. |
| `/ajustes` | Para el personal: **mantener apretado el logo de MAG 3 segundos**. Pide un PIN de 4 números que se elige la primera vez. Conexión, volver a vincular, cambiar PIN, desvincular y **modo admin**. |

**Modo admin** (Ajustes, con el PIN; antes se llamaba «modo personal» y guarda su estado en la misma clave): pensado
para el personal. En la ficha y en el escáner muestra la cantidad en stock (total, del local y online) con
`GET /api/v1/kiosco/productos/{codigo}/stock` y los códigos (artículo, código de barras escaneado, si está en la
tienda online). En el escáner suma **Guardar** (lista con nombre), **PDF** y **Excel** (`src/lib/exportar.ts`:
`expo-print` para el PDF y un .xlsx armado con `fflate`; abren el menú de compartir de Android con `expo-sharing`;
llevan precio, disponibilidad y total, nunca cantidades) y **Listas**, y en la cámara zoom, foco automático o fijo y
«Reenfocar» (expo-camera no deja elegir la distancia de foco en Android). Arriba se ve «Modo admin» mientras está
prendido. Apagado (como viene), el cliente solo ve «Disponible» / «Consultá disponibilidad».

**Se adapta a cada pantalla**: las medidas se escalan de a poco según el lado corto (celular chico → tablet del
mostrador → tablet grande), lo que se toca mide al menos 48 dp, el contenido no se estira más de ~1100 dp en
pantallas anchas y respeta la muesca del celular. Acostada y ancha (≥ 880 dp), el catálogo muestra la ficha del
producto tocado en un panel al costado («Ver ficha completa» abre la de siempre) y la charla muestra al costado
todos los productos que mostró ERIK.

**Gira con la tablet**: acostada o parada, cada pantalla se acomoda (en el escáner, parada, la cámara va arriba y
la lista abajo). Respeta el bloqueo de rotación de Android: para dejarla fija, se bloquea desde la tablet.

Encima de todo: si ERIK la pone en pausa, se ve el aviso de pausa; sin conexión, «Sin conexión con el local»
(nunca un catálogo vacío), salvo que tenga el respaldo de Tiendanube (ver abajo); si ERIK renovó el token,
«Esta tablet no está vinculada».

## Conexión

El QR trae las direcciones del wifi del local (`http://192.168.x.x:8710`), el túnel ngrok si está configurado
(`[ERIK_KIOSCO] tunel_url`) y el token de la tablet. La app prueba primero el wifi (3 s) y después el túnel (8 s).
El vínculo y el PIN se guardan en el llavero seguro de Android (`expo-secure-store`).

**Respaldo sin servidor (Tiendanube).** Si en ERIK (pestaña «Tablet» → «Respaldo sin servidor») se cargó la
tienda y un token de una app de Tiendanube con permiso **solo de leer productos**, el QR los trae también.
Cuando la tablet no llega a ERIK por ninguna dirección, en vez de «Sin conexión» pasa a modo respaldo
(`src/lib/tiendanube.ts`): catálogo, fichas y escáner le preguntan directo a `api.tiendanube.com` (el SKU de la
tienda es el código de MAGNETO; el escáner busca por código de barras o SKU). Abajo de todo se ve la franja
«Sin conexión con el local: precios e info de la tienda online. Confirmalos en el mostrador». La charla
responde que ERIK no está disponible, no hay promos y el modo personal no muestra stock (sale de MAGNETO).
Nunca se muestran cantidades: solo «Disponible» / «Consultá disponibilidad». Cada 30 s vuelve a buscar a ERIK y,
si lo encuentra, sigue con él. ERIK verifica el token antes de ponerlo en el QR: si ve pedidos o clientes, lo
rechaza. Si Tiendanube tampoco responde, se dice que no se pudo consultar. En la web no anda (Tiendanube no
habilita CORS): se prueba en la tablet.

## Para desarrollar

```bash
npm install
npx expo start --web --port 8091   # probar en el navegador (pegando el texto del QR)
npm run typecheck
npm run lint
```

Para probar en el navegador contra ERIK hace falta CORS, que la API de ERIK no habilita: se levanta la API
aparte con `CORSMiddleware` solo para `localhost` (la tablet de verdad no lo necesita).

Expo SDK 58 + Expo Router (rutas en `src/app/`), igual que MAGNETITO. Lo compartido está en `src/lib/`
(`api.ts`: cliente de la API y lectura del QR; `kiosco.tsx`: vínculo, conexión, charla e inactividad) y
`src/componentes/`.

## APK

Igual que MAGNETITO (JDK 17 y SDK de Android ya instalados en esta PC):

```bash
npx expo prebuild -p android --clean
cd android && gradlew.bat assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a
copy app\build\outputs\apk\release\app-release.apk ..\dist\erik-kiosco.apk
```

Va con `armeabi-v7a`: el Galaxy Tab A7 Lite del local trae Android de 32 bits (sin eso, «el paquete no es
válido»). `android/` y `dist/` no se commitean. Sale firmado con la clave de debug (sirve para instalarlo en la tablet).
Las novedades de cada versión van en `CHANGELOG.md`.

## Actualizaciones por GitHub

La app se actualiza desde los **Releases** de GitHub (`src/lib/actualizacion.ts`). En *Ajustes → Versión de la
app* (con el PIN) consulta el último release, compara su tag (`v1.0.1`) con la versión instalada y, si hay una
nueva, muestra «Actualizar a …»: baja el APK adjunto y abre el instalador de Android, que siempre pide una
confirmación (la primera vez, también permitir «instalar apps desconocidas» para ERIK Kiosco).

Para sacar una versión nueva:

1. Subir `version` en `app.json` y `package.json` (por ejemplo `1.0.1`) **y** `android.versionCode` en `app.json`
   (+1 cada vez: Android no deja instalar encima una versión con el mismo `versionCode`).
2. Generar el APK como en la sección anterior (`dist\erik-kiosco.apk`).
3. `.\scripts\publicar.ps1` crea el release `v<versión>` con el APK adjunto.

Requisitos: el repo tiene que ser **público** (la tablet no lleva ningún token de GitHub; si el repo es privado
la app dice «No se pudo consultar»). Y el APK siempre se firma con la misma clave (la de debug de la plantilla de
Expo), si no Android rechaza la actualización. Cambiar el repo de donde se bajan las versiones: `REPO_DE_VERSIONES`.

## En la tablet

Instalar, abrir, escanear el QR de ERIK y activar *Fijar pantalla* de Android para que nadie
salga de la app.
