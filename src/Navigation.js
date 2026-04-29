import React, { useCallback, useEffect, useRef, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { usePostHog } from 'posthog-react-native';
import { createStackNavigator } from "@react-navigation/stack";
import {
  createDrawerNavigator,
  DrawerContentScrollView,
} from "@react-navigation/drawer";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSelector, useDispatch } from "react-redux";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import CreateAppointmentScreen from "./screens/CreateAppointmentScreen";
import FutureUnavailabilityScreen from "./screens/FutureUnavailabilityScreen";
import StaffBlockTimesScreen from "./screens/StaffBlockTimesScreen";
import AddBlockDateScreen from "./screens/AddBlockDateScreen";
import AddBlockTimeScreen from "./screens/AddBlockTimeScreen";
import SelectServiceScreen from "./screens/SelectServiceScreen";
import SelectStaffScreen from "./screens/SelectStaffScreen";
import { logout } from "./store/authSlice";
import PaymentScreen from "./screens/PaymentScreen";
import PaymentDetailsScreen from "./screens/PaymentDetailsScreen";
import SelectCustomerScreen from "./screens/SelectCustomerScreen";
import CustomersScreen from "./screens/CustomersScreen";
import AddCustomerScreen from "./screens/AddCustomerScreen";
import CustomerProfileScreen from "./screens/CustomerProfileScreen";
import CustomerAppointmentsScreen from "./screens/CustomerAppointmentsScreen";
import CustomerGiftCertificatesScreen from "./screens/CustomerGiftCertificatesScreen";
import CustomerPaymentsScreen from "./screens/CustomerPaymentsScreen";
import CustomerReviewsScreen from "./screens/CustomerReviewsScreen";
import CustomerJourneyScreen from "./screens/CustomerJourneyScreen";
import CustomerNotesScreen from "./screens/CustomerNotesScreen";
import AboutScreen from "./screens/AboutScreen";
import FeedbackScreen from "./screens/FeedbackScreen";
import ChangeBackgroundScreen from "./screens/ChangeBackgroundScreen";
import AppointmentDetailScreen from "./screens/AppointmentDetailScreen";
import NotificationSettingsScreen from "./screens/NotificationSettingsScreen";
import RescheduleAppointmentScreen from "./screens/RescheduleAppointmentScreen";
import SelectCountryScreen from "./screens/SelectCountryScreen";
import SelectStateScreen from "./screens/SelectStateScreen";
import SelectCityScreen from "./screens/SelectCityScreen";
import SelectProfessionScreen from "./screens/SelectProfessionScreen";
import ReviewsScreen from "./screens/ReviewsScreen";
import SettingsScreen from "./screens/SettingsScreen";
import StaffManagementScreen from "./screens/StaffManagementScreen";
import ServiceManagementScreen from "./screens/ServiceManagementScreen";
import ResourceManagementScreen from "./screens/ResourceManagementScreen";
import PostalCodeScreen from "./screens/PostalCodeScreen";
import EditPostalCodeScreen from "./screens/EditPostalCodeScreen";
import BusinessHoursScreen from "./screens/BusinessHoursScreen";
import BusinessProfileScreen from "./screens/BusinessProfileScreen";
import TaxScreen from "./screens/TaxScreen";
import AddOnsScreen from "./screens/AddOnsScreen";
import AddAddOnScreen from "./screens/AddAddOnScreen";
import IntakeFormScreen from "./screens/IntakeFormScreen";
import AddIntakeFormScreen from "./screens/AddIntakeFormScreen";
import SelectMultipleServicesScreen from "./screens/SelectMultipleServicesScreen";
import SelectFutureUnavailabilityStaffScreen from "./screens/SelectFutureUnavailabilityStaffScreen";
import SelectAddOnsScreen from "./screens/SelectAddOnsScreen";
import FillIntakeFormsScreen from "./screens/FillIntakeFormsScreen";
import GroupAppointmentScreen from "./screens/GroupAppointmentScreen";
import RecurringBookingScreen from "./screens/RecurringBookingScreen";
import OrderListScreen from "./screens/OrderListScreen";
import QuickViewScreen from "./screens/QuickViewScreen";
import WeekViewScreen from "./screens/WeekViewScreen";
import MonthViewScreen from "./screens/MonthViewScreen";
import MonthEntityAppointmentsScreen from "./screens/MonthEntityAppointmentsScreen";
import BookingPanelScreen from "./screens/BookingPanelScreen";

