
import { useState } from "react";

import "bootstrap/dist/css/bootstrap.min.css";
import "./auth-theme.css";

import logo from "./assets/logo-azneo-full.png";

import {
  forgotPassword,
  resetPassword,
} from "./api.js";

// =====================================================
// ESTRUTURA COMPARTILHADA
// =====================================================

function PasswordPageLayout({ title, description, children }) {
  return (
    <div className="az-shell">
      <aside className="az-side">
        <div className="az-side-content">
          <div className="az-logo-row az-logo-row-full">
            <img
              src={logo}
              alt="AZNEO"
              className="az-logo-full"
            />
          </div>

          <h1 className="az-headline">
            Sua segurança,
            <br />
            nossa <span className="accent">prioridade</span>.
          </h1>

          <p className="az-sub">
            Recupere o acesso à sua conta AZNEO
            de maneira simples e segura.
          </p>
        </div>
      </aside>

      <main className="az-form-side">
        <div className="az-auth-card">
          <div className="az-form-title">{title}</div>

          <div className="az-form-caption">
            {description}
          </div>

          {children}
        </div>
      </main>
    </div>
  );
}

// =====================================================
// ESQUECI MINHA SENHA
// =====================================================

export function ForgotPasswordPage({ onBack }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setError("Informe seu e-mail.");
      return;
    }

    setLoading(true);

    try {
      const response = await forgotPassword(cleanEmail);

      setSuccess(
        response.message ||
        "Se o e-mail estiver cadastrado, você receberá um link de recuperação."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PasswordPageLayout
      title="Esqueceu sua senha?"
      description="Informe o e-mail associado à sua conta para receber o link de recuperação."
    >
      {error && (
        <div className="az-error-box mono mb-3">
          {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success mb-3">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="az-field-group">
          <label
            className="az-field-label"
            htmlFor="forgotEmail"
          >
            <span className="node" />
            E-mail
          </label>

          <input
            id="forgotEmail"
            type="email"
            className="form-control"
            placeholder="voce@exemplo.com"
            value={email}
            maxLength={60}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="btn az-btn w-100"
          disabled={loading}
        >
          {loading ? "Enviando..." : "Enviar link de recuperação"}
        </button>
      </form>

      <div className="az-switch-line">
        <a
          href="#!"
          onClick={(e) => {
            e.preventDefault();
            onBack?.();
          }}
        >
          ← Voltar para entrar
        </a>
      </div>
    </PasswordPageLayout>
  );
}

// =====================================================
// REDEFINIR SENHA
// =====================================================

export function ResetPasswordPage({ onBack }) {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!token) {
      setError("Link de recuperação inválido ou sem token.");
      return;
    }

    if (password.length < 8 || password.length > 20) {
      setError("A senha deve ter entre 8 e 20 caracteres.");
      return;
    }

    if (/\s/.test(password)) {
      setError("A senha não pode conter espaços.");
      return;
    }

    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setLoading(true);

    try {
      await resetPassword(token, password);

      setSuccess("Sua senha foi alterada com sucesso!");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PasswordPageLayout
      title="Redefinir senha"
      description="Cadastre uma nova senha para acessar sua conta AZNEO."
    >
      {error && (
        <div className="az-error-box mono mb-3">
          {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success mb-3">
          {success}
        </div>
      )}

      {!success && (
        <form onSubmit={handleSubmit}>
          <div className="az-field-group">
            <label
              className="az-field-label"
              htmlFor="newPassword"
            >
              <span className="node" />
              Nova senha
            </label>

            <input
              id="newPassword"
              type="password"
              className="form-control"
              placeholder="Digite sua nova senha"
              value={password}
              maxLength={20}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="az-field-group">
            <label
              className="az-field-label"
              htmlFor="confirmNewPassword"
            >
              <span className="node" />
              Confirmar nova senha
            </label>

            <input
              id="confirmNewPassword"
              type="password"
              className="form-control"
              placeholder="Repita sua nova senha"
              value={confirmPassword}
              maxLength={20}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <p className="az-form-caption">
            A senha deve ter entre 8 e 20 caracteres.
          </p>

          <button
            type="submit"
            className="btn az-btn w-100"
            disabled={loading || !token}
          >
            {loading ? "Salvando..." : "Alterar senha"}
          </button>
        </form>
      )}

      {success ? (
        <div className="az-switch-line">
          <button
            type="button"
            className="az-link-cyan"
            onClick={onBack}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            Voltar para entrar
          </button>
        </div>
      ) : (
        <div className="az-switch-line">
          <a
            href="#!"
            onClick={(e) => {
              e.preventDefault();
              onBack?.();
            }}
          >
            ← Voltar para entrar
          </a>
        </div>
      )}
    </PasswordPageLayout>
  );
}
