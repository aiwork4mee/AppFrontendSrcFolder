const WEEKDAY_MAP = {
  SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3,
  THURSDAY: 4, FRIDAY: 5, SATURDAY: 6,
};

const WEEKDAY_NAMES = [
  'SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY',
];

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const extractTimeOfDay = (dateTimeStr) => {
  const timePart = String(dateTimeStr).split('T')[1] || '00:00:00';
  const [h = 0, m = 0] = timePart.split(':').map(Number);
  return (h * 3600000) + (m * 60000);
};

const doesScheduleApplyToDay = (schedule, dayOfWeek) => {
  const rr = schedule.recurringRule;
  if (!rr) return false;
  const freq = String(rr.freq || '').toUpperCase();
  if (freq === 'WEEKLY') {
    const byday = rr.byday || [];
    const targetDayName = WEEKDAY_NAMES[dayOfWeek];
    return byday.some((d) => {
      const upper = String(d).toUpperCase();
      return upper === targetDayName || WEEKDAY_MAP[upper] === dayOfWeek;
    });
  }
  if (freq === 'DAILY') return true;
  return false;
};

const getWorkingPeriodsForDay = (workSchedules, targetDate, staffIds, serviceId) => {
  const dayOfWeek = targetDate.getDay();
  const dayStartMs = startOfDay(targetDate);
  const periods = [];

  for (const ws of workSchedules) {
    const wsStaffId = ws.staffId ?? ws.StaffId ?? 0;
    const wsServiceId = ws.serviceId ?? ws.ServiceId ?? 0;

    const staffMatch = staffIds.includes(wsStaffId) || wsStaffId === 0;
    const serviceMatch = wsServiceId === serviceId || wsServiceId === 0;
    if (!staffMatch || !serviceMatch) continue;
    if (!doesScheduleApplyToDay(ws, dayOfWeek)) continue;

    const startMs = dayStartMs + extractTimeOfDay(ws.startDateTime ?? ws.StartDateTime ?? '');
    const timeDiff = extractTimeOfDay(ws.endDateTime ?? ws.EndDateTime ?? '') - extractTimeOfDay(ws.startDateTime ?? ws.StartDateTime ?? '');
    const endMs = startMs + (timeDiff > 0 ? timeDiff : 86400000);

    periods.push({
      start: startMs,
      end: endMs,
      staffId: wsStaffId,
      serviceId: wsServiceId,
    });
  }
  return periods;
};

