import { useEffect, useState } from "react";
import { FiUserPlus, FiUsers } from "react-icons/fi";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { formatDate } from "../utils/helpers";

const userRoles = ["admin", "pharmacist", "staff", "customer"];
const emptyNewUser = { name: "", email: "", password: "", role: "staff" };

const AdminUsers = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [form, setForm] = useState(emptyNewUser);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/auth/users", {
        params: {
          search: search.trim() || undefined,
          role: role || undefined,
          isActive: activeFilter || undefined,
          page,
          limit: 25
        }
      });
      setUsers(response.data.users);
      setPages(Math.max(1, response.data.pages));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load user accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(loadUsers, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [page, search, role, activeFilter]);

  const createUser = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      await api.post("/auth/users", form);
      setForm(emptyNewUser);
      setShowCreateForm(false);
      setNotice("Team account created.");
      await loadUsers();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not create this account.");
    } finally {
      setCreating(false);
    }
  };

  const updateUser = async (targetUser, changes) => {
    setUpdatingId(targetUser.id);
    setError("");
    setNotice("");
    try {
      await api.patch(`/auth/users/${targetUser.id}`, changes);
      setNotice("User account updated.");
      await loadUsers();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update this account.");
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>User Accounts</h3>
          <p>Review customers and manage pharmacy team access.</p>
        </div>
        <button className="btn btn-success" onClick={() => {
          setForm(emptyNewUser);
          setShowCreateForm((value) => !value);
        }}>
          <FiUserPlus /> Add team member
        </button>
      </div>
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      {showCreateForm && (
        <section className="content-card mb-3">
          <h5 className="fw-bold mb-3">Create a team account</h5>
          <form onSubmit={createUser} className="row g-3">
            <div className="col-md-3">
              <label className="form-label">Name
                <input className="form-control mt-1" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required maxLength={100} />
              </label>
            </div>
            <div className="col-md-3">
              <label className="form-label">Email
                <input className="form-control mt-1" type="email" autoComplete="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required />
              </label>
            </div>
            <div className="col-md-3">
              <label className="form-label">Temporary password
                <input className="form-control mt-1" type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} minLength={8} required />
              </label>
            </div>
            <div className="col-md-3">
              <label className="form-label">Role
                <select className="form-select mt-1" value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}>
                  <option value="staff">Staff</option>
                  <option value="pharmacist">Pharmacist</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
            </div>
            <div className="col-12 d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-light" onClick={() => setShowCreateForm(false)} disabled={creating}>Cancel</button>
              <button type="submit" className="btn btn-success" disabled={creating}>{creating ? "Creating..." : "Create account"}</button>
            </div>
          </form>
        </section>
      )}

      <section className="content-card">
        <div className="row g-2 mb-3">
          <div className="col-md-5">
            <label className="visually-hidden" htmlFor="admin-users-search">Search users</label>
            <input id="admin-users-search" className="form-control" placeholder="Search name or email" value={search} onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }} />
          </div>
          <div className="col-md-3">
            <label className="visually-hidden" htmlFor="admin-users-role">Filter by role</label>
            <select id="admin-users-role" className="form-select" value={role} onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}>
              <option value="">All roles</option>
              {userRoles.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </div>
          <div className="col-md-3">
            <label className="visually-hidden" htmlFor="admin-users-active">Filter by account status</label>
            <select id="admin-users-active" className="form-select" value={activeFilter} onChange={(event) => {
              setActiveFilter(event.target.value);
              setPage(1);
            }}>
              <option value="">All account statuses</option>
              <option value="true">Active</option>
              <option value="false">Disabled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-5" role="status">Loading accounts...</div>
        ) : (
          <div className="table-container">
            <table className="table table-hover align-middle">
              <thead>
                <tr><th>User</th><th>Role</th><th>Email</th><th>Status</th><th>Created</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((targetUser) => {
                  const isSelf = targetUser.id === currentUser?.id;
                  return (
                    <tr key={targetUser.id}>
                      <td><strong>{targetUser.name}</strong>{isSelf && <small className="d-block text-muted">You</small>}</td>
                      <td>
                        <label className="visually-hidden" htmlFor={`role-${targetUser.id}`}>Role for {targetUser.name}</label>
                        <select
                          id={`role-${targetUser.id}`}
                          className="form-select form-select-sm"
                          value={targetUser.role}
                          onChange={(event) => updateUser(targetUser, { role: event.target.value })}
                          disabled={isSelf || updatingId === targetUser.id}
                        >
                          {userRoles.map((item) => <option value={item} key={item}>{item}</option>)}
                        </select>
                      </td>
                      <td>{targetUser.email}<small className="d-block text-muted">{targetUser.emailVerified ? "Verified" : "Unverified"}</small></td>
                      <td><span className={`badge ${targetUser.isActive ? "text-bg-success" : "text-bg-secondary"}`}>{targetUser.isActive ? "Active" : "Disabled"}</span></td>
                      <td>{formatDate(targetUser.createdAt)}</td>
                      <td>
                        <button
                          className={`btn btn-sm ${targetUser.isActive ? "btn-outline-danger" : "btn-outline-success"}`}
                          onClick={() => updateUser(targetUser, { isActive: !targetUser.isActive })}
                          disabled={isSelf || updatingId === targetUser.id}
                          title={isSelf ? "You cannot disable your own account" : ""}
                        >
                          {updatingId === targetUser.id ? "Saving..." : targetUser.isActive ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && <tr><td colSpan="6" className="text-center py-5"><FiUsers /> No user accounts match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3">
            <button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span className="small text-muted">Page {page} of {pages}</span>
            <button className="btn btn-outline-secondary btn-sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        )}
      </section>
    </>
  );
};

export default AdminUsers;
