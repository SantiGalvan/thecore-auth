# Threat model

Qué riesgos acepta thecore-auth y cuáles mitiga, tal como se entregan en la fase 1 del camino hacia
la 1.0.0 (la spec de CRA readiness, #375). Está escrito para los maintainers de las apps host: para
cada riesgo indica qué hace thecore-auth y qué queda a cargo de la app host y de su backend.

Cómo reportar una vulnerabilidad: [`SECURITY.md`](../SECURITY.md). Cómo se gestiona un reporte:
[gestión de vulnerabilidades](vulnerability-handling.md). La decisión que respalda ambos y este
documento: [ADR 0010](../../en/adr/0010-cra-manufacturer-readiness.md).

## Alcance y supuestos

thecore-auth se ejecuta en el navegador, dentro de la app host. Protege lo que maneja en el cliente:
las credenciales que almacena, las peticiones que envía, lo que escribe en la consola y la
integridad del paquete publicado. No puede imponer nada en el servidor.

- **Decide el backend.** Cada token lo valida, y cada acción la autoriza, el backend de la app host.
  Un token que el cliente acepta no prueba nada ante el backend.
- **La página es una única zona de confianza.** Cualquier script que se ejecute en la página de la
  app host (su propio código, sus dependencias, un script inyectado) puede leer lo que thecore-auth
  almacena y llamar a lo que expone.
- **`config.json` es público.** Se sirve al navegador como cualquier archivo estático: cualquier
  valor que contiene puede leerlo quien pueda cargar la app.

## Activos

| Activo | Dónde está | Quién puede usarlo |
|--------|------------|--------------------|
| **Token de sesión** | Un JWT devuelto por el login, almacenado en `localStorage` bajo `accessToken`, enviado como `Authorization: Bearer` por las instancias de `createAxiosInstances` | Quien lo posea actúa como el usuario hasta que expire |
| **Backend token** | La clave `backendToken` de `config.json`; tras un autologin también en `localStorage` bajo `accessToken`, enviado con cada petición de la instancia | Quien lo posea actúa como el usuario del autologin, sin caducidad |
| **Datos de usuario** | El usuario devuelto por el backend, almacenado en `localStorage` bajo `user` | Datos personales del usuario conectado |
| **El paquete npm** | El tarball `thecore-auth` y la GitHub Release de cada versión | Código que se ejecuta en cada app host |

## Resumen

| # | Riesgo | Estado | Hasta |
|---|--------|--------|-------|
| 1 | [Token de sesión en `localStorage`](#1-token-de-sesión-en-localstorage) | **Aceptado**, se exigen mitigaciones a la app host | Fase 2 (Odoo #7261) |
| 2 | [Backend token público y sin caducidad](#2-backend-token-público-y-sin-caducidad) | **Aceptado** para el autologin legacy, se exigen mitigaciones al backend | Fase 2 (Odoo #7260) |
| 3 | [Tokens escritos en la consola](#3-tokens-escritos-en-la-consola) | **Mitigado** (#377, #386) | — |
| 4 | [Credencial enviada a otros orígenes, o renovada desde ellos](#4-credencial-enviada-a-otros-orígenes-o-renovada-desde-ellos) | **Mitigado, opt-in** hasta la 1.0.0 (#376) | Por defecto desde la 1.0.0 |
| 5 | [Cadena de suministro](#5-cadena-de-suministro) | **Mitigado** (ADR 0007, 0008, 0011) | — |
| 6 | [Contraseña mostrada en pantalla](#6-contraseña-mostrada-en-pantalla) | **Mitigado** por defecto, **aceptado** con `passwordReveal: "timed"` o `"toggle"` (#517, #537) | — |

## 1. Token de sesión en `localStorage`

**Amenaza.** `localStorage` es legible por todos los scripts del origen de la página. Un fallo de
cross-site scripting (XSS) en cualquier punto de la app host, o un script comprometido que esta
cargue, puede leer el token de sesión y el usuario almacenado y enviarlos a otro sitio. El atacante
llama entonces al backend como el usuario hasta que el token expire, también desde otro dispositivo.

**Estado: aceptado hasta la fase 2.** La fase 1 no cambia dónde se almacena el token: moverlo (por
ejemplo a una cookie `HttpOnly` fijada por el backend) requiere un diseño del backend que se está
decidiendo en Odoo #7261, y rompería todas las apps host sin una major (ADR 0009).

**Qué hace thecore-auth.** Limita cuánto tiempo es útil un token robado, no si puede ser robado: con
`infiniteSession: false` la sesión termina cuando expira el token, un token sin un `exp` futuro se
rechaza al recargar, y el logout elimina `accessToken` y `user` de `localStorage`. Nunca escribe el
token en la consola (riesgo 3).

**Qué debe hacer la app host.**

- Servir una **Content Security Policy estricta**: `script-src` limitado a tu propio origen (sin
  `'unsafe-inline'`, sin `'unsafe-eval'`, sin hosts de scripts de terceros que no controles), y
  `connect-src` limitado a tus backends, de modo que un script inyectado no pueda ni ejecutarse ni
  enviar el token al exterior.
- **No renderizar nunca HTML sin sanear**: ni `dangerouslySetInnerHTML`, ni `innerHTML`, ni
  `document.write` con datos de usuarios, URLs o del backend, salvo que se sanee antes.
- Mantener corta la vida del token en el backend y preferir `infiniteSession: false` donde la app lo
  permita.

## 2. Backend token público y sin caducidad

**Amenaza.** Con el autologin, `backendToken` está en `config.json`, que es público (véanse los
[supuestos](#alcance-y-supuestos)). Cualquiera que pueda cargar la app puede leerlo y llamar al
backend como el usuario del autologin. No es un JWT y nunca caduca: sigue siendo válido hasta que el
backend lo revoque. Tras un autologin se almacena también en `localStorage`, por lo que el riesgo 1
también le afecta.

**Estado: aceptado para el autologin legacy hasta la fase 2.** Los productos downstream en
producción (MyTrack) dependen del autologin; la fase 2 lo sustituye por métodos de login seguros
(Odoo #7260), y la línea 1.0.0 depreca `backendToken`. Hasta entonces thecore-auth lo mantiene
funcionando sin cambios.

**Qué hace thecore-auth.** Nunca escribe el backend token en la consola (riesgo 3), omite sobre él
las comprobaciones del token de sesión y la renovación del token desde la respuesta y, cuando
`trustedOrigins` está definido, lo envía solo a los orígenes de confianza (riesgo 4). El hook
pre-commit del repositorio, activo donde `core.hooksPath` apunta a `.githooks` (como en el dev
container), bloquea el commit de un valor `backendToken` entre comillas de 8 caracteres o más.

**Qué deben hacer la app host y su backend.**

- Usar el autologin solo donde haga falta (kioscos, dispositivos compartidos o dedicados); en
  resto de casos dejar `autoLogin` desactivado y `backendToken` vacío.
- En el backend, **limitar lo que autoriza el backend token** a lo que necesita la pantalla de
  autologin: su propio usuario o rol, sin derechos administrativos, sin acceso a los datos de otros
  usuarios.
- **Rotarlo**: periódicamente, cada vez que se marche alguien que lo conocía, y de inmediato si pudo
  filtrarse. Rotarlo significa un valor nuevo en el `config.json` desplegado y el anterior revocado
  en el backend.
- Donde la red lo permita, restringir desde dónde lo acepta el backend (por ejemplo, las direcciones
  de los dispositivos que ejecutan el autologin).

## 3. Tokens escritos en la consola

**Amenaza.** Los logs del navegador acaban en capturas de pantalla de soporte, grabaciones
compartidas, servicios de recopilación de errores y sesiones de depuración remota. Un token escrito
en la consola viaja con ellos.

**Estado: mitigado (#377, #386).** thecore-auth nunca escribe en la consola el valor del token de sesión ni
el del backend token, diga lo que diga `tokenLog` o `isDebug`:

- `tokenLog` está deprecado y no tiene efecto; cuando es `true`, registra un warning por cada carga
  de página pidiendo que se elimine la clave. Se elimina en la 1.0.0.
- Un login, un heartbeat o un autologin fallidos registran solo el mensaje de error y el status
  HTTP, nunca el objeto de error de axios, cuyo `config` lleva el header `Authorization` y el cuerpo
  del login.
- La página exportada `Dashboard` sigue la misma regla: una petición de usuarios fallida registra un
  texto fijo, el mensaje de error y el status HTTP (#386, desde la 0.0.231).
- `isDebug` sigue disponible para que las apps host hagan sus propios logs.

**Qué debe hacer la app host.** Aplicar la misma regla a sus propios logs: no registrar nunca un
token, un objeto de error de axios ni la config de una petición, y mantener `isDebug` desactivado en
producción.

## 4. Credencial enviada a otros orígenes, o renovada desde ellos

**Amenaza.** Una instancia de `createAxiosInstances` añade `Authorization: Bearer <token>` a cada
petición. Usada hacia la URL de un tercero, entrega a ese servicio la credencial del usuario (o el
backend token). Con `renewTokenFromResponse: true`, un header `Token` en cualquier respuesta 2xx
sustituye el token de sesión, de modo que un tercero también podría fijar la sesión.

**Estado: mitigado, opt-in hasta la 1.0.0 (#376, [ADR 0012](../../en/adr/0012-trusted-origins.md)).**
Los orígenes de confianza son el origen de `baseUri` más los orígenes listados en `trustedOrigins`:

- **Clave presente** (incluso `[]`): una petición a un origen no confiable sale sin `Authorization`
  (no se bloquea), sea cual sea la capitalización del header y también cuando la propia app host lo
  haya fijado; con `renewTokenFromResponse: true`, un token renovado solo se adopta desde una
  respuesta de un origen de confianza (el login y el heartbeat siguen leyendo su header `Token` de
  los endpoints de `config.json`). Los orígenes se comparan por esquema, host y puerto; una URL que
  no se puede analizar cuenta como no confiable; una entrada no válida se ignora con un warning.
- **Clave ausente**: la instancia se comporta como antes, y el riesgo sigue abierto.
- **Desde la 1.0.0** una clave ausente equivale a `[]`: solo se confía en `baseUri`.

**Qué debe hacer la app host.** Añadir `trustedOrigins` ya, listando cada otro backend al que llame
con la instancia (a menudo `[]`), y usar un `axios.create()` simple para las URLs de terceros.

## 5. Cadena de suministro

**Amenaza.** Una dependencia con una vulnerabilidad conocida, o con una licencia que la app host no
puede aceptar, llega al paquete publicado; o se publica con su nombre un tarball no construido a
partir de este repositorio.

**Estado: mitigado.**

- **SBOM runtime** ([ADR 0007](../../en/adr/0007-supply-chain-checks.md),
  [ADR 0008](../../en/adr/0008-release-evidence.md)): la GitHub Release de cada versión publicada
  lleva el SBOM CycloneDX de las dependencias runtime, su `.sha256`, el informe de tests, el
  resumen de la coverage, el archivo VEX, el informe de auditoría y el informe de licencias; el SBOM
  se verifica, y todos los archivos se guardan en una Release en draft, antes de que la versión se
  suba a npm.
- **Auditoría de cualquier severidad, con VEX**
  ([ADR 0011](../../en/adr/0011-audit-every-severity-with-vex.md)): la publicación y la run nocturna
  se bloquean ante cualquier advisory de una dependencia runtime que un statement válido de
  `vex.cdx.json` no resuelva; el archivo VEX se adjunta a la Release.
- **Comprobación de licencias** (ADR 0007): denegación por defecto; GPL, AGPL, SSPL y BUSL no pueden
  entrar nunca en el árbol runtime.
- **Provenance** (ADR 0007): el tarball se publica con la provenance de npm, vinculada a este
  repositorio y a su workflow de publish.
- **Trusted publishing con staging** ([ADR 0017](../../en/adr/0017-trusted-staged-publishing.md)): el
  workflow no tiene ningún token de npm; npm solo acepta `publish.yml` ejecutado desde `main`, y solo
  para crear una staged version, que nadie puede instalar hasta que el maintainer la apruebe con 2FA.
  El job que puede hacer el staging no ejecuta código de las devDependencies.
- **`main` protegido** (ADR 0010): nada llega a `main` sin un pull request y un check `test` en
  verde, salvo el bump de versión del maintainer.

**Riesgo residual.** Una cuenta de npm del maintainer comprometida, 2FA incluida, todavía puede
publicar; una cuenta de GitHub robada, por sí sola, solo puede crear una staged version. Cualquiera de
los dos casos es un incidente grave y sigue la
[ruta del Art. 14](vulnerability-handling.md#ruta-del-art-14). Una devDependency comprometida todavía
puede alterar los archivos generados por el build antes del staging, y la aprobación no lo detecta: la
defensa son el lockfile, las actions fijadas (pinned) y Dependabot. Un advisory publicado
después de una release lo detecta la siguiente run nocturna, no de forma retroactiva.

**Qué puede hacer la app host.** Ejecutar `npm audit signatures` para comprobar la provenance,
verificar el SBOM con `sha256sum -c`, y usar el SBOM y el archivo VEX de la Release en su propia
gestión de vulnerabilidades (véase "Release evidence" en
[`DOCUMENTATION_ES.md`](../../../DOCUMENTATION_ES.md#release-evidence)).

## 6. Contraseña mostrada en pantalla

**Amenaza.** El login accesible puede, si la instalación lo pide, mostrar la contraseña escrita en
claro. Quien vea la pantalla la lee: una persona detrás del usuario, una cámara, una pantalla
compartida o una grabación. En un terminal compartido, una contraseña que se deja visible puede leerla
además la siguiente persona que coja el dispositivo.

**Estado: mitigado por defecto, aceptado con `passwordReveal: "timed"` o `"toggle"` (#517, #537,
[ADR 0018](../../en/adr/0018-accessible-login-is-opt-in.md)).**

- Sin `accessibleLogin: true`, `Login` no añade ningún control para mostrar la contraseña.
- **`"never"`**, el valor por defecto: el control no existe, ni siquiera con `accessibleLogin: true`. Un
  valor desconocido cuenta como `"never"`, así que un error en la configuración no expone la
  contraseña.
- Con `"timed"` o `"toggle"`, la contraseña empieza oculta y solo el usuario puede mostrarla. Vuelve a
  ocultarse con una segunda pulsación, en cada envío y cuando la página pasa a segundo plano, reposo
  incluido.
- **`"timed"`**: también se oculta 10 segundos después de la pulsación que la mostró, y seguir
  escribiendo no prolonga ese plazo.
- **`"toggle"`**: sin límite de tiempo. La instalación que lo elige acepta que una contraseña que se
  deja visible siga siendo legible mientras la página está en primer plano.

**Riesgo residual.** Con `"timed"` la contraseña es legible hasta 10 segundos en cada pulsación.
Microsoft Edge añade su propio control a los campos de contraseña: `Login` solo lo oculta con
`accessibleLogin: true`, diga lo que diga `passwordReveal`.

**Qué debe hacer la app host.** No definir `passwordReveal` como `"timed"` o `"toggle"` en terminales
compartidos ni en pantallas a la vista del público; donde los demás dispositivos usen uno de esos
valores, una configuración del dispositivo puede definir `"never"` para un solo dispositivo. Sin el
login accesible, ocultar el control de Edge con la regla CSS
`input::-ms-reveal { display: none; }`. Elegir `"toggle"` solo donde la pantalla la vea únicamente su
usuario.

## Fuera de alcance

- La seguridad del backend: emisión y validación de tokens, autorización, rate limiting.
- El código y las dependencias propios de la app host, más allá de las mitigaciones pedidas arriba.
- La fase 2 (métodos de login seguros, almacenamiento del token, contacto de
  seguridad: Odoo #7259, #7260, #7261), que actualizará los riesgos 1 y 2 de este documento.