const getBlockPeriodsForDay = (blockTimes, targetDate, staffIds) => {
  const dayOfWeek = targetDate.getDay();
  const dayStartMs = startOfDay(targetDate);
  const periods = [];

  if (!Array.isArray(blockTimes)) return periods;

  for (const bt of blockTimes) {
    const btStaffId = bt.staffId ?? bt.StaffId ?? 0;
    if (!staffIds.includes(btStaffId) && btStaffId !== 0) continue;

    const btType = String(bt.type || '').toUpperCase();

    if (btType === 'DATE') {
      const btStartDate = new Date(bt.startDateTime || bt.StartDateTime || '');
      const btEndDate = new Date(bt.endDateTime || bt.EndDateTime || bt.recurringRule?.until || '');
      if (targetDate >= new Date(btStartDate.toDateString()) &&
          targetDate <= new Date(btEndDate.toDateString())) {
        periods.push({ start: dayStartMs, end: dayStartMs + 86400000, staffId: btStaffId });
      }
      continue;
    }

    if (btType === 'TIMEOFDATE') {
      const btDate = new Date(bt.startDateTime || bt.StartDateTime || '');
      if (btDate.toDateString() !== targetDate.toDateString()) {
        const rr = bt.recurringRule;
        if (!rr || !doesScheduleApplyToDay(bt, dayOfWeek)) continue;
      }
      const startTimeMs = dayStartMs + extractTimeOfDay(bt.startDateTime || bt.StartDateTime || '');
      const endTimeMs = dayStartMs + extractTimeOfDay(bt.endDateTime || bt.EndDateTime || '');
      if (endTimeMs > startTimeMs) {
        periods.push({ start: startTimeMs, end: endTimeMs, staffId: btStaffId });
      }
      continue;
    }

    if (btType === 'TIMEOFDAY') {
      if (!doesScheduleApplyToDay(bt, dayOfWeek)) continue;
      const startTimeMs = dayStartMs + extractTimeOfDay(bt.startDateTime || bt.StartDateTime || '');
      const endTimeMs = dayStartMs + extractTimeOfDay(bt.endDateTime || bt.EndDateTime || '');
      if (endTimeMs > startTimeMs) {
        periods.push({ start: startTimeMs, end: endTimeMs, staffId: btStaffId });
      }
      continue;
    }

    // Catch-all for GOOGLE and other block types not handled above
    const rr = bt.recurringRule || {};
    const freq = String(rr.freq || '').toUpperCase();
    const byday = rr.byday || [];
    let applies = false;

    if (freq === 'NONE' || freq === '') {
      // One-time block: check if it falls on target date
      const btDate = new Date(bt.startDateTime || bt.StartDateTime || '');
      applies = btDate.toDateString() === targetDate.toDateString();
    } else if (freq === 'DAILY') {
      const btStart = new Date((bt.startDateTime || '').split('T')[0]);
      const btUntil = new Date((rr.until || '9999-01-01').split('T')[0]);
      applies = targetDate >= btStart && targetDate <= btUntil;
    } else if (freq === 'WEEKLY') {
      const dayName = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'][dayOfWeek];
      const dayMatch = byday.some((d) => String(d).toUpperCase() === dayName);
      if (dayMatch) {
        const btStart = new Date((bt.startDateTime || '').split('T')[0]);
        const btUntil = new Date((rr.until || '9999-01-01').split('T')[0]);
        applies = targetDate >= btStart && targetDate <= btUntil;
      }
    }

    if (applies) {
      const startTimeMs = dayStartMs + extractTimeOfDay(bt.startDateTime || bt.StartDateTime || '');
      const endTimeMs = dayStartMs + extractTimeOfDay(bt.endDateTime || bt.EndDateTime || '');
      if (endTimeMs > startTimeMs) {
        periods.push({ start: startTimeMs, end: endTimeMs, staffId: btStaffId });
      }
    }
  }
  return periods;
};

const getBookingsForDay = (bookedSlots, targetDate, staffIds) => {
  const dayStr = targetDate.toDateString();
  const bookings = [];

  if (!Array.isArray(bookedSlots)) return bookings;

  for (const slot of bookedSlots) {
    if (slot.isCancelled) continue;
    const slotStaffId = slot.staffId ?? slot.StaffId ?? 0;
    if (!staffIds.includes(slotStaffId) && slotStaffId !== 0) continue;

    const startDate = new Date(slot.appointmentStartTime || slot.AppointmentStartTime || '');
    if (startDate.toDateString() !== dayStr) continue;

    bookings.push({
      start: startDate.getTime(),
      end: new Date(slot.appointmentEndTime || slot.AppointmentEndTime || '').getTime(),
      staffId: slotStaffId,
      serviceId: slot.serviceId ?? slot.ServiceId ?? 0,
    });
  }
  return bookings;
};

const rangesOverlap = (s1, e1, s2, e2) =>
  (s1 <= s2 && e1 >= s2) || (s1 <= e2 && e1 >= e2) ||
  (s1 >= s2 && s1 <= e2) || (e1 >= s2 && e1 <= e2);

const slotFitsWithinPeriod = (slotStart, checkEndMs, period) =>
  slotStart >= period.start &&
  slotStart <= (period.end - 1) &&
  checkEndMs >= period.start &&
  checkEndMs <= (period.end - 1);

