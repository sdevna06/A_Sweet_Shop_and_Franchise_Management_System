import { useMemo, useState } from "react";
import { useFetch } from "../../lib/hooks";
import { num } from "../../lib/format";
import { Async, Badge, Chips, DataTable, PageHeader } from "../../components/ui";
import { RestockModal } from "./Dashboard";
import Icon from "../../components/Icon";

export default function Ingredients() {
  const { data, loading, error, reload } = useFetch("/ingredients/inventory");
  const [filter, setFilter] = useState("all");
  const [restock, setRestock] = useState(null);

  const rows = useMemo(() => {
    const all = data || [];
    return filter === "low" ? all.filter((r) => r.is_low) : all;
  }, [data, filter]);
  const lowCount = (data || []).filter((r) => r.is_low).length;

  const columns = [
    { key: "ingredient_name", label: "Ingredient", render: (r) => <b>{r.ingredient_name}</b> },
    {
      key: "level", label: "Stock level", sortValue: (r) => r.quantity_available / (r.minimum_stock || 1),
      render: (r) => {
        const ratio = r.quantity_available / (r.minimum_stock || 1);
        return (
          <div className="meter" title={`${Math.round(ratio * 100)}% of the minimum`}>
            <div className={"meter-fill " + (ratio <= 1 ? "bad" : ratio <= 1.5 ? "warn" : "ok")} style={{ width: `${Math.min(ratio / 3, 1) * 100}%` }} />
            <i style={{ left: "33.3%" }} />
          </div>
        );
      },
    },
    { key: "quantity_available", label: "Available", type: "number", render: (r) => `${num(r.quantity_available)} ${r.unit}` },
    { key: "minimum_stock", label: "Minimum", type: "number", render: (r) => `${num(r.minimum_stock)} ${r.unit}` },
    { key: "last_updated", label: "Last updated", type: "datetime" },
    { key: "is_low", label: "Status", sortValue: (r) => (r.is_low ? 0 : 1), render: (r) => <Badge tone={r.is_low ? "bad" : "good"}>{r.is_low ? "Low" : "OK"}</Badge> },
  ];

  return (
    <>
      <PageHeader title="Ingredients" subtitle="Factory stock. The bar shows how far each ingredient is above its minimum; the tick marks the minimum." />
      <Async loading={loading} error={error} onRetry={reload}>
        <DataTable
          columns={columns} rows={rows} rowKey="ingredient_id" pageSize={15}
          searchPlaceholder="Search ingredients" exportName="ingredients"
          initialSort={{ key: "level", dir: "asc" }}
          toolbar={<Chips value={filter} onChange={setFilter} options={[{ value: "all", label: "All", count: data?.length }, { value: "low", label: "Low stock", count: lowCount }]} />}
          rowActions={(r) => <button className="btn small" onClick={() => setRestock(r)}><Icon name="plus" size={15} /> Restock</button>}
          rowClass={(r) => (r.is_low ? "row-alert" : "")}
        />
      </Async>
      {restock && <RestockModal item={restock} onClose={() => setRestock(null)} onDone={() => { setRestock(null); reload(); }} />}
    </>
  );
}
