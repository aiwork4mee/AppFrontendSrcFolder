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
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useDispatch, useSelector } from "react-redux";
import { createBlockTime } from "../api/appointyClient";
import { fetchStaff } from "../store/createAppointmentSlice";

const normalizeId = (value) => {
  const parsed = typeof value === "number" ? value : parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const AddBlockTimeScreen = ({ route, navigation }) => {
  const { staffId, staffName } = route.params;
  const dispatch = useDispatch();
  const { token, tenantId, user } = useSelector((state) => state.auth);
  const staffList = useSelector((state) => state.createAppointment?.staff || []);

  const initialStaffId = normalizeId(staffId);

  const [selectedDates, setSelectedDates] = useState([]);
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);
  const [description, setDescription] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [tempDate, setTempDate] = useState(new Date());
  const [tempStartTime, setTempStartTime] = useState(new Date());
  const [tempEndTime, setTempEndTime] = useState(new Date());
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

  const formatTime = (timeValue) => {
    if (!timeValue) return "";
    let hours = timeValue.getHours();
    const minutes = String(timeValue.getMinutes()).padStart(2, "0");
    const suffix = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${suffix}`;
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

  const formatDateTime = (dateValue, timeValue) => {
    if (!dateValue || !timeValue) return "";
    const month = String(dateValue.getMonth() + 1).padStart(2, "0");
    const day = String(dateValue.getDate()).padStart(2, "0");
    const year = dateValue.getFullYear();
    const hours = String(timeValue.getHours()).padStart(2, "0");
    const minutes = String(timeValue.getMinutes()).padStart(2, "0");
    return `${month}/${day}/${year} ${hours}:${minutes}`;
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
    if (!startTime) {
      Alert.alert("Error", "Please select a start time");
      return;
    }
    if (!endTime) {
      Alert.alert("Error", "Please select an end time");
      return;
    }

    const startAt = new Date();
    startAt.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);
    const endAt = new Date();
    endAt.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);

    if (endAt <= startAt) {
      Alert.alert("Error", "End time should be greater than start time");
      return;
    }

    setIsSaving(true);
    try {
      const payloads = selectedStaffIds.flatMap((selectedId) =>
        selectedDates.map((selectedDate) => {
          const formattedStart = formatDateTime(selectedDate, startTime);
          const formattedEnd = formatDateTime(selectedDate, endTime);
          return createBlockTime(
            {
              type: "TIMEOFDATE",
              id: 0,
              staffId: selectedId,
              startDateTime: formattedStart,
              endDateTime: formattedEnd,
              reason: description || "",
              sourceEventId: "",
              recurringRule: {
                freq: "NONE",
                byday: [],
                count: 1,
                repeatEvery: 1,
                until: formattedEnd,
              },
            },
            token,
            tenantId,
          );
        }),
      );

      await Promise.all(payloads);

      Alert.alert("Success", "Block time(s) added successfully");
      navigation.goBack();
    } catch (err) {
      console.error("Failed to create block time", err);
      Alert.alert("Error", "Failed to add block time. Please try again.");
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
         testID="addblocktimescreen-touchableopacity-1-btn">
          <MaterialIcons name="close" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.title}>Block Time</Text>
        <TouchableOpacity onPress={handleSave} disabled={isSaving} testID="addblocktimescreen-touchableopacity-2-btn">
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
              returnScreen: "AddBlockTime",
              selectedStaffIds,
              staffId,
              staffName,
            });
          }}
          activeOpacity={isStaffUser ? 1 : 0.7}
          disabled={isStaffUser}
         testID="addblocktimescreen-touchableopacity-3-btn">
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
            setTempDate(new Date());
            setShowDatePicker(true);
          }}
         testID="addblocktimescreen-touchableopacity-4-btn">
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
                 testID={`addblocktimescreen-touchableopacity-5-btn-${String(selectedDate?.id ?? selectedDate?.Id ?? selectedDate?.key ?? selectedDate?.orderId ?? selectedDate?.OrderId ?? selectedDate?.name ?? selectedDate?.label ?? selectedDate?.value ?? 'item')}`}>
                  <Text style={styles.dateChipText}>{formatDate(selectedDate)}</Text>
                  <MaterialIcons name="close" size={14} color="#03A9F4" />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.timeRow}>
          <TouchableOpacity
            style={styles.timeInput}
            onPress={() => {
              setTempStartTime(startTime || new Date());
              setShowStartTimePicker(true);
            }}
           testID="addblocktimescreen-touchableopacity-6-btn">
            <MaterialIcons
              name="access-time"
              size={20}
              color="#999"
              style={styles.icon}
            />
            <Text style={[styles.inputText, !startTime && styles.placeholder]}>
              {startTime ? formatTime(startTime) : "Start Time"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.timeInput}
            onPress={() => {
              setTempEndTime(endTime || new Date());
              setShowEndTimePicker(true);
            }}
           testID="addblocktimescreen-touchableopacity-7-btn">
            <Text style={[styles.inputText, !endTime && styles.placeholder]}>
              {endTime ? formatTime(endTime) : "End Time"}
            </Text>
          </TouchableOpacity>
        </View>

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

      <Modal transparent visible={showDatePicker} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDatePicker(false)} testID="addblocktimescreen-touchableopacity-8-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Date</Text>
              <TouchableOpacity
                onPress={() => {
                  addSelectedDate(tempDate);
                  setShowDatePicker(false);
                }}
               testID="addblocktimescreen-touchableopacity-9-btn">
                <Text style={styles.modalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={tempDate}
                mode="date"
                display="spinner"
                themeVariant="light"
                onChange={(_event, selectedDate) => {
                  if (selectedDate) setTempDate(selectedDate);
                }}
                style={styles.picker}
                textColor="#000"
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={showStartTimePicker} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowStartTimePicker(false)} testID="addblocktimescreen-touchableopacity-10-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Start Time</Text>
              <TouchableOpacity
                onPress={() => {
                  setStartTime(tempStartTime);
                  setShowStartTimePicker(false);
                }}
               testID="addblocktimescreen-touchableopacity-11-btn">
                <Text style={styles.modalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={tempStartTime}
                mode="time"
                display="spinner"
                themeVariant="light"
                minuteInterval={15}
                is24Hour={false}
                onChange={(_event, selectedDate) => {
                  if (selectedDate) setTempStartTime(selectedDate);
                }}
                style={styles.picker}
                textColor="#000"
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={showEndTimePicker} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowEndTimePicker(false)} testID="addblocktimescreen-touchableopacity-12-btn">
                <Text style={styles.modalButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select End Time</Text>
              <TouchableOpacity
                onPress={() => {
                  setEndTime(tempEndTime);
                  setShowEndTimePicker(false);
                }}
               testID="addblocktimescreen-touchableopacity-13-btn">
                <Text style={styles.modalButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={tempEndTime}
                mode="time"
                display="spinner"
                themeVariant="light"
                minuteInterval={15}
                is24Hour={false}
                onChange={(_event, selectedDate) => {
                  if (selectedDate) setTempEndTime(selectedDate);
                }}
                style={styles.picker}
                textColor="#000"
              />
            </View>
          </View>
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
  timeRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  timeInput: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 16,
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
  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#666",
  },
  modalButton: {
    color: "#fff",
    fontSize: 16,
  },
  modalTitle: {
    color: "#fff",
    fontSize: 16,
  },
  sheet: {
    backgroundColor: "#fff",
    width: "100%",
  },
  pickerContainer: {
    alignItems: "center",
    backgroundColor: "#fff",
  },
  picker: {
    backgroundColor: "#fff",
  },
});

export default AddBlockTimeScreen;
