export const pickValue = (obj, keys, fallback = null) => {
  if (!obj) return fallback;
  for (const key of keys) {
    const value = obj?.[key];
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }
  return fallback;
};

export const sanitizeText = (value) => {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\n/g, '\n')
    .trim();
};

export const valueToText = (value) => {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return sanitizeText(value);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => valueToText(item))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') {
    const simpleKeys = [
      'name',
      'Name',
      'title',
      'Title',
      'label',
      'Label',
      'value',
      'Value',
      'cityName',
      'CityName',
      'stateName',
      'StateName',
      'zipCode',
      'ZipCode',
      'zip',
      'Zip',
      'code',
      'Code',
    ];

    for (const key of simpleKeys) {
      if (value[key] !== undefined && value[key] !== null && value[key] !== '') {
        return valueToText(value[key]);
      }
    }

    const firstName = valueToText(value.firstName || value.FirstName);
    const lastName = valueToText(value.lastName || value.LastName);
    const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
    if (fullName) return fullName;

    return '';
  }
  return '';
};

export const normalizeDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() <= 1900) return null;
  return date;
};

export const toISODate = (value) => {
  const date = normalizeDate(value);
  if (!date) return null;
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDateTime = (value) => {
  const date = normalizeDate(value);
  if (!date) return '-';
  return date.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatDate = (value) => {
  const date = normalizeDate(value);
  if (!date) return '-';
  return date.toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

export const getPagedResults = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.results)) return payload.results;
  if (Array.isArray(payload.Results)) return payload.Results;
  return [];
};

export const getNextUrl = (payload) =>
  pickValue(payload, ['next_URL', 'Next_URL', 'nextUrl', 'NextUrl'], null);

export const getCustomerId = (customer) =>
  pickValue(customer, ['id', 'Id', 'customerId', 'CustomerId'], null);

export const getCustomerName = (customer) => {
  const firstName = pickValue(customer, ['firstName', 'FirstName'], '');
  const lastName = pickValue(customer, ['lastName', 'LastName'], '');
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
  return fullName || pickValue(customer, ['fullName', 'FullName', 'userName', 'UserName'], 'Customer');
};

export const getCustomerEmail = (customer) =>
  pickValue(customer, ['userName', 'UserName', 'email', 'Email'], '-');

export const formatPhone = (customer) => {
  const contact = customer?.contactNumber || customer?.ContactNumber || {};
  const cell = pickValue(contact, ['cell', 'Cell'], '');
  const work = pickValue(contact, ['work', 'Work'], '');
  const home = pickValue(contact, ['home', 'Home'], '');
  const text = [cell, work ? `${work} (W)` : '', home ? `${home} (H)` : '']
    .filter(Boolean)
    .join(', ');
  return text || '-';
};

export const getAppointmentStart = (item) =>
  pickValue(item, [
    'appointmentStartTime',
    'AppointmentStartTime',
    'startTime',
    'StartTime',
    'bookingStart',
    'BookingStart',
    'lastActivityDateTime',
    'LastActivityDateTime',
  ]);

export const getAppointmentJourneyDate = (item) =>
  pickValue(item, [
    'lastActivityDateTime',
    'LastActivityDateTime',
    'appointmentBookingTime',
    'AppointmentBookingTime',
    'createdOn',
    'CreatedOn',
    'appointmentStartTime',
    'AppointmentStartTime',
    'startTime',
    'StartTime',
  ]);

export const getAppointmentServiceName = (item) =>
  pickValue(item, ['serviceName', 'ServiceName', 'title', 'Title'], 'Service');

export const getAppointmentStaffName = (item) =>
  pickValue(item, ['staffName', 'StaffName'], item?.staff?.name || item?.Staff?.Name || 'Staff');

export const getAppointmentOrderId = (item) =>
  pickValue(item, ['orderId', 'OrderId', 'order_id'], null);

export const getAppointmentCancelled = (item) =>
  !!pickValue(item, ['isCancelled', 'IsCancelled'], false);

export const getNoteText = (item) =>
  sanitizeText(pickValue(item, ['note', 'Note'], ''));

export const getNoteDate = (item) =>
  pickValue(item, ['bookingStart', 'BookingStart', 'createdOn', 'CreatedOn']);

export const getPaymentAmount = (item) =>
  Number(pickValue(item, ['amountPaid', 'AmountPaid', 'amount', 'Amount'], 0) || 0);

export const getPaymentMode = (item) =>
  sanitizeText(
    pickValue(
      item,
      ['paymentModeName', 'PaymentModeName', 'mode', 'Mode'],
      item?.paymentMode?.name || item?.PaymentMode?.Name || ''
    )
  );

export const getPaymentType = (item) =>
  sanitizeText(pickValue(item, ['paymentType', 'PaymentType'], 'Payment'));

export const getPaymentDate = (item) =>
  pickValue(item, ['paidOn', 'PaidOn', 'createdOn', 'CreatedOn']);

export const getReviewDate = (item) =>
  pickValue(item, ['reviewDate', 'ReviewDate', 'createdOn', 'CreatedOn']);

export const getReviewComment = (item) =>
  sanitizeText(pickValue(item, ['comment', 'Comment'], ''));

export const getReviewReply = (item) =>
  sanitizeText(pickValue(item, ['reply', 'Reply'], ''));

export const getReviewRating = (item) =>
  Number(pickValue(item, ['rating', 'Rating'], 0) || 0);

export const getGiftCode = (item) =>
  sanitizeText(pickValue(item, ['code', 'Code'], ''));

export const getGiftSellingPrice = (item) =>
  Number(
    pickValue(item?.purchaseOption || item?.PurchaseOption, ['sellingPrice', 'SellingPrice'], 0) || 0
  );

export const getGiftBalance = (item) =>
  Number(pickValue(item, ['balance', 'Balance'], 0) || 0);

export const getGiftPurchaseDate = (item) =>
  pickValue(item, ['purchasedOn', 'PurchasedOn']);

export const getGiftExpireDate = (item) =>
  pickValue(item, ['expiresOn', 'ExpiresOn']);

export const getGiftRecipient = (item) =>
  sanitizeText(pickValue(item, ['recipientName', 'RecipientName'], ''));

export const getGiftRecipientEmail = (item) =>
  sanitizeText(pickValue(item, ['recipientEmail', 'RecipientEmail'], ''));

export const getGiftEnabled = (item) =>
  pickValue(item, ['isEnabled', 'IsEnabled'], true);

export const getGiftPaymentStatus = (item) =>
  sanitizeText(pickValue(item, ['paymentStatus', 'PaymentStatus'], ''));

export const getReviewRatingLabel = (rating) => {
  if (rating >= 100) return 'Excellent';
  if (rating >= 80) return 'Very Good';
  if (rating >= 60) return 'Good';
  if (rating >= 40) return 'Bad';
  if (rating > 0) return 'Very Bad';
  return 'Unrated';
};

export const getGiftStatusLabel = (item) => {
  const expireDate = normalizeDate(getGiftExpireDate(item));
  const isExpired = expireDate ? expireDate.getTime() < Date.now() : false;
  const isEnabled = getGiftEnabled(item);
  const paymentStatus = getGiftPaymentStatus(item);
  const balance = getGiftBalance(item);

  if (isExpired) return 'Expired';
  if (!isEnabled) return 'Void';
  if (!paymentStatus) return 'Failed';
  if (balance === 0) return 'Consumed';
  if (balance > 0) return 'Outstanding';
  return paymentStatus;
};
