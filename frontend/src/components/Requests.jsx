import Brand from "./Brand";
import React, {useState, useEffect, useRef} from "react";
import {api} from "../App";
import {FiRefreshCw, FiPlus, FiLogOut, FiDownload, FiX, FiCheck} from "react-icons/fi";
import TransferProof from "./TransferProof";

const labels = {
  pending_manager: "Menunggu Manager", pending_finance: "Menunggu Finance",
  approved: "Transfer selesai", rejected_manager: "Ditolak Manager", rejected_finance: "Ditolak Finance"
};
const date = value => new Date(value).toLocaleString("id-ID", {dateStyle:"medium", timeStyle:"short"});
const actions = {assign:"Pilih Finance", create:"Ajukan", edit:"Simpan", delete:"Hapus", approve:"Setujui", reject:"Tolak"};

function Timeline({row}) {
  const stopped = row.status === "rejected_manager";
  return <details className="timeline">
    <summary>Riwayat pengajuan</summary>
    <ol>
      <li className="done">Diajukan oleh {row.user?.name}<small>{date(row.createdAt)}</small></li>
      {["manager","finance"].map(role => {
        const at = row[role + "At"];
        const rejected = row.status === "rejected_" + role;
        const skipped = stopped && role === "finance";
        const person = row[role]?.name || (at ? "Nama tidak tercatat" : "Belum ditunjuk");
        const event = skipped ? "Tidak diteruskan" : rejected ? "Ditolak" : at ? "Disetujui" :
          row.status === "pending_" + role ? "Menunggu keputusan" : "Belum diproses";
        return <li key={role} className={rejected ? "declined" : at ? "done" : ""}>
          {role === "manager" ? "Manager" : "Finance"} · {person}
          <small>{event}{at && " · " + date(at)}</small>
        </li>;
      })}
    </ol>
  </details>;
}

