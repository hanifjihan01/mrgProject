import React from "react";
import {render, screen, fireEvent, cleanup} from "@testing-library/react";
import App, {api} from "./App";
import Login from "./components/Login";

jest.mock("axios", () => ({create: () => ({
  get: jest.fn(), post: jest.fn(), getUri: ({url}) => url,
  interceptors: {response:{use:jest.fn(), eject:jest.fn()}}
})}));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {this.open = true;};
});
afterEach(() => {cleanup(); jest.clearAllMocks();});
test("Register flips back to login with the new email", async () => {
  render(<Login onLogin={jest.fn()} />);
  fireEvent.click(screen.getByRole("button",{name:"Register"}));
  fireEvent.change(screen.getByRole("combobox"),{target:{value:"finance"}});
  const form = screen.getByRole("button",{name:"Daftar"}).form;
  const account = {name:"Test User",email:"test@example.org",password:"contoh-123",role:"finance"};
  for (const key of Object.keys(account)) form.elements[key].value = account[key];
  form.elements.email.value = "Test@Example.ORG";
  fireEvent.submit(form);
  expect(screen.getByRole("alert").textContent).toMatch(/wajib diisi/);
  fireEvent.change(form.elements.confirm,{target:{value:"different"}});
  expect(screen.getByRole("alert").textContent).toMatch(/belum cocok/);
  form.elements.confirm.value = account.password;
  api.post.mockResolvedValueOnce({data:{email:account.email}});
  fireEvent.submit(form);
  expect(api.post).toHaveBeenCalledWith("/register",account,expect.anything());
  await screen.findByText(/berhasil dibuat/,{}, {timeout:3000});
  expect(screen.getByRole("button",{name:"Masuk"}).form.elements.email.value).toBe(account.email);
});
test("Login shows inline errors and clears them on correction", () => {
  render(<Login onLogin={jest.fn()} />);
  const form = screen.getByText("Masuk").form;
  expect(form.noValidate).toBe(true);
  fireEvent.submit(form);
  expect(document.activeElement).toBe(form.elements.email);
  fireEvent.change(form.elements.email,{target:{value:"invalid"}});
  expect(screen.getByText(/alamat email yang valid/)).toBeTruthy();
  fireEvent.change(form.elements.email,{target:{value:"test@example.org"}});
  expect(screen.getByRole("alert").textContent).toBe("Kata sandi wajib diisi.");
  fireEvent.change(form.elements.password,{target:{value:"secret"}});
  expect(screen.queryByRole("alert")).toBeNull();
  expect(api.post).not.toHaveBeenCalled();
});
test("Login blocks duplicate requests and unlocks after failure", async () => {
  let reject;
  api.post.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
  render(<Login onLogin={jest.fn()} />);
  const button = screen.getByText("Masuk");
  button.form.elements.email.value = "OfFiCeR11@GMAIL.COM";
  button.form.elements.password.value = "CaseSensitive";
  fireEvent.submit(button.form);
  expect(api.post).toHaveBeenCalledWith("/login", {email:"officer11@gmail.com", password:"CaseSensitive"},expect.anything());
  expect(screen.getByRole("status").textContent).toMatch(/Memeriksa akun/);
  expect(button.disabled).toBe(true);
  fireEvent.submit(button.form);
  expect(api.post).toHaveBeenCalledTimes(1);
  reject(new Error());
  await screen.findByRole("alert", {}, {timeout: 3000});
  expect(screen.queryByRole("status")).toBeNull();
  expect(button.disabled).toBe(false);
});
const row = {uuid:"abc",id:1,name:"Monitor",amount:4,user:{name:"Rina"},createdAt:"2026-01-01",status:"pending_manager"};
function open(role, rows) {
  api.get.mockResolvedValueOnce({data:{role,name:"Akun"}}).mockResolvedValueOnce({data:rows});
  render(<App/>);
}
test("A replaced login returns to the login card on focus", async () => {
  open("Officer",[row]);
  await screen.findByText("Monitor");
  const handleError = api.interceptors.response.use.mock.calls[0][1];
  const msg = "Akun Anda baru saja masuk di perangkat lain. Silakan masuk kembali.";
  api.get.mockImplementationOnce(() => handleError({response:{status:401,data:{code:"SESSION_REPLACED",msg}}}));
  fireEvent.focus(window);
  expect(await screen.findByText(msg)).toBeTruthy();
  expect(screen.queryByText("Monitor")).toBeNull();
  expect(screen.getByRole("button",{name:"Masuk"})).toBeTruthy();
});
test("Officer can open edit form and see rejection reason", async () => {
  open("Officer",[{...row,managerId:11,financeId:12,manager:{name:"Budi"},finance:{name:"Siti"}},
    {...row,uuid:"def",status:"rejected_manager",reason:"Anggaran habis"}]);
  api.get.mockResolvedValueOnce({data:[
    {id:11,name:"Budi",email:"budi@example.org",role:"manager"},
    {id:12,name:"Siti",email:"siti@example.org",role:"finance"}
  ]});
  fireEvent.click(await screen.findByText("Edit"));
  expect((await screen.findByLabelText("Manager")).value).toBe("11");
  expect(screen.getByLabelText("Finance").value).toBe("12");
  expect(screen.getByText("Finance · Siti")).toBeTruthy();
  expect(screen.getByText("Tidak diteruskan")).toBeTruthy();
  expect(screen.getByLabelText("Nama barang").value).toBe("Monitor");
  expect(screen.getByText("Anggaran habis")).toBeTruthy();
});
test("Officer can assign only Finance after a legacy approval", async () => {
  open("Officer",[{...row,status:"pending_finance",financeId:null}]);
  api.get.mockResolvedValueOnce({data:[{id:12,name:"Siti",email:"siti@example.org",role:"finance"}]});
  fireEvent.click(await screen.findByText("Pilih Finance"));
  expect((await screen.findByLabelText("Finance")).options.length).toBe(2);
  expect(screen.queryByLabelText("Manager")).toBeNull();
  expect(screen.queryByLabelText("Nama barang")).toBeNull();
});
test("Mobile Finance filter switches between pending and rejected requests", async () => {
  open("finance", [{...row,status:"pending_finance"}, {...row,uuid:"other",name:"Kabel",status:"rejected_finance"}]);
  await screen.findByText("Monitor");
  const filter = screen.getByLabelText("Filter status pengajuan");
  fireEvent.change(filter,{target:{value:"Ditolak"}});
  expect(screen.getByText("Kabel")).toBeTruthy();
  expect(screen.queryByText("Setujui")).toBeNull();
  fireEvent.change(filter,{target:{value:"Perlu diproses"}});
  expect(screen.getByText("Setujui")).toBeTruthy();
  expect(screen.getByText("Tolak")).toBeTruthy();
});
test("Manager history retains approvals after Finance rejection", async () => {
  open("manager",[{...row,managerAt:"2026-01-02",status:"rejected_finance"}]);
  fireEvent.click(await screen.findByText("Riwayat disetujui"));
  expect(await screen.findByText("Ditolak Finance")).toBeTruthy();
  expect(screen.queryByText("Setujui")).toBeNull();
});
test("Finance requires proof", async () => {
  open("finance",[{...row,status:"pending_finance"}]);
  fireEvent.click(await screen.findByText("Setujui"));

  fireEvent.click(screen.getByText("Setujui pembayaran"));
  expect(screen.getByRole("alert").textContent).toMatch(/Pilih bukti/);
  expect(api.post).not.toHaveBeenCalled();
  const input = screen.getByLabelText("Bukti transfer");
  fireEvent.change(input,{target:{files:[new File(["text"],"test.txt",{type:"text/plain"})]}});
  expect(await screen.findByText(/Gunakan file JPG/)).toBeTruthy();
  const pdf = new File(["%PDF-1.5 ..."], "transfer.pdf", {type:"application/pdf"});
  fireEvent.change(input,{target:{files:[pdf]}});
  expect(await screen.findByText("transfer.pdf")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Hapus file"));
  expect(screen.queryByText("transfer.pdf")).toBeNull();
  fireEvent.drop(screen.getByRole("button",{name:"Pilih bukti transfer"}), {
    dataTransfer:{files:[pdf],types:["Files"]}
  });
  expect(await screen.findByText("transfer.pdf")).toBeTruthy();
  api.post.mockResolvedValueOnce({});
  api.get.mockResolvedValueOnce({data:[]});
  fireEvent.click(screen.getByText("Setujui pembayaran"));
  expect(api.post).toHaveBeenCalledWith("/products/abc/approve",pdf,{headers:{"Content-Type":"application/pdf"}});
  await screen.findByText(/Belum ada pengajuan/);
});
