# MySale Shop

Frontend inicial para la tienda MySale Shop, basado en React, Vite, React Router y Tailwind CSS.

## Ejecutar localmente

```powershell
cd frontend
npm install
npm run dev
```

Vite mostrará la URL local de desarrollo (por defecto, `http://localhost:5173/`).

## Estructura

La aplicación se encuentra en `frontend/`. Las vistas están organizadas por área en `src/views/` y los componentes compartidos, contexto del carrito, rutas y servicios están separados en sus carpetas correspondientes.

## Estado actual

El catálogo, registro e inicio de sesión ya usan Supabase. El inventario permite crear, editar y activar/desactivar productos, así como definir los MayCoins requeridos para canjear cada producto; el checkout valida y guarda pedidos; clientes consultan su historial y administración gestiona los estados. La fecha preferida de entrega es opcional. El dashboard muestra métricas reales de pedidos, inventario, usuarios y ventas estimadas; la gestión de usuarios consulta perfiles reales con paginación. Solo Dev puede bloquear/desbloquear o eliminar cuentas de cliente/admin mediante una Edge Function protegida; las cuentas Dev y la propia cuenta no se pueden modificar. El dashboard y herramientas admin/dev siguen protegidos por roles verificados también en servidor. Admin y Dev pueden enviar avisos generales o mensajes privados; opcionalmente pueden adjuntar MayCoins, que los destinatarios reciben al reclamarlos. El sistema de recompensas admite misiones diarias, libres y por monto o cantidad de compra, con reclamos procesados de forma transaccional. Los usuarios consultan los mensajes en una bandeja flotante y pueden ver cuáles no han leído, sin función de respuesta. La configuración de tienda gestiona el nombre, la imagen de recompensas (que también se usa como logotipo de la barra), el banner horizontal y los fondos de tarjetas, navegación y botones, sin modificar menús desplegables. Inicio usa fondo negro con partículas espaciales verdes animadas. Google AdSense Auto ads carga con el ID de editor verificado en el HTML y decide automáticamente los espacios publicitarios. En Inicio y Catálogo la tipografía azul se muestra verde fluorescente y la verde naranja fluorescente; la administración y desarrollo conservan su paleta. La consola de desarrollador muestra diagnósticos de conexión/RLS y accesos a las herramientas. La seguridad de datos se aplica con RLS y funciones transaccionales; los controles de rol de la interfaz complementan, pero no sustituyen, la autorización de servidor.

La interfaz usa la paleta MySale: verde `#39E639`, azul cielo `#CFE6FF`, lavanda `#D3C6F6`, rosa `#F7A6E6` y lila `#E7C8FF`, apoyados por azul `#3B8DFF`, turquesa `#3FD2D9`, índigo suave `#B5B8E8`, y fondos `#E8F5FF` y `#F7FAFF`.

Consulta `avance_proyecto_mysale.txt` para el resumen de los avances realizados.

## Esquema de Supabase

Las migraciones crean el esquema base, configuran RLS y habilitan el checkout. El público solo puede leer productos/categorías activos y la configuración pública; las cuentas solo pueden leer sus propios datos. Los cambios de catálogo/configuración y la administración de pedidos requieren un perfil `admin` o `developer`.

