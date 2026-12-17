// Host app di fixture del size check (#426, ADR 0013): il setup consigliato del README, provider più
// PackageRoutes, con i toast disattivati (sileoToastEnabled resta al default false del config.json).
// `thecore-auth` punta alla build appena generata; React, React DOM e il router restano esterni.
import { StrictMode, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertProvider,
  AuthProvider,
  BrowserRouter,
  ConfigProvider,
  LoadingProvider,
  LoginFormProvider,
  ModalProvider,
  PackageRoutes,
  RouteProvider,
} from 'thecore-auth';

const Dashboard = () => h('main', null, 'Dashboard');

const App = () =>
  h(RouteProvider, { privateRoutes: [{ path: '/dashboard', element: h(Dashboard) }], publicRoutes: [] },
    h(PackageRoutes, { firstPrivateElement: h(Dashboard) }));

createRoot(document.getElementById('root')).render(
  h(StrictMode, null,
    h(BrowserRouter, null,
      h(ConfigProvider, null,
        h(LoadingProvider, null,
          h(AlertProvider, null,
            h(AuthProvider, null,
              h(LoginFormProvider, null,
                h(ModalProvider, null, h(App)))))))))
);
