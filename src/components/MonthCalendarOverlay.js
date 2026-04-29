import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Modal, Platform, TouchableOpacity, View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, withTiming, useAnimatedStyle, runOnJS } from 'react-native-reanimated';
import { CalendarList } from 'react-native-calendars';
import { useSelector } from 'react-redux';
import { getAppointmentFeedRange } from '../api/appointyClient';

const getYyyyMmDd = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getMonthRange = (year, monthIndexZeroBased) => {
  const first = new Date(year, monthIndexZeroBased, 1);
  const last = new Date(year, monthIndexZeroBased + 1, 0);
  return { start: getYyyyMmDd(first), end: getYyyyMmDd(last) };
};

const useMarkers = () => {
  const { token, tenantId } = useSelector((s) => s.auth);
  const cacheRef = useRef({});

  const fetchMonth = async (year, monthIndexZeroBased) => {
    const key = `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}`;
    if (cacheRef.current[key]) return cacheRef.current[key];
    const { start, end } = getMonthRange(year, monthIndexZeroBased);
    const data = await getAppointmentFeedRange(start, end, token, tenantId);
    const marks = {};
    for (const item of data || []) {
      const dt = item.appointmentTime || item.startTime || item.appointmentStartTime || item.StartTime;
      const parsed = new Date(dt);
      const local = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0);
      const dateKey = getYyyyMmDd(local);
      marks[dateKey] = (marks[dateKey] || 0) + 1;
    }
    cacheRef.current[key] = marks;
    return marks;
  };

  return { fetchMonth };
};

const DayCell = ({ date, state, marking, isSelected, isToday, onPress }) => {
  const hasAppointments = Boolean(marking);
  const size = 28;
  const circleStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isSelected ? '#03A9F4' : 'transparent',
    borderWidth: isToday && !isSelected ? 2 : 0,
    borderColor: '#03A9F4',
    opacity: state === 'disabled' ? 0.35 : 1,
  };

  return (
    <TouchableOpacity activeOpacity={0.8} onPress={() => onPress(date.dateString)} testID="monthcalendaroverlay-touchableopacity-1-btn">
      <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 1 }}>
        <View style={circleStyle}>
          <Text style={{ color: isSelected ? '#000' : (state === 'disabled' ? '#8a8a8f' : '#fff'), fontSize: 13, fontWeight: '600' }}>{date.day}</Text>
        </View>
        {hasAppointments && (
          <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#03A9F4', marginTop: 2 }} />
        )}
      </View>
    </TouchableOpacity>
  );
};

