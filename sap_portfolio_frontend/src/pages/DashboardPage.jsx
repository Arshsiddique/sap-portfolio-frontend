// src/pages/DashboardPage.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import {
  createAlgo,
  deleteAlgo,
  addSymbol,
  listSymbols,
  deleteSymbol,
  updateSymbol,
  updateAlgo,
  listAlgos,
  submitPortfolio,
  getPortfolioHistory,
} from "../api";
import { register } from "../api";
import { useAuth } from "../context/AuthContext";

const SELECT_PLACEHOLDER = "Choose…";
const TRIGGER_OPTIONS = ["LTP_UPDATE", "REBALANCE"];

const safeNumber = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const validateRequired = (v) => String(v ?? "").trim().length > 0;

function validateRow(row) {
  const errors = {};
  if (!validateRequired(row.triggerType)) errors.triggerType = "Required";
  if (!validateRequired(row.marketProtection)) errors.marketProtection = "Required";
  return errors;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { loginUser } = useAuth();
  
  const [algos, setAlgos] = useState([]);
  const [selectedAlgo, setSelectedAlgo] = useState("");
  const [selectedAlgoTriggerType, setSelectedAlgoTriggerType] = useState("");
  const [algoSearch, setAlgoSearch] = useState("");
  const [algoOpen, setAlgoOpen] = useState(false);
  const [algoActiveIndex, setAlgoActiveIndex] = useState(-1);
  const algoPickerRef = useRef(null);

  // Table rows (loaded from backend when algo is selected)
  const [rows, setRows] = useState([]);
  const savedRowSnapshotRef = useRef(new Map()); // key: row id, value: comparable snapshot

  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [savingKey, setSavingKey] = useState(null); // row id while saving
  const [editErrors, setEditErrors] = useState({}); // { [rowId]: {field: msg} }
  const [portfolioHistory, setPortfolioHistory] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(5);

  const [showAlgoModal, setShowAlgoModal] = useState(false);
  const [newAlgoName, setNewAlgoName] = useState("");
  const [algoCreating, setAlgoCreating] = useState(false);
  const [triggerTypeOpen, setTriggerTypeOpen] = useState(false);
  const triggerTypePickerRef = useRef(null);
  const [updatingTriggerType, setUpdatingTriggerType] = useState(false);

  const [confirm, setConfirm] = useState(null); // { message, onConfirm }
  const [submitting, setSubmitting] = useState(false);
  const [weightFocused, setWeightFocused] = useState(false);
  const [saveMessageRowId, setSaveMessageRowId] = useState(null);
  const saveMsgTimerRef = useRef(null);

  // Register modal state
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerForm, setRegisterForm] = useState({ name: "", email: "", password: "" });
  const [registerErrors, setRegisterErrors] = useState({});
  const [registering, setRegistering] = useState(false);

  // focus refs: `${symbolName}-${field}`
  const fieldRefs = useRef({});

  useEffect(() => {
    loadAlgos();
  }, []);

  useEffect(() => {
    setAlgoSearch(selectedAlgo || "");
  }, [selectedAlgo]);

  useEffect(() => {
    const onDocMouseDown = (e) => {
      if (algoPickerRef.current && !algoPickerRef.current.contains(e.target)) {
        setAlgoOpen(false);
        setAlgoActiveIndex(-1);
        setAlgoSearch(selectedAlgo || "");
      }
      if (triggerTypePickerRef.current && !triggerTypePickerRef.current.contains(e.target)) {
        setTriggerTypeOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [selectedAlgo]);

  useEffect(() => {
    // Listen for register modal trigger from user dropdown
    const handleOpenRegisterModal = () => {
      setShowRegisterModal(true);
    };
    window.addEventListener("openRegisterModal", handleOpenRegisterModal);
    return () => window.removeEventListener("openRegisterModal", handleOpenRegisterModal);
  }, []);

  useEffect(() => {
    // Algo change => backend se load karke predefined list me merge
    if (selectedAlgo) {
      loadForAlgo(selectedAlgo);
      loadPortfolioHistory(selectedAlgo);
    } else {
      setRows([]);
      setEditErrors({});
      setSelectedAlgoTriggerType("");
    }
  }, [selectedAlgo]);

  const loadPortfolioHistory = async (algoid) => {
    setHistoryLoading(true);
    try {
      const res = await getPortfolioHistory(algoid);
      const items = Array.isArray(res)
        ? res
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.history)
        ? res.history
        : [];
      // sort desc by created_at
      const sorted = items.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setPortfolioHistory(sorted);
      setHistoryPage(1);
    } catch (e) {
      console.error("Failed to load portfolio history", e);
      setPortfolioHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadAlgos = async () => {
    try {
      const data = await listAlgos();
      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.algos)
        ? data.algos
        : Array.isArray(data?.data)
        ? data.data
        : [];
      setAlgos(items || []);
    } catch (e) {
      console.error(e);
      setAlgos([]);
    }
  };

  const filteredAlgoIds = useMemo(() => {
    const q = String(algoSearch || "").trim().toLowerCase();
    const ids = (algos || [])
      .map((a) => String(a?.algoid || "").trim())
      .filter(Boolean);
    if (!q) return ids;
    return ids.filter((id) => id.toLowerCase().includes(q));
  }, [algos, algoSearch]);

  const commitAlgoSelection = (algoid) => {
    setSelectedAlgo(algoid);
    setAlgoSearch(algoid);
    setAlgoOpen(false);
    setAlgoActiveIndex(-1);
    // Find and set the triggerType for this algo
    const algoData = algos.find(a => String(a?.algoid || "").trim() === algoid);
    const triggerType = algoData?.triggerType || algoData?.trigger_type || "";
    setSelectedAlgoTriggerType(triggerType);
    // setPendingTriggerType(triggerType);
  };

  const normalizeFromApi = (algoid, items) => {
    const arr = Array.isArray(items) ? items : [];
    return arr.map((s, idx) => {
      const symbolName =
        s?.symbolName ??
        s?.symbol_name ??
        s?.symbol ??
        s?.name ??
        s?.symbolCode ??
        s?.symbol_code ??
        "";

      const assetType = s?.assetType ?? s?.asset_type ?? "";
      const symbol = s?.symbol ?? s?.tradingsymbol ?? s?.tradingSymbol ?? s?.trading_symbol ?? "";
      const triggerType = validateRequired(s?.triggerType)
        ? s.triggerType
        : validateRequired(s?.trigger_type)
        ? s.trigger_type
        : "LTP_UPDATE";
      const marketProtection = validateRequired(s?.marketProtection)
        ? s.marketProtection
        : validateRequired(s?.market_protection)
        ? s.market_protection
        : "0.2";

      return {
        id: s?.id ?? s?.symbolId ?? s?.symbol_id ?? idx,
        algoid,
        symbolName: String(symbolName || "").trim(),
        symbol: symbol == null ? "" : String(symbol).trim(),
        assetType: String(assetType || "").trim(),
        triggerType,
        weight: s?.weight ?? "",
        marketProtection,
      };
    });
  };

  const loadForAlgo = async (algoid) => {
    setLoading(true);
    try {
      const data = await listSymbols(algoid);
      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.symbols)
        ? data.symbols
        : Array.isArray(data?.data)
        ? data.data
        : [];

      const normalized = normalizeFromApi(algoid, items);
      setRows(normalized);
      const nextMap = new Map();
      normalized.forEach((r) => {
        nextMap.set(r.id, {
          triggerType: String(r.triggerType || ""),
          assetType: String(r.assetType || ""),
          symbolName: String(r.symbolName || ""),
          symbol: String(r.symbol || ""),
          weight: safeNumber(r.weight),
          marketProtection: safeNumber(r.marketProtection),
        });
      });
      savedRowSnapshotRef.current = nextMap;
      setEditErrors({});
    } catch (e) {
      toast.error(e.message || "Failed to load symbols");
      setRows([]);
      savedRowSnapshotRef.current = new Map();
      setEditErrors({});
    } finally {
      setLoading(false);
    }
  };

  const setField = (rowId, field, value) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, [field]: value } : r
      )
    );
    setEditErrors((prev) => {
      const cur = prev[rowId];
      if (!cur) return prev;
      const nextRow = { ...cur, [field]: "" };
      const hasAny = Object.values(nextRow).some(Boolean);
      const next = { ...prev };
      if (hasAny) next[rowId] = nextRow;
      else delete next[rowId];
      return next;
    });
  };

  const focusFirstError = (rowId, errors) => {
    const order = ["triggerType", "weight", "marketProtection"];
    const key = order.find((k) => errors[k]);
    if (!key) return;
    const ref = fieldRefs.current[`${rowId}-${key}`];
    if (ref && typeof ref.focus === "function") ref.focus();
  };

  const saveRow = async (rowId) => {
    if (!selectedAlgo) {
      toast.error("Please select Algo ID first");
      return;
    }

    const row = rows.find((r) => r.id === rowId);
    if (!row) return;

    const comparable = {
      triggerType: String(row.triggerType || ""),
      assetType: String(row.assetType || ""),
      symbolName: String(row.symbolName || ""),
      symbol: String(row.symbol || ""),
      weight: safeNumber(row.weight),
      marketProtection: safeNumber(row.marketProtection),
    };
    const prevComparable = savedRowSnapshotRef.current.get(rowId);
    if (
      prevComparable &&
      JSON.stringify(prevComparable) === JSON.stringify(comparable)
    ) {
      return;
    }

    const errors = validateRow(row);
    if (Object.keys(errors).length) {
      setEditErrors((prev) => ({ ...prev, [rowId]: errors }));
      toast.error("Fix validation errors");
      focusFirstError(rowId, errors);
      return;
    }

    setSavingKey(rowId);
    try {
      const payload = {
        triggerType: row.triggerType,
        symbolName: row.symbolName,
        assetType: row.assetType,
        weight: safeNumber(row.weight),
        marketProtection: row.marketProtection,
        ...(row.symbol ? { symbol: row.symbol } : {}),
      };

      // If backend already has this symbol => update, else add
      if (row.id != null) {
        await updateSymbol(selectedAlgo, payload);
      } else {
        await addSymbol(selectedAlgo, payload);
      }
      // show inline save message over the row for at least 2s
      if (saveMsgTimerRef.current) {
        clearTimeout(saveMsgTimerRef.current);
        saveMsgTimerRef.current = null;
      }
      setSaveMessageRowId(rowId);
      saveMsgTimerRef.current = setTimeout(() => {
        setSaveMessageRowId(null);
        saveMsgTimerRef.current = null;
      }, 2000);

      savedRowSnapshotRef.current.set(rowId, comparable);
      // Reload to get ids / server truth
      await loadForAlgo(selectedAlgo);
    } catch (e) {
      toast.error(e.message || "Save failed");
    } finally {
      setSavingKey(null);
    }
  };

  useEffect(() => {
    return () => {
      if (saveMsgTimerRef.current) {
        clearTimeout(saveMsgTimerRef.current);
        saveMsgTimerRef.current = null;
      }
    };
  }, []);

  const handleBlurAutoSave = async (rowId) => {
    // blur pe auto save (as per requirement)
    await saveRow(rowId);
  };

  const totalWeight = useMemo(() => {
    return rows.reduce((sum, r) => sum + safeNumber(r.weight), 0);
  }, [rows]);
  const canSubmitPortfolio = useMemo(() => {
    if (!selectedAlgo) return false;
    return Math.abs(totalWeight - 100) < 0.001;
  }, [selectedAlgo, totalWeight]);

  const buildSubmitBody = () => {
    const triggerType = selectedAlgoTriggerType || "LTP_UPDATE";
    return {
      sapAlgoId: selectedAlgo,
      triggerType,
      symbols: rows
        .filter((r) => safeNumber(r.weight) > 0)
        .map((r) => ({
          symbolName: r.symbolName,
          assetType: r.assetType,
          weight: safeNumber(r.weight),
          marketProtection: safeNumber(r.marketProtection),
        })),
    };
  };

  const handleSubmit = async () => {
    if (!canSubmitPortfolio) return;
    setSubmitting(true);
    try {
      const res = await submitPortfolio(buildSubmitBody());
      toast.success(res?.message || "Submitted successfully", { duration: 4000 });
      console.log("Submit response:", res);
      // refresh history to show the newly created entry
      if (selectedAlgo) await loadPortfolioHistory(selectedAlgo);
    } catch (e) {
      toast.error(e.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAlgo = async () => {
    if (!newAlgoName.trim()) {
      toast.error("Enter Algo ID");
      return;
    }
    setAlgoCreating(true);
    try {
      const res = await createAlgo(newAlgoName.trim());
      toast.success(res?.message || "Algo created");
      setNewAlgoName("");
      await loadAlgos();
    } catch (e) {
      toast.error(e.message || "Create failed");
    } finally {
      setAlgoCreating(false);
    }
  };

  const handleDeleteAlgo = (algoid) => {
    setConfirm({
      message: `Delete Algo "${algoid}"?`,
      onConfirm: async () => {
        try {
          await deleteAlgo(algoid);
          toast.success("Algo deleted");
          if (selectedAlgo === algoid) setSelectedAlgo("");
          await loadAlgos();
        } catch (e) {
          toast.error(e.message || "Delete failed");
        } finally {
          setConfirm(null);
        }
      },
    });
  };

  const handleRegister = async () => {
    const errors = {};
    if (!registerForm.name.trim()) errors.name = "Name is required";
    if (!registerForm.email.trim()) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerForm.email))
      errors.email = "Invalid email";
    if (!registerForm.password) errors.password = "Password is required";
    else if (registerForm.password.length < 6)
      errors.password = "Password must be at least 6 characters";

    if (Object.keys(errors).length > 0) {
      setRegisterErrors(errors);
      return;
    }

    setRegistering(true);
    try {
      const response = await register(
        registerForm.name,
        registerForm.email,
        registerForm.password
      );
      // User registered successfully - just show success message
      // Do NOT login the new user - keep current user logged in
      toast.success(response.message || "User registered successfully! They can now login with their credentials.");
      setShowRegisterModal(false);
      setRegisterForm({ name: "", email: "", password: "" });
      setRegisterErrors({});
    } catch (err) {
      const message = err.message || "Registration failed";
      toast.error(message);
      setRegisterErrors({ general: message });
    } finally {
      setRegistering(false);
    }
  };

  const handleTriggerTypeChange = async (newTriggerType) => {
    if (!selectedAlgo || newTriggerType === selectedAlgoTriggerType) {
      setTriggerTypeOpen(false);
      return;
    }
    setUpdatingTriggerType(true);
    try {
      await updateAlgo(selectedAlgo, { triggerType: newTriggerType });
      setSelectedAlgoTriggerType(newTriggerType);
      toast.success("Trigger Type updated");
      await loadAlgos();
      setTriggerTypeOpen(false);
    } catch (e) {
      toast.error(e.message || "Update failed");
    } finally {
      setUpdatingTriggerType(false);
    }
  };

  const totalHistory = portfolioHistory.length;
  const totalHistoryPages = Math.max(1, Math.ceil(totalHistory / historyPageSize));
  const paginatedHistory = portfolioHistory.slice(
    (historyPage - 1) * historyPageSize,
    (historyPage - 1) * historyPageSize + historyPageSize
  );

  const goToPage = (p) => setHistoryPage(Math.max(1, Math.min(totalHistoryPages, p)));

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">
           Add <span>Symbol</span>
        </h2>
  
      </div>

      {/* Top controls */}
      <div className="card">
        <div style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "end", flex: 1 }}>
            <div style={{ minWidth: 260 }}>
              <label className="form-label">Algo ID *</label>
              <div ref={algoPickerRef} style={{ position: "relative" }}>
                <input
                  className="form-input"
                  value={algoSearch}
                  placeholder={SELECT_PLACEHOLDER}
                  onFocus={() => {
                    setAlgoOpen(true);
                    setAlgoActiveIndex(0);
                  }}
                  onClick={() => {
                    setAlgoOpen(true);
                    setAlgoActiveIndex(0);
                  }}
                  onChange={(e) => {
                    setAlgoSearch(e.target.value);
                    setAlgoOpen(true);
                    setAlgoActiveIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (!algoOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                      setAlgoOpen(true);
                      setAlgoActiveIndex(0);
                      return;
                    }
                    if (!algoOpen) return;

                    if (e.key === "Escape") {
                      e.preventDefault();
                      setAlgoOpen(false);
                      setAlgoActiveIndex(-1);
                      setAlgoSearch(selectedAlgo || "");
                      return;
                    }

                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setAlgoActiveIndex((i) =>
                        Math.min(i + 1, Math.max(filteredAlgoIds.length - 1, 0))
                      );
                      return;
                    }

                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setAlgoActiveIndex((i) => Math.max(i - 1, 0));
                      return;
                    }

                    if (e.key === "Enter") {
                      e.preventDefault();
                      const active = filteredAlgoIds[algoActiveIndex];
                      if (active) {
                        commitAlgoSelection(active);
                        return;
                      }
                      const exact = filteredAlgoIds.find(
                        (id) =>
                          id.toLowerCase() ===
                          String(algoSearch || "").trim().toLowerCase()
                      );
                      if (exact) commitAlgoSelection(exact);
                    }
                  }}
                />

                {algoOpen && (
                  <div
                    style={{
                      position: "absolute",
                      zIndex: 9999,
                      left: 0,
                      right: 0,
                      marginTop: 6,
                      background: "var(--card, #ffffff)",
                      border: "1px solid var(--border, #e5e7eb)",
                      borderRadius: 10,
                      boxShadow: "0 14px 40px rgba(0,0,0,0.12)",
                      maxHeight: 240,
                      overflowY: "auto",
                      padding: 4,
                      backdropFilter: "none",
                    }}
                  >
                    {filteredAlgoIds.length === 0 ? (
                      <div style={{ padding: "10px 12px", fontSize: 13, color: "var(--muted)", background: "transparent" }}>
                        No matches
                      </div>
                    ) : (
                      filteredAlgoIds.map((id, idx) => {
                        const active = idx === algoActiveIndex;
                        const selected = id === selectedAlgo;
                        const algoTrigger = algos.find(a => String(a?.algoid || "").trim() === id)?.triggerType || algos.find(a => String(a?.algoid || "").trim() === id)?.trigger_type || "";
                        return (
                          <div
                            key={id}
                            onMouseEnter={() => setAlgoActiveIndex(idx)}
                            onMouseDown={(ev) => {
                              // prevent input blur before selection
                              ev.preventDefault();
                              commitAlgoSelection(id);
                            }}
                            style={{
                              padding: "10px 12px",
                              fontSize: 13,
                              cursor: "pointer",
                              background: active ? "rgba(0,0,0,0.04)" : "transparent",
                              fontWeight: selected ? 700 : 500,
                              borderRadius: 6,
                              color: "var(--text, #111827)",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <span>{id}</span>
                            {algoTrigger && <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 8 }}>({algoTrigger})</span>}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {selectedAlgo && (
              <div style={{ minWidth: 200 }}>
                <label className="form-label">Trigger Type *</label>
                <div ref={triggerTypePickerRef} style={{ position: "relative" }}>
                  <input
                    className="form-input"
                    value={selectedAlgoTriggerType || ""}
                    placeholder="Select Trigger Type"
                    readOnly
                    onClick={() => setTriggerTypeOpen(true)}
                    style={{ cursor: "pointer" }}
                  />
                  {triggerTypeOpen && (
                    <div
                      style={{
                        position: "absolute",
                        zIndex: 9999,
                        left: 0,
                        right: 0,
                        marginTop: 6,
                        background: "var(--card, #ffffff)",
                        border: "1px solid var(--border, #e5e7eb)",
                        borderRadius: 10,
                        boxShadow: "0 14px 40px rgba(0,0,0,0.12)",
                        maxHeight: 240,
                        overflowY: "auto",
                        padding: 4,
                      }}
                    >
                      {TRIGGER_OPTIONS.map((option) => (
                        <div
                          key={option}
                          onClick={() => handleTriggerTypeChange(option)}
                          onMouseDown={(e) => e.preventDefault()}
                          style={{
                            padding: "10px 12px",
                            fontSize: 13,
                            cursor: "pointer",
                            background: option === selectedAlgoTriggerType ? "rgba(0,0,0,0.04)" : "transparent",
                            fontWeight: option === selectedAlgoTriggerType ? 700 : 500,
                            borderRadius: 6,
                            color: "var(--text, #111827)",
                          }}
                        >
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-outline" onClick={() => setShowAlgoModal(true)}>
              ➕ Add Algo ID
            </button>
            {/* <button className="btn btn-primary" onClick={() => setShowRegisterModal(true)}>
              ➕ Register User
            </button> */}
          </div>
        </div>
      </div>

      {/* Main table (only one list, no add concept) */}
      <div className="card">
        <p className="card-title">All Symbols</p>

        {!selectedAlgo ? (
          <div className="empty-state">Please select an Algo ID first.</div>
        ) : loading ? (
          <div className="empty-state">Loading…</div>
        ) : (
          <>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>SR NO</th>
                    <th>SYMBOL NAME</th>
                    <th>SYMBOL</th>
                    <th>ASSET TYPE</th>
                    <th>ALGO ID</th>
                    <th>WEIGHT</th>
                    <th>MARKET PROTECTION</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => {
                    const rowKey = r.id;
                    const errs = editErrors[rowKey] || {};
                    return (
                      <tr key={r.id ?? r.symbolName ?? idx}>
                        <td>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{r.symbolName}</td>
                        <td>{r.symbol || "—"}</td>
                        <td>{r.assetType}</td>

                        <td>
                          <input className="form-input" value={selectedAlgo} disabled />
                        </td>

                        <td>
                          <input
                            ref={(el) => (fieldRefs.current[`${rowKey}-weight`] = el)}
                            className="form-input"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={r.weight}
                            onChange={(e) => setField(rowKey, "weight", e.target.value)}
                            onFocus={() => setWeightFocused(true)}
                            onBlur={async () => {
                              await handleBlurAutoSave(rowKey);
                              setWeightFocused(false);
                            }}
                            placeholder="0-100"
                          />
                        </td>

                        <td>
                          <input
                            ref={(el) => (fieldRefs.current[`${rowKey}-marketProtection`] = el)}
                            className={`form-input ${errs.marketProtection ? "error" : ""}`}
                            value={r.marketProtection}
                            onChange={(e) => setField(rowKey, "marketProtection", e.target.value)}
                            onBlur={() => handleBlurAutoSave(rowKey)}
                            placeholder="e.g. 0.2"
                          />
                          {errs.marketProtection && (
                            <span className="field-error">{errs.marketProtection}</span>
                          )}
                        </td>

                        <td>
                          <span style={{ fontSize: 12, color: "var(--muted)" }}>—</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5} />
                    <td style={{ fontSize: 13, fontWeight: 600 }}>
                      Total: <strong>{totalWeight}</strong>/100
                    </td>
                    <td>

                        <div className="field-error" style={{ marginTop: 4, fontSize: 12 }}>
                         {totalWeight !== 100 && (
  totalWeight < 100
    ? `Portfolio allocation is ${totalWeight}%. Increase asset weights by ${100 - totalWeight}% to enable Submit.`
    : `Portfolio allocation is ${totalWeight}%. Decrease asset weights by ${totalWeight - 100}% to enable Submit.`
)}

                        </div>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <button
                        className={`btn btn-primary`}
                        disabled={!canSubmitPortfolio || submitting}
                        onClick={handleSubmit}
                        style={{
                          opacity: canSubmitPortfolio && !weightFocused ? 1 : 0.6,
                          cursor: canSubmitPortfolio && !weightFocused ? "pointer" : "not-allowed",
                          boxShadow: canSubmitPortfolio && !weightFocused ? "0 6px 18px rgba(0,0,0,0.12)" : "none",
                          transition: "box-shadow 120ms ease",
                        }}
                      >
                        {submitting ? "⏳ Submitting…" : "SUBMIT"}
                      </button>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Portfolio history */}
      <div className="card" style={{ marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 18 }}>🕘</span>
          <p className="card-title" style={{ margin: 0, textAlign: "center" }}>Portfolio History</p>
        </div>

        {!selectedAlgo ? (
          <div className="empty-state">Select an Algo ID to view history.</div>
        ) : historyLoading ? (
          <div className="empty-state">Loading history…</div>
        ) : totalHistory === 0 ? (
          <div className="empty-state">No history found for this Algo.</div>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div>
                <label style={{ fontSize: 13, color: "var(--muted)" }}>Show</label>{" "}
                <select
                  value={historyPageSize}
                  onChange={(e) => {
                    setHistoryPageSize(Number(e.target.value));
                    setHistoryPage(1);
                  }}
                  style={{ marginLeft: 8 }}
                >
                  {[5, 10, 20, 50].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>
                Page {historyPage} of {totalHistoryPages}
              </div>
            </div>

            <div className="table-wrapper">
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid var(--border)" }}>
                    <th style={{ padding: "10px", textAlign: "center", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Time</th>
                    <th style={{ padding: "10px", textAlign: "center", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Trigger Type</th>
                    <th style={{ padding: "10px", textAlign: "left", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Symbol Name</th>
                    <th style={{ padding: "10px", textAlign: "left", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Symbol</th>
                    <th style={{ padding: "10px", textAlign: "left", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Asset</th>
                    <th style={{ padding: "10px", textAlign: "right", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Weight</th>
                    <th style={{ padding: "10px", textAlign: "right", fontWeight: 700, fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>Market Protection</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedHistory.map((h) => {
                    const created = h.created_at ? new Date(h.created_at).toLocaleString() : "-";
                    let reqRaw = h.request_body ?? h.requestBody ?? h.request ?? "";

                    let reqJson = null;
                    try {
                      reqJson = typeof reqRaw === "string" ? JSON.parse(reqRaw) : reqRaw;
                    } catch (e) {
                      reqJson = null;
                    }

                    const symbols = Array.isArray(reqJson?.symbols) ? reqJson.symbols : [];
                    const triggerType = reqJson?.triggerType ?? reqJson?.trigger_type ?? "-";

                    if (symbols.length === 0) {
                      return (
                        <tr key={h.id} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "10px", whiteSpace: "nowrap", fontWeight: 600, textAlign: "center" }}>{created}</td>
                          <td style={{ padding: "10px", fontWeight: 600, textAlign: "center" }}>{triggerType}</td>
                          <td colSpan={5} style={{ padding: "10px", color: "var(--text-muted)", fontStyle: "italic" }}>
                            No symbols in request
                          </td>
                        </tr>
                      );
                    }

                    return symbols.map((s, i) => {
                      const symbolName = s.symbolName ?? s.symbol_name ?? s.name ?? "-";
                      const symbolTicker = s.symbol ?? s.tradingSymbol ?? s.tradingsymbol ?? symbolName;
                      const assetType = s.assetType ?? s.asset_type ?? "-";
                      const weight = s.weight ?? "-";
                      const marketProtection = s.marketProtection ?? s.market_protection ?? "-";

                      return (
                        <tr key={`${h.id}-${i}`} style={{ borderBottom: "1px solid var(--border)" }}>
                          {i === 0 ? (
                            <>
                              <td
                                rowSpan={symbols.length}
                                style={{
                                  padding: "10px",
                                  whiteSpace: "nowrap",
                                  fontWeight: 600,
                                  textAlign: "center",
                                  verticalAlign: "middle",
                                  borderRight: "1px solid var(--border)",
                                }}
                              >
                                {created}
                              </td>
                              <td
                                rowSpan={symbols.length}
                                style={{
                                  padding: "10px",
                                  fontWeight: 600,
                                  textAlign: "center",
                                  verticalAlign: "middle",
                                  borderRight: "1px solid var(--border)",
                                }}
                              >
                                {triggerType}
                              </td>
                            </>
                          ) : null}
                          <td style={{ padding: "10px" }}>{symbolName}</td>
                          <td style={{ padding: "10px" }}>{symbolTicker}</td>
                          <td style={{ padding: "10px" }}>{assetType}</td>
                          <td style={{ padding: "10px", textAlign: "right", fontWeight: 600 }}>{weight}</td>
                          <td style={{ padding: "10px", textAlign: "right", fontWeight: 600 }}>{marketProtection}</td>
                        </tr>
                      );
                    });
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
              <div>
                <button className="btn btn-outline" onClick={() => goToPage(historyPage - 1)} disabled={historyPage <= 1}>
                  Prev
                </button>
                <button
                  className="btn btn-outline"
                  onClick={() => goToPage(historyPage + 1)}
                  disabled={historyPage >= totalHistoryPages}
                  style={{ marginLeft: 8 }}
                >
                  Next
                </button>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {Array.from({ length: totalHistoryPages }).map((_, i) => {
                  const p = i + 1;
                  return (
                    <button
                      key={p}
                      className={`btn ${p === historyPage ? "btn-primary" : "btn-outline"}`}
                      onClick={() => goToPage(p)}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Algo modal */}
      {showAlgoModal && (
        <div className="modal-backdrop" onClick={() => setShowAlgoModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-title">➕ Add Algo ID</p>

            <div className="form-group">
              <label className="form-label">Algo ID name</label>
              <input
                className="form-input"
                value={newAlgoName}
                onChange={(e) => setNewAlgoName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreateAlgo()}
                placeholder="e.g. ABC123"
                autoFocus
              />
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-outline"
                onClick={() => {
                  setShowAlgoModal(false);
                  setNewAlgoName("");
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleCreateAlgo}
                disabled={algoCreating}
              >
                {algoCreating ? "Creating…" : "Create"}
              </button>
            </div>

            {algos.length > 0 && (
              <>
                <p className="card-title" style={{ marginTop: 16 }}>
                  Existing Algo IDs ({algos.length})
                </p>
                {algos.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 0",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <span style={{ fontSize: 13 }}>{a.algoid}</span>
                    <button className="btn btn-danger" onClick={() => handleDeleteAlgo(a.algoid)}>
                      🗑
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* Confirm modal */}
      {confirm && (
        <div className="modal-backdrop" onClick={() => setConfirm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-title">Confirm</p>
            <p style={{ fontSize: 14, marginBottom: 14 }}>{confirm.message}</p>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={confirm.onConfirm}>
                Yes, delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register modal */}
      {showRegisterModal && (
        <div className="modal-backdrop" onClick={() => setShowRegisterModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-title">➕ Register New User</p>

            {registerErrors.general && (
              <div style={{ background: "#ffebee", border: "1px solid #ffcdd2", color: "#d32f2f", borderRadius: 4, padding: "9px 12px", fontSize: 13, marginBottom: 14 }}>
                {registerErrors.general}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                className={`form-input ${registerErrors.name ? "error" : ""}`}
                value={registerForm.name}
                onChange={(e) => {
                  setRegisterForm((prev) => ({ ...prev, name: e.target.value }));
                  setRegisterErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="Enter full name"
                autoFocus
              />
              {registerErrors.name && (
                <span className="field-error">{registerErrors.name}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                className={`form-input ${registerErrors.email ? "error" : ""}`}
                type="email"
                value={registerForm.email}
                onChange={(e) => {
                  setRegisterForm((prev) => ({ ...prev, email: e.target.value }));
                  setRegisterErrors((prev) => ({ ...prev, email: "" }));
                }}
                placeholder="you@example.com"
              />
              {registerErrors.email && (
                <span className="field-error">{registerErrors.email}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <input
                className={`form-input ${registerErrors.password ? "error" : ""}`}
                type="password"
                value={registerForm.password}
                onChange={(e) => {
                  setRegisterForm((prev) => ({ ...prev, password: e.target.value }));
                  setRegisterErrors((prev) => ({ ...prev, password: "" }));
                }}
                placeholder="Minimum 6 characters"
                onKeyDown={(e) => e.key === "Enter" && handleRegister()}
              />
              {registerErrors.password && (
                <span className="field-error">{registerErrors.password}</span>
              )}
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-outline"
                onClick={() => {
                  setShowRegisterModal(false);
                  setRegisterForm({ name: "", email: "", password: "" });
                  setRegisterErrors({});
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleRegister}
                disabled={registering}
              >
                {registering ? "Registering…" : "Register"}
              </button>
            </div>
          </div>
        </div>
      )}



      {/* Global centered save message */}
      {saveMessageRowId && (
        <div
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              pointerEvents: "auto",
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: "#1f2937",
              color: "#fff",
              padding: "12px 18px",
              borderRadius: 10,
              boxShadow: "0 12px 40px rgba(0,0,0,0.4)",
              fontWeight: 700,
            }}
          >
            <span style={{ fontSize: 18 }}>✅</span>
            <span>Changes Saved. Click SUBMIT to proceed.</span>
          </div>
        </div>
      )}
    </div>
  );
}