
import { useEffect, useState } from "react";
import { getMyOrders } from "./api.js";
import "./orders-dashboard.css";

const money = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
};

function getStatusClass(status) {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "aprovado") return "approved";
  if (normalized === "pendente") return "pending";

  return "other";
}

export default function OrdersDashboard({ onBack }) {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [filter, setFilter] = useState("Todos");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      setLoading(true);
      setError("");

      try {
        const result = await getMyOrders(page, 15);

        if (cancelled) return;

        setOrders(
          Array.isArray(result?.products)
            ? result.products
            : []
        );

        setTotalPages(Number(result?.total_pages || 0));
        setTotalOrders(Number(result?.total || 0));
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Não foi possível carregar seus pedidos."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    return () => {
      cancelled = true;
    };
  }, [page, refreshKey]);

  const pendingOrders = orders.filter(
    (order) => order.status === "Pendente"
  ).length;

  const approvedOrders = orders.filter(
    (order) => order.status === "Aprovado"
  ).length;

  const visibleOrders = orders.filter((order) => {
    if (filter === "Todos") return true;
    return order.status === filter;
  });

  const changePage = (nextPage) => {
    if (
      nextPage < 1 ||
      nextPage > totalPages ||
      nextPage === page ||
      loading
    ) {
      return;
    }

    setPage(nextPage);
    setSelectedOrder(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="az-orders-page">
      <header className="az-orders-header">
        <div>
          <button
            type="button"
            className="az-orders-back"
            onClick={onBack}
          >
            ← Voltar ao catálogo
          </button>

          <span className="az-orders-kicker">
            AZNEO / ÁREA DO CLIENTE
          </span>

          <h1>Meus pedidos</h1>

          <p>
            Acompanhe suas compras e consulte os detalhes dos seus pedidos.
          </p>
        </div>

        <button
          type="button"
          className="az-orders-refresh"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={loading}
        >
          Atualizar
        </button>
      </header>

      <section className="az-orders-stats">
        <article className="az-orders-stat">
          <span>Total de pedidos</span>
          <strong>{totalOrders}</strong>
          <small>Pedidos registrados</small>
        </article>

        <article className="az-orders-stat pending">
          <span>Pendentes nesta página</span>
          <strong>{pendingOrders}</strong>
          <small>Aguardando aprovação</small>
        </article>

        <article className="az-orders-stat approved">
          <span>Aprovados nesta página</span>
          <strong>{approvedOrders}</strong>
          <small>Pedidos aprovados</small>
        </article>
      </section>

      <section className="az-orders-panel">
        <div className="az-orders-panel-header">
          <div>
            <span>HISTÓRICO DE COMPRAS</span>
            <h2>Seus pedidos</h2>
          </div>

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Filtrar pedidos"
          >
            <option value="Todos">Todos</option>
            <option value="Pendente">Pendentes</option>
            <option value="Aprovado">Aprovados</option>
          </select>
        </div>

        {error && (
          <div className="az-orders-error">
            {error}
          </div>
        )}

        {loading && (
          <div className="az-orders-empty">
            Carregando seus pedidos...
          </div>
        )}

        {!loading && !error && visibleOrders.length === 0 && (
          <div className="az-orders-empty">
            {orders.length === 0
              ? "Você ainda não possui pedidos."
              : "Nenhum pedido encontrado para esse filtro."}
          </div>
        )}

        {!loading && !error && visibleOrders.length > 0 && (
          <div className="az-orders-list">
            {visibleOrders.map((order) => (
              <article
                className="az-orders-card"
                key={order.id_order}
              >
                <div className="az-orders-card-top">
                  <div>
                    <span className="az-orders-label">
                      NÚMERO DO PEDIDO
                    </span>
                    <strong className="az-orders-number">
                      #{order.id_order}
                    </strong>
                  </div>

                  <span
                    className={`az-orders-status ${getStatusClass(
                      order.status
                    )}`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="az-orders-card-info">
                  <div>
                    <span>Data da compra</span>
                    <strong>{formatDate(order.created_at)}</strong>
                  </div>

                  <div>
                    <span>Quantidade de itens</span>
                    <strong>{order.total_items}</strong>
                  </div>

                  <div>
                    <span>Total do pedido</span>
                    <strong className="az-orders-total">
                      {money(order.total_price)}
                    </strong>
                  </div>
                </div>

                <div className="az-orders-card-footer">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedOrder(
                        selectedOrder?.id_order === order.id_order
                          ? null
                          : order
                      )
                    }
                  >
                    {selectedOrder?.id_order === order.id_order
                      ? "Fechar detalhes"
                      : "Ver detalhes"}
                    <span>
                      {selectedOrder?.id_order === order.id_order
                        ? "↑"
                        : "↓"}
                    </span>
                  </button>
                </div>

                {selectedOrder?.id_order === order.id_order && (
                  <div className="az-orders-details">
                    <h3>Detalhes do pedido</h3>

                    <div className="az-orders-detail-grid">
                      <div>
                        <span>Subtotal</span>
                        <strong>{money(order.subtotal)}</strong>
                      </div>

                      <div>
                        <span>Frete</span>
                        <strong>{money(order.shipping_cost)}</strong>
                      </div>

                      <div>
                        <span>Desconto</span>
                        <strong>{money(order.discount_amount)}</strong>
                      </div>

                      <div>
                        <span>Total</span>
                        <strong>{money(order.total_price)}</strong>
                      </div>
                    </div>

                    {order.coupon_code && (
                      <p className="az-orders-coupon">
                        Cupom utilizado: {order.coupon_code}
                      </p>
                    )}

                    <h3>Endereço de entrega</h3>

                    <pre className="az-orders-address">
                      {order.shipping_address
                        ? Object.entries(order.shipping_address)
                            .filter(
                              ([, value]) =>
                                value !== null && value !== ""
                            )
                            .map(([key, value]) => `${key}: ${value}`)
                            .join("\n")
                        : "Endereço não informado."}
                    </pre>

                    <h3>Produtos do pedido</h3>

                    {Array.isArray(order.items) &&
                    order.items.length > 0 ? (
                      <div className="az-orders-items">
                        {order.items.map((item, index) => (
                          <div
                            className="az-orders-item"
                            key={`${item.id_product || "product"}-${index}`}
                          >
                            <div>
                              <strong>
                                {item.product_name ||
                                  `Produto ${index + 1}`}
                              </strong>

                              <span>
                                Quantidade: {item.quantity}
                              </span>

                              <span>
                                Preço unitário: {money(item.unit_price)}
                              </span>
                            </div>

                            <strong>
                              {money(item.total_price)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="az-orders-no-items">
                        Nenhum produto encontrado.
                      </p>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="az-orders-pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => changePage(page - 1)}
            >
              ← Anterior
            </button>

            <span>
              Página {page} de {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => changePage(page + 1)}
            >
              Próxima →
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
