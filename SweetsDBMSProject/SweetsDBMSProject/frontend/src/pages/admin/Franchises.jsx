import { useState } from "react";
import { useFetch } from "../../lib/hooks";
import { money, num } from "../../lib/format";
import { Async, Chips, DataTable, ErrorState, Modal, PageHeader, Skeleton, Badge } from "../../components/ui";
import SweetArt from "../../components/SweetArt";
import Icon from "../../components/Icon";

export default function Franchises() {
  const { data, loading, error, reload } = useFetch("/franchises");
  const [open, setOpen] = useState(null);

  const columns = [
    { key: "franchise_name", label: "Franchise", render: (r) => <b>{r.franchise_name}</b> },
    { key: "city", label: "City" },
    { key: "address", label: "Address" },
    { key: "phone", label: "Phone" },
    { key: "sweets_in_stock", label: "Sweets in stock", type: "number" },
    { key: "total_sales", label: "Sales", type: "money" },
  ];

  return (
    <>
      <PageHeader title="Franchises" subtitle="Branch details and what is on each shelf right now." />
      <Async loading={loading} error={error} onRetry={reload}>
        <DataTable
          columns={columns} rows={data || []} rowKey="franchise_id" searchPlaceholder="Search franchises" exportName="franchises"
          onRowClick={setOpen}
          rowActions={(r) => <button className="btn small" onClick={() => setOpen(r)}><Icon name="box" size={15} /> View inventory</button>}
        />
      </Async>
      {open && <InventoryModal franchise={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function InventoryModal({ franchise, onClose }) {
  const { data, loading, error, reload } = useFetch(`/franchises/${franchise.franchise_id}/inventory`);
  const [filter, setFilter] = useState("all");

  const rows = (data || []).filter((r) =>
    filter === "all" ? true : filter === "out" ? r.quantity_available === 0 : r.quantity_available > 0 && r.quantity_available <= 20);
  const out = (data || []).filter((r) => r.quantity_available === 0).length;
  const low = (data || []).filter((r) => r.quantity_available > 0 && r.quantity_available <= 20).length;
  const units = (data || []).reduce((s, r) => s + r.quantity_available, 0);
  const value = (data || []).reduce((s, r) => s + r.quantity_available * r.price, 0);

  const columns = [
    { key: "sweet_name", label: "Sweet", render: (r) => <span className="with-art"><SweetArt category={r.category_name} id={r.sweet_id} size={30} /><b>{r.sweet_name}</b></span> },
    { key: "category_name", label: "Category" },
    { key: "price", label: "Price", type: "money" },
    {
      key: "quantity_available", label: "In stock", type: "number",
      render: (r) => r.quantity_available === 0 ? <Badge tone="bad">Sold out</Badge> : r.quantity_available <= 20 ? <Badge tone="warn">{r.quantity_available} left</Badge> : num(r.quantity_available),
      sortValue: (r) => r.quantity_available,
    },
  ];

  return (
    <Modal title={`${franchise.franchise_name}, ${franchise.city}`} onClose={onClose} size="lg">
      {loading && <Skeleton lines={8} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          <p className="muted">{num(units)} units on the shelves, worth {money(value)} at menu prices.</p>
          <DataTable
            columns={columns} rows={rows} rowKey="sweet_id" pageSize={8} searchPlaceholder="Search this branch's sweets"
            exportName={`inventory-${franchise.city.toLowerCase()}`}
            toolbar={<Chips value={filter} onChange={setFilter} options={[
              { value: "all", label: "All", count: data.length }, { value: "low", label: "Running low", count: low }, { value: "out", label: "Sold out", count: out },
            ]} />}
          />
        </>
      )}
    </Modal>
  );
}
