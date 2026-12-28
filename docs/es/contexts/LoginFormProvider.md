# LoginFormProvider / useLoginForm

> 🇬🇧 [English](../../contexts/LoginFormProvider.md) | 🇮🇹 [Italiano](../../it/contexts/LoginFormProvider.md)

## Descripción general

`LoginFormProvider` gestiona el estado del formulario de login: valores de campos, etiquetas, placeholder, texto del botón y clases de estilo de la card/logo. Envuelve la función `login` de `AuthProvider` y limpia el formulario según el resultado del login: la contraseña tras un login correcto, ambos campos tras uno fallido cuando el flag `clearLoginFormOnError` de config está activo. Debe anidarse dentro de `AuthProvider` y `ConfigProvider`.

---

## Configuración

Colocar `LoginFormProvider` dentro de `AuthProvider` y `ConfigProvider`.

```jsx
import {
  ConfigProvider,
  AlertProvider,
  LoadingProvider,
  AuthProvider,
  LoginFormProvider,
} from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      <AlertProvider>
        <LoadingProvider>
          <AuthProvider>
            <LoginFormProvider>
              {/* componentes de la página de login */}
            </LoginFormProvider>
          </AuthProvider>
        </LoadingProvider>
      </AlertProvider>
    </ConfigProvider>
  );
}
```

### Props del provider

Todas las props son opcionales y establecen solo el **valor inicial** del estado correspondiente de `useLoginForm`. Una prop modificada después del montaje no se aplica: usa los setters de `useLoginForm` para cambiar un valor más tarde.

```jsx
<LoginFormProvider title="Sign in" label="Username" type="text" buttonText="Log in">
  {/* página de login */}
</LoginFormProvider>
```

| Prop | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `title` | `string` | `'Accedi'` | Título de la card del formulario |
| `label` | `string` | `'Email'` | Etiqueta del campo identificador |
| `type` | `string` | `'email'` | Tipo de input del campo identificador |
| `placeholder` | `string` | `'example@example.it'` | Placeholder del campo identificador |
| `buttonText` | `string` | `'Accedi'` | Texto del botón de envío |
| `styleCardForm` | `string` | — | Clases añadidas a la card del formulario |
| `styleContainerLogo` | `string` | — | Clases añadidas al contenedor del logo |
| `styleLogo` | `string` | — | Clases añadidas al logo |
| `overrideStyle` | `object` | `{}` | Cadenas de clases por slot que reemplazan las predeterminadas |
| `customVersion` | `string` | `null` | Versión mostrada en lugar de la versión de la app |

El logo no es una prop del provider: pásalo a la página con su prop `Logo` (`Login`, `SmartLogin`).

---

## API del hook

```js
const loginForm = useLoginForm();
```

| Valor | Tipo | Descripción |
|---|---|---|
| `title` | `string` | Título de la card (por defecto: `'Accedi'`) |
| `setTitle` | `(value: string) => void` | Sobreescribe el título de la card |
| `label` | `string` | Etiqueta del input (por defecto: `'Email'`) |
| `setLabel` | `(value: string) => void` | Sobreescribe la etiqueta del input |
| `type` | `string` | Tipo del input (por defecto: `'email'`) |
| `setType` | `(value: string) => void` | Sobreescribe el tipo de input (ej. `'text'` para un campo username) |
| `placeholder` | `string` | Placeholder del input (por defecto: `'example@example.it'`) |
| `setPlaceholder` | `(value: string) => void` | Sobreescribe el placeholder |
| `buttonText` | `string` | Etiqueta del botón de envío (por defecto: `'Accedi'`) |
| `setButtonText` | `(value: string) => void` | Sobreescribe la etiqueta del botón |
| `formData` | `{ email: string, password: string }` | Valores controlados del formulario |
| `setFormData` | `(data: object) => void` | Reemplaza el objeto formData completo |
| `changeData` | `(key: string, value: string) => void` | Actualiza un único campo en `formData` |
| `handleLogin` | `(e: FormEvent) => Promise<boolean>` | Llama a `login(e, formData)` y, al terminar, limpia el formulario según su resultado. Se resuelve con ese resultado: `true` cuando el usuario ha iniciado sesión |
| `LogoImg` | `any` | Solo valor almacenado (por defecto: `undefined`). Ni `Login` ni `SmartLogin` lo renderizan: pasa el logo con la prop `Logo` de la página |
| `setLogoImg` | `(value: any) => void` | Establece `LogoImg` |
| `styleCardForm` | `string \| undefined` | Clases añadidas a la card del formulario |
| `setStyleCardForm` | `(classes: string) => void` | Establece las clases de la card del formulario |
| `styleContainerLogo` | `string \| undefined` | Clases añadidas al contenedor del logo |
| `setStyleContainerLogo` | `(classes: string) => void` | Establece las clases del contenedor del logo |
| `styleLogo` | `string \| undefined` | Clases añadidas al logo |
| `setStyleLogo` | `(classes: string) => void` | Establece las clases del logo |
| `overrideStyle` | `object` | Cadenas de clases por slot que reemplazan las clases predeterminadas (por defecto: `{}`); claves de slot en la documentación de `Login`, `SmartLogin` y `LoginForm` |
| `setOverrideStyle` | `(style: object) => void` | Establece las sobreescrituras de clases por slot |
| `customVersion` | `string \| null` | Cadena de versión personalizada mostrada en la card (por defecto: `null`, muestra la versión del paquete) |
| `setCustomVersion` | `(version: string \| null) => void` | Sobreescribe la cadena de versión mostrada |

---

## Uso

```jsx
import { useLoginForm } from 'thecore-auth';
import { useEffect } from 'react';

function CustomLoginPage() {
  const {
    setTitle,
    setLabel,
    setPlaceholder,
    setButtonText,
    handleLogin,
    formData,
    changeData,
  } = useLoginForm();

  useEffect(() => {
    // Personalizar la apariencia del formulario de login al montar
    setTitle('Bienvenido de nuevo');
    setLabel('Nombre de usuario');
    setPlaceholder('tu.usuario');
    setButtonText('Iniciar sesión');
  }, []);

  return (
    <form onSubmit={handleLogin}>
      <label>{/* etiqueta renderizada por LoginForm */}</label>
      <input
        value={formData.email}
        onChange={e => changeData('email', e.target.value)}
      />
      <input
        type="password"
        value={formData.password}
        onChange={e => changeData('password', e.target.value)}
      />
      <button type="submit">Iniciar sesión</button>
    </form>
  );
}
```

---

## Notas

- `formData` usa la clave `email` para el campo identificador incluso cuando `type` se establece a `'text'` — el nombre de la clave no cambia.
- `handleLogin` espera a `login` y limpia el formulario solo cuando su resultado es conocido: mientras el login está pendiente, los campos conservan lo que el usuario escribió. Un login correcto siempre vacía la contraseña y conserva el email, diga lo que diga `clearLoginFormOnError`, de modo que ninguna contraseña queda en el formulario (el provider suele envolver toda la app y sobrevive a la página de login). Un login fallido vacía ambos campos cuando `clearLoginFormOnError` es `true`, y los conserva en caso contrario. `Login` y `SmartLogin` envían ambos mediante `handleLogin`.
- `LoginForm` (el componente UI) lee de este contexto automáticamente — montarlo dentro de `LoginFormProvider` es suficiente sin props adicionales.
- `Login` y `SmartLogin` no envuelven `LoginFormProvider`: móntalos dentro de él, o `useLoginForm` lanza `Non puoi modificare La login`.
