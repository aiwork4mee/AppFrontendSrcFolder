import axios from 'axios';
import { encodeBase64 } from '../utils/encoding.js';

const authClient = axios.create({
  baseURL: 'https://auth.appointy.com/',
});

const apiClient = axios.create({
  baseURL: 'https://api.appointy.com/api/v1/',
});

export const loginAPI = async (username, password, role, tenantName) => {
  try {
  const params = new URLSearchParams();
  params.append('grant_type', 'password');
  params.append('username', username);
  params.append('password', password);
  params.append('client_id', 'Mobileroclient');
  params.append('client_secret', 'MobileMiami01515');
  params.append('scope', 'adminApi openid profile');

  if (role === 'Staff' && tenantName) {
    params.append('acr_values', `tenant:${tenantName} staff`);
  }

  const response = await authClient.post('/connect/token', params.toString(), {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    });
    return response.data;
  } catch (error) {
    console.error('Login failed:', error.response);
    throw error;
  }
};

export const getAppointmentFeed = async (date, token, tenantId) => {
  const response = await apiClient.get('/AppointmentFeed/', {
    params: {
      startDate: date,
      endDate: date,
      staffids: '',
      location: tenantId,
    },
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};

export const getAppointmentFeedRange = async (startDate, endDate, token, tenantId) => {
  const response = await apiClient.get('/AppointmentFeed/', {
    params: {
      startDate,
      endDate,
      staffids: '',
      location: tenantId,
    },
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};

export const getBookingFeedNotifications = async (
  token,
  tenantId,
  { offset = 0, limit = 10, nextUrl = null } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const response = await apiClient.get('/AppointmentFeed/1/', {
    params: {
      offset,
      limit,
      location: tenantId,
    },
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};

export const getNotificationCounts = async (token, tenantId) => {
  const response = await apiClient.get('/notifications', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export default apiClient;

export const getServices = async (token, tenantId) => {
  const response = await apiClient.get('/services', {
    params: { 
      expand: 'image',
      location: tenantId 
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getStaff = async (token, tenantId) => {
  const response = await apiClient.get('/staff', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomers = async (token, tenantId, { offset = 0, limit = 100, nextUrl = null, sort = 'CREATEDON' } = {}) => {
  try {
    let response;
    if (nextUrl) {
      console.log('[customers] GET customers(nextUrl) start', { nextUrl });
      response = await apiClient.get(nextUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } else {
      console.log('[customers] GET /customers start', { tenantId, offset, limit, sort });
      response = await apiClient.get('/customers', {
        params: { location: tenantId, offset, limit, sort },
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    console.log('[customers] GET customers success', {
      status: response?.status,
      count: response?.data?.results?.length,
      totalRecord: response?.data?.totalRecord,
      hasNext: !!response?.data?.next_URL,
    });
    return response.data;
  } catch (error) {
    console.log('[customers] GET customers failed', {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
    });
    throw error;
  }
};

export const searchCustomers = async (token, tenantId, searchText, { offset = 0, limit = 100 } = {}) => {
  const response = await apiClient.get('/customers/search', {
    params: {
      searchtext: searchText,
      offset,
      limit,
      location: tenantId,
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerById = async (customerId, token, tenantId) => {
  const response = await apiClient.get(`/customers/${customerId}`, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerAppointments = async (
  customerId,
  token,
  tenantId,
  {
    offset = 0,
    limit = 20,
    type = 0,
    startDate,
    endDate,
    nextUrl = null,
  } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const params = {
    offset,
    limit,
    type,
    location: tenantId,
  };

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;

  const response = await apiClient.get(`/AppointmentFeed/Customers/${customerId}/`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerNotes = async (
  customerId,
  token,
  tenantId,
  { offset = 0, limit = 20, nextUrl = null } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const response = await apiClient.get(`/Reports/Customer/${customerId}/note/`, {
    params: {
      offset,
      limit,
      location: tenantId,
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerReviews = async (
  customerId,
  token,
  tenantId,
  { offset = 0, limit = 20, startDate, endDate, nextUrl = null } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const params = {
    offset,
    limit,
    location: tenantId,
  };
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;

  const response = await apiClient.get(`/Reviews/Customers/${customerId}/`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerGiftCertificates = async (
  customerId,
  token,
  tenantId,
  { offset = 0, limit = 20, startDate, endDate, nextUrl = null } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const params = {
    offset,
    limit,
    location: tenantId,
  };
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;

  const response = await apiClient.get(`/giftcertificates/purchases/Customers/${customerId}/`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerPayments = async (
  customerId,
  token,
  tenantId,
  { offset = 0, limit = 100, startDate, endDate, nextUrl = null } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const params = {
    offset,
    limit,
    location: tenantId,
  };
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;

  const response = await apiClient.get(`/Payments/Customers/${customerId}/`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCustomerJourneyBatch = async (
  customerId,
  token,
  tenantId,
  { startDate, endDate } = {}
) => {
  const [appointmentsRes, paymentsRes, reviewsRes, giftRes] = await Promise.allSettled([
    getCustomerAppointments(customerId, token, tenantId, { offset: 0, limit: 100, startDate, endDate }),
    getCustomerPayments(customerId, token, tenantId, { offset: 0, limit: 100 }),
    getCustomerReviews(customerId, token, tenantId, { offset: 0, limit: 20 }),
    getCustomerGiftCertificates(customerId, token, tenantId, { offset: 0, limit: 20 }),
  ]);

  const results = { appointmentsRes, paymentsRes, reviewsRes, giftRes };
  Object.entries(results).forEach(([key, res]) => {
    if (res.status === 'rejected') console.warn('[Journey batch] rejected:', key, res.reason);
  });

  return {
    appointments: appointmentsRes.status === 'fulfilled' ? appointmentsRes.value : null,
    payments: paymentsRes.status === 'fulfilled' ? paymentsRes.value : null,
    reviews: reviewsRes.status === 'fulfilled' ? reviewsRes.value : null,
    giftCertificates: giftRes.status === 'fulfilled' ? giftRes.value : null,
    errors: [
      appointmentsRes,
      paymentsRes,
      reviewsRes,
      giftRes,
    ].filter((res) => res.status === 'rejected').map((res) => res.reason),
  };
};

export const updateCustomerPrivateNote = async (customerId, noteText, token, tenantId) => {
  const response = await apiClient.patch(
    `/Customers/${customerId}`,
    {
      action: 'replace',
      field: 'note',
      value: noteText,
    },
    {
      params: { location: tenantId },
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );
  return response.data;
};

export const getAppointmentStatusList = async (token, tenantId) => {
  const response = await apiClient.get('/appointmentstatus', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const updateArrivalStatus = async (appointmentId, statusId, token, tenantId) => {
  const response = await apiClient.put(
    `/appointments/${appointmentId}/status/${statusId}`,
    null,
    {
      params: { location: tenantId },
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return response.data;
};

export const getAvailableTimes = async (serviceId, staffId, date, token, tenantId) => {
  const response = await apiClient.get('/availabletimes/', {
    params: {
      serviceId,
      staffId,
      date,
      location: tenantId
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getAvailableEndTimes = async (appointmentId, staffId, serviceId, date, token, tenantId) => {
  const response = await apiClient.get('/availabletimes/', {
    params: {
      appointment: appointmentId,
      staff: staffId,
      service: serviceId,
      date,
      location: tenantId,
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const createAppointment = async (appointmentData, token, tenantId) => {
  console.log('📤 Creating appointment - Payload:', JSON.stringify(appointmentData, null, 2));
  try {
    const response = await apiClient.post('/orders', appointmentData, {
      params: { location: tenantId },
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log('✅ Appointment created successfully:', JSON.stringify(response.data, null, 2));
    return response.data;
  } catch (error) {
    console.error('❌ Appointment creation failed:', error.response?.status, error.response?.statusText);
    console.error('📝 Error details:', JSON.stringify(error.response?.data, null, 2));
    console.error('📤 Request payload was:', JSON.stringify(appointmentData, null, 2));
    throw error;
  }
};

export const approveAppointment = async (orderId, sendEmail, token, tenantId) => {
  const response = await apiClient.put(`/orders/${orderId}/approve`, {
    OrderId: orderId,
    mail: sendEmail
  }, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getUserInfo = async (token) => {
  const response = await authClient.get('/connect/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getBusinessProfile = async (token, tenantId) => {
  const response = await apiClient.get('/business', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const updateBusinessProfile = async (profileData, token, tenantId) => {
  const response = await apiClient.put('/business', profileData, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  return response.data;
};

export const uploadBusinessLogo = async (imageUri, token, tenantId) => {
  function generateGuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  const fieldGuid = generateGuid();
  const filenameGuid = generateGuid();
  const formData = new FormData();

  const fileData = {
    uri: imageUri,
    name: filenameGuid + '.jpg',
    type: 'image/jpeg',
  };

  formData.append(fieldGuid, fileData);

  const uploadClient = axios.create({
    baseURL: 'https://api.appointy.com/api/v1/',
  });

  const response = await uploadClient.post('/business/Image/Logo', formData, {
    params: { location: tenantId },
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
    },
  });

  return response.data;
};

export const uploadCustomerProfileImage = async (customerId, imageUri, token, tenantId) => {
  function generateGuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  const formData = new FormData();
  const fileData = {
    uri: imageUri,
    name: `${generateGuid()}.jpg`,
    type: 'image/jpeg',
  };

  formData.append('CustomerImage', fileData);

  const response = await apiClient.post(`/Customers/${customerId}/Image`, formData, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });

  return response.data;
};

export const getOrderDetails = async (orderId, token, tenantId) => {
  const response = await apiClient.get(`/orders/${orderId}`, {
    params: { 
      expand: 'service,staff,customer',
      location: tenantId 
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const updateAppointmentCustomer = async (orderId, customerId, token, tenantId) => {
  const response = await apiClient.put(`/orders/${orderId}/Customers/${customerId}`, null, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getPaymentOptions = async (token, tenantId) => {
  const response = await apiClient.get('/paymentoptions', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getPaymentModes = async (token, tenantId) => {
  const response = await apiClient.get('/paymentmodes', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getOrderPayments = async (
  orderId,
  token,
  tenantId,
  { offset = 0, limit = 100, nextUrl = null } = {}
) => {
  if (nextUrl) {
    const response = await apiClient.get(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }

  const response = await apiClient.get(`/payments/orders/${orderId}`, {
    params: { offset, limit, location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const processOfflinePayment = async (paymentData, token, tenantId) => {
  const { orderId, ...paymentDetails } = paymentData;
  
  // Default values for offline payment
  const payload = {
    orderId,
    gatewayId: 99, // Offline payment gateway
    ...paymentDetails,
    giftcertificateCode: paymentDetails.giftcertificateCode || '',
    isPos: paymentDetails.isPos || false
  };
  
  const response = await apiClient.put(`/orders/${orderId}/Payment`, payload, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  
  return response.data;
};

 export const getBusinessSettings = async (token, tenantId) => {
   const response = await apiClient.get('/business/Settings', {
     params: { location: tenantId },
     headers: { Authorization: `Bearer ${token}` },
   });
   return response.data;
 };

 export const updateAppointmentNote = async (orderId, noteText, token, tenantId) => {
   const response = await apiClient.patch(
     `/orders/${orderId}`,
     {
       action: 'replace',
       field: 'note',
       value: noteText,
     },
     {
       params: { location: tenantId },
       headers: {
         Authorization: `Bearer ${token}`,
         'Content-Type': 'application/json',
       },
     }
   );
   return response.data;
 };

// Square Payment API – both steps use payments.appointy.com (old app used one base for both)
const paymentsClient = axios.create({
  baseURL: 'https://payments.appointy.com/',
});

export const initializeSquarePayment = async (paymentData, token, tenantId) => {
  const payload = {
    ...paymentData,
    gatewayId: 5,
    paymentModeId: 14,
    giftcertificateCode: paymentData.giftcertificateCode || '',
    isPos: true
  };
  const requestConfig = {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  };
  console.log('[Square] initializeSquarePayment request', { payload, params: requestConfig.params, baseURL: paymentsClient.defaults.baseURL });
  try {
    const response = await paymentsClient.post('payments/morder', payload, requestConfig);
    return response.data;
  } catch (error) {
    console.error('[Square] initializeSquarePayment error', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status,
      requestPayload: payload,
      requestParams: requestConfig.params,
    });
    throw error;
  }
};

export const completeSquarePayment = async (paymentResult, token, tenantId) => {
  const config = {
    params: { business: tenantId, location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  };
  console.log('[Square] completeSquarePayment request', {
    payload: paymentResult,
    params: config.params,
    baseURL: paymentsClient.defaults.baseURL,
  });
  try {
    const response = await paymentsClient.post('payments/square/POSProceed', paymentResult, config);
    return response.data;
  } catch (error) {
    console.error('[Square] completeSquarePayment error', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status,
      requestPayload: paymentResult,
    });
    throw error;
  }
};

export const refundOrderPayment = async (paymentId, token) => {
  const response = await paymentsClient.post(
    'payments/refund',
    { paymentId },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return response.data;
};

export const cancelAppointment = async (appointmentId, sendEmail, token, tenantId) => {
  const response = await apiClient.put(`/appointments/${appointmentId}/cancel`, {
    mail: sendEmail,
    sms: false
  }, {
    params: { location: tenantId },
    headers: { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const requestReview = async (appointmentId, token, tenantId) => {
  const response = await apiClient.post(`/Appointments/${appointmentId}/RequestReview`, null, {
    params: { location: tenantId },
    headers: { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const rescheduleAppointment = async (appointmentId, rescheduleData, token, tenantId) => {
  const response = await apiClient.put(`/appointments/${appointmentId}`, rescheduleData, {
    params: { location: tenantId },
    headers: { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const getProfessions = async (token) => {
  const response = await apiClient.get('/professions', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCountries = async (token, tenantId) => {
  const response = await apiClient.get('/countries', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getStates = async (countryId, token, tenantId) => {
  const response = await apiClient.get('/State', {
    params: { location: tenantId, countryId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getCities = async (stateId, token, tenantId) => {
  const response = await apiClient.get('/Cities', {
    params: { location: tenantId, stateId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getTimezones = async (token, tenantId) => {
  const response = await apiClient.get('/timezones', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const createCustomer = async (customerData, token, tenantId) => {
  const response = await apiClient.post('/customers', customerData, {
    params: { location: tenantId },
    headers: { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const updateCustomer = async (customerId, customerData, token, tenantId) => {
  const response = await apiClient.put(`/customers/${customerId}`, customerData, {
    params: { location: tenantId },
    headers: { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const getBlockTimes = async (startDate, endDate, token, tenantId, type = null) => {
  const params = {
    startDate,
    endDate,
    location: tenantId
  };
  if (type) {
    params.type = type;
  }
  const response = await apiClient.get('/blocktimes', {
    params,
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getFutureUnavailabilityByStaff = async (staffId, token, tenantId) => {
  const normalizedStaffId = String(staffId ?? "").trim();
  if (!normalizedStaffId) return [];

  const endpoints = [
    "/blocktimes/DATE/",
    "/blocktimes/TIMEOFDATE/",
    "/blocktimes/Calendar/ALL",
  ];

  const responses = await Promise.all(
    endpoints.map((endpoint) =>
      apiClient.get(endpoint, {
        params: {
          staffId: normalizedStaffId,
          offset: 0,
          limit: 500,
          location: tenantId,
        },
        headers: { Authorization: `Bearer ${token}` },
      }),
    ),
  );

  const allBlocks = responses.flatMap((response) => {
    const data = response?.data;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data)) return data;
    return [];
  });

  const seen = new Set();
  return allBlocks.filter((block) => {
    const id = String(block?.id ?? block?.Id ?? "");
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

export const getAllBlockTimesForStaff = async (staffIds, token, tenantId) => {
  const endpoints = [
    '/blocktimes/DATE/',
    '/blocktimes/TIMEOFDATE/',
    '/blocktimes/TIMEOFDAY/',
    '/blocktimes/Calendar/ALL',
  ];
  const idsToFetch = [...new Set([...staffIds.map(String), '0'])];
  const requests = idsToFetch.flatMap((staffId) =>
    endpoints.map((endpoint) =>
      apiClient.get(endpoint, {
        params: { staffId, offset: 0, limit: 500, location: tenantId },
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => ({ data: [] }))
    )
  );
  const responses = await Promise.all(requests);
  const allBlocks = responses.flatMap((r) => {
    const data = r?.data;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data)) return data;
    return [];
  });
  const seen = new Set();
  return allBlocks.filter((b) => {
    const id = String(b?.id ?? b?.Id ?? '');
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

export const createBlockTime = async (blockData, token, tenantId) => {
  const response = await apiClient.post('/blocktimes', [blockData], {
    params: { location: tenantId },
    headers: { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const deleteBlockTimes = async (ids, type, token, tenantId) => {
  const idsParam = Array.isArray(ids) ? ids.join(',') : ids;
  // API returns type as "GOOGLE" but delete endpoint expects "CALENDAR"
  const blockType = (type === 'GOOGLE' ? 'CALENDAR' : type) || 'DATE';
  const response = await apiClient.delete(`/blocktimes/${blockType}`, {
    params: { 
      ids: idsParam,
      location: tenantId 
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const validateGiftCertificate = async (code, token, tenantId) => {
  const response = await apiClient.get(`/giftcertificates/${code}/purchases`, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const verifyDealCode = async (code, token, tenantId) => {
  try {
    const response = await apiClient.get('/deals', {
      params: { code },
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (_e) {
    const response = await apiClient.get('/deals', {
      params: { code, location: tenantId },
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data;
  }
};

export const createCustomStatus = async (statusName, token, tenantId) => {
  const response = await apiClient.post('/appointmentstatus', {
    status: statusName,
    isCustom: true
  }, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const deleteCustomStatus = async (statusId, token, tenantId) => {
  const response = await apiClient.delete(`/appointmentstatus/${statusId}`, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getIntakeFormForService = async (serviceId, token, tenantId) => {
  const response = await apiClient.get('/intakeform/', {
    params: {
      serviceId: serviceId,
      location: tenantId
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getAllIntakeForms = async (token, tenantId) => {
  const response = await apiClient.get('/intakeform', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const updateIntakeForms = async (intakeFormSubmit, token, tenantId) => {
  const response = await apiClient.put('/intakeform', intakeFormSubmit, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const getCustomerCustomData = async (customerId, token, tenantId) => {
  const response = await apiClient.get(`/customers/${customerId}/customData`, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getAllReviews = async (token, tenantId, offset = 0, limit = 10) => {
  const response = await apiClient.get('/Reviews/', {
    params: {
      offset: offset,
      limit: limit,
      type: 1,
      location: tenantId
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const replyToReview = async (reviewId, replyText, token, tenantId) => {
  const response = await apiClient.patch(`/Reviews/${reviewId}/reply`, {
    action: 'replace',
    field: 'reply',
    value: replyText
  }, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const getResources = async (token, tenantId) => {
  const response = await apiClient.get('/Resources', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const createResource = async (resourceData, token, tenantId) => {
  const response = await apiClient.post('/Resources', resourceData, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const updateResources = async (resourcesList, token, tenantId) => {
  const response = await apiClient.put('/Resources', resourcesList, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const deleteResource = async (resourceId, token, tenantId) => {
  const resourceIds = Array.isArray(resourceId) ? resourceId : [resourceId];
  const idsQuery = resourceIds
    .map((id) => `ids=${encodeURIComponent(id)}`)
    .join('&');
  const url = `/Resources?${idsQuery}&location=${encodeURIComponent(tenantId)}`;
  const response = await apiClient.delete(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getPostalCodes = async (token, tenantId) => {
  const response = await apiClient.get('/PostalCodes', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const createPostalCode = async (postalCodeData, token, tenantId) => {
  const response = await apiClient.post('/PostalCodes', postalCodeData, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const updatePostalCodes = async (postalCodesList, token, tenantId) => {
  const response = await apiClient.put('/PostalCodes', postalCodesList, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const deletePostalCode = async (postalCodeId, token, tenantId) => {
  const postalCodeIds = Array.isArray(postalCodeId) ? postalCodeId : [postalCodeId];
  const idsQuery = postalCodeIds
    .map((id) => `ids=${encodeURIComponent(id)}`)
    .join('&');
  const url = `/PostalCodes?${idsQuery}&location=${encodeURIComponent(tenantId)}`;
  const response = await apiClient.delete(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getWorkSchedules = async (token, tenantId, type = 'REGULAR') => {
  const response = await apiClient.get(`/WorkSchedules/${type}`, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getWorkSchedulesByDateRange = async (startDate, endDate, token, tenantId) => {
  const response = await apiClient.get('/workschedules/', {
    params: { startdate: startDate, enddate: endDate, location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getBookedSlots = async (startDate, endDate, token, tenantId) => {
  const response = await apiClient.get('/BookedSlots/', {
    params: { startdate: startDate, enddate: endDate, staffid: 0, location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getTaxes = async (token, tenantId) => {
  const response = await apiClient.get('/taxes', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const createTax = async (taxData, token, tenantId) => {
  const payload = {
    Name: taxData.Name ?? taxData.name,
    Percentage: taxData.Percentage ?? taxData.percent ?? taxData.percentage,
    isCustom: taxData.isCustom ?? true,
  };
  const response = await apiClient.post('/taxes', payload, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const deleteTax = async (taxId, token, tenantId) => {
  const response = await apiClient.delete(`/taxes/${taxId}`, {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const getAddOns = async (token, tenantId) => {
  const response = await apiClient.get('/AddOns', {
    params: { location: tenantId },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const createAddOn = async (addOnData, token, tenantId) => {
  const response = await apiClient.post('/AddOns', addOnData, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const updateAddOn = async (addOnId, addOnData, token, tenantId) => {
  const payload = {
    ...addOnData,
    id: addOnData.id ?? addOnId
  };
  const response = await apiClient.put('/AddOns', payload, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
  });
  return response.data;
};

export const deleteAddOn = async (addOnId, token, tenantId) => {
  const response = await apiClient.delete(`/AddOns?ids=${addOnId}&location=${tenantId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};


export const updateStaff = async (staffData, token, tenantId) => {
  const response = await apiClient.put(`/staff/${staffData.id}`, staffData, {
    params: { location: tenantId },
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  return response.data;
};

export const getRecurringAvailableTimes = async (recurringModel, token, tenantId) => {
  const jsonStr = JSON.stringify(recurringModel);
  const base64Str = encodeBase64(jsonStr);
  
  const response = await apiClient.get('/AvailableTimes/', {
    params: {
      recurringAvailabilityStr: base64Str,
      location: tenantId
    },
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};
