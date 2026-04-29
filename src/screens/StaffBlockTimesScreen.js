import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ImageBackground,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { loadBackgroundImage } from "../store/backgroundSlice";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  getFutureUnavailabilityByStaff,
  deleteBlockTimes,
} from "../api/appointyClient";
import { MaterialIcons } from "@expo/vector-icons";

const getInitials = (name) => {
  if (!name) return "";
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

const monthNamesShort = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const monthNamesFull = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const parseDateTime = (value) => {
  if (!value) return null;
  const trimmed = value.trim();
  const mmddMatch = trimmed.match(
    /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/,
  );
  if (mmddMatch) {
    const [, month, day, year, hour = "00", minute = "00"] = mmddMatch;
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
    );
  }
  try {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  } catch (_error) {
    // swallow parsing errors
  }
  return null;
};

const formatFullDate = (date) => {
  if (!date) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = monthNamesShort[date.getMonth()] || "";
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
};

const formatCircleDay = (date) =>
  date ? String(date.getDate()).padStart(2, "0") : "--";

const formatTime = (date) => {
  if (!date) return "";
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${hours}:${minutes}${suffix}`;
};

const formatTimeRange = (start, end) => {
  if (!start || !end) return "—";
  return `${formatTime(start)} to ${formatTime(end)}`;
};

const formatCalendarDate = (date) => {
  if (!date) return "";
  const month = monthNamesShort[date.getMonth()] || "";
  const day = String(date.getDate()).padStart(2, "0");
  const year = date.getFullYear();
  return `${month} ${day}, ${year}`;
};

const formatCalendarDuration = (start, end) => {
  if (!start || !end) return "";
  const startTime = formatTime(start);
  const durationMs = end.getTime() - start.getTime();
  const hours = Math.floor(durationMs / (1000 * 60 * 60));
  const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${startTime} (${hours}hr ${minutes}min)`;
};

