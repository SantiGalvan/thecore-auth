# Política de seguridad

> **Original en inglés:** [SECURITY.md](../../SECURITY.md) | **Versione italiana:** [docs/it/SECURITY.md](../it/SECURITY.md)

thecore-auth es un componente de productos vendidos a clientes, por lo que las vulnerabilidades que
lo afectan se gestionan como exige el Reglamento europeo de Ciberresiliencia (CRA) a un fabricante.
Cómo se gestiona un reporte, paso a paso:
[gestión de vulnerabilidades](./security/vulnerability-handling.md).

## Reportar una vulnerabilidad

Reporta en privado. Por favor, no abras una issue, un pull request ni una discusión públicos sobre ella.

1. **Reporte privado de vulnerabilidades de GitHub** (preferido):
   [Reportar una vulnerabilidad](https://github.com/SantiGalvan/thecore-auth/security/advisories/new).
   El reporte permanece privado y se gestiona como un borrador de security advisory.
2. **Correo electrónico**, si no tienes cuenta de GitHub: escribe a la vez a
   `santiagogalvancolorado@gmail.com` y `s.galvancolorado@bancolini.com`.

Incluye, en la medida de lo posible:

- la(s) versión(es) afectada(s) de thecore-auth;
- una descripción de la vulnerabilidad y de su impacto;
- los pasos o una prueba de concepto para reproducirla;
- si sabes que se está explotando activamente.

## Qué ocurre después

| Paso | Plazo |
|------|-------|
| Acuse de recibo de tu reporte | 5 días laborables |
| Evaluación: confirmada o rechazada, con una severidad (CVSS) | 10 días laborables |
| Corrección publicada, para severidad crítica y alta | 30 días desde la evaluación |

Los problemas de severidad media y baja se corrigen en una release posterior. Te mantenemos
informado hasta que la corrección esté publicada, publicamos un GitHub Security Advisory (con un CVE
cuando corresponda) y te reconocemos el mérito, salvo que nos pidas lo contrario.

## Versiones soportadas

| Versión | Correcciones de seguridad |
|---------|---------------------------|
| Última versión 0.x | Sí, hasta la publicación de la 1.0.0 |
| Cualquier versión anterior, incluidas las 0.0.x | No: actualiza a la última versión 0.x |

Las correcciones se publican como un nuevo parche de la última versión; actualiza a él en lugar de
esperar una corrección en una minor o un parche anteriores.

## Período de soporte

- **Cada versión major** (a partir de la 1.0.0) recibe correcciones de seguridad durante **cinco años
  desde su primera release**, también después de que salga una major más reciente.
- **Línea de mantenimiento 0.x**: cuando se publique la 1.0.0, la última versión 0.x inicia una
  línea de mantenimiento, publicada bajo su propio dist-tag de npm, que recibe correcciones de
  seguridad y de bugs críticos durante **cinco años desde esa última versión 0.x**, o hasta que
  ningún producto soportado integre ya la línea 0.x, si eso ocurre antes.

Un período de soporte puede ampliarse si un producto que integra thecore-auth se vende con un
compromiso de soporte más largo; este archivo se actualiza cuando eso ocurra.