const MonthCalendarOverlay = ({
  visible,
  onClose,
  selectedDate,
  onSelectDate,
  onOpenQuickView,
  onOpenWeekView,
  onOpenMonthView,
}) => {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date(selectedDate || Date.now());
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [marks, setMarks] = useState({});
  const { fetchMonth } = useMarkers();
  const todayStr = useMemo(() => getYyyyMmDd(new Date()), []);

  useEffect(() => {
    const load = async () => {
      const m = await fetchMonth(currentMonth.year, currentMonth.month);
      setMarks(m);
    };
    if (visible) load();
  }, [visible, currentMonth, fetchMonth]);

  const { width, height } = Dimensions.get('window');
  const insets = useSafeAreaInsets();
  const fullScreen = width < 380;
  const MODE_ROW_HEIGHT = 52;
  const SHEET_BASE_HEIGHT = fullScreen ? 372 : 392;
  const CALENDAR_HEIGHT = SHEET_BASE_HEIGHT - MODE_ROW_HEIGHT;
  const PANEL_TOTAL_HEIGHT = Math.min(SHEET_BASE_HEIGHT + insets.top, height - 12);

  const handleDayPress = (dateString) => {
    onSelectDate(dateString);
    animateClose();
  };

  const markedDates = useMemo(() => {
    const out = {};
    Object.keys(marks || {}).forEach((d) => {
      out[d] = { appointments: marks[d] };
    });
    if (selectedDate) {
      out[selectedDate] = { ...(out[selectedDate] || {}), selected: true };
    }
    return out;
  }, [marks, selectedDate]);

  const translateY = useSharedValue(-PANEL_TOTAL_HEIGHT);

  useEffect(() => {
    if (visible) {
      translateY.value = -PANEL_TOTAL_HEIGHT;
      translateY.value = withTiming(0, { duration: 220 });
    }
  }, [visible, PANEL_TOTAL_HEIGHT]);

  const animateClose = (fromUpwardDrag = false) => {
    runOnJS(onClose)(fromUpwardDrag);
    translateY.value = withTiming(-PANEL_TOTAL_HEIGHT, { duration: 180 });
  };

  const handleQuickPress = () => {
    animateClose(false);
    if (onOpenQuickView) {
      setTimeout(() => {
        onOpenQuickView();
      }, 200);
    }
  };

  const handleWeekPress = () => {
    animateClose(false);
    if (onOpenWeekView) {
      setTimeout(() => {
        onOpenWeekView();
      }, 200);
    }
  };

  const handleMonthPress = () => {
    animateClose(false);
    if (onOpenMonthView) {
      setTimeout(() => {
        onOpenMonthView();
      }, 200);
    }
  };

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const closeGesture = Gesture.Pan()
    .onStart(() => {
      // Handle gesture start
    })
    .onUpdate((e) => {
      if (e.translationY < 0) {
        const next = Math.max(-PANEL_TOTAL_HEIGHT, e.translationY);
        translateY.value = next;
      }
    })
    .onEnd((e) => {
      const shouldClose = e.translationY < -30 || e.velocityY < -200;
      if (shouldClose) {
        runOnJS(animateClose)(true);
      } else {
        translateY.value = withTiming(0, { duration: 160 });
      }
    });

  return (
    <Modal visible={visible} transparent animationType={Platform.select({ ios: 'none', android: 'fade' })} onRequestClose={() => animateClose(false)}>
      <GestureDetector gesture={closeGesture}>
        <View style={{ flex: 1, justifyContent: 'flex-start' }}>
          <Animated.View style={[{ height: PANEL_TOTAL_HEIGHT }, sheetStyle]}>
            <View style={{ paddingTop: insets.top, height: PANEL_TOTAL_HEIGHT, backgroundColor: '#1b1b1e' }}>
              <View style={{ height: SHEET_BASE_HEIGHT }}>
                <View style={{ height: MODE_ROW_HEIGHT, alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: 12 }}>
                  <View
                    style={{
                      width: 190,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <TouchableOpacity
                      style={{ width: 60, height: 40, alignItems: 'center', justifyContent: 'center' }}
                      onPress={handleWeekPress}
                     testID="monthcalendaroverlay-touchableopacity-2-btn">
                      <Text style={{ color: '#03A9F4', fontSize: 15 }}>Week</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, height: 18, backgroundColor: '#03A9F4' }} />
                    <TouchableOpacity
                      style={{ width: 60, height: 40, alignItems: 'center', justifyContent: 'center' }}
                      onPress={handleMonthPress}
                     testID="monthcalendaroverlay-touchableopacity-3-btn">
                      <Text style={{ color: '#fff', fontSize: 15 }}>Month</Text>
                    </TouchableOpacity>
                    <View style={{ width: 1, height: 18, backgroundColor: '#03A9F4' }} />
                    <TouchableOpacity
                      style={{ width: 60, height: 40, alignItems: 'center', justifyContent: 'center' }}
                      onPress={handleQuickPress}
                     testID="monthcalendaroverlay-touchableopacity-4-btn">
                      <Text style={{ color: '#fff', fontSize: 15 }}>Quick</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={{ height: CALENDAR_HEIGHT }}>
                  <CalendarList
              current={selectedDate}
              pastScrollRange={12}
              futureScrollRange={12}
              horizontal
              pagingEnabled
              hideExtraDays={false}
              showSixWeeks={true}
              onVisibleMonthsChange={(months) => {
                if (months && months[0]) {
                  const m = months[0];
                  setCurrentMonth({ year: m.year, month: m.month - 1 });
                }
              }}
              markedDates={markedDates}
              dayComponent={({ date, state, marking }) => (
                <DayCell
                  date={date}
                  state={state}
                  marking={marking?.appointments}
                  isSelected={date.dateString === selectedDate}
                  isToday={date.dateString === todayStr}
                  onPress={handleDayPress}
                />
              )}
              theme={{
                calendarBackground: '#1b1b1e',
                dayTextColor: '#fff',
                monthTextColor: '#fff',
                todayTextColor: '#fff',
                textDisabledColor: '#8a8a8f',
                selectedDayBackgroundColor: '#03A9F4',
                selectedDayTextColor: '#000',
                arrowColor: '#fff',
                textDayFontSize: 15,
                textMonthFontSize: 20,
                textDayHeaderFontSize: 12,
                'stylesheet.calendar.main': {
                  week: { marginTop: 0, marginBottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
                  dayContainer: { flex: 1, height: 34 },
                },
              }}
              onDayPress={(d) => handleDayPress(d.dateString)}
                  />
                </View>
              </View>
            </View>
          </Animated.View>
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => animateClose(false)}
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.0)' }}
           testID="monthcalendaroverlay-touchableopacity-5-btn"/>
        </View>
      </GestureDetector>
    </Modal>
  );
};

export default MonthCalendarOverlay;
