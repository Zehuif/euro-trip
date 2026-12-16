# Conectar la página Gastos con Google Sheets y Drive

Lo hace una sola persona, una vez, desde un computador (unos 10 minutos). Las demás solo tocan un enlace.

## 1. Crear la planilla

1. Entren a [sheets.new](https://sheets.new) con la cuenta de Google donde quieren guardar los gastos y las fotos.
2. Pónganle nombre, por ejemplo «Gastos Europa 2027».

## 2. Pegar el código

1. En la planilla: **Extensiones → Apps Script**.
2. Borren lo que aparece y peguen completo el contenido de [`Code.gs`](Code.gs). Guarden (💾).
3. Arriba, elijan la función **instalar** y toquen **Ejecutar**.
4. Google pide permisos para la planilla y Drive. Como el código es de ustedes y no está publicado, muestra «Google no verificó esta app»: toquen **Configuración avanzada → Ir a (nombre del proyecto)** y **Permitir**.
5. Abajo, en el registro, aparece **CLAVE PARA LA APP: …**. Cópienla. Para verla otra vez, ejecuten la función **verClave**.

## 3. Publicar

1. Arriba a la derecha: **Implementar → Nueva implementación**.
2. En el engranaje, elijan **Aplicación web**.
3. «Ejecutar como»: **Yo**. «Quién tiene acceso»: **Cualquier persona** (no «Cualquier persona con una Cuenta de Google»).
4. Toquen **Implementar** y copien la **URL de la aplicación web**, que termina en `/exec`.

## 4. Conectar los teléfonos

1. En la guía: **Gastos → Ajustes → Google Sheets**. Peguen la URL y la clave, y toquen **Conectar**.
2. Toquen **Invitar a los demás** y envíen el enlace por WhatsApp. Al abrirlo, ese teléfono queda conectado.
3. En iPhone, si la guía está en la pantalla de inicio, no comparte datos con Safari. En ese caso copien el enlace, abran la guía desde su ícono y péguenlo en **Gastos → Ajustes → Google Sheets**.

El enlace contiene la clave: quien lo tenga puede ver y anotar gastos. Envíenlo solo al grupo de la familia y no lo suban al repositorio, que es público.

## Qué queda en la planilla

- **Gastos**: una fila por gasto, con quién lo anotó, quién pagó, la parte de cada persona y el enlace a la foto.
- **Pagos**: las transferencias que marcaron como pagadas.
- **Saldos**: cuánto debe o le deben a cada grupo y a cada persona, por moneda.

Estas hojas se vuelven a escribir con cada cambio: corrijan los gastos en la app, no en la planilla. Las hojas ocultas `_datos` y `_fotos` son el registro real; no las borren.

Las fotos quedan en la carpeta **Boletas viaje Europa 2027** del Drive de quien hizo la instalación. La carpeta es privada; en la app todos pueden ver las fotos igual. Para abrirlas desde la planilla, hay que compartir la carpeta con esa persona.

## Si la app no conecta

«Google no aceptó la conexión» o «la aplicación web no está abierta»: el acceso no quedó en **Cualquier persona**.

1. En Apps Script: **Implementar → Administrar implementaciones → ✏️**.
2. «Versión»: **Nueva versión**. «Ejecutar como»: **Yo**. «Quién tiene acceso»: **Cualquier persona**. Toquen **Implementar**.
3. Para comprobarlo, abran la dirección `/exec` en una ventana de incógnito: debe decir «La planilla de gastos está funcionando», sin pedir que inicien sesión.

## Si cambian el código

Después de editar Apps Script: **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión → Implementar**. Así se mantiene la misma dirección. Con «Nueva implementación» la dirección cambia y habría que reconectar todos los teléfonos.

Para dejar fuera un enlace que se filtró: en Apps Script, **Configuración del proyecto → Propiedades del script**, borren `clave`, ejecuten **instalar** otra vez y vuelvan a conectar los teléfonos con la clave nueva.
