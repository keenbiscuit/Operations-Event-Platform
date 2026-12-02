import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "react-oidc-context";
import { WebStorageStateStore } from "oidc-client-ts";
import "./index.css";
import App from "./App";
import SetupScreen from "./SetupScreen";

const authority = import.meta.env.VITE_OIDC_AUTHORITY?.trim();
const audience = import.meta.env.VITE_OIDC_AUDIENCE?.trim();
const clientId = import.meta.env.VITE_OIDC_CLIENT_ID?.trim();
const scope = import.meta.env.VITE_OIDC_SCOPE?.trim() || "openid profile email";

const root = createRoot(document.getElementById("root")!);

if (authority && clientId && audience) {
  root.render(
    <StrictMode>
      <AuthProvider
        authority={authority}
        extraQueryParams={{ audience }}
        client_id={clientId}
        redirect_uri={window.location.origin + "/"}
        post_logout_redirect_uri={window.location.origin + "/"}
        response_type="code"
        scope={scope}
        userStore={new WebStorageStateStore({ store: window.sessionStorage })}
        onSigninCallback={() => {
          window.history.replaceState(
            {},
            document.title,
            window.location.pathname,
          );
        }}
      >
        <App />
      </AuthProvider>
    </StrictMode>,
  );
} else {
  root.render(
    <StrictMode>
      <SetupScreen />
    </StrictMode>,
  );
}
