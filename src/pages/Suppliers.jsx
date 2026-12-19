import { useEffect, useState } from "react";
import api from "../services/api";

const emptyForm = {
  name: "",
  companyName: "",
  phone: "",
  email: "",
  address: "",
  gstNumber: ""
};

const Suppliers = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const loadSuppliers = async () => {
    try {
      const response = await api.get("/suppliers");
      setSuppliers(response.data.suppliers);
    } catch (err) {
      setError("Unable to load suppliers");
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const openAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setShowForm(true);
  };

  const openEdit = (supplier) => {
    setForm({
      name: supplier.name || "",
      companyName: supplier.companyName || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
      gstNumber: supplier.gstNumber || ""
    });

    setEditingId(supplier._id);
    setShowForm(true);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId) {
        await api.put(`/suppliers/${editingId}`, form);
      } else {
        await api.post("/suppliers", form);
      }

      setShowForm(false);
      setForm(emptyForm);
      await loadSuppliers();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save supplier"
      );
    }
  };

  const handleDelete = async (supplier) => {
    if (!window.confirm(`Deactivate ${supplier.name}?`)) {
      return;
    }

    try {
      await api.delete(`/suppliers/${supplier._id}`);
      await loadSuppliers();
    } catch (err) {
      setError("Unable to deactivate supplier");
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Suppliers</h3>
          <p>Manage medicine distributors and contacts</p>
        </div>

        <button
          className="btn btn-success"
          onClick={openAdd}
        >
          + Add Supplier
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      <div className="content-card">
        <div className="table-container">
          <table className="table table-hover">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Company</th>
                <th>Phone</th>
                <th>Email</th>
                <th>GST Number</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {suppliers.map((supplier) => (
                <tr key={supplier._id}>
                  <td className="fw-semibold">
                    {supplier.name}
                  </td>

                  <td>{supplier.companyName || "-"}</td>
                  <td>{supplier.phone}</td>
                  <td>{supplier.email || "-"}</td>
                  <td>{supplier.gstNumber || "-"}</td>

                  <td>
                    <button
                      className="btn btn-sm btn-outline-primary me-1"
                      onClick={() => openEdit(supplier)}
                    >
                      Edit
                    </button>

                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleDelete(supplier)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}

              {suppliers.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center py-4">
                    No suppliers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop-custom">
          <div className="medicine-modal">
            <div className="d-flex justify-content-between mb-3">
              <h5 className="fw-bold">
                {editingId ? "Edit Supplier" : "Add Supplier"}
              </h5>

              <button
                className="btn-close"
                onClick={() => setShowForm(false)}
              />
            </div>

            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Contact Name *</label>
                  <input
                    className="form-control"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Company Name</label>
                  <input
                    className="form-control"
                    name="companyName"
                    value={form.companyName}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Phone *</label>
                  <input
                    className="form-control"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-control"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-12">
                  <label className="form-label">Address</label>
                  <textarea
                    className="form-control"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    rows="2"
                  />
                </div>

                <div className="col-12">
                  <label className="form-label">GST Number</label>
                  <input
                    className="form-control"
                    name="gstNumber"
                    value={form.gstNumber}
                    onChange={handleChange}
                  />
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
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Suppliers;