import StaffServicesScreen from "./screens/StaffServicesScreen";

import EditStaffScreen from "./screens/EditStaffScreen";
import { getNotificationCounts } from "./api/appointyClient";
import { isAdminRole, isManagerRole, isStaffRole, normalizeRole } from "./utils/roles";

const Stack = createStackNavigator();

const Drawer = createDrawerNavigator();

const normalizeTestIdPart = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';

const DrawerItemRow = ({ icon, label, onPress, trailing }) => (
  <TouchableOpacity
    onPress={onPress}
    style={styles.itemRow}
    testID={`navigation-drawer-${normalizeTestIdPart(label)}-btn`}
  >
    <View style={styles.itemLeft}>
      <Ionicons
        name={icon}
        size={18}
        color="#C8C8C8"
        style={{ marginRight: 14 }}
      />
      <Text style={styles.itemText}>{label}</Text>
    </View>
    {trailing}
  </TouchableOpacity>
);

const CustomDrawerContent = (props) => {
  const dispatch = useDispatch();
  const posthog = usePostHog();
  const { businessProfile, user, token, tenantId } = useSelector((s) => s.auth);
  const [bookingCount, setBookingCount] = useState(0);
  const role = normalizeRole(user?.role) || "Admin";
  const isStaffUser = isStaffRole(role);
  const isManagerUser = isManagerRole(role);
  const isAdminUser = isAdminRole(role);

  const refreshBookingCount = useCallback(async () => {
    if (!token || !tenantId) return;
    try {
      const data = await getNotificationCounts(token, tenantId);
      const count = Number(data?.newBookings ?? data?.NewBookings ?? 0);
      setBookingCount(Number.isFinite(count) ? count : 0);
    } catch (_e) {
      setBookingCount(0);
    }
  }, [tenantId, token]);

  useEffect(() => {
    refreshBookingCount();
  }, [refreshBookingCount]);

  const initials = (() => {
    // For staff users, use their name instead of business name
    const name =
      isStaffUser || isManagerUser
        ? user?.name || user?.givenname || ""
        : businessProfile?.businessName || "";

    if (!name) return "HE";
    const parts = name.split(" ").filter(Boolean);
    return (
      (parts[0]?.[0] || "").toUpperCase() + (parts[1]?.[0] || "").toUpperCase()
    );
  })();

  return (
    <LinearGradient colors={["#2B2B2E", "#1E1E21"]} style={styles.drawerRoot}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={{ paddingBottom: 0 }}
      >
        <View style={styles.header}>
          <View style={styles.initialsCircle}>
            <Text style={styles.initialsText}>{initials || "HE"}</Text>
          </View>
          <Text style={styles.businessName}>
            {isStaffUser || isManagerUser
              ? user?.name || user?.givenname || "Hari"
              : businessProfile?.firstName || "Hari"}
          </Text>
        </View>

        <View style={styles.menuSection}>
          <DrawerItemRow
            icon="calendar-outline"
            label="BOOKING"
            onPress={() => {
              props.navigation.closeDrawer();
              props.navigation.navigate("BookingPanel");
            }}
            trailing={
              bookingCount > 0 ? (
                <View style={styles.bookingBadge}>
                  <Text style={styles.bookingBadgeText}>
                    {bookingCount > 99 ? "99+" : bookingCount}
                  </Text>
                </View>
              ) : null
            }
          />
          <View style={styles.separator} />
          {!isStaffUser && (
            <>
              {isAdminUser && (
                <>
                  <DrawerItemRow
                    icon="chatbubbles-outline"
                    label="REVIEWS"
                    onPress={() => props.navigation.navigate("Reviews")}
                  />
                  <View style={styles.separator} />
                </>
              )}
              <DrawerItemRow
                icon="book-outline"
                label="CUSTOMER"
                onPress={() => props.navigation.navigate("Customers")}
              />
              <View style={styles.separator} />
            </>
          )}
          <DrawerItemRow
            icon="settings-outline"
            label="SETTINGS"
            onPress={() => props.navigation.navigate("Settings")}
          />
          <View style={styles.separator} />
          <DrawerItemRow
            icon="notifications-outline"
            label="NOTIFICATION"
            onPress={() => props.navigation.navigate("NotificationSettings")}
          />
          <View style={styles.separator} />
          <DrawerItemRow
            icon="image-outline"
            label="CHANGE BACKGROUND"
            onPress={() => props.navigation.navigate("ChangeBackground")}
          />
          <View style={styles.separator} />
          <DrawerItemRow
            icon="chatbox-ellipses-outline"
            label="FEEDBACK"
            onPress={() => props.navigation.navigate("Feedback")}
          />
          <View style={styles.separator} />
          <DrawerItemRow
            icon="information-circle-outline"
            label="ABOUT"
            onPress={() => props.navigation.navigate("About")}
          />
        </View>
      </DrawerContentScrollView>

      <View style={styles.footerBar}>
        <TouchableOpacity onPress={() => props.navigation.closeDrawer()} testID="navigation-touchableopacity-2-btn">
          <Ionicons name="menu" size={28} color="#C8C8C8" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.footerSignOut}
          onPress={() => {
            posthog?.capture('user_logged_out');
            posthog?.reset();
            props.navigation.closeDrawer();
            dispatch(logout());
          }}
         testID="navigation-touchableopacity-3-btn">
          <Ionicons
            name="log-out-outline"
            size={18}
            color="#C8C8C8"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.itemText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};

