import Brand from "./Brand";
import React, {useState, useRef} from "react";
import {FiUserPlus, FiArrowLeft} from "react-icons/fi";
import {api} from "../App";

function validate(form) {
  const fields = form.elements;
  const errors = {};
  const name = fields.namedItem("name");
  if (name && name.value.trim().length < 3) errors.name = "Nama lengkap minimal 3 karakter.";
  if (!fields.email.value.trim()) errors.email = "Email wajib diisi.";
  else if (fields.email.validity.typeMismatch) errors.email = "Masukkan alamat email yang valid.";
  if (fields.code && !fields.code.value.trim()) errors.code = "Kode undangan wajib diisi.";
  if (!fields.password.value) errors.password = "Kata sandi wajib diisi.";
  else if (fields.confirm && fields.password.value.length < 8) errors.password = "Kata sandi minimal 8 karakter.";
  if (fields.confirm && (!fields.confirm.value || fields.confirm.value !== fields.password.value)) {
    errors.confirm = fields.confirm.value ? "Konfirmasi kata sandi belum cocok." : "Konfirmasi kata sandi wajib diisi.";
  }
  return errors;
}

function Field({label, error, ...props}) {
  const id = "error-" + props.name;
  return <>
    <label>{label}<input className="input" required {...props}
      aria-invalid={!!error} aria-describedby={error ? id : undefined} /></label>
    {error && <p id={id} role="alert" className="field-error">{error}</p>}
  </>;
}

export default function Login({onLogin, notice}) {
  const [errors, setErrors] = useState({});
  const [register, setRegister] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [role, setRole] = useState("Officer");
  const [invite, setInvite] = useState(false);
  const login = useRef(null);

  function flip(next) {
    setErrors({});
    setRegister(next);
    setError("");
    setSuccess(false);
    setShow(false);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    values.email = values.email.trim().toLowerCase();
    setError("");
    setSuccess(false);
    const invalid = validate(form);
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      form.elements.namedItem(first).focus();
      return;
    }
    delete values.confirm;
    setBusy(true);
    const minimumLoading = new Promise(resolve => setTimeout(resolve, 1500));
    try {
      const {data} = await api.post(register ? "/register" : "/login", values, {timeout: 15000});
      await minimumLoading;
      if (!register) return onLogin(data);
      form.reset();
      setRole("Officer");
      setInvite(false);
      login.current.elements.email.value = data.email;
      login.current.elements.password.value = "";
      flip(false);
      setSuccess(true);
    } catch (err) {
      await minimumLoading;
      if (register && err.response?.status === 403) setInvite(true);
      setError(err.response?.data.msg || "Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="entry">
    <span className="login-robot" aria-hidden="true" />
    <div className={"auth-card" + (register ? " flipped" : "")}>
      {[false, true].map(signup => {
        const active = signup === register;
        const messages = active ? errors : {};
        return <form key={String(signup)} ref={signup ? null : login} className={"sheet " + (signup ? "signup" : "signin")}
          aria-hidden={!active} noValidate onSubmit={submit} onChange={e => {
            if (Object.keys(errors).length) setErrors(validate(e.currentTarget));
            if (e.target.name) setError("");
          }}>
          {active && busy && <div className="login-progress" role="status">
            <span aria-hidden="true" />{signup ? "Membuat akun…" : "Memeriksa akun…"}
          </div>}
          <fieldset disabled={!active || busy} aria-busy={active && busy}>
            <div className="auth-top">
              <Brand />
              <button className="button switch-auth" type="button" onClick={() => flip(!signup)}>
                {signup ? <><FiArrowLeft/> Kembali</> : <><FiUserPlus/> Register</>}
              </button>
            </div>
            <h1>{signup ? "Buat akun" : "Pengajuan pembelian"}</h1>
            {!signup && notice && !success && <p className="notice" role="alert">{notice}</p>}
            {!signup && (success ? <p role="status" className="auth-success">Akun berhasil dibuat. Silakan masuk.</p> : <p>Masuk dengan akun kerja Anda.</p>)}
            {signup && <Field label="Nama lengkap" error={messages.name} name="name" autoComplete="name" minLength={3} maxLength={100} />}
            <Field label="Email" error={messages.email} type="email" name="email" autoComplete="username"
              autoCapitalize="none" spellCheck={false}
              onBlur={e => { e.target.value = e.target.value.trim().toLowerCase(); }} />
            {signup && <>
              <label>Peran<select className="input" name="role" value={role} onChange={e => {setRole(e.target.value); setError("");}}>
                <option value="Officer">Officer</option>
                <option value="manager">Manager</option>
                <option value="finance">Finance</option>
              </select></label>
              {role !== "Officer" && invite && <Field label="Kode undangan" error={messages.code} type="password" name="code" autoComplete="off" />}
            </>}
            <Field label="Kata sandi" error={messages.password} name="password" type={active && show ? "text" : "password"}
              placeholder={signup ? "Minimal 8 karakter" : ""} minLength={signup ? 8 : undefined}
              maxLength={signup ? 128 : undefined} autoComplete={signup ? "new-password" : "current-password"} />
            {signup && <Field label="Konfirmasi kata sandi" error={messages.confirm} type={active && show ? "text" : "password"} name="confirm" autoComplete="new-password" />}
            <label><input type="checkbox" checked={active && show} onChange={e => setShow(e.target.checked)} /> Tampilkan kata sandi</label>
            {active && error && <p className="notice" role="alert">{error}</p>}
            <button className="button primary is-fullwidth" disabled={!active || busy}>{signup ? "Daftar" : "Masuk"}</button>
          </fieldset>
        </form>;
      })}
    </div>
    <span className="login-robot robot-right" aria-hidden="true" />
  </main>;
}
