import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

// Deve ser o ÚLTIMO import de CSS, para sobrescrever os demais
import "./light-theme.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
    <ThemeToggle />
  </React.StrictMode>
);