El registro solicita nombre, teléfono y correo; el checkout toma automáticamente nombre y teléfono del perfil y pide fecha preferida, hora preferida de entrega, zona aledaña, medio de pago y cupón opcional. En vez de solicitar la dirección, indica al cliente que envíe su ubicación por WhatsApp cuando realice el pago. Los productos pueden incluir varios sabores en una sola ficha, con stock e imagen opcional independientes por sabor y precio/descuento común; al elegir el sabor, la imagen del producto se actualiza. Admin y Dev pueden pausar o reanudar la recepción de pedidos; cuando está pausada, la interfaz lo informa y el servidor rechaza pedidos nuevos. El dashboard Admin incluye un calendario mensual con pedidos agrupados por fecha y hora de entrega. El costo de envío configurado se suma si el cliente indica que vive en zona aledaña; de lo contrario, el envío es gratis. Los productos pueden tener un descuento porcentual configurado en Inventario y aparecen en la pasarela de ofertas de Inicio. Solo developer puede eliminar productos; los pedidos anteriores conservan la información histórica del producto. Los cupones porcentuales se crean manualmente desde Admin o Dev y pueden tener vencimiento y límite opcional de usos; el servidor aplica el límite de forma transaccional y muestra los usos realizados. Solo developer puede eliminarlos; los pedidos anteriores conservan los datos del cupón aplicado. Si elige efectivo, el cliente puede indicar si requiere cambio. La sección **Mi cuenta** permite corregir sus datos. El RPC `create_order`, disponible únicamente para usuarios autenticados, valida el perfil y datos de entrega, vuelve a consultar y bloquear productos y sabores, verifica stock/precio, calcula descuentos y envío en el servidor y registra el pedido en una transacción. También guarda fecha y hora preferidas, medio de pago y preferencia de cambio para efectivo; el pago no se procesa en línea. Usa un identificador idempotente por usuario para que reintentos no dupliquen pedidos. No se aceptan precios ni envío proporcionados por el navegador. Después de guardar el pedido, se muestra una confirmación en la tienda y WhatsApp se abre solo al pulsar el enlace, en otra pestaña para mantener la página abierta.

Administración cambia el estado mediante `set_order_status`; no puede editar pedidos directamente. Cancelar un pedido antes de que entre en tránsito restaura el stock; los pedidos en tránsito o completados no se pueden cancelar y los cancelados no se pueden reabrir.

La hora preferida, zona de entrega, cupón aplicado y medio de pago aparecen en el historial del cliente y en la administración de pedidos, además de incluirse en el mensaje de WhatsApp.

El envío inicial es `5.00` y se puede ajustar en **Dev → Configuración de tienda** junto con la moneda y el número de WhatsApp. El checkout requiere un número de WhatsApp configurado. Confirma moneda y costo de envío antes de procesar pedidos reales.

El catálogo muestra el modelo 3D configurado para el sabor seleccionado en las tarjetas y en la ficha del producto; si no hay modelo, usa la imagen del sabor o del producto. En Inventario, los campos de imagen aceptan URLs `.glb`/`.gltf` y las guardan como modelo 3D del sabor; el modelo a nivel de producto sirve como predeterminado para sabores sin uno propio. Los modelos 3D se cargan exclusivamente desde Supabase y se alojan en el bucket público exclusivo `product-models`. La migración `20261128150000_product_flavor_3d_models.sql` mueve las URLs GLB/GLTF existentes de sabores al nuevo campo y limpia las URLs de modelo de las imágenes; `20261128170500_product_model_storage_bucket.sql` configura el bucket público con límite de 50 MiB y tipos MIME GLB/GLTF.

La CLI de Supabase está incluida como dependencia de desarrollo del frontend. Las migraciones del directorio `supabase/migrations` están aplicadas en el proyecto enlazado. Para aplicar cambios futuros desde la raíz:

```powershell
npm --prefix frontend exec -- supabase login
npm --prefix frontend exec -- supabase link --project-ref hyfucataajcqzdxoiusy
npm --prefix frontend exec -- supabase db push
```

El último comando aplica las migraciones pendientes al proyecto enlazado. Para ejecutar Supabase localmente en vez de usar un proyecto alojado, también se requiere Docker Desktop.

Los registros nuevos reciben el rol `customer`. El rol `developer` incluye los permisos administrativos y acceso a las herramientas técnicas; `admin` no concede acceso a las rutas de desarrollador. La cuenta principal ya tiene el rol `developer`. Para promover cuentas adicionales, verifica primero al usuario en Supabase Auth y ejecuta en SQL Editor, con el UUID confirmado:

```sql
update public.profiles
set role = 'developer'
where id = '<uuid-confirmado>';
```

Para configurar el frontend, copia `frontend/.env.example` a `frontend/.env.local` y añade la URL y la clave pública del proyecto. `.env.local` está ignorado por Git; nunca pongas una clave `service_role` o secret en variables `VITE_*`.
