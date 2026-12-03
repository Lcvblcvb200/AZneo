import { useEffect, useState } from "react";

import AuthPage from "./AuthPage.jsx";
import CatalogPage from "./CatalogPage.jsx";
import ProductDetailPage from "./ProductDetailPage.jsx";
import ProductFormPage from "./ProductFormPage.jsx";
import CartPage from "./CartPage.jsx";
import SignUpCompanyPage from "./SignUpCompanyPage.jsx";
import AddressModal from "./AddressModal.jsx";
import Checkout from "./Checkout.jsx";
import PrivacyPolicyPage from "./PrivacyPolicyPage.jsx";
import TermsOfUsePage from "./TermsOfUsePage.jsx";
import CodeDashboard from "./CodeDashboard.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
import OrdersDashboard from "./OrdersDashboard.jsx";
import {
  ForgotPasswordPage,
  ResetPasswordPage,
} from "./PasswordResetPage.jsx";

import {
  getAccessToken,
  getProfile,
  getCart,
  logout,
} from "./api.js";

function countItems(cart) {
  if (!cart?.items) return 0;

  return cart.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
}

export default function App() {
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(null);

  const [screen, setScreen] = useState(() => {
    if (window.location.pathname === "/reset-password") {
      return "reset-password";
    }

    return getAccessToken() ? "catalog" : "auth";
  });

  const [legalReturnScreen, setLegalReturnScreen] = useState("auth");
  const [selectedSlug, setSelectedSlug] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);

  const [profile, setProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  // Bloqueia cliques, Enter/Espaço e envio de formulários
  // enquanto houver alguma requisição em andamento.
  useEffect(() => {
    const isBusy = () => document.body.classList.contains("az-busy");

    const blockClick = (event) => {
      if (isBusy()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const blockKeys = (event) => {
      if (isBusy() && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    document.addEventListener("click", blockClick, true);
    document.addEventListener("submit", blockClick, true);
    document.addEventListener("keydown", blockKeys, true);

    return () => {
      document.removeEventListener("click", blockClick, true);
      document.removeEventListener("submit", blockClick, true);
      document.removeEventListener("keydown", blockKeys, true);
    };
  }, []);

  useEffect(() => {
    const token = getAccessToken();

    if (!token) return;

    const loadUser = async () => {
      try {
        const userProfile = await getProfile();

        setProfile(userProfile);
        setIsAdmin(userProfile.role === "admin");

        try {
          const cart = await getCart();
          setCartCount(countItems(cart));
        } catch {
          setCartCount(0);
        }
      } catch {
        logout();

        setProfile(null);
        setIsAdmin(false);
        setCartCount(0);

        setScreen((currentScreen) => {
          if (
            currentScreen === "signup-company" ||
            currentScreen === "terms" ||
            currentScreen === "privacy" ||
            currentScreen === "reset-password"
          ) {
            return currentScreen;
          }

          return "auth";
        });
      }
    };

    loadUser();
  }, []);

  const goToAuth = () => {
    window.history.replaceState(null, "", "/");
    setScreen("auth");
  };

  const handleAuthSuccess = async () => {
    try {
      const userProfile = await getProfile();

      setProfile(userProfile);
      setIsAdmin(userProfile.role === "admin");
    } catch {
      setProfile(null);
      setIsAdmin(false);
    }

    try {
      const cart = await getCart();
      setCartCount(countItems(cart));
    } catch {
      setCartCount(0);
    }

    setScreen("catalog");
  };

  const handleCartChange = (cart) => {
    setCartCount(countItems(cart));
  };

  const openTerms = (returnScreen) => {
    setLegalReturnScreen(returnScreen);
    setScreen("terms");
  };

  const openPrivacy = (returnScreen) => {
    setLegalReturnScreen(returnScreen);
    setScreen("privacy");
  };

  if (screen === "forgot-password") {
    return (
      <ForgotPasswordPage
        onBack={goToAuth}
      />
    );
  }

  if (screen === "reset-password") {
    return (
      <ResetPasswordPage
        onBack={goToAuth}
      />
    );
  }

  if (screen === "terms") {
    return (
      <TermsOfUsePage
        onBack={() => setScreen(legalReturnScreen)}
      />
    );
  }

  if (screen === "privacy") {
    return (
      <PrivacyPolicyPage
        onBack={() => setScreen(legalReturnScreen)}
      />
    );
  }

  if (screen === "auth") {
    return (
      <AuthPage
        onAuthSuccess={handleAuthSuccess}
        onSignUpCompany={() => setScreen("signup-company")}
        onOpenTerms={() => openTerms("auth")}
        onOpenPrivacy={() => openPrivacy("auth")}
        onForgotPassword={() => setScreen("forgot-password")}
      />
    );
  }

  if (screen === "signup-company") {
    return (
      <SignUpCompanyPage
        onAuthSuccess={handleAuthSuccess}
        onBack={() => setScreen("auth")}
        onOpenTerms={() => openTerms("signup-company")}
        onOpenPrivacy={() => openPrivacy("signup-company")}
      />
    );
  }

  if (screen === "detail") {
    return (
      <ProductDetailPage
        slug={selectedSlug}
        profile={profile}
        onBack={() => setScreen("catalog")}
        onEdit={
          isAdmin
            ? (product) => {
                setEditingProduct(product);
                setScreen("form");
              }
            : undefined
        }
        onDeleted={
          isAdmin
            ? () => setScreen("catalog")
            : undefined
        }
        onOpenCart={() => setScreen("cart")}
        onCartChange={handleCartChange}
        cartCount={cartCount}
        onRequireAuth={() => {
          setProfile(null);
          setIsAdmin(false);
          setScreen("auth");
        }}
      />
    );
  }

  if (screen === "form") {
    return (
      <ProductFormPage
        mode={editingProduct ? "edit" : "create"}
        product={editingProduct}
        onCancel={() => {
          setScreen(editingProduct ? "detail" : "catalog");
        }}
        onDone={(product) => {
          setEditingProduct(null);
          setSelectedSlug(product.slug);
          setScreen("detail");
        }}
      />
    );
  }

  if (screen === "cart") {
    return (
      <CartPage
        onBack={() => setScreen("catalog")}
        onCartChange={handleCartChange}
        onCheckout={() => setScreen("checkout")}
        onRequireAuth={() => {
          setProfile(null);
          setIsAdmin(false);
          setScreen("auth");
        }}
      />
    );
  }

  if (screen === "checkout") {
    return (
      <>
        <Checkout
          selectedAddress={selectedAddress}
          onOpenAddresses={() => setShowAddressModal(true)}
          onBack={() => setScreen("cart")}
          onRequireAuth={() => {
            setShowAddressModal(false);
            setProfile(null);
            setIsAdmin(false);
            setScreen("auth");
          }}
        />

        {showAddressModal && (
          <AddressModal
            selectedAddress={selectedAddress}
            onSelect={setSelectedAddress}
            onClose={() => setShowAddressModal(false)}
          />
        )}
      </>
    );
  }

  // MEUS PEDIDOS - disponível para qualquer usuário autenticado
  if (screen === "orders") {
    return (
      <OrdersDashboard
        onBack={() => setScreen("catalog")}
      />
    );
  }

  // DASHBOARD DE CUPONS - somente administrador
  if (screen === "codes" && isAdmin) {
    return (
      <div className="az-admin-codes-page">
        <div className="az-admin-codes-header">
          <button
            type="button"
            className="btn az-topbar-add"
            onClick={() => setScreen("catalog")}
          >
            ← Voltar ao catálogo
          </button>
        </div>

        <CodeDashboard />
      </div>
    );
  }

  // DASHBOARD ADMINISTRATIVO - somente administrador
  if (screen === "dashboard" && isAdmin) {
    return (
      <AdminDashboard
        onBack={() => setScreen("catalog")}
      />
    );
  }

  return (
    <>
      <CatalogPage
        onRequireAuth={() => {
          setProfile(null);
          setIsAdmin(false);
          setScreen("auth");
        }}
        onProductSelect={(slug) => {
          setSelectedSlug(slug);
          setScreen("detail");
        }}
        onAddProduct={
          isAdmin
            ? () => {
                setEditingProduct(null);
                setScreen("form");
              }
            : undefined
        }
        onOpenCodes={
          isAdmin
            ? () => setScreen("codes")
            : undefined
        }
        onOpenCart={() => setScreen("cart")}
        onOpenOrders={() => setScreen("orders")}
        onCartChange={handleCartChange}
        cartCount={cartCount}
        selectedAddress={selectedAddress}
        onOpenAddresses={() => setShowAddressModal(true)}
        onOpenDashboard={
          isAdmin
            ? () => setScreen("dashboard")
            : undefined
        }
      />

      {showAddressModal && (
        <AddressModal
          selectedAddress={selectedAddress}
          onSelect={setSelectedAddress}
          onClose={() => setShowAddressModal(false)}
        />
      )}
    </>
  );
}