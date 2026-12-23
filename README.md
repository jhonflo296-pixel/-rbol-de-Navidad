# El árbol de Richy Da Freitas

La página mantiene la escena de Destello. Las personas que reciben el enlace público pueden colgar adornos y dejar mensajes. El árbol tiene 120 espacios, con 28 caracteres para el nombre y 280 para el texto. La fecha de apertura es el 25 de diciembre de 2026 a las 00:00, hora de Perú.

## Uso

Comparte el enlace público. Guarda el archivo privado del propietario fuera de la carpeta del sitio. Si abres el enlace privado, el navegador recuerda la llave y muestra los controles para gestionar el árbol. Usa una ventana privada sin la llave para comprobar la vista de invitado.

## Archivos

- `worker/arbol.html` contiene la vista 3D, los controles, las fuentes, la música y el formulario. Al abrir el archivo directamente, lleva al árbol publicado. Para editarlo y probar cambios usa el servidor de desarrollo.
- `worker/index.js` implementa la API. Valida los datos y la llave en el servidor, controla la fecha y reserva una rama por regalo.
- `drizzle/0000_tree.sql` crea las tablas de regalos y ajustes.
- `local.mjs` y `test.mjs` usan SQLite de Node para desarrollo y pruebas. No se ejecutan en el servidor publicado.

## Prueba local

Con Node.js 24 desde esta carpeta, ejecuta los siguientes comandos.

```sh
node scripts/build.mjs
node test.mjs
node local.mjs
```

Abre http://127.0.0.1:4319/richy-da-freitas y prueba el panel de administración local con http://127.0.0.1:4319/richy-da-freitas#llave=ABCD-EFGH-2345. Esta llave de ejemplo solo funciona en el entorno local. Los datos de prueba se guardan en `.local/arbol.sqlite` y permanecen separados del árbol publicado.

## Alojamiento

El Worker compilado queda en `dist/server/index.js`. Necesita una base D1 llamada `DB` con la migración aplicada y el secreto `OWNER_HASH` con el resumen SHA-256 en hexadecimal minúsculo de la llave privada, incluidos los guiones. El proyecto no incluye la llave real ni datos de invitados. Si cambias de dominio, actualiza los enlaces del HTML.

El servidor acepta regalos públicos en `POST /api/trees/richy-da-freitas/gifts`. La consulta `GET /api/trees/richy-da-freitas` incluye el nombre de cada remitente. Los mensajes requieren el encabezado de dueño válido y la fecha de apertura cumplida. El servidor guarda los textos en la base de datos. El bloqueo de fecha se aplica a la página y a su API. Quien administra directamente la base puede consultar los registros.


## Personajes

Toca a Mumble para ver su zapateo. La cámara se acerca durante unos segundos y vuelve a la escena completa. Con movimiento reducido se evita el cambio de cámara. Toca a Olaf, el duende del regalo o Pikachu para activar sus gestos. La estrella superior izquierda abre la ayuda y los créditos con enlaces a los modelos.

La vista incluye las mallas, las texturas optimizadas y los movimientos. El bloque de código que comienza con «Elenco de Richy» en `worker/arbol.html` controla las animaciones. La escena 3D requiere WebGL 2.


## Miradas y nieve

Al girar la escena, Olaf y Mumble orientan la cabeza y el cuerpo hacia la cámara virtual. El botón **Agitar la nieve** alterna dos textos originales con tres frases breves adaptadas al español. Aparecen en un globo sobre Mumble y el movimiento del pico sigue las sílabas de forma aproximada. No se reproduce una grabación de voz.

La primera frase parte de la escena de [Mumble y su padre](https://www.springfieldspringfield.co.uk/movie_script.php?movie=happy-feet). La de sus pies reúne las dos respuestas del [pequeño Mumble](https://clip.cafe/happy-feet-2006/mumble/). La última se basa en la [conversación con Erik de Happy Feet 2](https://www.ranker.com/list/happy-feet-two-movie-quotes/harper-brooks).


## El Grinch

Este proyecto y su buzón de regalos son independientes del primer árbol. El Grinch usa la variante con traje de Santa, sin propulsor. Al girar el árbol se esconde y después se asoma.

La paleta Verde Grinch cambia solo el color del pino nevado. El bosque conserva sus tonos originales. Toca la cara del Grinch al asomarse para ver su reacción. Con movimiento reducido se conserva la vista general.

## El vuelo de Santa

[Santa Sleigh](https://sketchfab.com/3d-models/santa-sleigh-66f26af7f6f94c58887e3aabb684b0f4) de Akinremi, bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se simplificaron las mallas y se añadió movimiento al reno, la pose de Santa, las riendas y el vuelo.

La secuencia se reproduce una vez en la vista general. Cuando acaba, se puede repetir con «Agitar la nieve». Se omite cuando está activa la reducción de movimiento.

En el cuarto lanzamiento, Santa y el reno caen juntos. Cada repetición elige una de cuatro rutas, excluyendo la anterior. Si caen en un claro se levanta nieve y queda una marca temporal. Entre los pinos solo se ve la nube de nieve. Los personajes siguen la caída y se vuelven hacia el Grinch antes de retomar sus movimientos.
