# LoadingProvider / useLoading

> 🇬🇧 [English](../../contexts/LoadingProvider.md) | 🇮🇹 [Italiano](../../it/contexts/LoadingProvider.md)

## Descripción general

`LoadingProvider` gestiona un overlay de carga global. Expone un flag booleano y helpers para mostrar el loader inmediatamente o durante una duración fija. El componente renderizado como overlay puede reemplazarse en tiempo de ejecución mediante `setLoadingComponent`.

---

## Configuración

Colocar `LoadingProvider` dentro de `ConfigProvider`. Pasar el componente de carga personalizado como `defaultComponent` si se desea sobreescribir el loader predeterminado.

```jsx
import { ConfigProvider, LoadingProvider } from 'thecore-auth';
import MySpinner from './MySpinner';

function App() {
  return (
    <ConfigProvider>
      <LoadingProvider defaultComponent={<MySpinner />}>
        {/* tu app */}
      </LoadingProvider>
    </ConfigProvider>
  );
}
```

Si se omite `defaultComponent`, se usa el loader integrado de la librería: el [logo de la página de login](../routing/PackageRoutes.md#pantalla-de-carga) en las rutas del paquete, un spinner en tus propias rutas. Para tener el spinner también en las rutas del paquete, consulta [Conservar el spinner](../routing/PackageRoutes.md#conservar-el-spinner).

---

## API del hook

```js
const loading = useLoading();
```

| Valor | Tipo | Descripción |
|---|---|---|
| `isLoading` | `boolean` | Si el overlay de carga está actualmente activo |
| `setIsLoading` | `(value: boolean \| (prev: boolean) => boolean) => void` | Establece directamente el estado de carga; cancela un timer `showLoadingFor` pendiente |
| `loadingProps` | `object` | Props del spinner; el [loader con el logo de login](../routing/PackageRoutes.md#pantalla-de-carga), el predeterminado con `PackageRoutes`, las ignora |
| `setLoadingProps` | `(props: object) => void` | Actualiza las props del componente de carga |
| `loadingComponent` | `ReactElement \| undefined` | El componente actualmente renderizado como loader |
| `setLoadingComponent` | `(component: ReactElement) => void` | Reemplaza el componente loader en tiempo de ejecución |
| `showLoadingFor` | `(duration?: number, props?: object) => void` | Muestra el loader durante `duration` ms (por defecto: 2000), luego se oculta automáticamente; las llamadas solapadas lo mantienen hasta la última fecha límite |

---

## Uso

```jsx
import { useLoading } from 'thecore-auth';

function SaveButton({ onSave }) {
  const { isLoading, setIsLoading, showLoadingFor } = useLoading();

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await onSave();
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = () => {
    // Muestra el loader durante exactamente 1.5 segundos
    showLoadingFor(1500);
    performQuickAction();
  };

  return (
    <>
      <button onClick={handleSave} disabled={isLoading}>Guardar</button>
      <button onClick={handleQuickAction}>Acción rápida</button>
    </>
  );
}
```

---

## Notas

- `showLoadingFor` oculta el loader mediante un único timer interno y nunca lo oculta antes de tiempo:
  - **Llamadas solapadas: gana la última fecha límite.** Cada llamada mantiene el loader activo durante al menos su propia `duration`. Una segunda llamada que termina más tarde mueve el ocultado a su propia fecha límite; una segunda llamada que termina antes muestra sus `props` pero deja vigente la fecha límite anterior, más lejana.
  - **`setIsLoading` toma el control.** Cualquier llamada a `setIsLoading` (`true`, `false` o una función de actualización) cancela un timer `showLoadingFor` pendiente, por lo que el loader permanece como se estableció hasta que se vuelva a cambiar. Un `showLoadingFor` llamado después inicia un nuevo timer y oculta el loader en su propia fecha límite.
  - El timer se limpia cuando `LoadingProvider` se desmonta.
- `setIsLoading` mantiene la misma identidad entre renders, como un setter de `useState`, por lo que es seguro usarlo en las listas de dependencias de los effects.
- `loadingProps` se resetea a `{}` en cada llamada a `showLoadingFor` (o al argumento `props` si se proporciona).
- `LoadingProvider` acepta `children` y `defaultComponent` como props. `defaultComponent` establece el valor inicial del estado `loadingComponent`.
