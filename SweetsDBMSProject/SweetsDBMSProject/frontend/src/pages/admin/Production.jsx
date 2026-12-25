import { useState } from "react";
import { useFetch } from "../../lib/hooks";
import { num } from "../../lib/format";
import { Async, DataTable, Modal, PageHeader, Skeleton, ErrorState } from "../../components/ui";
import SweetArt from "../../components/SweetArt";
import Icon from "../../components/Icon";

export default function Production() {
  const { data, loading, error, reload } = useFetch("/production");
  const [open, setOpen] = useState(null);

  const columns = [
    { key: "production_id", label: "Batch", type: "number", render: (r) => `#${r.production_id}` },
    {
      key: "sweet_name", label: "Sweet",
      render: (r) => <span className="with-art"><SweetArt category={r.category_name} id={r.production_id} size={34} /><b>{r.sweet_name}</b></span>,
    },
    { key: "category_name", label: "Category" },
    { key: "quantity_produced", label: "Quantity made", type: "number" },
    { key: "production_date", label: "Date", type: "date" },
  ];

  return (
    <>
      <PageHeader title="Production" subtitle="Batches made in the central kitchen. Open a batch to see the ingredients it used." />
      <Async loading={loading} error={error} onRetry={reload}>
        <DataTable
          columns={columns} rows={data || []} rowKey="production_id" pageSize={12}
          searchPlaceholder="Search batches" exportName="production"
          initialSort={{ key: "production_date", dir: "desc" }}
          onRowClick={setOpen}
          rowActions={(r) => <button className="btn small ghost" onClick={() => setOpen(r)}><Icon name="eye" size={15} /> Ingredients</button>}
        />
      </Async>
      {open && <BatchModal batch={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function BatchModal({ batch, onClose }) {
  const { data, loading, error, reload } = useFetch(`/production/${batch.production_id}/ingredients`);
  return (
    <Modal title={`Batch #${batch.production_id}: ${batch.sweet_name}`} onClose={onClose}>
      <p className="muted">{num(batch.quantity_produced)} pieces made.</p>
      {loading && <Skeleton lines={5} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <table className="mini-table">
          <thead><tr><th>Ingredient</th><th className="right">Used</th></tr></thead>
          <tbody>
            {data.map((i) => (
              <tr key={i.ingredient_name}><td>{i.ingredient_name}</td><td className="right num">{num(i.quantity_used)} {i.unit}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}
