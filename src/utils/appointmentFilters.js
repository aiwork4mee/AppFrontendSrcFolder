const getAppointmentStatusTags = (appointment) => {
  const tags = new Set();

  const isCancelled = !!(appointment?.isCancelled ?? appointment?.IsCancelled);
  const isPaid = !!(appointment?.isPaid ?? appointment?.IsPaid);
  const isFailed = !!(appointment?.isFailed ?? appointment?.IsFailed);
  const isApprovedRaw = appointment?.isApproved ?? appointment?.IsApproved;
  const isApproved = isApprovedRaw !== undefined ? !!isApprovedRaw : true;

  if (isCancelled) {
    tags.add('CANCELLED');
    return Array.from(tags);
  }

  if (isFailed && isApproved === false) tags.add('FAILED');
  if (isApproved === false) tags.add('UNAPPROVED');
  if (isPaid) {
    tags.add('PAID');
  } else {
    tags.add('UNPAID');
  }
  if (isApproved && !isPaid) tags.add('CONFIRMED');

  return Array.from(tags);
};

export const applyAppointmentFilters = (appointments, filters) => {
  const list = Array.isArray(appointments) ? appointments : [];
  if (!filters) return list;

  const services = filters?.services || [];
  const staff = filters?.staff || [];
  const appointmentStatus = filters?.appointmentStatus || [];
  const arrivalStatus = filters?.arrivalStatus || [];

  const hasAnyFilter =
    services.length > 0 ||
    staff.length > 0 ||
    appointmentStatus.length > 0 ||
    arrivalStatus.length > 0;

  if (!hasAnyFilter) return list;

  return list.filter((apt) => {
    if (services.length > 0) {
      const serviceId = apt?.serviceId ?? apt?.Service?.id ?? apt?.Service?.Id ?? apt?.ServiceId;
      if (!services.map(String).includes(String(serviceId))) return false;
    }

    if (staff.length > 0) {
      const staffId = apt?.staffId ?? apt?.Staff?.id ?? apt?.Staff?.Id ?? apt?.StaffId;
      if (!staff.map(String).includes(String(staffId))) return false;
    }

    if (appointmentStatus.length > 0) {
      const tags = getAppointmentStatusTags(apt);
      const matches = appointmentStatus.some((selected) => tags.includes(selected));
      if (!matches) return false;
    }

    if (arrivalStatus.length > 0) {
      const statusId = apt?.arrivalStatus ?? apt?.ArrivalStatus;
      if (!arrivalStatus.map(String).includes(String(statusId))) return false;
    }

    return true;
  });
};

