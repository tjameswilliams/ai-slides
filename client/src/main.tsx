import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

// Lazy-load presentation views to keep main bundle lean
const AudienceView = React.lazy(() => import("./components/present/AudienceView"));
const PresenterView = React.lazy(() => import("./components/present/PresenterView"));
const MobileRemote = React.lazy(() => import("./components/present/MobileRemote"));

function Root() {
  const path = window.location.pathname;

  if (path.startsWith("/present/viewer")) {
    return (
      <React.Suspense fallback={<div className="fixed inset-0 bg-black" />}>
        <AudienceView />
      </React.Suspense>
    );
  }

  if (path.startsWith("/present/presenter")) {
    return (
      <React.Suspense fallback={<div className="fixed inset-0 bg-gray-900" />}>
        <PresenterView />
      </React.Suspense>
    );
  }

  if (path.startsWith("/present/remote")) {
    return (
      <React.Suspense fallback={<div className="fixed inset-0 bg-gray-900" />}>
        <MobileRemote />
      </React.Suspense>
    );
  }

  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
