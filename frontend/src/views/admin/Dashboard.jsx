import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import OrderAcceptanceControl from '../../components/OrderAcceptanceControl';
import { getAdminDashboardMetrics } from '../../services/dashboard';
import { getOrdersWithDeliveryDate } from '../../services/orders';

const formatNumber = (value) => new Intl.NumberFormat('es-MX').format(value);
const statusLabels = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  preparing: 'Preparando',
  ready: 'Listo',
  in_transit: 'En tránsito',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

export default function Dashboard() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deliveryOrders, setDeliveryOrders] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState('');

  useEffect(() => {
    let active = true;

    getAdminDashboardMetrics()
      .then((result) => {
        if (active) setMetrics(result);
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

  useEffect(() => {
    let active = true;

    getOrdersWithDeliveryDate()
      .then((result) => {
        if (active) {
          setDeliveryOrders(result);
          setCalendarError('');
        }
      })
      .catch((loadError) => {
        if (active) setCalendarError(loadError.message);
      })
      .finally(() => {
        if (active) setCalendarLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const cards = metrics
    ? [
        {
          label: 'Pedidos de hoy',
          value: formatNumber(metrics.ordersToday),
          tone: 'bg-emerald-100 text-emerald-700',
        },
        {
          label: 'Productos con stock bajo',
          value: formatNumber(metrics.lowStockProducts),
          tone: 'bg-amber-100 text-amber-700',
        },
        {
          label: 'Usuarios registrados',
          value: formatNumber(metrics.users),
          tone: 'bg-cyan-500 text-slate-900',
        },
        {
          label: 'Ventas estimadas de hoy',
          value: new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: metrics.currencyCode,
          }).format(metrics.salesToday),
          tone: 'bg-violet-100 text-violet-700',
        },
      ]
    : [];

  return (
    <div className="mx-auto flex max-w-7xl flex-col px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="admin-dashboard-title text-4xl font-black text-white">Dashboard</h1>
      <OrderAcceptanceControl />
      {loading && <p className="mt-8 text-slate-600">Cargando métricas...</p>}
      {error && (
        <p role="alert" className="mt-8 rounded-xl bg-red-50 p-4 text-red-700">
          No se pudieron cargar las métricas del dashboard: {error}
        </p>
      )}
      {metrics && (
        <>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {cards.map((item) => (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${item.tone}`}>{item.label}</div>
                <p className="mt-4 text-3xl font-black text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <section className="mt-2 rounded-3xl border border-slate-700 bg-slate-900 p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">Pedidos y fechas de entrega</h2>
          </div>
        </div>

        {calendarError && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            No se pudieron cargar los pedidos: {calendarError}
          </p>
        )}

        <div className="mt-5 max-h-[28rem] overflow-y-auto">
          {calendarLoading && <p className="text-sm text-slate-300">Cargando pedidos...</p>}
          {!calendarLoading && !calendarError && deliveryOrders.length === 0 && (
            <p className="text-sm text-slate-300">Sin pedidos</p>
          )}
          {!calendarLoading && deliveryOrders.length > 0 && (
            <ul className="space-y-2">
              {deliveryOrders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-800 p-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{order.delivery_name}</p>
                    <p className="mt-1 text-sm text-white">
                      {new Intl.DateTimeFormat('es-MX', { dateStyle: 'full' }).format(new Date(`${order.delivery_date}T12:00:00`))}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="font-bold text-emerald-300">
                      {order.delivery_time ? String(order.delivery_time).slice(0, 5) : 'Hora no especificada'}
                    </span>
                    <span className="rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold text-white">
                      {statusLabels[order.status] ?? order.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-2">
        <h2 className="text-2xl font-bold text-white">Administración de la tienda</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              to: '/admin/inventory',
              title: 'Inventario',
              action: 'Administrar inventario',
            },
            {
              to: '/admin/bundles',
              title: 'Paquetes',
              action: 'Administrar paquetes',
            },
            {
              to: '/admin/orders',
              title: 'Pedidos',
              action: 'Ver pedidos',
            },
            {
              to: '/admin/users',
              title: 'Usuarios',
              action: 'Ver usuarios',
            },
            {
              to: '/admin/rewards',
              title: 'Misiones de recompensas',
              action: 'Administrar recompensas',
            },
            {
              to: '/admin/coupons',
              title: 'Cupones',
              action: 'Administrar cupones',
            },
            {
              to: '/admin/messages',
              title: 'Mensajes',
              action: 'Administrar mensajes',
            },
          ].map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
            >
              <h3 className="text-xl font-bold text-slate-900">{section.title}</h3>
              <span className="mt-3 inline-flex text-sm font-semibold text-emerald-700 group-hover:text-emerald-800">
                {section.action} <span aria-hidden="true" className="ml-2">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
