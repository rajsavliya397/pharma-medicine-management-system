import { useEffect, useState } from "react";
import { FiPlus, FiStar } from "react-icons/fi";

import api from "../services/api";
import { formatDate } from "../utils/helpers";

const AdminReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    medicineId: "",
    rating: 5,
    title: "",
    comment: "",
    status: "pending",
    verifiedPurchase: false,
    moderationNote: ""
  });

  const loadReviews = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/reviews", {
        params: { status: status || undefined, page, limit: 20 }
      });
      setReviews(response.data.reviews);
      setPages(Math.max(1, response.data.pages));
      setNotes((current) => Object.fromEntries(
        response.data.reviews.map((review) => [review._id, current[review._id] || review.moderationNote || ""])
      ));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load reviews.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [status, page]);

  useEffect(() => {
    const loadMedicines = async () => {
      try {
        const response = await api.get("/medicines", { params: { limit: 100 } });
        setMedicines(response.data.medicines);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Could not load products.");
      }
    };
    loadMedicines();
  }, []);

  const openCreateForm = () => {
    setReviewForm({
      medicineId: "",
      rating: 5,
      title: "",
      comment: "",
      status: "approved",
      verifiedPurchase: false,
      moderationNote: ""
    });
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const createReview = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      await api.post("/admin/reviews", {
        ...reviewForm,
        rating: Number(reviewForm.rating)
      });
      setShowForm(false);
      setPage(1);
      setStatus(reviewForm.status || "");
      setNotice("Review added successfully.");
      await loadReviews();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not add this review.");
    } finally {
      setCreating(false);
    }
  };

  const moderate = async (review, nextStatus) => {
    setSavingId(review._id);
    setError("");
    setNotice("");
    try {
      await api.patch(`/admin/reviews/${review._id}`, {
        status: nextStatus,
        moderationNote: notes[review._id] || ""
      });
      setNotice(`Review ${nextStatus}.`);
      await loadReviews();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not moderate this review.");
    } finally {
      setSavingId("");
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Review Moderation</h3>
          <p>Approve customer reviews before they appear on product pages.</p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <FiStar aria-hidden="true" />
          <button type="button" className="btn btn-success" onClick={openCreateForm}>
            <FiPlus aria-hidden="true" /> Add Review
          </button>
        </div>
      </div>
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="content-card">
        <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
          <span className="fw-semibold">Customer reviews</span>
          <label className="visually-hidden" htmlFor="admin-review-status">Filter reviews</label>
          <select
            id="admin-review-status"
            className="form-select"
            style={{ maxWidth: 180 }}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="pending">Awaiting review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All reviews</option>
          </select>
        </div>

        {loading ? (
          <div className="text-center py-5" role="status">Loading reviews...</div>
        ) : reviews.length ? (
          <div className="admin-review-list">
            {reviews.map((review) => (
              <article className="admin-review-card" key={review._id}>
                <div className="admin-review-heading">
                  <div>
                    <strong>{review.medicine?.name || "Medicine"}</strong>
                    <small>{review.user?.name || "Customer"} · {review.user?.email} · {formatDate(review.createdAt)}</small>
                  </div>
                  <span className={`badge ${review.status === "approved" ? "text-bg-success" : review.status === "rejected" ? "text-bg-secondary" : "text-bg-warning"}`}>
                    {review.status}
                  </span>
                </div>
                <div className="admin-review-rating" aria-label={`${review.rating} out of 5 stars`}>
                  {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                  {review.verifiedPurchase && <small className="ms-2">Verified purchase</small>}
                </div>
                {review.title && <h5>{review.title}</h5>}
                <p className="admin-review-comment">{review.comment}</p>
                {review.order?.orderNumber && <small className="text-muted">Order {review.order.orderNumber}</small>}
                <label className="form-label d-block mt-3">
                  Moderation note (optional)
                  <input
                    className="form-control mt-1"
                    value={notes[review._id] || ""}
                    onChange={(event) => setNotes((current) => ({ ...current, [review._id]: event.target.value }))}
                    maxLength={500}
                  />
                </label>
                <div className="d-flex justify-content-end gap-2 mt-2">
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => moderate(review, "rejected")} disabled={savingId === review._id}>
                    Reject
                  </button>
                  <button className="btn btn-sm btn-success" onClick={() => moderate(review, "approved")} disabled={savingId === review._id}>
                    {savingId === review._id ? "Saving..." : "Approve"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="text-center text-muted py-5">No reviews in this view.</div>
        )}

        {pages > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3">
            <button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span className="small text-muted">Page {page} of {pages}</span>
            <button className="btn btn-outline-secondary btn-sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        )}
      </section>

      {showForm && (
        <div className="modal-backdrop-custom">
          <div className="medicine-modal admin-review-modal" role="dialog" aria-modal="true" aria-labelledby="add-review-title">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h5 id="add-review-title" className="fw-bold mb-1">Add Review</h5>
                <small className="text-muted">Create a review for a medicine or cosmetic inventory item.</small>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowForm(false)}
                aria-label="Close add review form"
              />
            </div>

            <form onSubmit={createReview}>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label" htmlFor="review-medicine">Product *</label>
                  <select
                    id="review-medicine"
                    className="form-select"
                    value={reviewForm.medicineId}
                    onChange={(event) => setReviewForm((current) => ({ ...current, medicineId: event.target.value }))}
                    required
                  >
                    <option value="">Select product</option>
                    {medicines.map((medicine) => (
                      <option key={medicine._id} value={medicine._id}>
                        {medicine.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-4">
                  <label className="form-label" htmlFor="review-rating">Rating *</label>
                  <select
                    id="review-rating"
                    className="form-select"
                    value={reviewForm.rating}
                    onChange={(event) => setReviewForm((current) => ({ ...current, rating: event.target.value }))}
                  >
                    {[5, 4, 3, 2, 1].map((rating) => (
                      <option key={rating} value={rating}>{rating} star{rating === 1 ? "" : "s"}</option>
                    ))}
                  </select>
                </div>

                <div className="col-md-8">
                  <label className="form-label" htmlFor="review-status">Initial status</label>
                  <select
                    id="review-status"
                    className="form-select"
                    value={reviewForm.status}
                    onChange={(event) => setReviewForm((current) => ({ ...current, status: event.target.value }))}
                  >
                    <option value="pending">Pending moderation</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label" htmlFor="review-title">Title</label>
                  <input
                    id="review-title"
                    className="form-control"
                    value={reviewForm.title}
                    onChange={(event) => setReviewForm((current) => ({ ...current, title: event.target.value }))}
                    maxLength={120}
                    placeholder="Short review summary"
                  />
                </div>

                <div className="col-12">
                  <label className="form-label" htmlFor="review-comment">Comment *</label>
                  <textarea
                    id="review-comment"
                    className="form-control"
                    value={reviewForm.comment}
                    onChange={(event) => setReviewForm((current) => ({ ...current, comment: event.target.value }))}
                    minLength={5}
                    maxLength={3000}
                    rows={4}
                    required
                    placeholder="Write the customer review..."
                  />
                </div>

                <div className="col-md-7">
                  <label className="form-label" htmlFor="review-moderation-note">Moderation note</label>
                  <input
                    id="review-moderation-note"
                    className="form-control"
                    value={reviewForm.moderationNote}
                    onChange={(event) => setReviewForm((current) => ({ ...current, moderationNote: event.target.value }))}
                    maxLength={500}
                  />
                </div>

                <div className="col-md-5 d-flex align-items-end">
                  <label className="form-check d-flex align-items-center gap-2 mb-2">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={reviewForm.verifiedPurchase}
                      onChange={(event) => setReviewForm((current) => ({ ...current, verifiedPurchase: event.target.checked }))}
                    />
                    Verified purchase
                  </label>
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowForm(false)} disabled={creating}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-success" disabled={creating}>
                  {creating ? "Adding..." : "Add Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminReviews;
