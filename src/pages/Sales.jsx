import { useEffect, useState } from "react";
import api from "../services/api";

import {
  formatCurrency,
  formatDate
} from "../utils/helpers";

const Sales = () => {
  const [medicines, setMedicines] = useState([]);
  const [sales, setSales] = useState([]);

  const [selectedMedicine, setSelectedMedicine] = useState("");
  const [quantity, setQuantity] = useState(1);

  const [cart, setCart] = useState([]);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [discount, setDiscount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [completedSale, setCompletedSale] = useState(null);

  const loadData = async () => {
    try {
      const [medicineResponse, salesResponse] =
        await Promise.all([
          api.get("/medicines", {
            params: { limit: 100 }
          }),
          api.get("/sales", {
            params: { limit: 20 }
          })
        ]);

      setMedicines(medicineResponse.data.medicines);

      setSales(salesResponse.data.sales);
    } catch (err) {
      setError("Unable to load sales data");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const availableMedicines = medicines.filter(
    (medicine) =>
      medicine.quantity > 0 &&
      new Date(medicine.expiryDate) > new Date()
  );

  const medicine = medicines.find(
    (item) => item._id === selectedMedicine
  );

  const addToCart = () => {
    setError("");

    if (!medicine) {
      setError("Please select a medicine");
      return;
    }

    const qty = Number(quantity);

    if (!Number.isInteger(qty) || qty <= 0) {
      setError("Quantity must be a positive whole number");
      return;
    }

    const existing = cart.find(
      (item) => item.medicineId === medicine._id
    );

    const currentQty = existing?.quantity || 0;

    if (currentQty + qty > medicine.quantity) {
      setError("Not enough stock available");
      return;
    }

    if (existing) {
      setCart(
        cart.map((item) =>
          item.medicineId === medicine._id
            ? {
                ...item,
                quantity: item.quantity + qty
              }
            : item
        )
      );
    } else {
      setCart([
        ...cart,
        {
          medicineId: medicine._id,
          name: medicine.name,
          batchNumber: medicine.batchNumber,
          unitPrice: medicine.sellingPrice,
          quantity: qty
        }
      ]);
    }

    setSelectedMedicine("");
    setQuantity(1);
  };

  const updateQuantity = (medicineId, newQuantity) => {
    const qty = Number(newQuantity);

    const medicine = medicines.find(
      (item) => item._id === medicineId
    );

    if (!medicine || qty <= 0 || qty > medicine.quantity) {
      return;
    }

    setCart(
      cart.map((item) =>
        item.medicineId === medicineId
          ? { ...item, quantity: qty }
          : item
      )
    );
  };

  const removeFromCart = (medicineId) => {
    setCart(
      cart.filter(
        (item) => item.medicineId !== medicineId
      )
    );
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const total = Math.max(
    0,
    subtotal - Number(discount || 0)
  );

  const completeSale = async () => {
    if (cart.length === 0) {
      setError("Your cart is empty");
      return;
    }

    if (Number(discount) > subtotal) {
      setError("Discount cannot exceed subtotal");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await api.post("/sales", {
        customerName,
        customerPhone,
        paymentMethod,
        discount: Number(discount),
        items: cart.map((item) => ({
          medicineId: item.medicineId,
          quantity: item.quantity
        }))
      });

      setCompletedSale(response.data.sale);

      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setPaymentMethod("cash");
      setDiscount(0);

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Sale could not be completed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Sales & Billing</h3>
          <p>Create invoices and manage sales</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {completedSale && (
        <div className="content-card mb-4 receipt">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h4 className="text-success fw-bold">
                Sale Completed!
              </h4>

              <p>
                Invoice: <strong>{completedSale.invoiceNumber}</strong>
              </p>
            </div>

            <button
              className="btn btn-outline-primary no-print"
              onClick={() => window.print()}
            >
              Print Invoice
            </button>
          </div>

          <hr />

          <h5>Pharma Medicine Management System</h5>

          <p>
            Invoice: {completedSale.invoiceNumber}
          </p>

          <p>
            Customer: {completedSale.customerName}
          </p>

          <p>
            Date: {formatDate(completedSale.createdAt)}
          </p>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>

              <tbody>
                {completedSale.items.map((item, index) => (
                  <tr key={index}>
                    <td>{item.medicineName}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.unitPrice)}</td>
                    <td>{formatCurrency(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-end">
            <p>Subtotal: {formatCurrency(completedSale.subtotal)}</p>
            <p>Discount: {formatCurrency(completedSale.discount)}</p>

            <h4 className="fw-bold">
              Total: {formatCurrency(completedSale.totalAmount)}
            </h4>

            <p>
              Payment: {completedSale.paymentMethod}
            </p>
          </div>

          <button
            className="btn btn-light no-print"
            onClick={() => setCompletedSale(null)}
          >
            Close Invoice
          </button>
        </div>
      )}

      <div className="row g-3">
        {/* POS */}
        <div className="col-12 col-xl-7">
          <div className="content-card">
            <h5 className="fw-bold mb-3">
              New Sale
            </h5>

            <div className="row g-2 mb-3">
              <div className="col-md-8">
                <label className="form-label">
                  Select Medicine
                </label>

                <select
                  className="form-select"
                  value={selectedMedicine}
                  onChange={(e) =>
                    setSelectedMedicine(e.target.value)
                  }
                >
                  <option value="">Select medicine</option>

                  {availableMedicines.map((medicine) => (
                    <option
                      key={medicine._id}
                      value={medicine._id}
                    >
                      {medicine.name} | Stock: {medicine.quantity} | ₹{medicine.sellingPrice}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-2">
                <label className="form-label">Qty</label>

                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div className="col-md-2 d-flex align-items-end">
                <button
                  className="btn btn-success w-100"
                  onClick={addToCart}
                >
                  Add
                </button>
              </div>
            </div>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Medicine</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Total</th>
                    <th></th>
                  </tr>
                </thead>

                <tbody>
                  {cart.map((item) => (
                    <tr key={item.medicineId}>
                      <td>
                        {item.name}
                        <small className="d-block text-muted">
                          {item.batchNumber}
                        </small>
                      </td>

                      <td>
                        <input
                          type="number"
                          min="1"
                          className="form-control form-control-sm"
                          style={{ width: "70px" }}
                          value={item.quantity}
                          onChange={(e) =>
                            updateQuantity(
                              item.medicineId,
                              e.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        {formatCurrency(item.unitPrice)}
                      </td>

                      <td>
                        {formatCurrency(
                          item.unitPrice * item.quantity
                        )}
                      </td>

                      <td>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() =>
                            removeFromCart(item.medicineId)
                          }
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}

                  {cart.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-center py-4">
                        Add medicines to your cart
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <hr />

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">
                  Customer Name
                </label>

                <input
                  className="form-control"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in customer"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Customer Phone
                </label>

                <input
                  className="form-control"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Payment Method
                </label>

                <select
                  className="form-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Discount (₹)
                </label>

                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
              </div>
            </div>

            <div className="sale-summary mt-4">
              <div>
                <span>Subtotal</span>
                <strong>{formatCurrency(subtotal)}</strong>
              </div>

              <div>
                <span>Discount</span>
                <strong>{formatCurrency(discount)}</strong>
              </div>

              <div className="sale-total">
                <span>Total</span>
                <strong>{formatCurrency(total)}</strong>
              </div>
            </div>

            <button
              className="btn btn-success w-100 mt-3"
              disabled={loading || cart.length === 0}
              onClick={completeSale}
            >
              {loading
                ? "Processing Sale..."
                : "Complete Sale"}
            </button>
          </div>
        </div>

        {/* Sales History */}
        <div className="col-12 col-xl-5">
          <div className="content-card">
            <h5 className="fw-bold mb-3">
              Recent Sales
            </h5>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Total</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale._id}>
                      <td>{sale.invoiceNumber}</td>
                      <td>{formatCurrency(sale.totalAmount)}</td>
                      <td>{formatDate(sale.createdAt)}</td>
                    </tr>
                  ))}

                  {sales.length === 0 && (
                    <tr>
                      <td colSpan="3" className="text-center">
                        No sales recorded
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sales;