import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, Text, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator, ImageBackground, Animated, Dimensions } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Gesture, GestureDetector, GestureHandlerRootView, Directions } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { fetchAppointments, selectFilteredAppointments, selectGroupedAppointments } from '../store/appointmentSlice';
import { loadBackgroundImage } from '../store/backgroundSlice';
import AppointmentCard from '../components/AppointmentCard';
import GroupAppointmentCard from '../components/GroupAppointmentCard';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import { getBusinessInitials } from '../utils/businessUtils';
import MonthCalendarOverlay from '../components/MonthCalendarOverlay';
import FilterOverlay from '../components/FilterOverlay';
import EmptyDayComponent from '../components/EmptyDayComponent';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const LEGACY_PRIMARY_TEAL = '#17A2C4';

const HomeScreen = ({ navigation }) => {
  const drawer = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { isLoading, error, filters } = useSelector((state) => state.appointments);
  const { currencySymbol, currencyCulture } = useSelector((state) => state.business);
  const filteredAppointments = useSelector(selectFilteredAppointments);
  const appointments = useSelector(selectGroupedAppointments);
  const { businessProfile, user } = useSelector((state) => state.auth);
  const isStaff = user?.role === 'Staff';
  const { customBackgroundUri } = useSelector((state) => state.background);
  const [isCalendarVisible, setIsCalendarVisible] = useState(false);
  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const qaAnim = React.useRef(new Animated.Value(0)).current;
  const flatListRef = useRef(null);
  const insets = useSafeAreaInsets();
  const bottomOffset = 40 + insets.bottom;
  const quickBottomOffset = 100 + insets.bottom;

  const businessInitials = businessProfile?.businessName 
    ? getBusinessInitials(businessProfile.businessName) 
    : '';

  const accentColor = LEGACY_PRIMARY_TEAL;

  const toLocalYmd = (date) => {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const toDateFromYmd = (dateString) => {
    if (!dateString) return null;
    const [y, m, d] = dateString.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 0, 0, 0);
  };

  const [currentDate, setCurrentDate] = useState(() => {
    const nextDate = toDateFromYmd(route.params?.date);
    return nextDate || new Date();
  });

  const isToday = () => {
    const today = new Date();
    return toLocalYmd(currentDate) === toLocalYmd(today);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  useEffect(() => {
    const dateString = toLocalYmd(currentDate);
    dispatch(fetchAppointments(dateString));
    dispatch(loadBackgroundImage());
  }, [dispatch, currentDate]);

  useEffect(() => {
    const nextDate = toDateFromYmd(route.params?.date);
    if (!nextDate) return;
    setCurrentDate((prev) => {
      if (!prev) return nextDate;
      return toLocalYmd(prev) === toLocalYmd(nextDate) ? prev : nextDate;
    });
  }, [route.params?.date]);

  // Refresh appointments when screen comes into focus (after updating appointment details)
  useFocusEffect(
    React.useCallback(() => {
      const dateString = toLocalYmd(currentDate);
      dispatch(fetchAppointments(dateString));
    }, [dispatch, currentDate])
  );

  const swipeCooldownMs = 500;
  const lastSwipeAtRef = useRef(0);

  const changeDate = (days) => {
    const now = Date.now();
    if (now - lastSwipeAtRef.current < swipeCooldownMs) return;
    lastSwipeAtRef.current = now;

    setCurrentDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const openCalendar = () => setIsCalendarVisible(true);
  const closeCalendar = (fromUpwardDrag = false) => {
    setIsCalendarVisible(false);
    if (fromUpwardDrag && flatListRef.current) {
      // Add a delay to ensure calendar starts closing first
      setTimeout(() => {
	        try {
	          const { height: SCREEN_HEIGHT } = Dimensions.get('window');
	          const INITIAL_VISIBLE_HEIGHT = 200;
	          const BOTTOM_CONTROLS_SPACE = 120;
	          const topPad = Math.max(0, SCREEN_HEIGHT - (INITIAL_VISIBLE_HEIGHT + BOTTOM_CONTROLS_SPACE));

	          flatListRef.current.scrollToOffset({ offset: topPad, animated: true });
	        } catch (_error) {
	          // Handle scrolling errors silently
	        }
	      }, 200);
	    }
	  };
  const handleSelectDate = (dateString) => {
    const [y, m, d] = dateString.split('-').map(Number);
    const next = new Date(y, m - 1, d, 0, 0, 0);
    setCurrentDate(next);
  };

  const openFilter = () => setIsFilterVisible(true);
  const closeFilter = () => setIsFilterVisible(false);
  const openWeekView = () => navigation.navigate('WeekView', { date: selectedDateString });
  const openMonthView = () => navigation.navigate('MonthView', { date: selectedDateString });
  const openQuickView = () => navigation.navigate('QuickView', { date: selectedDateString });

  // Calculate total active filter count
  const activeFilterCount =
    (filters.services?.length || 0) +
    (filters.staff?.length || 0) +
    (filters.appointmentStatus?.length || 0) +
    (filters.arrivalStatus?.length || 0);

  const expectedRevenue = useMemo(() => {
    return (filteredAppointments || []).reduce((sum, appointment) => {
      if (appointment?.isCancelled || appointment?.IsCancelled) {
        return sum;
      }

      const rawCost =
        appointment?.cost ??
        appointment?.Cost ??
        appointment?.price ??
        appointment?.Price ??
        appointment?.service?.price ??
        appointment?.Service?.price ??
        appointment?.Service?.Price ??
        0;

      const cost = Number(rawCost);
      return Number.isFinite(cost) ? sum + cost : sum;
    }, 0);
  }, [filteredAppointments]);

  const formattedExpectedRevenue = useMemo(() => {
    return expectedRevenue.toLocaleString(currencyCulture || undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }, [currencyCulture, expectedRevenue]);

  const handleAddAppointment = () => {
    navigation.navigate('CreateAppointment', { date: selectedDateString });
  };

  const handleRefresh = () => {
    const dateString = toLocalYmd(currentDate);
    dispatch(fetchAppointments(dateString));
  };

  const swipeLeftGesture = Gesture.Fling()
    .direction(Directions.LEFT)
    .onEnd(() => runOnJS(changeDate)(1));

  const swipeRightGesture = Gesture.Fling()
    .direction(Directions.RIGHT)
    .onEnd(() => runOnJS(changeDate)(-1));


  const lastOffsetY = useRef(0);
  const swipeGesture = Gesture.Simultaneous(swipeLeftGesture, swipeRightGesture);

  const renderContent = () => {
    if (isLoading) {
      return <ActivityIndicator size="large" color="#0000ff" />;
    }

    if (error) {
      return <Text>Error: {error}</Text>;
    }

    const { height: SCREEN_HEIGHT } = Dimensions.get('window');
    const INITIAL_VISIBLE_HEIGHT = 200;
    const BOTTOM_CONTROLS_SPACE = 120; // fab + hamburger clearance
    const topPad = Math.max(0, SCREEN_HEIGHT - (INITIAL_VISIBLE_HEIGHT + BOTTOM_CONTROLS_SPACE));

    const onScrollBeginDrag = (e) => {
      const y = e.nativeEvent.contentOffset.y;
      lastOffsetY.current = y;
      if (isCalendarVisible) {
        closeCalendar();
      }
    };

    const onScrollEndDrag = (e) => {
      const y = e.nativeEvent.contentOffset.y;
      if (!isCalendarVisible && y <= -40) {
        openCalendar();
      }
    };

    const emptyContentStyle = appointments && appointments.length === 0
      ? { paddingTop: Math.max(50, topPad - 150), paddingBottom: 200 }
      : { paddingTop: topPad, paddingBottom: 200 };

    return (
      <FlatList
        ref={flatListRef}
        style={styles.appointmentList}
        data={appointments}
        renderItem={({ item }) => {
          if (item.isGroup) {
            return <GroupAppointmentCard group={item} />;
          }
          return <AppointmentCard appointment={item} />;
        }}
        keyExtractor={(item) => (item.isGroup ? item.groupKey : (item.Id || item.id || item.appointmentId || Math.random()).toString())}
        contentContainerStyle={emptyContentStyle}
        onScrollBeginDrag={onScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        bounces
        alwaysBounceVertical
        ListHeaderComponent={
          <View>
            <View style={styles.actionBar}>
              <TouchableOpacity style={styles.actionButton} onPress={handleRefresh} testID="homescreen-touchableopacity-1-btn">
                <Ionicons name="refresh" size={20} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={openFilter} testID="homescreen-touchableopacity-2-btn">
                <Ionicons name="funnel-outline" size={20} color="#fff" />
                {activeFilterCount > 0 && (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
            {!isStaff && (
              <View style={styles.expectedRevenueRow}>
                <Text style={styles.expectedRevenueLabel}>Expected Revenue:</Text>
                <Text style={styles.expectedRevenueAmount}>{currencySymbol}{formattedExpectedRevenue}</Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <EmptyDayComponent
            onAddAppointment={handleAddAppointment}
          />
        }
      />
    );
  };

  const monthDay = `${currentDate.toLocaleString('default', { month: 'long' }).toUpperCase()} ${currentDate.getDate()}`;
  const weekday = currentDate.toLocaleString('default', { weekday: 'long' }).toUpperCase();
  const selectedDateString = toLocalYmd(currentDate);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GestureDetector gesture={swipeGesture}>
        <View style={{ flex: 1 }} collapsable={false}>
          <ImageBackground source={backgroundSource} style={styles.container} resizeMode="cover">
            <SafeAreaView edges={['top']} style={styles.headerSafe}>
              <View style={styles.headerGestureArea}>
                <View style={styles.header}>
                  <View>
                    <Text style={styles.monthDayText}>{monthDay}</Text>
                    <Text style={styles.weekdayText}>{weekday}</Text>
                  </View>
                  <TouchableOpacity style={styles.calendarIcon} onPress={openCalendar} testID="homescreen-touchableopacity-3-btn">
                    <Ionicons name="calendar-outline" size={24} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            </SafeAreaView>
            
            {businessInitials && (
              <View style={styles.businessCircle} pointerEvents="none">
                <Text style={styles.businessInitials}>{businessInitials}</Text>
              </View>
            )}
            
            <View style={[styles.appointmentContainer, { bottom: insets.bottom }]}>
              {renderContent()}
            </View>
            
             {isQuickOpen && (
               <>
                 <TouchableOpacity 
                   style={styles.fullscreenDim} 
                   activeOpacity={1}
                   onPress={() => {
                     Animated.timing(qaAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setIsQuickOpen(false));
                   }}
                  testID="homescreen-touchableopacity-4-btn">
                   <Animated.View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', opacity: qaAnim }} />
                 </TouchableOpacity>
                 <Animated.View style={[styles.quickContainer, { bottom: quickBottomOffset, opacity: qaAnim, transform: [{ translateY: qaAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]} pointerEvents="box-none">
                <View style={styles.quickRow}>
                  <View style={styles.quickLabel}><Text style={styles.quickLabelText}>Future Unavailability</Text></View>
                  <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('FutureUnavailability')} testID="homescreen-touchableopacity-5-btn">
                    <Ionicons name="ban" size={22} color="#fff" />
                  </TouchableOpacity>
                </View>
                <View style={styles.quickRow}>
                  <View style={styles.quickLabel}><Text style={styles.quickLabelText}>Add Appointment</Text></View>
                  <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('CreateAppointment', { date: selectedDateString })} testID="homescreen-touchableopacity-6-btn">
                    <Ionicons name="add" size={22} color="#fff" />
                  </TouchableOpacity>
                </View>
                </Animated.View>
              </>
            )}

            <TouchableOpacity
              style={[styles.fab, { backgroundColor: accentColor, bottom: bottomOffset }]}
              onPress={() => {
                if (isQuickOpen) {
                  Animated.timing(qaAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setIsQuickOpen(false));
                } else {
                  setIsQuickOpen(true);
                  Animated.timing(qaAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
                }
              }}
             testID="homescreen-touchableopacity-7-btn">
              <Text style={styles.fabText}>{isQuickOpen ? '×' : '+'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.hamburger, { bottom: bottomOffset }]} onPress={() => drawer.openDrawer()} testID="homescreen-touchableopacity-8-btn">
              <Ionicons name="menu" size={28} color={accentColor} />
            </TouchableOpacity>

            {!isToday() && (
              <TouchableOpacity style={[styles.todayPill, { backgroundColor: accentColor, bottom: bottomOffset }]} onPress={goToToday} testID="homescreen-touchableopacity-9-btn">
                <Text style={styles.todayPillText}>Today</Text>
              </TouchableOpacity>
            )}

            <MonthCalendarOverlay
              visible={isCalendarVisible}
              onClose={closeCalendar}
              selectedDate={selectedDateString}
              onSelectDate={handleSelectDate}
              onOpenWeekView={openWeekView}
              onOpenMonthView={openMonthView}
              onOpenQuickView={openQuickView}
            />

            <FilterOverlay
              visible={isFilterVisible}
              onClose={closeFilter}
            />
          </ImageBackground>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Background image handles the visual; no solid color needed
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 20,
    paddingHorizontal: 15,
  },
  monthDayText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  weekdayText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    lineHeight: 28,
  },
  revenueCard: {
    backgroundColor: 'white',
    padding: 20,
    margin: 15,
    borderRadius: 10,
  },
  appointmentCard: {
    backgroundColor: 'white',
    padding: 20,
    margin: 15,
    marginTop: 0,
    borderRadius: 10,
  },
  fab: {
    position: 'absolute',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    right: 20,
    bottom: 40,
    backgroundColor: LEGACY_PRIMARY_TEAL,
    borderRadius: 24,
    elevation: 8,
    zIndex: 20,
  },
  fabText: {
    fontSize: 26,
    color: 'white',
  },
  hamburger: {
    position: 'absolute',
    left: 20,
    bottom: 40,
    zIndex: 10,
  },
  calendarIcon: {
    marginTop: 20,
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: LEGACY_PRIMARY_TEAL,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '600',
  },
  expectedRevenueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000',
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    borderRadius: 4,
  },
  expectedRevenueLabel: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  expectedRevenueAmount: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  businessCircle: {
     position: 'absolute',
     top: '35%',
     alignSelf: 'center',
     width: 100,
     height: 100,
     borderRadius: 50,
     borderWidth: 2,
     borderColor: '#C8C8C8',
     backgroundColor: 'rgba(255, 255, 255, 0.1)',
     alignItems: 'center',
     justifyContent: 'center',
     zIndex: 1,
   },
   businessInitials: {
     fontSize: 48,
     color: '#fff',
     fontFamily: 'BRADHITC',
   },
  appointmentContainer: {
    position: 'absolute',
    top: 140,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  appointmentList: {
    flex: 1,
  },
  headerGestureArea: {
    paddingBottom: 8,
  },
  quickContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 100,
    alignItems: 'flex-end',
    paddingRight: 20,
    zIndex: 15,
  },
   fullscreenDim: {
     position: 'absolute',
     top: 0,
     bottom: 0,
     left: 0,
     right: 0,
     zIndex: 12,
   },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: '100%',
    marginBottom: 10,
  },
  quickLabel: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginRight: 12,
    maxWidth: '75%',
  },
  quickLabelText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  },
  quickAction: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: LEGACY_PRIMARY_TEAL,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  todayPill: {
    position: 'absolute',
    left: 80,
    bottom: 40,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    zIndex: 10,
  },
  todayPillText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HomeScreen;