function ActionForm({action, row, finance, close, saved}) {
  const dialog = useRef(null);
  const transfer = finance && action === "approve";
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const assign = action === "assign";
  const editing = assign || action === "create" || action === "edit";
  const [people, setPeople] = useState(null);
  useEffect(() => {
    if (!editing) return;
    api.get("/products/approvers").then(({data}) => {
      if (!Array.isArray(data)) throw new Error();
      setPeople(data);
    }).catch(() => setError("Daftar penerima gagal dimuat. Tutup lalu buka kembali formulir."));
  }, [editing]);
  useEffect(() => { dialog.current.showModal(); }, []);
  async function submit(e) {
    e.preventDefault();
    if (transfer && !file) {
      setError("Pilih bukti transfer terlebih dahulu.");
      return;
    }
    setError("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const path = "/products/" + row.uuid;
    try {
      if (editing) {
        const values = {name: form.get("name")?.trim(), amount: Number(form.get("amount")),
          managerId:Number(form.get("managerId")), financeId:Number(form.get("financeId"))};
        if (assign) await api.patch(path, {financeId: values.financeId});
        else if (action === "create") await api.post("/products", values);
        else await api.patch(path, values);
      } else if (action === "delete") await api.delete(path);
      else if (action === "reject") await api.post(path + "/reject", {reason: form.get("reason")});
      else if (finance) {
        await api.post(path + "/approve", file, {headers: {"Content-Type":file.type}});
      } else await api.post(path + "/approve", {});
      saved();
    } catch (err) {
      setError(err.response?.data.msg || err.message);
      setBusy(false);
    }
  }
  return <dialog className={transfer ? "transfer" : ""} ref={dialog} onCancel={e => busy ? e.preventDefault() : close()} aria-labelledby="action">
    <form onSubmit={submit}>
      {transfer ? <>
        <div className="transfer-title">
          <h2 id="action">Konfirmasi pembayaran</h2>
          <button type="button" aria-label="Tutup" disabled={busy} onClick={close}><FiX/></button>
        </div>
        <div className="transfer-item">
          <div><strong>{row.name}</strong><small>Pengajuan #{row.id} · {row.user?.name}</small></div>
          <b>{row.amount} unit</b>
        </div>
        <TransferProof file={file} error={error} busy={busy}
          onChange={(next, message = "") => {setFile(next); setError(message);}}/>
      </> : <>
      <h2 id="action">{assign ? "Pilih Finance" : editing ? (row.uuid ? "Edit pengajuan" : "Pengajuan baru") : actions[action] + " pengajuan?"}</h2>
      {editing ? <>
        {assign ? <p>#{row.id} · {row.name} × {row.amount}</p> : <>
        <label>Nama barang<input className="input" name="name" defaultValue={row.name} required minLength="3" maxLength="100" /></label>
        <label>Jumlah barang<input className="input" type="number" name="amount" min="1" max="2147483647" required defaultValue={row.amount || 1} /></label></>}
        {!people && !error && <p role="status">Memuat penerima…</p>}
        {people && (assign ? ["Finance"] : ["Manager","Finance"]).map(title => {
          const role = title.toLowerCase();
          const options = people.filter(p => p.role === role);
          return <label key={role}>{title}
            <select className="input recipient" name={role+"Id"} required defaultValue={row[role+"Id"] || ""}>
              <option value="">{options.length ? "Pilih " + title : "Belum ada akun " + title}</option>
              {options.map(p => <option key={p.id} value={p.id}>{p.name} · {p.email}</option>)}
            </select>
          </label>;
        })}
      </> : <p>#{row.id} · {row.name} × {row.amount} · {row.user?.name}</p>}
      {action === "reject" && <label>Alasan penolakan<textarea className="textarea" required name="reason" maxLength="1000" /></label>}
      {action === "approve" && <p>{row.finance ? "Pengajuan akan diteruskan ke " + row.finance.name + " (Finance)." : "Officer perlu memilih Finance setelah persetujuan."}</p>}
      {error && <p role="alert" className="notice">{error}</p>}
      </>}
      <div className="controls">
        <button type="button" className="button" disabled={busy} onClick={close}>Batal</button>
        <button className={"button " + (["reject","delete"].includes(action) ? "is-danger" : "primary")} disabled={busy || (editing && !people)}>
          {transfer ? (busy ? "Mengunggah…" : <><FiCheck/> Setujui pembayaran</>) : actions[action]}
        </button>
      </div>
    </form>
  </dialog>;
}

export default function Requests({user, onLogout}) {
  const officer = user.role === "Officer";
  const manager = user.role === "manager";
  const finance = user.role === "finance";
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState(officer ? "Semua" : "Perlu diproses");
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    setError("");
    try {
      const {data} = await api.get("/products");
      if (!Array.isArray(data) || data.some(r => !r.status)) throw new Error("Mulai ulang backend untuk memuat fitur persetujuan.");
      setRows(data);
    } catch (e) { setError(e.response?.data.msg || e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  const pending = r => r.status === (finance ? "pending_finance" : "pending_manager");
  const groups = officer ? {
    Semua: rows, Menunggu: rows.filter(r => r.status.startsWith("pending")),
    Selesai: rows.filter(r => r.status === "approved")
  } : {
    "Perlu diproses": rows.filter(pending),
    "Riwayat disetujui": rows.filter(r => manager ? r.managerAt && r.status !== "rejected_manager" : r.status === "approved"),
    Semua: rows
  };
  groups.Ditolak = rows.filter(r => r.status.startsWith("rejected") && (!manager || r.status === "rejected_manager"));
  function button(action, row = {}) {
    return <button className={"button " + (["create","approve"].includes(action) ? "primary" : ["delete","reject"].includes(action) ? "negative" : "")}
      onClick={() => setModal({action, row})}>{action === "create" ? <><FiPlus/> Pengajuan baru</> : action === "edit" ? "Edit" : actions[action]}</button>;
  }
  return <>
    <header><div className="frame bar">
      <Brand />
      <span className="account">{user.name} · <b>{user.role}</b></span>
      <button className="button" onClick={async () => {
        try { await api.delete("/logout"); onLogout(); } catch { setError("Gagal keluar. Coba lagi."); }
      }}><FiLogOut/> Keluar</button>
    </div></header>
    <main className="frame">
      <div className="bar headingRow">
        <div><h1>{officer ? "Pengajuan saya" : manager ? "Persetujuan pembelian" : "Pembayaran barang"}</h1>
          <p>{officer ? "Pengajuan dapat diubah sebelum keputusan Manager." : manager ? "Setujui untuk meneruskan pengajuan ke Finance." : "Unggah bukti transfer saat menyetujui pembayaran."}</p>
        </div>
        {officer && button("create")}
      </div>
      <section className="sheet requests">
        <div className="bar filters">
          <select className="mobile-filter" aria-label="Filter status pengajuan" value={tab} onChange={e => setTab(e.target.value)}>
            {Object.entries(groups).map(([name, items]) => <option key={name} value={name}>{name} ({items.length})</option>)}
          </select>
          {Object.entries(groups).map(([name, items]) => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name} <small>{items.length}</small></button>)}
          <button aria-label="Muat ulang" title="Muat ulang" disabled={loading} onClick={load}><FiRefreshCw/></button>
        </div>
        {error && <p role="alert" className="notice">{error}</p>}
        {loading ? <p className="empty">Memuat…</p> : !groups[tab].length ? <p className="empty">Belum ada pengajuan di daftar ini.</p> :
        <div className="table-container"><table className="table is-fullwidth">
          <thead><tr><th>Barang</th><th>Jumlah</th><th>Pemohon</th><th>Status & riwayat</th><th>Tindakan</th></tr></thead>
          <tbody>{groups[tab].map(r => <tr key={r.uuid}>
            <td><strong>{r.name}</strong><small>#{r.id} · {date(r.createdAt)}</small></td>
            <td className="quantity">{r.amount}</td><td className="applicant">{r.user?.name}</td>
            <td><span className={"status " + r.status}>{labels[r.status]}</span>
              {r.status === "pending_manager" && <small>{r.manager?.name || "Belum ditunjuk"}</small>}
              {r.status === "pending_finance" && <small>{r.finance?.name || "Belum ditunjuk"}</small>}
              {r.reason && <p className="reason">{r.reason}</p>}
              <Timeline row={r}/>
            </td>
            <td>{officer && r.status === "pending_finance" && r.financeId === null ? button("assign", r) : pending(r) ? <div className="controls">{button(officer ? "edit" : "approve", r)}{button(officer ? "delete" : "reject", r)}</div> :
              r.proofType ? <a className="button" href={api.getUri({url:"/products/" + r.uuid + "/proof"})}><FiDownload/> Bukti transfer</a> : <span className="no-action">—</span>}</td>
          </tr>)}</tbody>
        </table></div>}
      </section>
    </main>
    {modal && <ActionForm {...modal} finance={finance} close={() => setModal(null)} saved={() => {
      if (modal.action === "create") setTab("Semua");
      setModal(null); load();
    }}/>}
  </>;
}
