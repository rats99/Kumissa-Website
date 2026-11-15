import { OrderList } from "@/components/order-list";
import { requireUser } from "@/lib/auth";
import { getOrdersForUser } from "@/lib/orders";

export default async function OrdersPage() {
  const user = await requireUser("/account/orders");
  const orders = await getOrdersForUser(user.id);
  return (
    <section aria-labelledby="orders-title">
      <h2 id="orders-title" className="mb-5 font-display text-3xl">
        Orders
      </h2>
      <OrderList orders={orders} />
    </section>
  );
}
