import { useEffect, useState } from 'react';
import { getMyOrders } from '../../services/orders';

const orderStatuses = [
  {
    value: 'pending',
    label: 'Pendiente',
    border: 'border-slate-400',
  },
  {
    value: 'confirmed',
    label: 'Confirmado',
    border: 'border-blue-500',
  },
  {
    value: 'in_transit',
    label: 'En tránsito',
    border: 'border-orange-500',
  },
  {
    value: 'completed',
    label: 'Completado',
    border: 'border-emerald-500',
  },
];

const getVisibleStatus = (status) =>
  status === 'preparing' || status === 'ready' ? 'confirmed' : status;

const formatDate = (value) =>
  new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );

const formatAmount = (value, currency) => `${currency} ${Number(value).toFixed(2)}`;

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getMyOrders()
      .then((result) => {
        if (active) setOrders(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="my-orders-page mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="my-orders-heading text-sm font-semibold uppercase tracking-[0.2em] text-white">Tu cuenta</p>
      <h1 className="my-orders-heading mt-2 text-4xl font-black text-white">Mis pedidos</h1>

      {loading && <p className="py-10 text-slate-600">Cargando pedidos...</p>}
      {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-700">No se pudieron cargar tus pedidos: {error}</p>}
      {!loading && !error && orders.length === 0 && (
        <p className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
          Aún no tienes pedidos.
        </p>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="mt-8 space-y-4">
          {orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-500">{formatDate(order.created_at)}</p>
              </div>
              <ol
                aria-label="Estado del pedido"
                className="mt-4 grid grid-cols-2 gap-1 sm:flex sm:flex-wrap sm:justify-center"
              >
                {order.status === 'cancelled' ? (
                  <li
                    data-status="cancelled"
                    aria-current="step"
                    className="order-status-step w-full rounded-xl border border-red-500 px-4 py-2.5 text-center text-sm font-semibold sm:w-fit"
                  >
                    Cancelado
                  </li>
                ) : (
                  orderStatuses.map((status, index) => {
                    const activeIndex = orderStatuses.findIndex(
                      (item) => item.value === getVisibleStatus(order.status),
                    );
                    const isActive = index === activeIndex;

                    return (
                      <li
                        key={status.value}
                        data-status={status.value}
                        aria-current={isActive ? 'step' : undefined}
                        className={`order-status-step w-full whitespace-nowrap rounded-xl border px-4 py-2.5 text-center text-sm font-semibold sm:w-fit ${status.border}`}
                      >
                        {status.label}
                      </li>
                    );
                  })
                )}
              </ol>
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
                {order.order_items.map((item, index) => (
                  <li key={`${order.id}-${index}`} className="flex justify-between gap-4">
                    <span>{item.product_name}{item.flavor_name ? ` · ${item.flavor_name}` : ''} × {item.quantity}</span>
                    <span>{formatAmount(item.subtotal, order.currency_code)}</span>
                  </li>
                ))}
              </ul>
              {Number(order.coupon_discount) > 0 && (
                <p className="mt-3 text-right text-sm font-semibold text-purple-700">
                  Cupón {order.coupon_code}: -{formatAmount(order.coupon_discount, order.currency_code)}
                </p>
              )}
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="text-slate-700">
                    {formatAmount(
                      order.order_items.reduce((subtotal, item) => subtotal + Number(item.subtotal), 0),
                      order.currency_code,
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Envío</span>
                  <span className="text-slate-700">{formatAmount(order.shipping_fee, order.currency_code)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2">
                  <span className="font-semibold text-slate-700">Total</span>
                  <strong className="text-lg text-slate-900">{formatAmount(order.total, order.currency_code)}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
