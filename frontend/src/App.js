import React, { useEffect, useState } from "react";
import axios from "axios";
import Login from "./components/Login";
import Requests from "./components/Requests";
import "./approval.css";

export const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || (process.env.NODE_ENV === "development" ? "http://localhost:5000" : ""),
  withCredentials: true
});

export default function App() {
  const [user, setUser] = useState();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const id = api.interceptors.response.use(r => r, e => {
      if (e.response?.status === 401) {
        if (e.response.data?.code) setNotice(e.response.data.msg);
        setUser(null);
      }
      return Promise.reject(e);
    });
    api.get("/me").then(r => setUser(r.data)).catch(e => {
      if (e.response?.status !== 401) setError("Backend tidak dapat dihubungi. Periksa koneksi lalu muat ulang.");
    });
    return () => api.interceptors.response.eject(id);
  }, []);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    let checking = false;
    async function check() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const {data} = await api.get("/me", {signal:controller.signal, timeout:5000});
        if (data.uuid !== user.uuid) setUser(data);
      } catch {
        // The interceptor handles 401. Transient connectivity errors can retry.
      } finally {
        checking = false;
      }
    }
    const timer = setInterval(check, 5000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [user]);
  useEffect(() => {
    if (user !== undefined) window.history.replaceState(null, "", user ? "/" + user.role.toLowerCase() : "/");
  }, [user]);
  if (user === undefined) return <main className="section">{error || "Memuat akun…"}</main>;
  if (!user) return <Login notice={notice} onLogin={data => {setNotice(""); setUser(data);}} />;
  return <Requests key={user.uuid} user={user} onLogout={() => setUser(null)} />;
}
