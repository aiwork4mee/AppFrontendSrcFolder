import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { fetchStaff } from "../store/createAppointmentSlice";

const normalizeId = (value) => {
  const parsed = typeof value === "number" ? value : parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const getInitials = (name) => {
  const text = String(name || "").trim();
  if (!text) return "S";
  const words = text.split(/\s+/);
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

const SelectFutureUnavailabilityStaffScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const staff = useSelector((state) => state.createAppointment?.staff || []);

  const initialSelectedStaffIds = route.params?.selectedStaffIds || [];
  const fallbackStaffId = normalizeId(route.params?.staffId);
  const returnScreen = route.params?.returnScreen;

  const [selectedStaffIds, setSelectedStaffIds] = useState(() => {
    const normalized = initialSelectedStaffIds
      .map(normalizeId)
      .filter((id) => id !== null);

    if (normalized.length > 0) {
      return normalized;
    }

    return fallbackStaffId !== null ? [fallbackStaffId] : [];
  });

  useEffect(() => {
    if (!staff || staff.length === 0) {
      dispatch(fetchStaff());
    }
  }, [dispatch, staff]);

  const toggleSelection = (staffId) => {
    if (selectedStaffIds.includes(staffId)) {
      setSelectedStaffIds((prev) => prev.filter((id) => id !== staffId));
      return;
    }

    setSelectedStaffIds((prev) => [...prev, staffId]);
  };

  const handleDone = () => {
    if (returnScreen) {
      navigation.popTo(returnScreen, { selectedStaffIds });
      return;
    }

    navigation.goBack();
  };

  const renderItem = ({ item }) => {
    const staffId = normalizeId(item?.id ?? item?.Id);
    if (staffId === null) return null;

    const name = item?.name ?? item?.Name ?? "Staff";
    const profilePicture = item?.profilePicture || item?.ProfilePicture || null;
    const isSelected = selectedStaffIds.includes(staffId);

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => toggleSelection(staffId)}
        activeOpacity={0.7}
       testID={`selectfutureunavailabilitystaffscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.rowLeft}>
          <View style={styles.avatar}>
            {profilePicture ? (
              <Image source={{ uri: profilePicture }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{getInitials(name)}</Text>
            )}
          </View>
          <Text style={styles.staffName}>{name}</Text>
        </View>
        {isSelected ? (
          <Ionicons name="checkmark-circle" size={24} color="#03A9F4" />
        ) : (
          <Ionicons name="ellipse-outline" size={24} color="#999" />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
           testID="selectfutureunavailabilitystaffscreen-touchableopacity-2-btn">
            <Ionicons name="chevron-back" size={28} color="#03A9F4" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Staff</Text>
          <TouchableOpacity onPress={handleDone} style={styles.doneButton} testID="selectfutureunavailabilitystaffscreen-touchableopacity-3-btn">
            <Text style={styles.doneText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <FlatList
        data={staff}
        keyExtractor={(item, index) => String(item?.id ?? item?.Id ?? index)}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No staff members available</Text>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#333",
  },
  doneButton: {
    padding: 4,
  },
  doneText: {
    fontSize: 17,
    color: "#03A9F4",
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#EAEAEA",
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#03A9F4",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    color: "#fff",
    fontWeight: "700",
  },
  staffName: {
    fontSize: 16,
    color: "#222",
    flex: 1,
  },
  emptyText: {
    textAlign: "center",
    color: "#666",
    marginTop: 28,
  },
});

export default SelectFutureUnavailabilityStaffScreen;
