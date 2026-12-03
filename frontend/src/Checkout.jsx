
import { useEffect, useRef, useState } from "react";
import "./checkout.css";
import {
  getCart,
  getAddresses,
  getProfile,
  createOrder,
  resolveImageUrl,
} from "./api.js";

const formatMoney = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value) || 0);

// Calcula o preço final considerando o desconto do produto.
function getProductDiscount(product) {
  const price = Number(product?.price) || 0;
  const discount = Number(product?.discount) || 0;

  if (discount <= 0) {
    return {
      originalPrice: price,
      finalPrice: price,
      hasDiscount: false,
      discountLabel: "",
    };
  }

  let finalPrice = price;

  if (product.discount_type === "percentage") {
    finalPrice = price * (1 - discount / 100);
  } else if (product.discount_type === "fixed") {
    finalPrice = price - discount;
  }

  finalPrice = Math.max(0, finalPrice);

  const hasDiscount = finalPrice < price;

  const discountLabel =
    product.discount_type === "percentage"
      ? `${discount}% OFF`
      : `${formatMoney(discount)} OFF`;

  return {
    originalPrice: price,
    finalPrice,
    hasDiscount,
    discountLabel,
  };
}

const formatCPF = (cpf) => {
  if (!cpf) return "—";

  return String(cpf)
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
};

const formatCNPJ = (cnpj) => {
  if (!cnpj) return "—";

  return String(cnpj)
    .replace(/\D/g, "")
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
};

