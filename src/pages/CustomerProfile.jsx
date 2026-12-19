import { useState } from "react";
import { Link } from "react-router-dom";
import { FiActivity, FiArrowLeft, FiMapPin, FiTrash2 } from "react-icons/fi";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const emptyAddress = {
  label: "home",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false
};

const CustomerProfile = () => {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(emptyAddress);
  const [editingAddressId, setEditingAddressId] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const reportError = (requestError, fallback) => {
    setError(requestError.response?.data?.message || fallback);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api.patch("/auth/me", { name, phone });
      updateUser(response.data.user);
      setMessage("Profile updated.");
    } catch (requestError) {
      reportError(requestError, "Could not update your profile.");
    } finally {
      setLoading(false);
    }
  };

  const saveAddress = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = editingAddressId
        ? await api.patch(`/auth/addresses/${editingAddressId}`, address)
        : await api.post("/auth/addresses", address);
      updateUser({ ...user, addresses: response.data.addresses });
      setAddress(emptyAddress);
      setEditingAddressId("");
      setMessage(editingAddressId ? "Address updated." : "Address saved.");
    } catch (requestError) {
      reportError(requestError, "Could not save this address.");
    } finally {
      setLoading(false);
    }
  };

  const editAddress = (savedAddress) => {
    setAddress({
      ...emptyAddress,
      ...savedAddress,
      isDefault: Boolean(savedAddress.isDefault)
    });
    setEditingAddressId(savedAddress._id);
    setError("");
    setMessage("");
  };

  const deleteAddress = async (addressId) => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api.delete(`/auth/addresses/${addressId}`);
      updateUser({ ...user, addresses: response.data.addresses });
      if (editingAddressId === addressId) {
        setAddress(emptyAddress);
        setEditingAddressId("");
      }
      setMessage("Address removed.");
    } catch (requestError) {
      reportError(requestError, "Could not remove this address.");
    } finally {
      setLoading(false);
    }
  };

  const setDefaultAddress = async (addressId) => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api.patch(`/auth/addresses/${addressId}`, {
        isDefault: true
      });
      updateUser({ ...user, addresses: response.data.addresses });
      setMessage("Default address updated.");
    } catch (requestError) {
      reportError(requestError, "Could not set the default address.");
    } finally {
      setLoading(false);
    }
  };

  const updateAddressField = (field, value) =>
    setAddress((current) => ({ ...current, [field]: value }));

  return (
    <main className="customer-profile-page animate-page-enter motion-reduce:animate-none">
      <header className="customer-profile-header">
        <Link className="customer-store-brand" to="/customer">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>My account</small>
          </span>
        </Link>
        <Link className="customer-profile-back" to="/customer">
          <FiArrowLeft /> Back to store
        </Link>
      </header>

      <div className="customer-profile-content">
        <div className="customer-profile-title">
          <span className="profile-eyebrow"><FiMapPin /> YOUR ACCOUNT</span>
          <h1>Profile & saved addresses</h1>
          <p>Keep your contact details and delivery addresses up to date.</p>
        </div>

        {(message || error) && (
          <div className={`alert ${error ? "alert-danger" : "alert-success"}`} role={error ? "alert" : "status"}>
            {error || message}
          </div>
        )}

        <section className="profile-panel">
          <h2>Personal details</h2>
          <form onSubmit={saveProfile} className="profile-details-form">
            <div>
              <label className="form-label" htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                className="form-control"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="profile-email">Email address</label>
              <input id="profile-email" className="form-control" value={user?.email || ""} readOnly />
              <small className="text-muted">
                {user?.emailVerified ? "Email verified" : "Email verification is pending"}
              </small>
            </div>
            <div>
              <label className="form-label" htmlFor="profile-phone">Phone number</label>
              <input
                id="profile-phone"
                className="form-control"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={30}
              />
            </div>
            <button className="btn btn-login profile-save-button" type="submit" disabled={loading}>
              Save profile
            </button>
          </form>
        </section>

        <section className="profile-panel">
          <div className="profile-section-heading">
            <div>
              <h2>Saved addresses</h2>
              <p>Use saved addresses to make checkout quicker.</p>
            </div>
          </div>
          {user?.addresses?.length ? (
            <div className="profile-address-grid">
              {user.addresses.map((savedAddress) => (
                <article className="profile-address-card" key={savedAddress._id}>
                  <div className="profile-address-card-top">
                    <strong>{savedAddress.fullName}</strong>
                    <span>{savedAddress.label}</span>
                  </div>
                  <p>
                    {savedAddress.addressLine1}
                    {savedAddress.addressLine2 ? `, ${savedAddress.addressLine2}` : ""}
                    <br />
                    {savedAddress.city}, {savedAddress.state} {savedAddress.postalCode}
                    <br />
                    {savedAddress.country}
                  </p>
                  <small>{savedAddress.phone}</small>
                  {savedAddress.isDefault && <span className="profile-default-badge">Default</span>}
                  <div className="profile-address-actions">
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => editAddress(savedAddress)}>
                      Edit
                    </button>
                    {!savedAddress.isDefault && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => setDefaultAddress(savedAddress._id)}
                        disabled={loading}
                      >
                        Make default
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => deleteAddress(savedAddress._id)}
                      disabled={loading}
                      aria-label={`Delete address for ${savedAddress.fullName}`}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="profile-empty-addresses">No saved addresses yet. Add one below.</p>
          )}

          <form className="profile-address-form" onSubmit={saveAddress}>
            <h3>{editingAddressId ? "Edit address" : "Add a delivery address"}</h3>
            <div className="profile-address-fields">
              <div>
                <label className="form-label" htmlFor="address-label">Address type</label>
                <select
                  id="address-label"
                  className="form-select"
                  value={address.label}
                  onChange={(event) => updateAddressField("label", event.target.value)}
                >
                  <option value="home">Home</option>
                  <option value="work">Work</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="address-name">Recipient name</label>
                <input id="address-name" className="form-control" value={address.fullName} onChange={(event) => updateAddressField("fullName", event.target.value)} required maxLength={100} />
              </div>
              <div>
                <label className="form-label" htmlFor="address-phone">Phone number</label>
                <input id="address-phone" className="form-control" type="tel" value={address.phone} onChange={(event) => updateAddressField("phone", event.target.value)} required maxLength={30} />
              </div>
              <div className="profile-address-wide">
                <label className="form-label" htmlFor="address-line1">Address line 1</label>
                <input id="address-line1" className="form-control" value={address.addressLine1} onChange={(event) => updateAddressField("addressLine1", event.target.value)} required maxLength={200} />
              </div>
              <div className="profile-address-wide">
                <label className="form-label" htmlFor="address-line2">Address line 2 (optional)</label>
                <input id="address-line2" className="form-control" value={address.addressLine2} onChange={(event) => updateAddressField("addressLine2", event.target.value)} maxLength={200} />
              </div>
              <div>
                <label className="form-label" htmlFor="address-city">City</label>
                <input id="address-city" className="form-control" value={address.city} onChange={(event) => updateAddressField("city", event.target.value)} required maxLength={100} />
              </div>
              <div>
                <label className="form-label" htmlFor="address-state">State</label>
                <input id="address-state" className="form-control" value={address.state} onChange={(event) => updateAddressField("state", event.target.value)} required maxLength={100} />
              </div>
              <div>
                <label className="form-label" htmlFor="address-postal">Postal code</label>
                <input id="address-postal" className="form-control" value={address.postalCode} onChange={(event) => updateAddressField("postalCode", event.target.value)} required maxLength={20} />
              </div>
              <div>
                <label className="form-label" htmlFor="address-country">Country</label>
                <input id="address-country" className="form-control" value={address.country} onChange={(event) => updateAddressField("country", event.target.value)} required maxLength={100} />
              </div>
            </div>
            <label className="profile-default-control">
              <input
                type="checkbox"
                checked={Boolean(address.isDefault)}
                onChange={(event) => updateAddressField("isDefault", event.target.checked)}
              />
              Set as default delivery address
            </label>
            <div className="profile-form-actions">
              <button className="btn btn-login" type="submit" disabled={loading}>
                {loading ? "Saving..." : editingAddressId ? "Update address" : "Save address"}
              </button>
              {editingAddressId && (
                <button
                  className="btn btn-outline-secondary"
                  type="button"
                  onClick={() => {
                    setAddress(emptyAddress);
                    setEditingAddressId("");
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
};

export default CustomerProfile;
