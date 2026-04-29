import React, { useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  ImageBackground,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { fetchStaff } from "../store/createAppointmentSlice";
import { loadBackgroundImage } from "../store/backgroundSlice";
import { SafeAreaView } from "react-native-safe-area-context";

const getInitials = (name) => {
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

const FutureUnavailabilityScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);
  const { staff, isLoading } = useSelector((state) => state.createAppointment);

  const isStaff = user?.role === "Staff";

  useEffect(() => {
    dispatch(loadBackgroundImage());
    if (!isStaff && (!staff || staff.length === 0)) {
      dispatch(fetchStaff());
    }
  }, [dispatch, isStaff]);

  useEffect(() => {
    if (isStaff && user?.staffId) {
      navigation.replace("StaffBlockTimes", {
        staffId: user.staffId,
        staffName: user.name || user.userName || "Staff",
        staffProfilePicture: user.profilePicture || user.ProfilePicture || null,
      });
    }
  }, [isStaff, user, navigation]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require("../../assets/Photo.jpg");

  // Staff View - Show loading while redirecting
  if (isStaff) {
    return (
      <ImageBackground
        source={backgroundSource}
        style={styles.bg}
        resizeMode="cover"
      >
        <View style={styles.darkOverlay} />
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  // Admin View - Staff List
  const renderStaffItem = ({ item }) => (
    <TouchableOpacity
      style={styles.staffRow}
      onPress={() => {
        navigation.navigate("StaffBlockTimes", {
          staffId: item.id || item.Id,
          staffName: item.name,
          staffProfilePicture: item.profilePicture || item.ProfilePicture || null,
        });
      }}
     testID={`futureunavailabilityscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
      <View style={styles.avatar}>
        {item.profilePicture || item.ProfilePicture ? (
          <Image
            source={{ uri: item.profilePicture || item.ProfilePicture }}
            style={styles.avatarImage}
          />
        ) : (
          <Text style={styles.avatarText}>{getInitials(item.name || "S")}</Text>
        )}
      </View>
      <Text style={styles.staffName}>{item.name}</Text>
    </TouchableOpacity>
  );

  return (
    <ImageBackground
      source={backgroundSource}
      style={styles.bg}
      resizeMode="cover"
    >
      <View style={styles.darkOverlay} />
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        ) : (
          <FlatList
            data={staff}
            keyExtractor={(item, index) => String(item.id || item.Id || index)}
            renderItem={renderStaffItem}
            contentContainerStyle={styles.listContent}
            numColumns={3}
            columnWrapperStyle={styles.row}
          />
        )}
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
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  safeArea: {
    flex: 1,
  },
  todoContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  todoCard: {
    backgroundColor: "rgba(255, 255, 255, 0.75)",
    padding: 32,
    borderRadius: 16,
    alignItems: "center",
    width: "100%",
    maxWidth: 400,
  },
  todoTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginBottom: 12,
  },
  todoText: {
    fontSize: 16,
    color: "#666",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 24,
  },
  row: {
    justifyContent: "flex-start",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  staffRow: {
    alignItems: "center",
    padding: 12,
    margin: 8,
    width: 100,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#03A9F4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  staffName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fff",
    textAlign: "center",
  },
});

export default FutureUnavailabilityScreen;