const DrawerNavigator = () => (
  <Drawer.Navigator
    screenOptions={{
      headerShown: false,
      drawerStyle: styles.drawerWidth,
      drawerType: "front",
      overlayColor: "rgba(0,0,0,0.4)",
    }}
    drawerContent={(p) => <CustomDrawerContent {...p} />}
  >
    <Drawer.Screen name="HomeMain" component={HomeScreen} />
  </Drawer.Navigator>
);

const AppNavigator = () => {
  const posthog = usePostHog();
  const routeNameRef = useRef();
  const navigationRef = useRef();
  const { tenantId, user } = useSelector((state) => state.auth);
  const staffId = user?.staffId;

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        routeNameRef.current = navigationRef.current?.getCurrentRoute()?.name;
      }}
      onStateChange={async () => {
        const previousRouteName = routeNameRef.current;
        const currentRouteName = navigationRef.current?.getCurrentRoute()?.name;

        if (currentRouteName && previousRouteName !== currentRouteName) {
          posthog.screen(currentRouteName, {
            tenant_id: tenantId || null,
            staff_id: staffId || null,
          });
          console.log(`Screen tracked: ${currentRouteName}`, { tenantId, staffId });
        }

        routeNameRef.current = currentRouteName;
      }}
    >
      <Stack.Navigator initialRouteName="Login">
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Home"
          component={DrawerNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="BookingPanel"
          component={BookingPanelScreen}
          options={{
            title: "",
            headerStyle: { backgroundColor: "#101317" },
            headerTintColor: "#FFFFFF",
            headerBackTitleVisible: false,
          }}
        />
        <Stack.Screen
          name="CreateAppointment"
          component={CreateAppointmentScreen}
          options={{ title: "", headerBackTitleVisible: false }}
        />
        <Stack.Screen
          name="AppointmentDetail"
          component={AppointmentDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="GroupAppointment"
          component={GroupAppointmentScreen}
          options={{ title: "Group Booking" }}
        />
        <Stack.Screen
          name="RecurringBooking"
          component={RecurringBookingScreen}
          options={{ title: "Recurring Booking" }}
        />
        <Stack.Screen
          name="StaffServices"
          component={StaffServicesScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="EditStaff"
          component={EditStaffScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="OrderList"
          component={OrderListScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="QuickView"
          component={QuickViewScreen}
          options={{
            title: "Quick View",
            headerStyle: { backgroundColor: "#fff" },
            headerTintColor: "#03A9F4",
            headerTitleStyle: { color: "#27333b" },
            headerBackTitleVisible: false,
          }}
        />
        <Stack.Screen
          name="WeekView"
          component={WeekViewScreen}
          options={{
            title: "Week View",
            headerStyle: { backgroundColor: "#fff" },
            headerTintColor: "#03A9F4",
            headerTitleStyle: { color: "#27333b" },
            headerBackTitleVisible: false,
          }}
        />
        <Stack.Screen
          name="MonthView"
          component={MonthViewScreen}
          options={{
            title: "Month View",
            headerStyle: { backgroundColor: "#fff" },
            headerTintColor: "#03A9F4",
            headerTitleStyle: { color: "#27333b" },
            headerBackTitleVisible: false,
          }}
        />
        <Stack.Screen
          name="MonthEntityAppointments"
          component={MonthEntityAppointmentsScreen}
          options={{
            title: "",
            headerStyle: { backgroundColor: "#fff" },
            headerTintColor: "#03A9F4",
            headerBackTitleVisible: false,
          }}
        />
        <Stack.Screen
          name="RescheduleAppointment"
          component={RescheduleAppointmentScreen}
          options={{ title: "", headerBackTitleVisible: false }}
        />
        <Stack.Screen
          name="SelectService"
          component={SelectServiceScreen}
          options={{ title: "Service" }}
        />
        <Stack.Screen
          name="SelectStaff"
          component={SelectStaffScreen}
          options={{
            title: "",
            headerTintColor: "#03A9F4",
            headerBackTitle: "Home",
            headerBackTitleVisible: true,
          }}
        />
        <Stack.Screen
          name="SelectAddOns"
          component={SelectAddOnsScreen}
          options={{ title: "Add-ons" }}
        />
        <Stack.Screen
          name="FillIntakeForms"
          component={FillIntakeFormsScreen}
          options={{ title: "Custom Form" }}
        />
        <Stack.Screen
          name="SelectCustomer"
          component={SelectCustomerScreen}
          options={{ title: "" }}
        />
        <Stack.Screen
          name="Customers"
          component={CustomersScreen}
          options={{ title: "Customers" }}
        />
        <Stack.Screen
          name="CustomerProfile"
          component={CustomerProfileScreen}
          options={({ navigation }) => ({
            title: "",
            headerBackTitleVisible: false,
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={styles.headerBackTouch}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
               testID="navigation-touchableopacity-4-btn">
                <Ionicons name="chevron-back" size={28} color="#03A9F4" />
              </TouchableOpacity>
            ),
          })}
        />
        <Stack.Screen
          name="CustomerAppointments"
          component={CustomerAppointmentsScreen}
          options={{ title: "Appointments" }}
        />
        <Stack.Screen
          name="CustomerGiftCertificates"
          component={CustomerGiftCertificatesScreen}
          options={{ title: "Gift Certificates" }}
        />
        <Stack.Screen
          name="CustomerPayments"
          component={CustomerPaymentsScreen}
          options={{ title: "Payments" }}
        />
        <Stack.Screen
          name="CustomerReviews"
          component={CustomerReviewsScreen}
          options={{ title: "Reviews" }}
        />
        <Stack.Screen
          name="CustomerJourney"
          component={CustomerJourneyScreen}
          options={{ title: "Journey" }}
        />
        <Stack.Screen
          name="CustomerNotes"
          component={CustomerNotesScreen}
          options={{ title: "Notes" }}
        />
        <Stack.Screen
          name="AddCustomer"
          component={AddCustomerScreen}
          options={{ title: "New Customer" }}
        />
        <Stack.Screen
          name="FutureUnavailability"
          component={FutureUnavailabilityScreen}
          options={{
            headerStyle: { backgroundColor: "transparent" },
            headerTransparent: true,
            headerTintColor: "#fff",
            headerTitle: "",
          }}
        />
        <Stack.Screen
          name="StaffBlockTimes"
          component={StaffBlockTimesScreen}
          options={{
            headerStyle: { backgroundColor: "transparent" },
            headerTransparent: true,
            headerTintColor: "#fff",
            headerTitle: "",
            headerBackTitle: "Future Unavailability",
            headerBackTitleVisible: true,
          }}
        />
        <Stack.Screen
          name="AddBlockDate"
          component={AddBlockDateScreen}
          options={{
            presentation: "modal",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="AddBlockTime"
          component={AddBlockTimeScreen}
          options={{
            presentation: "modal",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="SelectFutureUnavailabilityStaff"
          component={SelectFutureUnavailabilityStaffScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="Payment"
          component={PaymentScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="PaymentDetails"
          component={PaymentDetailsScreen}
          options={{
            headerTitle: "Payment Details",
            headerTintColor: "#fff",
            headerStyle: { backgroundColor: "#03A9F4" },
            headerBackTitle: "Back",
            headerBackTitleVisible: true,
          }}
        />
        <Stack.Screen
          name="About"
          component={AboutScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Home",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="Feedback"
          component={FeedbackScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Home",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ChangeBackground"
          component={ChangeBackgroundScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Home",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="NotificationSettings"
          component={NotificationSettingsScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#000",
            headerBackTitle: "Home",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="SelectCountry"
          component={SelectCountryScreen}
          options={{ title: "Select Country" }}
        />
        <Stack.Screen
          name="SelectState"
          component={SelectStateScreen}
          options={{ title: "Select State" }}
        />
        <Stack.Screen
          name="SelectCity"
          component={SelectCityScreen}
          options={{ title: "Select City" }}
        />
        <Stack.Screen
          name="SelectProfession"
          component={SelectProfessionScreen}
          options={{ title: "Select Profession" }}
        />
        <Stack.Screen
          name="Reviews"
          component={ReviewsScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Reviews",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Settings",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="StaffManagement"
          component={StaffManagementScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Staff",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ServiceManagement"
          component={ServiceManagementScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Services",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="ResourceManagement"
          component={ResourceManagementScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Resources",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="PostalCode"
          component={PostalCodeScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Postal Codes",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="EditPostalCode"
          component={EditPostalCodeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="BusinessHours"
          component={BusinessHoursScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Business Hours",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="BusinessProfile"
          component={BusinessProfileScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="Tax"
          component={TaxScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Tax",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="AddOns"
          component={AddOnsScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Add-Ons",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="IntakeForm"
          component={IntakeFormScreen}
          options={{
            headerTransparent: true,
            headerTitle: "",
            headerTintColor: "#fff",
            headerBackTitle: "Intake Form",
            headerBackTitleVisible: true,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="AddIntakeForm"
          component={AddIntakeFormScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="SelectMultipleServices"
          component={SelectMultipleServicesScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="AddAddOn"
          component={AddAddOnScreen}
          options={{
            headerShown: false,
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

const styles = StyleSheet.create({
  drawerRoot: { flex: 1 },
  drawerWidth: { width: Math.min(Dimensions.get("window").width * 0.7, 280) },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 16,
    alignItems: "center",
  },
  initialsCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: "#C8C8C8",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  initialsText: { color: "#fff", fontSize: 36, fontFamily: "BRADHITC" },
  businessName: { color: "#CFCFCF", fontSize: 16, textAlign: "center" },
  menuSection: { paddingHorizontal: 12, paddingTop: 8 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  itemLeft: { flexDirection: "row", alignItems: "center" },
  itemText: { color: "#FFFFFF", fontSize: 15, letterSpacing: 1 },
  bookingBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E53935",
  },
  bookingBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  separator: { height: 1, backgroundColor: "#404046", marginLeft: 40 },
  footerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#404046",
    marginHorizontal: 12,
    marginBottom: 40,
  },
  footerSignOut: { flexDirection: "row", alignItems: "center" },
  headerBackTouch: {
    marginLeft: 8,
    padding: 4,
  },
});
