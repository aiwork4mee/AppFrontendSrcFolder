import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { Calendar } from "react-native-calendars";
import { useDispatch, useSelector } from "react-redux";
import { createBlockTime } from "../api/appointyClient";
import { fetchStaff } from "../store/createAppointmentSlice";

const normalizeId = (value) => {
  const parsed = typeof value === "number" ? value : parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseMonthKeyToDate = (monthKey) => {
  if (!monthKey || typeof monthKey !== "string") return null;
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const [, year, month] = match;
  return new Date(Number(year), Number(month) - 1, 1);
};

const AddBlockDateScreen = ({ route, navigation }) => {
  const { staffId, staffName } = route.params;
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { token, tenantId, user } = useSelector((state) => state.auth);
  const staffList = useSelector((state) => state.createAppointment?.staff || []);

  const initialStaffId = normalizeId(staffId);
  const routeMonthDate = parseMonthKeyToDate(route.params?.monthKey);
  const isLockedMonthSelection = Boolean(route.params?.lockMonthSelection);

  const [selectedDates, setSelectedDates] = useState([]);
  const [description, setDescription] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [calendarMonthDate, setCalendarMonthDate] = useState(
    routeMonthDate || new Date(),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [selectedStaffIds, setSelectedStaffIds] = useState(() =>
    initialStaffId !== null ? [initialStaffId] : [],
  );

  const isStaffUser = String(user?.role || "").toLowerCase() === "staff";

  useEffect(() => {
    if (!isStaffUser && (!Array.isArray(staffList) || staffList.length === 0)) {
      dispatch(fetchStaff());
    }
  }, [dispatch, isStaffUser, staffList]);

  useEffect(() => {
    const routeSelectedStaffIds = route.params?.selectedStaffIds;
    if (!Array.isArray(routeSelectedStaffIds)) return;

    const normalized = routeSelectedStaffIds
      .map(normalizeId)
      .filter((id) => id !== null);

    setSelectedStaffIds(normalized);
  }, [route.params?.selectedStaffIds]);

  const staffNameById = useMemo(() => {
    const map = new Map();
    (staffList || []).forEach((member) => {
      const id = normalizeId(member?.id ?? member?.Id);
      if (id !== null) {
        map.set(id, member?.name ?? member?.Name ?? "Staff");
      }
    });
    if (initialStaffId !== null && staffName) {
      map.set(initialStaffId, staffName);
    }
    return map;
  }, [initialStaffId, staffList, staffName]);

  const selectedStaffLabel = useMemo(() => {
    if (selectedStaffIds.length === 0) return "Select Staff";
    if (selectedStaffIds.length === 1) {
      return staffNameById.get(selectedStaffIds[0]) || "1 Staff Selected";
    }
    return `${selectedStaffIds.length} Staff Selected`;
  }, [selectedStaffIds, staffNameById]);

  const formatDate = (dateValue) => {
    if (!dateValue) return "";
    const month = String(dateValue.getMonth() + 1).padStart(2, "0");
    const day = String(dateValue.getDate()).padStart(2, "0");
    const year = dateValue.getFullYear();
    return `${month}/${day}/${year}`;
  };

  const formatDateKey = (dateValue) => {
    if (!dateValue) return "";
    const normalized = new Date(dateValue);
    normalized.setHours(0, 0, 0, 0);
    const year = normalized.getFullYear();
    const month = String(normalized.getMonth() + 1).padStart(2, "0");
    const day = String(normalized.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const todayDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }, []);

  const formatDateString = (dateValue) => {
    if (!dateValue) return "";
    return formatDateKey(dateValue);
  };

  const monthStartDate = useMemo(() => {
    if (!isLockedMonthSelection || !calendarMonthDate) return null;
    return new Date(calendarMonthDate.getFullYear(), calendarMonthDate.getMonth(), 1);
  }, [calendarMonthDate, isLockedMonthSelection]);

  const monthEndDate = useMemo(() => {
    if (!isLockedMonthSelection || !calendarMonthDate) return null;
    return new Date(calendarMonthDate.getFullYear(), calendarMonthDate.getMonth() + 1, 0);
  }, [calendarMonthDate, isLockedMonthSelection]);

  const calendarMinDate = useMemo(() => {
    if (!isLockedMonthSelection) return formatDateString(todayDate);
    const minDate = monthStartDate && monthStartDate > todayDate ? monthStartDate : todayDate;
    return formatDateString(minDate);
  }, [isLockedMonthSelection, monthStartDate, todayDate]);

  const calendarMaxDate = useMemo(() => {
    if (!isLockedMonthSelection) return undefined;
    return formatDateString(monthEndDate);
  }, [isLockedMonthSelection, monthEndDate]);

  const markedDates = useMemo(() => {
    return selectedDates.reduce((acc, dateValue) => {
      const key = formatDateKey(dateValue);
      acc[key] = {
        selected: true,
        selectedColor: "#03A9F4",
        selectedTextColor: "#fff",
      };
      return acc;
    }, {});
  }, [selectedDates]);

  const addSelectedDate = (dateValue) => {
    if (!dateValue) return;
    const nextDate = new Date(dateValue);
    nextDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (nextDate < today) {
      Alert.alert("Error", "Past date cannot be selected");
      return;
    }

    if (
      isLockedMonthSelection &&
      calendarMonthDate &&
      (nextDate.getMonth() !== calendarMonthDate.getMonth() ||
        nextDate.getFullYear() !== calendarMonthDate.getFullYear())
    ) {
      return;
    }

    setSelectedDates((prev) => {
      const hasDate = prev.some((d) => formatDateKey(d) === formatDateKey(nextDate));
      if (hasDate) return prev;
      return [...prev, nextDate].sort((a, b) => a - b);
    });
  };

  const removeSelectedDate = (dateValue) => {
    const dateKey = formatDateKey(dateValue);
    setSelectedDates((prev) => prev.filter((d) => formatDateKey(d) !== dateKey));
  };

  const toggleDateSelection = (dateString) => {
    if (!dateString) return;
    const selectedDate = new Date(`${dateString}T00:00:00`);
    const selectedKey = formatDateKey(selectedDate);
    const exists = selectedDates.some((dateValue) => formatDateKey(dateValue) === selectedKey);
    if (exists) {
      removeSelectedDate(selectedDate);
      return;
    }
    addSelectedDate(selectedDate);
  };

  const handleSave = async () => {
    if (selectedStaffIds.length === 0) {
      Alert.alert("Error", "Please select at least one staff");
      return;
    }
    if (selectedDates.length === 0) {
      Alert.alert("Error", "Please select at least one date");
      return;
    }

    setIsSaving(true);
    try {
      const payloads = selectedStaffIds.flatMap((selectedId) =>
        selectedDates.map((selectedDate) => {
          const formattedDate = formatDate(selectedDate);
          return createBlockTime(
            {
              type: "DATE",
              id: 0,
              staffId: selectedId,
              startDateTime: formattedDate,
              endDateTime: formattedDate,
              reason: description || "",
              sourceEventId: "",
              recurringRule: {
                freq: "NONE",
                byday: [],
                count: 1,
                repeatEvery: 1,
                until: formattedDate,
              },
            },
            token,
            tenantId,
          );
        }),
      );

      await Promise.all(payloads);

      Alert.alert("Success", "Block date(s) added successfully");
      navigation.goBack();
    } catch (err) {
      console.error("Failed to create block date", err);
      Alert.alert("Error", "Failed to add block date. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.closeButton}
         testID="addblockdatescreen-touchableopacity-1-btn">
          <MaterialIcons name="close" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.title}>Block Date</Text>
        <TouchableOpacity onPress={handleSave} disabled={isSaving} testID="addblockdatescreen-touchableopacity-2-btn">
          <Text
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          >
            Save
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <TouchableOpacity
          style={styles.inputRow}
          onPress={() => {
            if (isStaffUser) return;
            navigation.navigate("SelectFutureUnavailabilityStaff", {
              returnScreen: "AddBlockDate",
              selectedStaffIds,
              staffId,
              staffName,
            });
          }}
          activeOpacity={isStaffUser ? 1 : 0.7}
          disabled={isStaffUser}
         testID="addblockdatescreen-touchableopacity-3-btn">
          <MaterialIcons
            name="person-outline"
            size={20}
            color="#999"
            style={styles.icon}
          />
          <Text style={styles.inputText}>{selectedStaffLabel}</Text>
          {!isStaffUser && (
            <MaterialIcons name="chevron-right" size={20} color="#999" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.inputRow}
          onPress={() => {
            setShowDatePicker(true);
          }}
         testID="addblockdatescreen-touchableopacity-4-btn">
          <MaterialIcons
            name="calendar-today"
            size={20}
            color="#999"
            style={styles.icon}
          />
          <Text style={[styles.inputText, selectedDates.length === 0 && styles.placeholder]}>
            {selectedDates.length > 0
              ? `${selectedDates.length} Date Selected`
              : "Select Date"}
          </Text>
        </TouchableOpacity>

        {selectedDates.length > 0 && (
          <View style={styles.selectedDatesWrap}>
            {selectedDates.map((selectedDate) => {
              const key = formatDateKey(selectedDate);
              return (
                <TouchableOpacity
                  key={key}
                  style={styles.dateChip}
                  onPress={() => removeSelectedDate(selectedDate)}
                  activeOpacity={0.7}
                 testID={`addblockdatescreen-touchableopacity-5-btn-${String(selectedDate?.id ?? selectedDate?.Id ?? selectedDate?.key ?? selectedDate?.orderId ?? selectedDate?.OrderId ?? selectedDate?.name ?? selectedDate?.label ?? selectedDate?.value ?? 'item')}`}>
                  <Text style={styles.dateChipText}>{formatDate(selectedDate)}</Text>
                  <MaterialIcons name="close" size={14} color="#03A9F4" />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.textArea}
          multiline
          placeholder=""
          value={description}
          onChangeText={setDescription}
          placeholderTextColor="#999"
        />
      </View>

      <Modal
        visible={showDatePicker}
        animationType="slide"
        transparent={false}
        presentationStyle="fullScreen"
        statusBarTranslucent={false}
      >
        <View style={styles.fullModalContainer}>
          <SafeAreaView style={styles.fullModalSheet} edges={[]}>
            <View
              style={[
                styles.fullModalHeader,
                {
                  minHeight: 56 + insets.top,
                  paddingTop: insets.top,
                },
              ]}
            >
              <TouchableOpacity onPress={() => setShowDatePicker(false)} testID="addblockdatescreen-touchableopacity-6-btn">
                <Text style={styles.fullModalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.fullModalTitle}>Select Dates</Text>
              <TouchableOpacity onPress={() => setShowDatePicker(false)} testID="addblockdatescreen-touchableopacity-7-btn">
                <Text style={styles.fullModalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <Calendar
              current={formatDateString(calendarMonthDate || new Date())}
              minDate={calendarMinDate}
              maxDate={calendarMaxDate}
              markedDates={markedDates}
              onDayPress={(day) => toggleDateSelection(day?.dateString)}
              onMonthChange={(month) => {
                if (isLockedMonthSelection) return;
                if (!month?.year || !month?.month) return;
                setCalendarMonthDate(new Date(month.year, month.month - 1, 1));
              }}
              hideArrows={isLockedMonthSelection}
              disableMonthChange={isLockedMonthSelection}
              enableSwipeMonths={!isLockedMonthSelection}
              disableAllTouchEventsForDisabledDays
              theme={{
                calendarBackground: "#F5F5F5",
                dayTextColor: "#333",
                monthTextColor: "#333",
                todayTextColor: "#03A9F4",
                selectedDayBackgroundColor: "#03A9F4",
                selectedDayTextColor: "#fff",
                arrowColor: "#03A9F4",
                textDayFontSize: 15,
                textMonthFontSize: 18,
                textDayHeaderFontSize: 12,
              }}
            />
            <View
              style={[
                styles.fullModalFooter,
                { paddingBottom: 12 + insets.bottom },
              ]}
            >
              <Text style={styles.fullModalFooterText}>
                Tap dates to select multiple days
              </Text>
              {isLockedMonthSelection ? (
                <Text style={styles.fullModalFooterSubText}>
                  Showing only this month
                </Text>
              ) : null}
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#F5F5F5",
  },
  closeButton: {
    padding: 4,
  },
  title: {
    fontSize: 18,
    color: "#666",
    fontWeight: "400",
  },
  saveButton: {
    fontSize: 16,
    color: "#03A9F4",
    fontWeight: "600",
  },
  saveButtonDisabled: {
    color: "#999",
  },
  content: {
    padding: 16,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 16,
  },
  icon: {
    marginRight: 12,
  },
  inputText: {
    fontSize: 16,
    color: "#000",
    flex: 1,
  },
  placeholder: {
    color: "#999",
  },
  selectedDatesWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: -8,
    marginBottom: 16,
    gap: 8,
  },
  dateChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EAF7FF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#B3E5FC",
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  dateChipText: {
    color: "#0288D1",
    fontSize: 13,
    fontWeight: "500",
  },
  label: {
    fontSize: 14,
    color: "#03A9F4",
    marginBottom: 8,
    marginLeft: 4,
  },
  textArea: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: "top",
  },
  fullModalContainer: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  fullModalSheet: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  fullModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    backgroundColor: "#fff",
  },
  fullModalButton: {
    color: "#03A9F4",
    fontSize: 16,
    fontWeight: "600",
  },
  fullModalTitle: {
    color: "#333",
    fontSize: 16,
    fontWeight: "600",
  },
  fullModalFooter: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  fullModalFooterText: {
    color: "#64748b",
    fontSize: 13,
  },
  fullModalFooterSubText: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 2,
  },
});

export default AddBlockDateScreen;
