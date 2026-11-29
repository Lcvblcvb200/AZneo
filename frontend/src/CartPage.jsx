
import { useEffect, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./catalog-theme.css";
import cartIcon from "./assets/cart-icon.png";

import {
  getCart,
  updateCartItem,
  removeCartItem,
  resolveImageUrl
} from "./api.js";

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

export default function CartPage({
  onBack,
  onCartChange,
  onRequireAuth,
  onCheckout
}) {
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingItemId, setPendingItemId] = useState(null);

  const loadCart = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getCart();
      setCart(data);
      onCartChange?.(data);
    } catch (err) {
      if (err.status === 401) {
        onRequireAuth?.();
      } else {
        setError(err.message || "Erro ao carregar carrinho.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuantityChange = async (itemId, quantity) => {
    if (quantity < 1) return;

    setPendingItemId(itemId);
    setError("");

    try {
      const data = await updateCartItem(itemId, quantity);
      setCart(data);
      onCartChange?.(data);
    } catch (err) {
      if (err.status === 401) {
        onRequireAuth?.();
      } else {
        setError(err.message || "Não foi possível atualizar a quantidade.");
      }
    } finally {
      setPendingItemId(null);
    }
  };

  const handleRemove = async (itemId) => {
    setPendingItemId(itemId);
    setError("");

    try {
      const data = await removeCartItem(itemId);
      setCart(data);
      onCartChange?.(data);
    } catch (err) {
      if (err.status === 401) {
        onRequireAuth?.();
      } else {
        setError(err.message || "Não foi possível remover o produto.");
      }
    } finally {
      setPendingItemId(null);
    }
  };

  const items = cart?.items || [];

  const hasInvalidItems = items.some((item) => {
    return getItemStatus(item).invalid;
  });

  const handleCheckout = () => {
    if (hasInvalidItems || pendingItemId !== null) return;
    onCheckout?.();
  };

  return (
    <div className="az-catalog">

      <header className="az-topbar">
        <div className="az-topbar-row">
          <button
            type="button"
            className="az-back-link"
            onClick={onBack}
          >
            ← Continuar comprando
          </button>
        </div>
      </header>

      <main className="az-cart-main">

        <h1 className="az-catalog-title mb-4">
          Meu carrinho
        </h1>

        {loading && <CartSkeleton />}

        {!loading && error && (
          <div className="az-catalog-state">
            <div className="az-error-box mono">
              {error}
            </div>

            <button
              type="button"
              className="btn az-btn mt-3"
              onClick={loadCart}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="az-catalog-state">
            <div className="az-empty-state">

              <img
                src={cartIcon}
                alt=""
                className="az-cart-empty-icon"
              />

              <p className="az-sub mb-3">
                Seu carrinho está vazio.
              </p>

              <button
                type="button"
                className="btn az-btn az-cart-catalog-btn"
                onClick={onBack}
              >
                Catálogo
              </button>

            </div>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="az-cart-layout">

            <div className="az-cart-items">

              {items.map((item) => (
                <CartItemRow
                  key={item.id_item}
                  item={item}
                  pending={pendingItemId === item.id_item}
                  onQuantityChange={(qty) =>
                    handleQuantityChange(item.id_item, qty)
                  }
                  onRemove={() =>
                    handleRemove(item.id_item)
                  }
                />
              ))}

            </div>

            <div className="az-cart-summary">

              <div className="az-cart-summary-title">
                Resumo
              </div>

              <div className="az-cart-summary-row">
                <span>Total</span>

                <span className="az-cart-summary-total">
                  {currencyFormatter.format(
                    Number(cart?.total) || 0
                  )}
                </span>
              </div>

              {hasInvalidItems && (
                <div className="az-cart-checkout-warning">
                  <strong>Não é possível finalizar a compra.</strong>

                  <p>
                    Remova os produtos indisponíveis ou ajuste
                    as quantidades antes de continuar.
                  </p>
                </div>
              )}

              <button
                type="button"
                className="btn az-btn w-100 mt-3"
                onClick={handleCheckout}
                disabled={
                  pendingItemId !== null || hasInvalidItems
                }
              >
                Finalizar compra
              </button>

            </div>
          </div>
        )}

      </main>
    </div>
  );
}


// =====================================================
// STATUS DO PRODUTO
// =====================================================

function getItemStatus(item) {
  const product = item?.product;

  if (!product) {
    return {
      invalid: true,
      message: "Produto indisponível",
      type: "unavailable"
    };
  }

  if (product.is_active === false) {
    return {
      invalid: true,
      message: "Produto Deletado",
      type: "deleted"
    };
  }

  const stock = Number(product.stock) || 0;

  if (stock <= 0) {
    return {
      invalid: true,
      message: "Produto Fora de Estoque!",
      type: "out-of-stock"
    };
  }

  if (Number(item.quantity) > stock) {
    return {
      invalid: true,
      message: `Estoque insuficiente (disponível: ${stock})`,
      type: "insufficient"
    };
  }

  return {
    invalid: false,
    message: "Disponível",
    type: "available"
  };
}


// =====================================================
// INFORMAÇÕES DO DESCONTO
// =====================================================

function getDiscountInfo(item) {
  const product = item?.product;

  if (!product) return null;

  const originalPrice = Number(product.price);
  const unitPrice = Number(item.unit_price);
  const discount = Number(product.discount);

  if (
    !Number.isFinite(originalPrice) ||
    !Number.isFinite(unitPrice) ||
    !Number.isFinite(discount) ||
    discount <= 0 ||
    originalPrice <= 0 ||
    unitPrice >= originalPrice
  ) {
    return null;
  }

  if (product.discount_type === "percentage") {
    return {
      label: `${discount}% OFF`,
      originalPrice
    };
  }

  if (product.discount_type === "fixed") {
    return {
      label: `${currencyFormatter.format(discount)} OFF`,
      originalPrice
    };
  }

  return null;
}


// =====================================================
// ITEM DO CARRINHO
// =====================================================

function CartItemRow({
  item,
  pending,
  onQuantityChange,
  onRemove
}) {
  const product = item.product;
  const status = getItemStatus(item);
  const discountInfo = getDiscountInfo(item);

  const unitPrice = Number(item.unit_price) || 0;
  const quantity = Number(item.quantity) || 0;
  const subtotal = unitPrice * quantity;

  const canChangeQuantity =
    !status.invalid && !pending;

  const stock = Number(product?.stock) || 0;

  return (
    <div
      className={`az-cart-item ${
        pending ? "pending" : ""
      } ${status.invalid ? "az-cart-item-invalid" : ""}`}
    >

      <div className="az-cart-item-image">

        {product?.image_url ? (
          <img
            src={resolveImageUrl(product.image_url)}
            alt={product.product_name || "Produto"}
          />
        ) : (
          <div className="az-product-image-placeholder mono">
            SEM IMAGEM
          </div>
        )}

      </div>

      <div className="az-cart-item-info">

        <div className="az-product-brand mono">
          {product?.brand || "AZNEO"}
        </div>

        <div className="az-cart-item-name">
          {product?.product_name || "Produto indisponível"}
        </div>

        {discountInfo ? (
          <div className="az-cart-price-area">

            <span className="az-cart-original-price">
              {currencyFormatter.format(discountInfo.originalPrice)}
            </span>

            <span className="az-cart-discount-badge">
              {discountInfo.label}
            </span>

            <div className="az-cart-discounted-price">
              {currencyFormatter.format(unitPrice)}
              <span> un.</span>
            </div>

          </div>
        ) : (
          <div className="az-cart-item-unit-price">
            {currencyFormatter.format(unitPrice)} un.
          </div>
        )}

        <div
          className={`az-cart-item-status ${status.type}`}
        >
          {status.message}
        </div>

      </div>

      <div className="az-cart-item-qty">

        <button
          type="button"
          className="az-qty-btn"
          disabled={
            !canChangeQuantity || quantity <= 1
          }
          onClick={() =>
            onQuantityChange(quantity - 1)
          }
          aria-label="Diminuir quantidade"
        >
          −
        </button>

        <span className="mono">
          {quantity}
        </span>

        <button
          type="button"
          className="az-qty-btn"
          disabled={
            !canChangeQuantity || quantity >= stock
          }
          onClick={() =>
            onQuantityChange(quantity + 1)
          }
          aria-label="Aumentar quantidade"
        >
          +
        </button>

      </div>

      <div className="az-cart-item-subtotal">
        {currencyFormatter.format(subtotal)}
      </div>

      <button
        type="button"
        className="az-cart-item-remove"
        disabled={pending}
        onClick={onRemove}
        aria-label="Remover item"
        title="Remover produto do carrinho"
      >
        ×
      </button>

    </div>
  );
}


// =====================================================
// CARREGAMENTO
// =====================================================

function CartSkeleton() {
  return (
    <div className="az-cart-items">

      {Array.from({ length: 3 }).map((_, i) => (
        <div
          className="az-cart-item az-skeleton"
          key={i}
        >

          <div className="az-cart-item-image az-skeleton-block" />

          <div className="az-cart-item-info">
            <div className="az-skeleton-line short" />
            <div className="az-skeleton-line medium" />
          </div>

        </div>
      ))}

    </div>
  );
}