const toISODateTimeLocal = (ms) => {
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`;
};

export const computeQuickViewSlots = ({
  workSchedules,
  blockTimes,
  bookedSlots,
  targetDate,
  staffIds,
  service,
  currentTime,
}) => {
  const durationMin = service.durationInMinutes ?? service.DurationInMinutes ?? 30;
  const slotType = service.slotType ?? service.SlotType ?? 1;
  const slotValue = parseInt(service.slotValue ?? service.SlotValue ?? '0', 10);
  let intervalMin;
  if (slotType === 2 && slotValue > 0) {
    intervalMin = slotValue;
  } else {
    intervalMin = durationMin;
  }
  const intervalMs = intervalMin * 60000;

  const workingPeriods = getWorkingPeriodsForDay(workSchedules, targetDate, staffIds, service.id ?? service.Id);
  const blockPeriods = getBlockPeriodsForDay(blockTimes, targetDate, staffIds);
  const bookings = getBookingsForDay(bookedSlots, targetDate, staffIds);

  const slotTimesSet = new Set();
  for (const period of workingPeriods) {
    let t = period.start;
    while (t < period.end) {
      slotTimesSet.add(t);
      t += intervalMs;
    }
  }
  const slotTimes = [...slotTimesSet].sort((a, b) => a - b);

  const results = [];
  for (const slotStart of slotTimes) {
    // Web's SearchTimeIsAvailable is called with (durationInMinutes - 1) from getAvailableService,
    // so the boundary check uses duration-1 minutes, not the full duration.
    const checkEndMs = slotStart + (durationMin - 1) * 60000;

    const coveringPeriods = workingPeriods.filter((period) =>
      slotFitsWithinPeriod(slotStart, checkEndMs, period)
    );
    const inWorkingHours = coveringPeriods.length > 0;

    const candidateStaffIds = [];
    const seenStaffIds = new Set();
    for (const period of coveringPeriods) {
      const resolvedStaffIds =
        period.staffId === 0 ? staffIds : [period.staffId];
      for (const staffId of resolvedStaffIds) {
        if (staffId === null || staffId === undefined || seenStaffIds.has(staffId)) continue;
        seenStaffIds.add(staffId);
        candidateStaffIds.push(staffId);
      }
    }

    const matchedStaffIds = [];
    for (const candidateStaffId of candidateStaffIds) {
      const candidatePeriods = coveringPeriods.filter(
        (period) => period.staffId === 0 || period.staffId === candidateStaffId
      );
      const checkOverride = candidatePeriods.some(
        (period) => period.overwriteBlock && slotStart >= period.start && checkEndMs <= period.end
      );

      const isBlockedForStaff = !checkOverride && blockPeriods.some((bp) => {
        if (bp.staffId !== 0 && bp.staffId !== candidateStaffId) return false;
        return rangesOverlap(slotStart, checkEndMs - 1, bp.start, bp.end - 1);
      });

      if (isBlockedForStaff) continue;

      const isBookedForStaff = bookings.some((bk) => {
        if (bk.staffId !== 0 && bk.staffId !== candidateStaffId) return false;
        return rangesOverlap(slotStart, checkEndMs - 1, bk.start, bk.end - 1);
      });

      if (isBookedForStaff) continue;

      matchedStaffIds.push(candidateStaffId);
    }

    const isFuture = !currentTime || currentTime < slotStart;
    const matchedStaffId = matchedStaffIds[0] ?? null;
    const availabilityCount = isFuture ? matchedStaffIds.length : 0;
    const isAvailable = inWorkingHours && availabilityCount > 0;

    results.push({
      isAvailable,
      isAvailableButBlock: inWorkingHours,
      availabilityCount,
      reason: null,
      startTime: toISODateTimeLocal(slotStart),
      data: [{
        isAvailable,
        isAvailableButBlock: inWorkingHours,
        availabilityCount,
        reason: null,
        service: {
          id: service.id ?? service.Id,
          durationInMinutes: durationMin,
          slotType,
          slotValue: String(slotValue || ''),
        },
        staff: matchedStaffId,
        startTime: toISODateTimeLocal(slotStart),
      }],
    });
  }

  return results;
};

export const computeQuickViewWeek = ({
  workSchedules,
  blockTimes,
  bookedSlots,
  weekDays,
  staffIds,
  service,
  currentTime,
}) => {
  const result = {};
  for (const day of weekDays) {
    const ymd = toYmdLocal(day);
    const slots = computeQuickViewSlots({
      workSchedules,
      blockTimes,
      bookedSlots,
      targetDate: day,
      staffIds,
      service,
      currentTime,
    });
    result[ymd] = slots;
  }
  return result;
};

const toYmdLocal = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