const StaffBlockTimesScreen = ({ route, navigation }) => {
  const { staffId, staffName, staffProfilePicture } = route.params;
  const dispatch = useDispatch();
  const { customBackgroundUri } = useSelector((state) => state.background);
  const { token, tenantId } = useSelector((state) => state.auth);
  const [selectedTab, setSelectedTab] = useState("DATE");
  const [isLoading, setIsLoading] = useState(false);
  const [blockTimes, setBlockTimes] = useState([]);
  const [error, setError] = useState(null);
  const [selectedItems, setSelectedItems] = useState(new Set());
  const [deletingItem, setDeletingItem] = useState(null);

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  const fetchBlockTimes = useCallback(async () => {
    if (!token || !tenantId || !staffId) return;
    setIsLoading(true);
    setError(null);
    try {
      const results = await getFutureUnavailabilityByStaff(
        staffId,
        token,
        tenantId,
      );
      const filtered = (results || []).filter((block) => {
        const resolvedId =
          block.staffId || block.staffID || block.staff?.id || block.staff?.Id;
        if (!resolvedId) return false;
        return String(resolvedId) === String(staffId);
      });
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const futureOnly = filtered.filter((block) => {
        const start = parseDateTime(block.startDateTime);
        const end = parseDateTime(block.endDateTime) || start;
        if (!start && !end) return false;
        return (end || start).getTime() >= today.getTime();
      });
      futureOnly.sort((a, b) => {
        const startA = parseDateTime(a.startDateTime);
        const startB = parseDateTime(b.startDateTime);
        if (!startA && !startB) return 0;
        if (!startA) return 1;
        if (!startB) return -1;
        return startA.getTime() - startB.getTime();
      });
      setBlockTimes(futureOnly);
    } catch (err) {
      console.error("Failed to load block times", err);
      setError("Unable to load block times right now. Please try again later.");
      setBlockTimes([]);
    } finally {
      setIsLoading(false);
    }
  }, [staffId, tenantId, token]);

  useEffect(() => {
    fetchBlockTimes();
  }, [fetchBlockTimes]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      fetchBlockTimes();
    });
    return unsubscribe;
  }, [navigation, fetchBlockTimes]);

  // Clear selection when tab changes
  useEffect(() => {
    setSelectedItems(new Set());
  }, [selectedTab]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require("../../assets/Photo.jpg");

  const dateBlocks = useMemo(
    () =>
      blockTimes.filter((block) => String(block.type).toUpperCase() === "DATE"),
    [blockTimes],
  );

  const timeBlocks = useMemo(
    () =>
      blockTimes.filter(
        (block) => String(block.type).toUpperCase() === "TIMEOFDATE",
      ),
    [blockTimes],
  );

  const calendarBlocks = useMemo(
    () =>
      blockTimes.filter(
        (block) =>
          String(block.type).toUpperCase() === "CALENDAR" ||
          block.sourceEventId,
      ),
    [blockTimes],
  );

  const groupedDateBlocks = useMemo(() => {
    const groups = new Map();
    dateBlocks.forEach((block) => {
      const start = parseDateTime(block.startDateTime);
      if (!start) return;
      const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          year: start.getFullYear(),
          monthIndex: start.getMonth(),
          title: `${monthNamesFull[start.getMonth()] || ""} ${start.getFullYear()}`,
          items: [],
        });
      }
      groups.get(key).items.push(block);
    });

    return Array.from(groups.values()).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.monthIndex - b.monthIndex;
    });
  }, [dateBlocks]);

  const displayedBlocks = useMemo(() => {
    if (selectedTab === "DATE") return groupedDateBlocks;
    if (selectedTab === "TIMEOFDATE") return timeBlocks;
    return calendarBlocks;
  }, [calendarBlocks, groupedDateBlocks, selectedTab, timeBlocks]);

  const toggleItemSelection = (item) => {
    const itemId = String(item.id || item.Id);
    setSelectedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const handleUnselectAll = () => {
    setSelectedItems(new Set());
  };

  const handleDeleteSingle = async (item, event) => {
    event?.stopPropagation();
    const itemId = String(item.id || item.Id);

    Alert.alert(
      "Delete Block Time",
      "Are you sure you want to delete this block time?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeletingItem(itemId);
            try {
              await deleteBlockTimes([itemId], item.type, token, tenantId);

              setBlockTimes((prev) =>
                prev.filter((block) => {
                  const blockId = String(block.id || block.Id);
                  return blockId !== itemId;
                }),
              );

              setSelectedItems((prev) => {
                const newSet = new Set(prev);
                newSet.delete(itemId);
                return newSet;
              });
            } catch (err) {
              console.error("Failed to delete block time", err);
              Alert.alert(
                "Error",
                "Failed to delete block time. Please try again.",
              );
            } finally {
              setDeletingItem(null);
            }
          },
        },
      ],
    );
  };

  const renderSegmentedControl = () => (
    <View style={styles.segmentedControl}>
      <TouchableOpacity
        style={[styles.segment, selectedTab === "DATE" && styles.segmentActive]}
        onPress={() => setSelectedTab("DATE")}
       testID="staffblocktimesscreen-touchableopacity-1-btn">
        <Text
          style={[
            styles.segmentText,
            selectedTab === "DATE" && styles.segmentTextActive,
          ]}
        >
          Date
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.segment,
          selectedTab === "TIMEOFDATE" && styles.segmentActive,
        ]}
        onPress={() => setSelectedTab("TIMEOFDATE")}
       testID="staffblocktimesscreen-touchableopacity-2-btn">
        <Text
          style={[
            styles.segmentText,
            selectedTab === "TIMEOFDATE" && styles.segmentTextActive,
          ]}
        >
          Time of Date
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.segment,
          selectedTab === "CALENDAR" && styles.segmentActive,
        ]}
        onPress={() => setSelectedTab("CALENDAR")}
       testID="staffblocktimesscreen-touchableopacity-3-btn">
        <Text
          style={[
            styles.segmentText,
            selectedTab === "CALENDAR" && styles.segmentTextActive,
          ]}
        >
          Google Calendar
        </Text>
      </TouchableOpacity>
    </View>
  );

  const getAddButtonText = () => {
    switch (selectedTab) {
      case "DATE":
        return "Add Block Dates";
      case "TIMEOFDATE":
        return "Add Block Times";
      case "CALENDAR":
        return "Google Calendar";
      default:
        return "Add Block";
    }
  };

  const handleAddBlock = () => {
    if (selectedTab === "DATE") {
      navigation.navigate("AddBlockDate", { staffId, staffName });
    } else if (selectedTab === "TIMEOFDATE") {
      navigation.navigate("AddBlockTime", { staffId, staffName });
    }
  };

  const renderDateBlock = ({ item }) => (
    <View style={styles.monthGroupCard}>
      <View style={styles.monthGroupHeader}>
        <Text style={styles.monthGroupTitle}>{item.title}</Text>
        <TouchableOpacity
          style={styles.monthGroupAddButton}
          onPress={() =>
            navigation.navigate("AddBlockDate", {
              staffId,
              staffName,
              selectedStaffIds: [Number(staffId) || staffId],
              monthKey: item.key,
              lockMonthSelection: true,
            })
          }
         testID={`staffblocktimesscreen-touchableopacity-4-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
          <Text style={styles.monthGroupAddButtonText}>+</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.monthDatesRow}>
        {item.items.map((block, index) => {
          const start = parseDateTime(block.startDateTime);
          const itemId = String(block.id || block.Id);
          const isSelected = selectedItems.has(itemId);

          return (
            <View key={`${itemId}-${index}`} style={styles.monthDateItem}>
              <TouchableOpacity
                style={[
                  styles.dateCircleOnly,
                  isSelected && styles.dateCircleOnlySelected,
                ]}
                onPress={() => toggleItemSelection(block)}
                activeOpacity={0.7}
               testID={`staffblocktimesscreen-touchableopacity-5-btn-${String(block?.id ?? block?.Id ?? block?.key ?? block?.orderId ?? block?.OrderId ?? block?.name ?? block?.label ?? block?.value ?? index ?? 'item')}`}>
                <Text style={styles.circleDay}>{formatCircleDay(start)}</Text>
              </TouchableOpacity>
              {isSelected && (
                <View style={styles.dateBlockActionsRow}>
                  <TouchableOpacity onPress={handleUnselectAll} testID={`staffblocktimesscreen-touchableopacity-6-btn-${String(block?.id ?? block?.Id ?? block?.key ?? block?.orderId ?? block?.OrderId ?? block?.name ?? block?.label ?? block?.value ?? index ?? 'item')}`}>
                    <Text style={styles.unselectText}>Unselect</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteIconButton}
                    onPress={(e) => handleDeleteSingle(block, e)}
                    disabled={deletingItem === itemId}
                   testID={`staffblocktimesscreen-touchableopacity-7-btn-${String(block?.id ?? block?.Id ?? block?.key ?? block?.orderId ?? block?.OrderId ?? block?.name ?? block?.label ?? block?.value ?? index ?? 'item')}`}>
                    {deletingItem === itemId ? (
                      <ActivityIndicator size="small" color="#ff6b6b" />
                    ) : (
                      <MaterialIcons
                        name="delete-outline"
                        size={18}
                        color="#ff6b6b"
                      />
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );

  const renderTimeBlock = ({ item }) => {
    const start = parseDateTime(item.startDateTime);
    const end = parseDateTime(item.endDateTime);
    const itemId = String(item.id || item.Id);
    const isSelected = selectedItems.has(itemId);

    return (
      <View style={styles.timeBlockWrapper}>
        <View style={styles.timeBlockRow}>
          <Text style={styles.timeBlockDate}>{formatFullDate(start)}</Text>
          {isSelected && (
            <View style={styles.timeBlockActions}>
              <TouchableOpacity onPress={handleUnselectAll} testID={`staffblocktimesscreen-touchableopacity-8-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
                <Text style={styles.unselectText}>Unselect</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteIconButton}
                onPress={(e) => handleDeleteSingle(item, e)}
                disabled={deletingItem === itemId}
               testID={`staffblocktimesscreen-touchableopacity-9-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
                {deletingItem === itemId ? (
                  <ActivityIndicator size="small" color="#ff6b6b" />
                ) : (
                  <MaterialIcons
                    name="delete-outline"
                    size={18}
                    color="#ff6b6b"
                  />
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
        <TouchableOpacity
          onPress={() => toggleItemSelection(item)}
          activeOpacity={0.7}
         testID={`staffblocktimesscreen-touchableopacity-10-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
          <View
            style={[styles.timePill, isSelected && styles.timePillSelected]}
          >
            <Text
              style={[
                styles.timePillText,
                isSelected && styles.timePillTextSelected,
              ]}
            >
              {formatTimeRange(start, end)}
            </Text>
          </View>
          {item.reason ? (
            <Text style={styles.blockReason}>{item.reason}</Text>
          ) : null}
        </TouchableOpacity>
      </View>
    );
  };

  const renderCalendarBlock = ({ item }) => {
    const start = parseDateTime(item.startDateTime);
    const end = parseDateTime(item.endDateTime);
    const itemId = String(item.id || item.Id);
    const isSelected = selectedItems.has(itemId);

    return (
      <View style={styles.calendarBlockWrapper}>
        {isSelected && (
          <View style={styles.calendarBlockActions}>
            <TouchableOpacity onPress={handleUnselectAll} testID={`staffblocktimesscreen-touchableopacity-11-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
              <Text style={styles.unselectText}>Unselect</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteIconButton}
              onPress={(e) => handleDeleteSingle(item, e)}
              disabled={deletingItem === itemId}
             testID={`staffblocktimesscreen-touchableopacity-12-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
              {deletingItem === itemId ? (
                <ActivityIndicator size="small" color="#ff6b6b" />
              ) : (
                <MaterialIcons
                  name="delete-outline"
                  size={18}
                  color="#ff6b6b"
                />
              )}
            </TouchableOpacity>
          </View>
        )}
        <TouchableOpacity
          style={[styles.calendarCard, isSelected && styles.calendarCardSelected]}
          onPress={() => toggleItemSelection(item)}
          activeOpacity={0.7}
         testID={`staffblocktimesscreen-touchableopacity-13-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
          <Text style={styles.calendarReason}>
            {item.reason || "Google Calendar event"}
          </Text>
          <Text style={styles.calendarDateInfo}>
            <Text>from </Text>
            <Text style={styles.calendarDateBold}>{formatCalendarDate(start)}</Text>
            <Text> {formatCalendarDuration(start, end)}</Text>
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderBlockItem = (props) => {
    if (selectedTab === "DATE") return renderDateBlock(props);
    if (selectedTab === "TIMEOFDATE") return renderTimeBlock(props);
    return renderCalendarBlock(props);
  };

  const emptyMessage = useMemo(() => {
    if (selectedTab === "DATE") return "No blocked dates yet.";
    if (selectedTab === "TIMEOFDATE") return "No blocked time ranges yet.";
    return "No Google Calendar blocks yet.";
  }, [selectedTab]);

  const renderListHeader = () => (
    <View>
      {selectedTab !== "CALENDAR" && (
        <TouchableOpacity style={styles.addButton} onPress={handleAddBlock} testID="staffblocktimesscreen-touchableopacity-14-btn">
          <View style={styles.addCircle}>
            <Text style={styles.addIcon}>+</Text>
          </View>
          <Text style={styles.addText}>{getAddButtonText()}</Text>
        </TouchableOpacity>
      )}
      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <ImageBackground
      source={backgroundSource}
      style={styles.bg}
      resizeMode="cover"
    >
      <View style={styles.darkOverlay} />
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.header}>
          <View style={styles.staffInfo}>
            <View style={styles.avatar}>
              {staffProfilePicture ? (
                <Image
                  source={{ uri: staffProfilePicture }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarText}>{getInitials(staffName)}</Text>
              )}
            </View>
            <Text style={styles.staffName}>{staffName}</Text>
          </View>
        </View>

        {renderSegmentedControl()}

        <View style={styles.content}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#fff" />
            </View>
          ) : (
            <FlatList
              data={displayedBlocks}
              keyExtractor={(item, index) =>
                selectedTab === "DATE"
                  ? String(item.key || index)
                  : String(item.id || item.Id || `${item.startDateTime}-${index}`)
              }
              renderItem={renderBlockItem}
              contentContainerStyle={styles.listContent}
              ListHeaderComponent={renderListHeader}
              ListEmptyComponent={
                !error ? (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>{emptyMessage}</Text>
                  </View>
                ) : null
              }
              ItemSeparatorComponent={() => <View style={styles.separator} />}
            />
          )}
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  bg: {
    flex: 1,
  },
  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  safeArea: {
    flex: 1,
  },
  header: {
    alignItems: "center",
    paddingTop: 48,
    paddingBottom: 24,
  },
  staffInfo: {
    alignItems: "center",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 40,
  },
  avatarText: {
    color: "#fff",
    fontSize: 36,
    fontWeight: "700",
  },
  staffName: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  segmentedControl: {
    flexDirection: "row",
    marginHorizontal: 16,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  segment: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentActive: {
    backgroundColor: "rgba(255, 255, 255, 0.25)",
  },
  segmentText: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 14,
    fontWeight: "600",
  },
  segmentTextActive: {
    color: "#fff",
  },
  content: {
    flex: 1,
    marginTop: 24,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 48,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 32,
  },
  addCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  addIcon: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 32,
    fontWeight: "300",
  },
  addText: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 18,
    fontWeight: "400",
  },
  dateBlockWrapper: {
    marginBottom: 0,
  },
  monthGroupCard: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  monthGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  monthGroupTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  monthGroupAddButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.4)",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  monthGroupAddButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 20,
  },
  monthDatesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  monthDateItem: {
    alignItems: "center",
  },
  dateBlockActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 8,
    gap: 12,
  },
  dateBlockActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 6,
  },
  timeBlockWrapper: {
    marginBottom: 0,
  },
  timeBlockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  timeBlockActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  unselectText: {
    color: "#4ade80",
    fontSize: 14,
    fontWeight: "600",
  },
  deleteIconButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  addIconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  addIconSmall: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 18,
    fontWeight: "300",
  },
  blockRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  blockRowSelected: {
    backgroundColor: "rgba(59, 130, 246, 0.3)",
    borderColor: "rgba(59, 130, 246, 0.6)",
  },
  dateCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  dateCircleOnly: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  dateCircleOnlySelected: {
    backgroundColor: "rgba(59, 130, 246, 0.3)",
    borderColor: "rgba(59, 130, 246, 0.6)",
  },
  circleDay: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
  },
  circleMonth: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 11,
    marginTop: 2,
    letterSpacing: 1,
  },
  blockDetails: {
    flex: 1,
  },
  blockDateText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 6,
  },
  blockTimeText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 14,
  },
  blockReason: {
    color: "rgba(255, 255, 255, 0.45)",
    fontSize: 13,
    marginTop: 6,
  },
  timeBlockDate: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  timePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  timePillSelected: {
    backgroundColor: "#3b82f6",
    borderColor: "#3b82f6",
  },
  timePillText: {
    color: "#fff",
    fontSize: 13,
    letterSpacing: 0.2,
  },
  timePillTextSelected: {
    color: "#fff",
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyText: {
    color: "rgba(255, 255, 255, 0.4)",
    fontSize: 14,
  },
  separator: {
    height: 24,
  },
  errorContainer: {
    marginBottom: 16,
  },
  errorText: {
    color: "#ff8484",
    fontSize: 14,
  },
  calendarBlockWrapper: {
    marginBottom: 0,
  },
  calendarBlockActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 8,
    gap: 12,
  },
  calendarCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  calendarCardSelected: {
    backgroundColor: "rgba(59, 130, 246, 0.3)",
    borderColor: "rgba(59, 130, 246, 0.6)",
  },
  calendarReason: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 8,
  },
  calendarDateInfo: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 14,
    lineHeight: 20,
  },
  calendarDateBold: {
    fontWeight: "700",
    color: "#fff",
  },
});

export default StaffBlockTimesScreen;
