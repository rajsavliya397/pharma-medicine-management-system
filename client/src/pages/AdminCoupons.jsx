import { useEffect, useState } from "react";
import { FiEdit2, FiPlus, FiTag, FiToggleLeft } from "react-icons/fi";

import api from "../services/api";
import { formatCurrency, formatDate } from "../utils/helpers";

const localDateTime = (date = new Date()) => {
  const value = new Date(date);
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset());
  return value.toISOString().slice(0, 16);
};

const emptyCoupon = () => ({
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "",
  maximumDiscountAmount: "",
  minimumOrderAmount: "0",
  startsAt: localDateTime(),
  endsAt: "",
  maxRedemptions: "",
  maxRedemptionsPerUser: "1",
  applicableCategories: [],
  applicableMedicines: [],
  isActive: true
});

const AdminCoupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [categories, setCategories] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [form, setForm] = useState(emptyCoupon());
  const [editingId, setEditingId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [couponResponse, categoryResponse, medicineResponse] = await Promise.all([
        api.get("/admin/coupons"),
        api.get("/admin/categories"),
        api.get("/medicines", { params: { limit: 100 } })
      ]);
      setCoupons(couponResponse.data.coupons);
      setCategories(categoryResponse.data.categories);
      setMedicines(medicineResponse.data.medicines);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load coupon settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openNewCoupon = () => {
    setEditingId("");
    setForm(emptyCoupon());
    setShowForm(true);
    setError("");
  };

  const editCoupon = (coupon) => {
    setEditingId(coupon._id);
    setForm({
      code: coupon.code,
      description: coupon.description || "",
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      maximumDiscountAmount: coupon.maximumDiscountAmount ?? "",
      minimumOrderAmount: String(coupon.minimumOrderAmount || 0),
      startsAt: localDateTime(coupon.startsAt),
      endsAt: coupon.endsAt ? localDateTime(coupon.endsAt) : "",
      maxRedemptions: coupon.maxRedemptions ?? "",
      maxRedemptionsPerUser: String(coupon.maxRedemptionsPerUser || 1),
      applicableCategories: coupon.applicableCategories.map((item) => item._id || item),
      applicableMedicines: coupon.applicableMedicines.map((item) => item._id || item),
      isActive: coupon.isActive
    });
    setShowForm(true);
    setError("");
  };

  const updateField = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));

  const updateSelection = (event, field) => {
    updateField(field, Array.from(event.target.selectedOptions, (option) => option.value));
  };

  const saveCoupon = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      ...form,
      code: form.code.trim().toUpperCase(),
      discountValue: Number(form.discountValue),
      maximumDiscountAmount: form.maximumDiscountAmount === "" ? null : Number(form.maximumDiscountAmount),
      minimumOrderAmount: Number(form.minimumOrderAmount),
      maxRedemptions: form.maxRedemptions === "" ? null : Number(form.maxRedemptions),
      maxRedemptionsPerUser: Number(form.maxRedemptionsPerUser),
      endsAt: form.endsAt || null
    };
    try {
      if (editingId) {
        await api.patch(`/admin/coupons/${editingId}`, payload);
      } else {
        await api.post("/admin/coupons", payload);
      }
      setShowForm(false);
      setNotice(editingId ? "Coupon updated." : "Coupon created.");
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save this coupon.");
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon) => {
    setError("");
    setNotice("");
    try {
      await api.patch(`/admin/coupons/${coupon._id}`, { isActive: !coupon.isActive });
      setNotice(coupon.isActive ? "Coupon deactivated." : "Coupon reactivated.");
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update coupon status.");
    }
  };

  const productLabel = (medicine) =>
    `${medicine.name}${medicine.batchNumber ? ` · ${medicine.batchNumber}` : ""}`;

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Coupons</h3>
          <p>Create promotions, set redemption limits, and target products or categories.</p>
        </div>
        <button className="btn btn-success" onClick={openNewCoupon}><FiPlus /> Create coupon</button>
      </div>
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && !showForm && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="content-card">
        {loading ? (
          <div className="text-center py-5" role="status">Loading coupons...</div>
        ) : (
          <div className="table-container">
            <table className="table table-hover align-middle">
              <thead>
                <tr><th>Code</th><th>Offer</th><th>Dates</th><th>Uses</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => (
                  <tr key={coupon._id}>
                    <td><strong><FiTag /> {coupon.code}</strong><small className="d-block text-muted">{coupon.description}</small></td>
                    <td>
                      {coupon.discountType === "percentage"
                        ? `${coupon.discountValue}%`
                        : formatCurrency(coupon.discountValue)}
                      {coupon.maximumDiscountAmount ? ` · up to ${formatCurrency(coupon.maximumDiscountAmount)}` : ""}
                      <small className="d-block text-muted">Min. {formatCurrency(coupon.minimumOrderAmount)}</small>
                    </td>
                    <td>{formatDate(coupon.startsAt)}<small className="d-block text-muted">{coupon.endsAt ? `Until ${formatDate(coupon.endsAt)}` : "No expiry"}</small></td>
                    <td>{coupon.redemptionCount}{coupon.maxRedemptions ? ` / ${coupon.maxRedemptions}` : " / unlimited"}</td>
                    <td><span className={`badge ${coupon.isActive ? "text-bg-success" : "text-bg-secondary"}`}>{coupon.isActive ? "Active" : "Inactive"}</span></td>
                    <td>
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => editCoupon(coupon)} aria-label={`Edit ${coupon.code}`}><FiEdit2 /></button>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => toggleCoupon(coupon)} aria-label={`${coupon.isActive ? "Deactivate" : "Reactivate"} ${coupon.code}`}><FiToggleLeft /></button>
                    </td>
                  </tr>
                ))}
                {coupons.length === 0 && <tr><td colSpan="6" className="text-center py-5">No coupons configured.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div className="modal-backdrop-custom">
          <section className="medicine-modal admin-commerce-modal" role="dialog" aria-modal="true" aria-labelledby="admin-coupon-title">
            <div className="d-flex justify-content-between mb-3">
              <h5 id="admin-coupon-title" className="fw-bold">{editingId ? "Edit coupon" : "Create coupon"}</h5>
              <button className="btn-close" aria-label="Close" onClick={() => setShowForm(false)} disabled={saving} />
            </div>
            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            <form onSubmit={saveCoupon}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Coupon code
                    <input className="form-control mt-1" value={form.code} onChange={(event) => updateField("code", event.target.value)} required maxLength={40} pattern="[A-Za-z0-9_-]+" />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Discount type
                    <select className="form-select mt-1" value={form.discountType} onChange={(event) => updateField("discountType", event.target.value)}>
                      <option value="percentage">Percentage</option>
                      <option value="fixed">Fixed amount</option>
                    </select>
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">{form.discountType === "percentage" ? "Discount percent" : "Discount amount (INR)"}
                    <input className="form-control mt-1" type="number" min="0.01" max={form.discountType === "percentage" ? 100 : undefined} step="0.01" value={form.discountValue} onChange={(event) => updateField("discountValue", event.target.value)} required />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Maximum discount (optional)
                    <input className="form-control mt-1" type="number" min="0" step="0.01" value={form.maximumDiscountAmount} onChange={(event) => updateField("maximumDiscountAmount", event.target.value)} />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Minimum order (INR)
                    <input className="form-control mt-1" type="number" min="0" step="0.01" value={form.minimumOrderAmount} onChange={(event) => updateField("minimumOrderAmount", event.target.value)} />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Per-customer use limit
                    <input className="form-control mt-1" type="number" min="1" step="1" value={form.maxRedemptionsPerUser} onChange={(event) => updateField("maxRedemptionsPerUser", event.target.value)} required />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Starts at
                    <input className="form-control mt-1" type="datetime-local" value={form.startsAt} onChange={(event) => updateField("startsAt", event.target.value)} required />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Ends at (optional)
                    <input className="form-control mt-1" type="datetime-local" value={form.endsAt} onChange={(event) => updateField("endsAt", event.target.value)} />
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Total redemption limit (optional)
                    <input className="form-control mt-1" type="number" min="1" step="1" value={form.maxRedemptions} onChange={(event) => updateField("maxRedemptions", event.target.value)} />
                  </label>
                </div>
                <div className="col-md-6 d-flex align-items-end pb-2">
                  <label className="form-check">
                    <input className="form-check-input" type="checkbox" checked={form.isActive} onChange={(event) => updateField("isActive", event.target.checked)} />
                    <span className="form-check-label">Active</span>
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Limit to categories (optional)
                    <select className="form-select mt-1" multiple size="5" value={form.applicableCategories} onChange={(event) => updateSelection(event, "applicableCategories")}>
                      {categories.filter((category) => category.isActive).map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
                    </select>
                  </label>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Limit to medicine batches (optional)
                    <select className="form-select mt-1" multiple size="5" value={form.applicableMedicines} onChange={(event) => updateSelection(event, "applicableMedicines")}>
                      {medicines.map((medicine) => <option key={medicine._id} value={medicine._id}>{productLabel(medicine)}</option>)}
                    </select>
                  </label>
                </div>
                <div className="col-12">
                  <label className="form-label">Description
                    <textarea className="form-control mt-1" rows="2" maxLength={500} value={form.description} onChange={(event) => updateField("description", event.target.value)} />
                  </label>
                </div>
              </div>
              <small className="text-muted d-block mt-2">Leave both scope lists empty to apply the coupon to all products.</small>
              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="btn btn-light" onClick={() => setShowForm(false)} disabled={saving}>Cancel</button>
                <button type="submit" className="btn btn-success" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Create coupon"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
};

export default AdminCoupons;
