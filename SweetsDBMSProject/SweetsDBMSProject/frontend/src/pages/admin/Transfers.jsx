import { useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import { num } from "../../lib/format";
import { Async, Chips, ConfirmModal, DataTable, ErrorState, Modal, PageHeader, Skeleton, StatusBadge, useToast } from "../../components/ui";
import Icon from "../../components/Icon";

const NEXT = { Pending: "In Transit", "In Transit": "Delivered" };

export default function Transfers() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch("/transfers");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);
  const [advance, setAdvance] = useState(null);

  const all = data || [];
  const rows = filter === "all" ? all : all.filter((t) => t.status === filter);
  const count = (s) => all.filter((t) => t.status === s).length;

  const confirmAdvance = async () => {
    const t = advance;
    try {
      await api.put(`/transfers/${t.transfer_id}/status`, { status: NEXT[t.status] });
      toast.success(NEXT[t.status] === "Delivered"
        ? `Transfer #${t.transfer_id} delivered. ${t.franchise_name} now has the extra stock.`
        : `Transfer #${t.transfer_id} is now ${NEXT[t.status]}.`);
      setAdvance(null);
      reload();
    } catch (e) {
      toast.error(errorText(e));
      setAdvance(null);
    }
  };

  const columns = [
    { key: "transfer_id", label: "Transfer", type: "number", render: (r) => `#${r.transfer_id}` },
    { key: "franchise_name", label: "Franchise", render: (r) => <><b>{r.franchise_name}</b><span className="sub">{r.city}</span></> },
    { key: "transfer_date", label: "Date", type: "datetime" },
    { key: "item_count", label: "Sweets", type: "number" },
    { key: "total_units", label: "Units", type: "number" },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <>
      <PageHeader title="Stock transfers" subtitle="Finished sweets sent from the kitchen to franchises. Marking a transfer delivered adds its sweets to that branch's shelves." />
      <Async loading={loading} error={error} onRetry={reload}>
        <DataTable
          columns={columns} rows={rows} rowKey="transfer_id" pageSize={12}
          searchPlaceholder="Search transfers" exportName="stock-transfers"
          initialSort={{ key: "transfer_date", dir: "desc" }}
          toolbar={<Chips value={filter} onChange={setFilter} options={[
            { value: "all", label: "All", count: all.length },
            { value: "Pending", label: "Pending", count: count("Pending") },
            { value: "In Transit", label: "In transit", count: count("In Transit") },
            { value: "Delivered", label: "Delivered", count: count("Delivered") },
          ]} />}
          onRowClick={setOpen}
          rowActions={(r) => (
            <>
              <button className="btn small ghost" onClick={() => setOpen(r)}><Icon name="eye" size={15} /> Items</button>
              {NEXT[r.status] && (
                <button className="btn small" onClick={() => setAdvance(r)}>
                  {r.status === "Pending" ? "Mark in transit" : "Mark delivered"}
                </button>
              )}
            </>
          )}
        />
      </Async>

      {open && <ItemsModal transfer={open} onClose={() => setOpen(null)} />}
      {advance && (
        <ConfirmModal
          title={advance.status === "Pending" ? "Send this transfer?" : "Confirm delivery?"}
          message={advance.status === "Pending"
            ? `Transfer #${advance.transfer_id} to ${advance.franchise_name} will be marked as in transit.`
            : `${num(advance.total_units)} units will be added to ${advance.franchise_name}'s shelf stock. This cannot be undone.`}
          confirmText={advance.status === "Pending" ? "Mark in transit" : "Mark delivered"}
          onConfirm={confirmAdvance} onClose={() => setAdvance(null)}
        />
      )}
    </>
  );
}

function ItemsModal({ transfer, onClose }) {
  const { data, loading, error, reload } = useFetch(`/transfers/${transfer.transfer_id}/items`);
  return (
    <Modal title={`Transfer #${transfer.transfer_id} to ${transfer.franchise_name}`} onClose={onClose}>
      {loading && <Skeleton lines={5} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <table className="mini-table">
          <thead><tr><th>Sweet</th><th className="right">Quantity</th></tr></thead>
          <tbody>{data.map((i) => <tr key={i.transfer_item_id}><td>{i.sweet_name}</td><td className="right num">{num(i.quantity)}</td></tr>)}</tbody>
        </table>
      )}
    </Modal>
  );
}
