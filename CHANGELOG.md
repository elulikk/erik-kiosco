# Novedades de ERIK Kiosco

Lo que cambió en cada versión de la app de la tablet, contado para el equipo del local. La más nueva va primero.
Al sacar una versión: subir `version` en `app.json` y `package.json`, `android.versionCode` en `app.json` (+1) y
sumarla acá arriba.

## 1.2.0 — 1 de diciembre de 2026

**Nuevo**
- **Sin la PC, la tablet sigue mostrando precios.** Si no llega a ERIK y en ERIK se cargó el respaldo de
  Tiendanube, el catálogo, las fichas y el escáner buscan en la tienda online. Abajo se ve el aviso «Sin
  conexión con el local: precios e info de la tienda online. Confirmalos en el mostrador». La charla con ERIK
  avisa que no está disponible. Cada 30 segundos vuelve a buscar a ERIK.
- **Escribir el número de artículo en el escáner**, arriba de la lista, para cuando el código de barras no se
  puede leer. Si no está como artículo, se prueba como código de barras.
- **Destello verde** en toda la pantalla cuando un código se encuentra.
- **Modo admin** (antes «modo personal», mismo PIN y sigue prendido si ya lo estaba): además del stock, muestra
  los códigos (artículo, código de barras escaneado y si está en la tienda online).
- **Listas guardadas (admin):** en el escáner, «Guardar» guarda la lista con un nombre y queda en la tablet
  aunque se reinicie. En «Listas» se abren, se exportan o se borran.
- **Exportar en PDF y Excel (admin):** abre el menú de compartir de Android (WhatsApp, Gmail, Drive…). Lleva
  precio, disponibilidad y total; nunca cantidades en stock.
- **Cámara (admin):** zoom, foco automático o fijo, y «Reenfocar».
- **Todas las fotos del producto:** la ficha muestra la foto grande y abajo las miniaturas de todas las fotos de la
  tienda online, en su orden; tocando una se agranda. Con ERIK conectado se completan desde Tiendanube si la tablet
  tiene el respaldo configurado.

**Mejoras**
- Las tres tarjetas de la pantalla de espera ahora son botones: abren el chat, el catálogo y el escáner.
- «Preguntarle a ERIK» desde una ficha o el catálogo deja la pregunta escrita para cambiarla y enviarla; ya no
  se manda sola.

## 1.1.0

- Escáner continuo con la lista de lo escaneado al costado, la app gira con la tablet, actualizaciones desde
  GitHub y modo personal con el stock.
