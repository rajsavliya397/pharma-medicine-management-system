import { useEffect, useState } from "react";
import { FiEdit2, FiGrid, FiPlus, FiToggleLeft } from "react-icons/fi";

import api from "../services/api";

const emptyCategory = {
  name: "",
  slug: "",
  description: "",
  imageUrl: "",
  sortOrder: "0",
  isActive: true
};

const makeSlug = (value) => value
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyCategory);
  const [editingId, setEditingId] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/categories");
      setCategories(response.data.categories);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load categories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openNewCategory = () => {
    setEditingId("");
    setForm(emptyCategory);
    setSlugTouched(false);
    setShowForm(true);
    setError("");
  };

  const editCategory = (category) => {
    setEditingId(category._id);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description || "",
      imageUrl: category.imageUrl || "",
      sortOrder: String(category.sortOrder || 0),
      isActive: category.isActive
    });
    setSlugTouched(true);
    setShowForm(true);
    setError("");
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "name" && !slugTouched ? { slug: makeSlug(value) } : {})
    }));
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...form,
        sortOrder: Number(form.sortOrder),
        slug: form.slug || makeSlug(form.name)
      };
      if (editingId) {
        await api.patch(`/admin/categories/${editingId}`, payload);
      } else {
        await api.post("/admin/categories", payload);
      }
      setShowForm(false);
      setNotice(editingId ? "Category updated." : "Category created.");
      await loadCategories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save this category.");
    } finally {
      setSaving(false);
    }
  };

  const toggleCategory = async (category) => {
    setError("");
    setNotice("");
    try {
      await api.patch(`/admin/categories/${category._id}`, {
        isActive: !category.isActive
      });
      setNotice(category.isActive ? "Category deactivated." : "Category reactivated.");
      await loadCategories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update category status.");
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Product Categories</h3>
          <p>Manage the categories available to the customer catalog.</p>
        </div>
        <button className="btn btn-success" onClick={openNewCategory}><FiPlus /> Add category</button>
      </div>
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && !showForm && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="content-card">
        {loading ? (
          <div className="text-center py-5" role="status">Loading categories...</div>
        ) : (
          <div className="table-container">
            <table className="table table-hover align-middle">
              <thead>
                <tr><th>Category</th><th>Slug</th><th>Sort</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category._id}>
                    <td>
                      <strong>{category.name}</strong>
                      {category.description && <small className="d-block text-muted">{category.description}</small>}
                    </td>
                    <td><code>{category.slug}</code></td>
                    <td>{category.sortOrder}</td>
                    <td><span className={`badge ${category.isActive ? "text-bg-success" : "text-bg-secondary"}`}>{category.isActive ? "Active" : "Inactive"}</span></td>
                    <td>
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => editCategory(category)} aria-label={`Edit ${category.name}`}><FiEdit2 /></button>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => toggleCategory(category)} aria-label={`${category.isActive ? "Deactivate" : "Reactivate"} ${category.name}`}><FiToggleLeft /></button>
                    </td>
                  </tr>
                ))}
                {categories.length === 0 && <tr><td colSpan="5" className="text-center py-5"><FiGrid /> No categories yet. Add one to organize your catalog.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div className="modal-backdrop-custom">
          <section className="medicine-modal admin-commerce-modal" role="dialog" aria-modal="true" aria-labelledby="admin-category-title">
            <div className="d-flex justify-content-between mb-3">
              <h5 id="admin-category-title" className="fw-bold">{editingId ? "Edit category" : "Create category"}</h5>
              <button className="btn-close" aria-label="Close" onClick={() => setShowForm(false)} disabled={saving} />
            </div>
            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            <form onSubmit={saveCategory}>
              <label className="form-label">Name
                <input className="form-control mt-1" name="name" value={form.name} onChange={handleChange} required minLength={2} maxLength={80} />
              </label>
              <label className="form-label mt-2">Slug
                <input className="form-control mt-1" name="slug" value={form.slug} onChange={(event) => {
                  setSlugTouched(true);
                  setForm((current) => ({ ...current, slug: makeSlug(event.target.value) }));
                }} required maxLength={100} />
              </label>
              <label className="form-label mt-2">Description
                <textarea className="form-control mt-1" name="description" value={form.description} onChange={handleChange} rows="3" maxLength={1000} />
              </label>
              <label className="form-label mt-2">Category image URL
                <input className="form-control mt-1" name="imageUrl" type="url" value={form.imageUrl} onChange={handleChange} maxLength={2048} />
              </label>
              <div className="row g-3 mt-1">
                <div className="col-6">
                  <label className="form-label">Sort order
                    <input className="form-control mt-1" type="number" min="0" step="1" name="sortOrder" value={form.sortOrder} onChange={handleChange} />
                  </label>
                </div>
                <div className="col-6 d-flex align-items-end pb-2">
                  <label className="form-check">
                    <input className="form-check-input" type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} />
                    <span className="form-check-label">Active</span>
                  </label>
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="btn btn-light" onClick={() => setShowForm(false)} disabled={saving}>Cancel</button>
                <button type="submit" className="btn btn-success" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Create category"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
};

export default AdminCategories;
