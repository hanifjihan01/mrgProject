import React, {useEffect, useState} from "react";
import {useDropzone} from "react-dropzone";
import {FiUploadCloud, FiFileText, FiTrash2, FiCheckCircle, FiAlertCircle} from "react-icons/fi";

const formats = {"image/jpeg":[], "image/png":[], "application/pdf":[]};
const messages = {
  "file-too-large": "Ukuran file melebihi 5 MB. Pilih file yang lebih kecil.",
  "file-too-small": "File kosong. Pilih file lain.",
  "too-many-files": "Pilih satu bukti transfer saja.",
  "file-invalid-type": "Gunakan file JPG, PNG, atau PDF."
};

export default function TransferProof({file, onChange, busy, error}) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file?.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const {getRootProps, getInputProps, isDragActive, open} = useDropzone({
    accept: formats, multiple: false, minSize: 1, maxSize: 5242880, disabled: busy,
    onDrop(files, rejected) {
      if (rejected.length) {
        const code = rejected.length + files.length > 1 ? "too-many-files" : rejected[0].errors[0].code;
        onChange(null, messages[code] || "File tidak dapat dibaca.");
      } else if (files.length) onChange(files[0]);
    }
  });
  return <section className="proof">
    <h3>Bukti transfer <span aria-hidden="true">*</span></h3>
    <div {...getRootProps({className: "proof-drop" + (isDragActive ? " dragging" : "") + (error ? " invalid" : ""),
      role: "button", "aria-label":"Pilih bukti transfer", hidden: !!file})}>
      <input {...getInputProps({"aria-label":"Bukti transfer", "aria-required":true})}/>
      <span className="proof-icon"><FiUploadCloud/></span>
      <strong>{isDragActive ? "Lepaskan file di sini" : <>Seret file ke sini atau <u>pilih file</u></>}</strong>
      <span>JPG, PNG, atau PDF · Maksimal 5 MB</span>
    </div>
    {file && <div className="proof-selected">
      <a href={preview && file.type !== "application/pdf" ? preview : undefined} target="_blank" rel="noreferrer">
        {file.type === "application/pdf" ? <FiFileText/> : <img src={preview || undefined} alt="Pratinjau bukti transfer"/>}
      </a>
      <div aria-live="polite"><strong title={file.name}>{file.name}</strong>
        <small><FiCheckCircle/> {Math.ceil(file.size/1024).toLocaleString("id-ID")} KB · Siap diunggah</small>
      </div>
      <button type="button" disabled={busy} onClick={open}>Ganti</button>
      <button type="button" disabled={busy} aria-label="Hapus file" onClick={() => onChange(null)}><FiTrash2/></button>
    </div>}
    {error && <p role="alert"><FiAlertCircle/>{error}</p>}
  </section>;
}
