import type { ReactNode } from "react";
import type { OrderStatus } from "@/db/schema";
import { cx } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/orders";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl font-light tracking-tight">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[0.9375rem] text-stone">{description}</p>}
      </div>
      {action}
    </header>
  );
}

const STATUS_TONE: Record<OrderStatus, string> = {
  pending_payment: "bg-sand text-stone",
  paid: "bg-clay-100 text-clay-700",
  processing: "bg-indigo-50 text-indigo-800",
  shipped: "bg-indigo-100 text-indigo-900",
  delivered: "bg-indigo-800 text-paper",
  cancelled: "bg-sand text-stone line-through",
  refunded: "bg-sand text-stone",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cx("eyebrow inline-block whitespace-nowrap px-2 py-1", STATUS_TONE[status])}>{STATUS_LABELS[status]}</span>;
}

export function StockBadge({ stock }: { stock: number }) {
  return (
    <span className={cx("eyebrow inline-block whitespace-nowrap px-2 py-1", stock <= 0 ? "bg-indigo-900 text-paper" : stock <= 3 ? "bg-clay-100 text-clay-700" : "bg-sand text-ink")}>
      {stock <= 0 ? "Sold out" : stock <= 3 ? "Low stock" : "In stock"}
    </span>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto border border-line bg-bone/40">
      <table className="w-full min-w-[40rem] text-left text-[0.9375rem]">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} scope="col" className="eyebrow whitespace-nowrap px-4 py-3 font-medium text-stone">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-10 text-center text-stone">Nothing to show.</p>}
    </div>
  );
}

export function Tabs({ tabs, current, base }: { tabs: { key: string; label: string; count?: number }[]; current: string; base: string }) {
  return (
    <nav className="no-scrollbar mb-5 flex gap-6 overflow-x-auto border-b border-line" aria-label="Filter">
      {tabs.map((tab) => (
        <a
          key={tab.key}
          href={tab.key ? `${base}?filter=${tab.key}` : base}
          aria-current={tab.key === current ? "page" : undefined}
          className={cx("eyebrow -mb-px whitespace-nowrap border-b py-3", tab.key === current ? "border-ink text-ink" : "border-transparent text-stone hover:text-ink")}
        >
          {tab.label}
          {tab.count != null && <span className="ml-1.5 text-clay-700">{tab.count}</span>}
        </a>
      ))}
    </nav>
  );
}
