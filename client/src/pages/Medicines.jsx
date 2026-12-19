import { useEffect, useState } from "react";

import api from "../services/api";

import {
  formatCurrency,
  formatDate,
  getStockStatus,
  getExpiryStatus
} from "../utils/helpers";

const emptyForm = {
  name: "",
  genericName: "",
  category: "",
  description: "",
  manufacturer: "",
  imageUrl: "",
  imageUrls: "",
  batchNumber: "",
  purchasePrice: "",
  sellingPrice: "",
  quantity: "",
  minimumStock: 10,
  expiryDate: "",
  supplier: "",
  location: "",
  prescriptionRequired: false
};

const Medicines = () => {
  const [medicines, setMedicines] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const loadMedicines = async () => {
    try {
      setLoading(true);

      const response = await api.get("/medicines", {
        params: {
          search,
          limit: 100
        }
      });

      setMedicines(response.data.medicines);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load medicines"
      );
    } finally {
      setLoading(false);
    }
  };

  const loadSuppliers = async () => {
    try {
      const response = await api.get("/suppliers");
      setSuppliers(response.data.suppliers);
    } catch (error) {
      console.error("Supplier loading failed", error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await api.get("/admin/categories");
      setCategories(response.data.categories);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not load medicine categories."
      );
    }
  };

  useEffect(() => {
    loadMedicines();
  }, [search]);

  useEffect(() => {
    loadSuppliers();
  }, []);

  useEffect(() => {
    loadCategories();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
  };

  const openEditForm = (medicine) => {
    setEditingId(medicine._id);

    setForm({
      ...emptyForm,
      ...medicine,
      supplier: medicine.supplier?._id || "",
      category: medicine.categoryRef?.name || medicine.category || "",
      description: medicine.description || "",
      imageUrls: (medicine.images || []).map((image) => image.url).join("\n"),
      expiryDate: medicine.expiryDate?.slice(0, 10),
      purchasePrice: medicine.purchasePrice,
      sellingPrice: medicine.sellingPrice,
      quantity: medicine.quantity
    });

    setShowForm(true);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const payload = {
        ...form,
        imageUrls: undefined,
        categoryRef: categories.find(
          (category) => category.isActive && category.name === form.category
        )?._id,
        images: form.imageUrls
          .split(/\r?\n/)
          .map((url) => url.trim())
          .filter(Boolean)
          .map((url, index) => ({
            url,
            alt: form.name.trim(),
            sortOrder: index
          })),
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        quantity: Number(form.quantity),
        minimumStock: Number(form.minimumStock),
        supplier: form.supplier || undefined
      };

      if (editingId) {
        await api.put(
          `/medicines/${editingId}`,
          payload
        );
      } else {
        await api.post("/medicines", payload);
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);

      await loadMedicines();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save medicine"
      );
    }
  };

  const handleDelete = async (medicine) => {
    const confirmDelete = window.confirm(
      `Deactivate ${medicine.name}?`
    );

    if (!confirmDelete) return;

    try {
      await api.delete(`/medicines/${medicine._id}`);
      await loadMedicines();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to deactivate medicine"
      );
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Medicine Inventory</h3>
          <p>Manage medicine stock, batches and expiry</p>
        </div>

        <button
          className="btn btn-success"
          onClick={openAddForm}
        >
          + Add Medicine
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      <div className="content-card">
        <div className="row mb-3">
          <div className="col-md-5">
            <input
              className="form-control"
              placeholder="Search name, generic name or batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="text-center py-5">
            Loading medicines...
          </div>
        ) : (
          <div className="table-container">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>Photo</th>
                  <th>Medicine</th>
                  <th>Batch</th>
                  <th>Stock</th>
                  <th>Purchase</th>
                  <th>Selling</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {medicines.map((medicine) => {
                  const stockStatus =
                    getStockStatus(medicine);

                  const expiryStatus =
                    getExpiryStatus(medicine.expiryDate);

                  return (
                    <tr key={medicine._id}>
                      <td>
                        {medicine.imageUrl ? (
                          <img
                            src={medicine.imageUrl}
                            alt={medicine.name}
                            className="admin-medicine-photo"
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        <strong>{medicine.name}</strong>
                        <small className="d-block text-muted">
                          {medicine.genericName}
                        </small>
                      </td>

                      <td>{medicine.batchNumber}</td>

                      <td>
                        {medicine.quantity}
                        <small className="text-muted">
                          {" "} / min {medicine.minimumStock}
                        </small>
                      </td>

                      <td>
                        {formatCurrency(medicine.purchasePrice)}
                      </td>

                      <td>
                        {formatCurrency(medicine.sellingPrice)}
                      </td>

                      <td>{formatDate(medicine.expiryDate)}</td>

                      <td>
                        <span className={`status-badge ${stockStatus.className}`}>
                          {stockStatus.label}
                        </span>

                        <span className={`status-badge ${expiryStatus.className} mt-1`}>
                          {expiryStatus.label}
                        </span>
                      </td>

                      <td>
                        <button
                          className="btn btn-sm btn-outline-primary me-1"
                          onClick={() => openEditForm(medicine)}
                        >
                          Edit
                        </button>

                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleDelete(medicine)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {medicines.length === 0 && (
                  <tr>
                    <td colSpan="9" className="text-center py-4">
                      No medicines found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Medicine Form Modal */}
      {showForm && (
        <div className="modal-backdrop-custom">
          <div className="medicine-modal">
            <div className="d-flex justify-content-between mb-3">
              <h5 className="fw-bold">
                {editingId ? "Edit Medicine" : "Add Medicine"}
              </h5>

              <button
                className="btn-close"
                onClick={() => setShowForm(false)}
              />
            </div>

            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Medicine Name *</label>
                  <input
                    className="form-control"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Generic Name</label>
                  <input
                    className="form-control"
                    name="genericName"
                    value={form.genericName}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Category *</label>
                  <select
                    className="form-select"
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select category</option>
                    {[...new Set([
                      "Antibiotic",
                      "Pain Relief",
                      "Vitamin",
                      "Antacid",
                      "Cold & Cough",
                      "Diabetes",
                      "Cardiovascular",
                      "Cosmetics",
                      "Other",
                      ...categories.filter((category) => category.isActive).map((category) => category.name)
                    ])].map((categoryName) => (
                      <option key={categoryName} value={categoryName}>{categoryName}</option>
                    ))}
                    {form.category && !categories.some((category) => category.name === form.category) &&
                      !["Antibiotic", "Pain Relief", "Vitamin", "Antacid", "Cold & Cough", "Diabetes", "Cardiovascular", "Cosmetics", "Other"].includes(form.category) && (
                        <option value={form.category}>{form.category} (legacy)</option>
                      )}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Manufacturer</label>
                  <input
                    className="form-control"
                    name="manufacturer"
                    value={form.manufacturer}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label">Product Photo URL</label>
                  <input
                    className="form-control"
                    name="imageUrl"
                    value={form.imageUrl}
                    onChange={handleChange}
                    placeholder="Paste a photo URL or /medicine-images/filename.jpg"
                  />
                  <small className="text-muted">
                    Use a publicly accessible image URL or add the photo under client/public/medicine-images.
                  </small>
                </div>

                <div className="col-12">
                  <label className="form-label">Additional product image URLs</label>
                  <textarea
                    className="form-control"
                    name="imageUrls"
                    value={form.imageUrls}
                    onChange={handleChange}
                    rows="3"
                    placeholder="One image URL per line (maximum 12 gallery images)"
                  />
                  <small className="text-muted">
                    These images appear in the customer product gallery. Use only product-matching images you have permission to use.
                  </small>
                </div>

                <div className="col-12">
                  <label className="form-label">Product description</label>
                  <textarea
                    className="form-control"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows="4"
                    maxLength={5000}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Batch Number *</label>
                  <input
                    className="form-control"
                    name="batchNumber"
                    value={form.batchNumber}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Supplier</label>
                  <select
                    className="form-select"
                    name="supplier"
                    value={form.supplier}
                    onChange={handleChange}
                  >
                    <option value="">Select supplier</option>

                    {suppliers.map((supplier) => (
                      <option
                        key={supplier._id}
                        value={supplier._id}
                      >
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-4">
                  <label className="form-label">Purchase Price *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    name="purchasePrice"
                    value={form.purchasePrice}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Selling Price *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    name="sellingPrice"
                    value={form.sellingPrice}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Quantity *</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    name="quantity"
                    value={form.quantity}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Minimum Stock</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    name="minimumStock"
                    value={form.minimumStock}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Expiry Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    name="expiryDate"
                    value={form.expiryDate}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-12">
                  <label className="form-label">Shelf / Location</label>
                  <input
                    className="form-control"
                    name="location"
                    value={form.location}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-12">
                  <div className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="prescriptionRequired"
                      name="prescriptionRequired"
                      checked={form.prescriptionRequired}
                      onChange={handleChange}
                    />

                    <label
                      className="form-check-label"
                      htmlFor="prescriptionRequired"
                    >
                      Prescription required
                    </label>
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-success"
                >
                  {editingId ? "Update Medicine" : "Save Medicine"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Medicines;