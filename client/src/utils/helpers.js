export const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(amount || 0);
};

export const formatDate = (date) => {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

export const getStockStatus = (medicine) => {
  if (medicine.quantity <= 0) {
    return {
      label: "Out of Stock",
      className: "status-expired"
    };
  }

  if (medicine.quantity <= medicine.minimumStock) {
    return {
      label: "Low Stock",
      className: "status-low"
    };
  }

  return {
    label: "Available",
    className: "status-good"
  };
};

export const getExpiryStatus = (expiryDate) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(expiryDate);
  expiry.setHours(0, 0, 0, 0);

  if (expiry < today) {
    return {
      label: "Expired",
      className: "status-expired"
    };
  }

  const days =
    Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

  if (days <= 30) {
    return {
      label: `${days} days left`,
      className: "status-warning"
    };
  }

  return {
    label: "Valid",
    className: "status-good"
  };
};