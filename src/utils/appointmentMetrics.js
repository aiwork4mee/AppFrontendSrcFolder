const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const isCancelledAppointment = (appointment) =>
  Boolean(appointment?.isCancelled ?? appointment?.IsCancelled);

const getAppointmentCost = (appointment) =>
  toNumber(
    appointment?.cost ??
      appointment?.Cost ??
      appointment?.price ??
      appointment?.Price ??
      appointment?.appointmentCost ??
      appointment?.AppointmentCost ??
      0
  );

export const getExpectedRevenueAndTotalRecords = (appointments) => {
  const list = Array.isArray(appointments) ? appointments : [];
  const totalRecords = list.length;
  const expectedRevenue = list.reduce((sum, appointment) => {
    if (isCancelledAppointment(appointment)) return sum;
    return sum + getAppointmentCost(appointment);
  }, 0);

  return {
    totalRecords,
    expectedRevenue,
  };
};

export const formatSummaryAmount = (amount) =>
  toNumber(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