export default function Checkout({
  selectedAddress,
  onOpenAddresses,
  onBack,
  onRequireAuth,
}) {
  const [cart, setCart] = useState(null);
  const [profile, setProfile] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [coupon, setCoupon] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  const submitting = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [cartData, addressData, profileData] = await Promise.all([
          getCart(),
          getAddresses(),
          getProfile(),
        ]);

        if (cancelled) return;

        setCart(cartData);
        setAddresses(Array.isArray(addressData) ? addressData : []);
        setProfile(profileData);
      } catch (err) {
        if (cancelled) return;

        if (err.status === 401) {
          onRequireAuth?.();
          return;
        }

        setError(err.message || "Não foi possível carregar o checkout.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeAddress =
    selectedAddress || (addresses.length === 1 ? addresses[0] : null);

  const cartItems = cart?.items ?? [];

  // Calcula o subtotal usando o preço promocional de cada produto.
  const subtotal = cartItems.reduce((sum, item) => {
    const product = item.product;

    const { finalPrice } = getProductDiscount(product);

    return sum + finalPrice * Number(item.quantity);
  }, 0);

  const itemCount = cartItems.reduce(
    (sum, item) => sum + Number(item.quantity),
    0
  );

  const shipping =
    subtotal >= 200 ? 0 : subtotal >= 100 ? 10 : 20;

  const estimatedTotal = subtotal + shipping;

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting.current || order) return;

    if (!activeAddress) {
      setError("Selecione um endereço de entrega.");
      return;
    }

    if (!paymentMethod) {
      setError("Selecione uma forma de pagamento.");
      return;
    }

    if (!accepted) {
      setError("Aceite os termos para continuar.");
      return;
    }

    submitting.current = true;
    setProcessing(true);
    setError("");

    try {
      const created = await createOrder(
        activeAddress.id_address,
        coupon.trim() || null,
        paymentMethod
      );

      setOrder(created);
    } catch (err) {
      if (err.status === 401) {
        onRequireAuth?.();
      } else {
        setError(err.message || "Não foi possível registrar o pedido.");
      }
    } finally {
      submitting.current = false;
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <main className="az-checkout az-checkout-loading">
        <section className="az-loading-content">
          <div className="az-loading-logo">
            AZ<span>NEO</span>
          </div>

          <div className="az-loading-spinner">
            <div className="az-loading-spinner-inner"></div>
          </div>

          <h1>Preparando seu checkout</h1>

          <div className="az-loading-progress">
            <span></span>
          </div>
        </section>
      </main>
    );
  }

  
  if (order) {
    const paymentLabels = {
      pix: "Pix",
      boleto: "Boleto bancário",
      credit: "Cartão de crédito",
      debit: "Cartão de débito",
    };

    const customerDocument =
      profile?.role === "company"
        ? formatCNPJ(profile?.company?.cnpj)
        : formatCPF(profile?.cpf);

    const orderDate = new Date(
      order.created_at || Date.now()
    ).toLocaleString("pt-BR");

    return (
      <main className="az-checkout az-invoice-page">
        <section className="az-invoice">
          <header className="az-invoice-header">
            <div className="az-invoice-brand">
              <div className="az-invoice-logo">
                AZ<span>NEO</span>
              </div>
              <small>TECNOLOGIA E INOVAÇÃO</small>
            </div>

            <div className="az-invoice-heading">
              <span>DOCUMENTO DE COMPRA</span>
              <h1>NOTA FISCAL</h1>
              <p>Comprovante da sua compra</p>
            </div>
          </header>

          <div className="az-invoice-status">
            <span className="az-invoice-status-icon">✓</span>
            <div>
              <strong>Compra registrada com sucesso</strong>
              <small>Seu pedido foi registrado no sistema AZNEO.</small>
            </div>
          </div>

            <div className="az-invoice-meta">
              <div>
                <span>DATA DE EMISSÃO</span>
                <strong>{orderDate}</strong>
              </div>

              <div>
                <span>STATUS DO PEDIDO</span>
                <strong>Aprovado</strong>
              </div>
            </div>

          <section className="az-invoice-section">
            <h2>IDENTIFICAÇÃO DO CLIENTE</h2>

            <div className="az-invoice-customer">
              <div>
                <span>
                  {profile?.role === "company"
                    ? "RAZÃO SOCIAL"
                    : "NOME COMPLETO"}
                </span>
                <strong>
                  {profile?.role === "company"
                    ? profile?.company?.corporate_name || "—"
                    : profile?.name || "—"}
                </strong>
              </div>

              <div>
                <span>
                  {profile?.role === "company" ? "CNPJ" : "CPF"}
                </span>
                <strong>{customerDocument}</strong>
              </div>

              <div>
                <span>E-MAIL</span>
                <strong>{profile?.email || "—"}</strong>
              </div>
            </div>
          </section>

          <section className="az-invoice-section">
            <h2>ENDEREÇO DE ENTREGA</h2>

            <div className="az-invoice-address">
              <strong>
                {activeAddress
                  ? `${activeAddress.rua}, ${activeAddress.number}`
                  : "Endereço não informado"}
              </strong>

              {activeAddress && (
                <>
                  <span>
                    {activeAddress.neighborhood} —{" "}
                    {activeAddress.city}/{activeAddress.state}
                  </span>
                  <span>CEP: {activeAddress.cep}</span>
                </>
              )}
            </div>
          </section>

          <section className="az-invoice-section">
            <h2>PRODUTOS E SERVIÇOS</h2>

            <div className="az-invoice-table-wrapper">
              <table className="az-invoice-table">
                <thead>
                  <tr>
                    <th>DESCRIÇÃO</th>
                    <th>QTD.</th>
                    <th>VALOR UNIT.</th>
                    <th>SUBTOTAL</th>
                  </tr>
                </thead>

                <tbody>
                  {cartItems.map((item) => {
                    const product = item.product;
                    const { finalPrice } =
                      getProductDiscount(product);

                    return (
                      <tr key={item.id_item}>
                        <td>
                          {product?.product_name || "Produto"}
                        </td>
                        <td>{item.quantity}</td>
                        <td>{formatMoney(finalPrice)}</td>
                        <td>
                          {formatMoney(
                            finalPrice * Number(item.quantity)
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="az-invoice-bottom">
            <section className="az-invoice-payment">
              <h2>FORMA DE PAGAMENTO</h2>
              <strong>
                {paymentLabels[paymentMethod] || paymentMethod}
              </strong>
              <small>
                Forma de pagamento selecionada no checkout.
              </small>
            </section>

            <section className="az-invoice-totals">
              <div>
                <span>Subtotal</span>
                <strong>{formatMoney(order.subtotal)}</strong>
              </div>

              <div>
                <span>Frete</span>
                <strong>
                  {formatMoney(order.shipping_cost)}
                </strong>
              </div>

              <div>
                <span>Desconto</span>
                <strong>
                  − {formatMoney(order.discount_amount)}
                </strong>
              </div>

              <div className="az-invoice-grand-total">
                <span>TOTAL DA COMPRA</span>
                <strong>{formatMoney(order.total_price)}</strong>
              </div>
            </section>
          </div>

          <footer className="az-invoice-footer">
            <div className="az-invoice-footer-brand">
              AZ<span>NEO</span>
            </div>

            <p>
              Agradecemos por comprar na AZNEO.
              <br />
              Documento demonstrativo, sem validade fiscal.
              Não substitui uma Nota Fiscal Eletrônica (NF-e).
            </p>
          </footer>

          <div className="az-invoice-actions">
            <button
              type="button"
              className="az-invoice-print"
              onClick={() => window.print()}
            >
              Imprimir / Salvar PDF
            </button>

            <button
              type="button"
              className="az-invoice-back"
              onClick={onBack}
            >
              Voltar ao carrinho
            </button>
          </div>
        </section>
      </main>
    );
  }


  return (
    <main className="az-checkout">
      <div className="az-checkout-heading">
        <button
          type="button"
          className="az-checkout-back"
          onClick={onBack}
        >
          ← Voltar ao carrinho
        </button>

        <h1>FINALIZAR PEDIDO</h1>

        <p>Revise as informações antes de criar o pedido.</p>
      </div>

      {error && (
        <div className="az-checkout-error" role="alert">
          {error}
        </div>
      )}

      {!cart && error ? null : (
        <form className="az-checkout-grid" onSubmit={handleSubmit}>
          <div className="az-checkout-sections">
            {/* SEÇÃO 01 - CONTATO */}
            <section className="az-checkout-panel">
              <h2>
                <span className="az-checkout-num">01</span>
                {profile?.role === "company"
                  ? "DADOS DA EMPRESA"
                  : "CONTATO"}
              </h2>

              <div className="az-checkout-contact">
                {profile?.role === "company" ? (
                  <>
                    <div>
                      <span>Nome fantasia</span>
                      <strong>
                        {profile?.company?.trade_name || "—"}
                      </strong>
                    </div>

                    <div>
                      <span>Razão social</span>
                      <strong>
                        {profile?.company?.corporate_name || "—"}
                      </strong>
                    </div>

                    <div>
                      <span>CNPJ</span>
                      <strong>{formatCNPJ(profile?.company?.cnpj)}</strong>
                    </div>

                    <div>
                      <span>Inscrição Estadual</span>
                      <strong>{profile?.company?.ie || "Não informada"}</strong>
                    </div>

                    <div>
                      <span>Email</span>
                      <strong>{profile?.email || "—"}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <span>Nome</span>
                      <strong>{profile?.name || "—"}</strong>
                    </div>

                    <div>
                      <span>Email</span>
                      <strong>{profile?.email || "—"}</strong>
                    </div>

                    <div>
                      <span>CPF</span>
                      <strong>{formatCPF(profile?.cpf)}</strong>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* SEÇÃO 02 - ENTREGA */}
            <section className="az-checkout-panel">
              <h2>
                <span className="az-checkout-num">02</span>
                ENTREGA
              </h2>

              <div className="az-checkout-delivery">
                {activeAddress ? (
                  <div className="az-checkout-address-value">
                    <strong>
                      {activeAddress.rua}, {activeAddress.number}
                    </strong>

                    <span>
                      {activeAddress.neighborhood} — {activeAddress.city}/
                      {activeAddress.state}
                    </span>

                    <span>
                      CEP {activeAddress.cep}
                    </span>
                  </div>
                ) : (
                  <div className="az-checkout-no-address">
                    Nenhum endereço selecionado
                  </div>
                )}

                <button
                  type="button"
                  className="az-checkout-outline"
                  onClick={onOpenAddresses}
                >
                  {activeAddress
                    ? "Alterar endereço"
                    : "+ Adicionar endereço"}
                </button>

                {addresses.length === 0 && (
                  <small>
                    Você ainda não possui endereços cadastrados.
                  </small>
                )}
              </div>

              <h3 className="az-checkout-subhead">
                Método de envio
              </h3>

              <div
                className={`az-checkout-shipping ${
                  !activeAddress ? "is-disabled" : ""
                }`}
              >
                {activeAddress ? (
                  <>
                    <span>Entrega padrão (simulada)</span>
                    <strong>
                      {shipping === 0 ? "Grátis" : formatMoney(shipping)}
                    </strong>
                  </>
                ) : (
                  "Selecione um endereço primeiro"
                )}
              </div>
            </section>

            {/* SEÇÃO 03 - PAGAMENTO */}
            <section className="az-checkout-panel">
              <h2>
                <span className="az-checkout-num">03</span>
                PAGAMENTO
              </h2>

              <div className="az-checkout-payment">
                <p className="az-checkout-payment-description">
                  Escolha como deseja pagar seu pedido.
                </p>

                <div className="az-checkout-payment-options">
                  <button
                    type="button"
                    className={`az-checkout-method ${
                      paymentMethod === "pix" ? "selected" : ""
                    }`}
                    onClick={() => setPaymentMethod("pix")}
                    aria-pressed={paymentMethod === "pix"}
                  >
                    <span className="az-payment-icon">◇</span>
                    <span className="az-payment-info">
                      <strong>Pix</strong>
                      <small>Pagamento instantâneo</small>
                    </span>
                    <span className="az-payment-radio"></span>
                  </button>

                  <button
                    type="button"
                    className={`az-checkout-method ${
                      paymentMethod === "boleto" ? "selected" : ""
                    }`}
                    onClick={() => setPaymentMethod("boleto")}
                    aria-pressed={paymentMethod === "boleto"}
                  >
                    <span className="az-payment-icon">▤</span>
                    <span className="az-payment-info">
                      <strong>Boleto bancário</strong>
                      <small>Pagamento via boleto</small>
                    </span>
                    <span className="az-payment-radio"></span>
                  </button>

                  <button
                    type="button"
                    className={`az-checkout-method ${
                      paymentMethod === "credit" ? "selected" : ""
                    }`}
                    onClick={() => setPaymentMethod("credit")}
                    aria-pressed={paymentMethod === "credit"}
                  >
                    <span className="az-payment-icon">▣</span>
                    <span className="az-payment-info">
                      <strong>Cartão de crédito</strong>
                      <small>
                        Parcelamento conforme condições disponíveis
                      </small>
                    </span>
                    <span className="az-payment-radio"></span>
                  </button>

                  <button
                    type="button"
                    className={`az-checkout-method ${
                      paymentMethod === "debit" ? "selected" : ""
                    }`}
                    onClick={() => setPaymentMethod("debit")}
                    aria-pressed={paymentMethod === "debit"}
                  >
                    <span className="az-payment-icon">▣</span>
                    <span className="az-payment-info">
                      <strong>Cartão de débito</strong>
                      <small>Pagamento à vista</small>
                    </span>
                    <span className="az-payment-radio"></span>
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* RESUMO DO PEDIDO */}
          <aside className="az-checkout-summary">
            <h2>RESUMO DO PEDIDO</h2>

            {cartItems.length === 0 ? (
              <p className="az-checkout-muted">
                Seu carrinho está vazio.
              </p>
            ) : (
              <div className="az-checkout-products">
                {cartItems.map((item) => {
                  const product = item.product;
                  const {
                    originalPrice,
                    finalPrice,
                    hasDiscount,
                    discountLabel,
                  } = getProductDiscount(product);

                  return (
                    <div
                      className="az-checkout-product"
                      key={item.id_item}
                    >
                      {product?.image_url && (
                        <img
                          src={resolveImageUrl(product.image_url)}
                          alt=""
                        />
                      )}

                      <div>
                        <strong>
                          {product?.product_name || "Produto"}
                        </strong>

                        <small>
                          Quantidade: {item.quantity}
                        </small>

                        {hasDiscount ? (
                          <>
                            <small className="az-checkout-original-price">
                              {formatMoney(originalPrice)}
                            </small>

                            <b className="az-checkout-discount-price">
                              {formatMoney(finalPrice)}
                            </b>

                            <span className="az-checkout-discount-badge">
                              {discountLabel}
                            </span>
                          </>
                        ) : (
                          <b>{formatMoney(finalPrice)}</b>
                        )}

                        <small>
                          Subtotal: {formatMoney(finalPrice * item.quantity)}
                        </small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="az-checkout-price-row">
              <span>Produtos ({itemCount})</span>
              <strong>{formatMoney(subtotal)}</strong>
            </div>

            <div className="az-checkout-price-row">
              <span>Frete estimado</span>
              <strong>
                {shipping === 0 ? "Grátis" : formatMoney(shipping)}
              </strong>
            </div>

            <label
              className="az-checkout-coupon-label"
              htmlFor="az-coupon"
            >
              Cupom de desconto
            </label>

            <input
              id="az-coupon"
              className="az-checkout-coupon"
              value={coupon}
              onChange={(event) =>
                setCoupon(event.target.value.toUpperCase())
              }
              placeholder="Ex.: AZNEO10"
              maxLength={50}
            />

            <div className="az-checkout-total">
              <span>Total antes do desconto do cupom</span>
              <strong>{formatMoney(estimatedTotal)}</strong>
            </div>

            <label className="az-checkout-terms">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
              />

              <span>
                Li e concordo com os termos e condições de compra.
              </span>
            </label>

            <button
              className="az-checkout-primary"
              type="submit"
              disabled={
                processing ||
                !activeAddress ||
                !accepted ||
                !paymentMethod ||
                cartItems.length === 0 ||
                Boolean(error && !cart)
              }
            >
              {processing ? "PROCESSANDO..." : "FINALIZAR PEDIDO"}
            </button>
          </aside>
        </form>
      )}
    </main>
  );
}
