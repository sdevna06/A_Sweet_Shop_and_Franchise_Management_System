import { useMemo, useState } from "react";
import api, { errorText } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import { Async, Chips, DataTable, Modal, PageHeader, useToast } from "../../components/ui";
import SweetArt from "../../components/SweetArt";
import Icon from "../../components/Icon";

export default function Sweets() {
  const sweets = useFetch("/sweets");
  const cats = useFetch("/sweets/categories");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState(null);   // null | "new" | sweet

  const rows = useMemo(() => {
    const all = sweets.data || [];
    return cat === "all" ? all : all.filter((s) => String(s.category_id) === String(cat));
  }, [sweets.data, cat]);

  const columns = [
    { key: "sweet_id", label: "ID", type: "number" },
    { key: "sweet_name", label: "Sweet", render: (r) => <span className="with-art"><SweetArt category={r.category_name} id={r.sweet_id} size={40} /><b>{r.sweet_name}</b></span> },
    { key: "category_name", label: "Category" },
    { key: "price", label: "Price", type: "money" },
    { key: "description", label: "Description", sortable: false, render: (r) => <span className="clamp-1 muted">{r.description || "-"}</span> },
  ];

  const reloadAll = () => { sweets.reload(); cats.reload(); };

  return (
    <>
      <PageHeader
        title="Sweets"
        subtitle={sweets.data ? `${sweets.data.length} sweets across ${cats.data?.length ?? "-"} categories.` : "Everything on the menu."}
        actions={<button className="btn primary" onClick={() => setEditing("new")}><Icon name="plus" size={18} /> Add sweet</button>}
      />
      <Async loading={sweets.loading} error={sweets.error} onRetry={sweets.reload}>
        <DataTable
          columns={columns} rows={rows} rowKey="sweet_id" pageSize={10}
          searchPlaceholder="Search sweets" exportName="sweets"
          toolbar={cats.data && <Chips value={cat} onChange={setCat} options={[
            { value: "all", label: "All", count: sweets.data?.length },
            ...cats.data.map((c) => ({ value: c.category_id, label: c.category_name, count: c.sweet_count })),
          ]} />}
          rowActions={(r) => <button className="btn small ghost" onClick={() => setEditing(r)}><Icon name="edit" size={15} /> Edit</button>}
          onRowClick={setEditing}
        />
      </Async>
      {editing && (
        <SweetForm
          sweet={editing === "new" ? null : editing} categories={cats.data || []}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reloadAll(); }}
        />
      )}
    </>
  );
}

function SweetForm({ sweet, categories, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    sweet_name: sweet?.sweet_name || "", category_id: sweet?.category_id || "", price: sweet?.price ?? "", description: sweet?.description || "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e?.preventDefault();
    setError("");
    if (form.sweet_name.trim().length < 2) return setError("Give the sweet a name.");
    if (!form.category_id) return setError("Choose a category.");
    if (!(Number(form.price) > 0)) return setError("Enter a price greater than 0.");

    try {
      setBusy(true);
      const body = { ...form, price: Number(form.price), category_id: Number(form.category_id) };
      if (sweet) await api.put(`/sweets/${sweet.sweet_id}`, body);
      else await api.post("/sweets", body);
      toast.success(sweet ? `${form.sweet_name} updated.` : `${form.sweet_name} added to the menu. Send it to branches with a stock transfer.`);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={sweet ? `Edit ${sweet.sweet_name}` : "Add a sweet"} onClose={onClose}
      footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save} disabled={busy}>{sweet ? "Save changes" : "Add sweet"}</button></>}
    >
      <form onSubmit={save} noValidate>
        <label className="field">Name<input value={form.sweet_name} onChange={set("sweet_name")} placeholder="e.g. Kaju Katli" /></label>
        <div className="field-row">
          <label className="field">Category
            <select value={form.category_id} onChange={set("category_id")}>
              <option value="">Choose...</option>
              {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
            </select>
          </label>
          <label className="field">Price (₹)<input type="number" min="0" step="0.5" value={form.price} onChange={set("price")} /></label>
        </div>
        <label className="field">Description <span className="optional">optional</span>
          <textarea rows="2" value={form.description} onChange={set("description")} placeholder="What it is and how it is sold, e.g. (per piece)" />
        </label>
        {error && <div className="form-error" role="alert"><Icon name="alert" size={18} />{error}</div>}
        <button className="visually-hidden" type="submit" tabIndex={-1}>Save</button>
      </form>
    </Modal>
  );
}
