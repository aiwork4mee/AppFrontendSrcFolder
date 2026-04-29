import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  Modal,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { usePostHog } from 'posthog-react-native';
import { useSelector, useDispatch } from "react-redux";
import { useActionSheet } from "@expo/react-native-action-sheet";
import { loadBackgroundImage } from "../store/backgroundSlice";
import {
  getPaymentOptions,
  getPaymentModes,
  processOfflinePayment,
  initializeSquarePayment,
  completeSquarePayment,
  validateGiftCertificate,
} from "../api/appointyClient";
import * as SecureStore from "expo-secure-store";

const PaymentScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { showActionSheetWithOptions } = useActionSheet();

	  const {
	    orderId,
	    remainingAmount = 0,
	    remainingAmountBase,
	    amountPaid = 0,
	    taxPercent = 0,
	  } = route.params || {};
  const posthog = usePostHog();
  const { customBackgroundUri } = useSelector((state) => state.background);
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);

  // Payment form state
  const initialToPay = Number.isFinite(remainingAmountBase)
    ? remainingAmountBase
    : remainingAmount;
  const [toPay, setToPay] = useState(
    (Number.isFinite(initialToPay) ? initialToPay : 0).toString(),
  );
  const [additionalCharges, setAdditionalCharges] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [paymentNote, setPaymentNote] = useState("");
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [tempNote, setTempNote] = useState("");
  
  // Gift certificate state
	  const [showGiftCodeDialog, setShowGiftCodeDialog] = useState(false);
	  const [tempGiftCode, setTempGiftCode] = useState("");
	  const [appliedGiftCertificate, setAppliedGiftCertificate] = useState(null);
	  const [validatingGiftCode, setValidatingGiftCode] = useState(false);
	  const squareCallbackHandledRef = useRef(false);

  // Payment methods state
  const [loading, setLoading] = useState(false);
  const [paymentOptions, setPaymentOptions] = useState(null);
  const [paymentModes, setPaymentModes] = useState(null);

  // Calculate total
  const parseAmount = (value) => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  };

  const taxRate = Math.max(0, Number(taxPercent) || 0);

  const calculateNetAmount = () => {
    const toPayAmount = parseAmount(toPay) || 0;
    const additionalAmount = parseAmount(additionalCharges) || 0;
    const discountAmount = parseAmount(discount) || 0;
    return Math.max(0, toPayAmount + additionalAmount - discountAmount);
  };

  const calculateTaxAmount = () => {
    const netAmount = calculateNetAmount();
    if (!taxRate) return 0;
    return Math.max(0, (netAmount * taxRate) / 100);
  };

  const calculateTotal = () => {
    const netAmount = calculateNetAmount();
    const taxAmount = calculateTaxAmount();
    return Math.max(0, netAmount + taxAmount);
  };
  
  // Calculate remaining balance after gift certificate
  const calculateRemainingBalance = () => {
    const total = calculateTotal();
    if (appliedGiftCertificate && appliedGiftCertificate.balance > 0) {
      const giftAmount = Math.min(appliedGiftCertificate.balance, total);
      return total - giftAmount;
    }
    return total;
  };

  const getQueryParamValue = (url, key) => {
    if (!url || !url.includes("?")) return null;
    const query = url.split("?")[1] || "";
    const pairs = query.split("&");
    for (const pair of pairs) {
      if (!pair) continue;
      const [pairKey, ...pairRest] = pair.split("=");
      if (pairKey === key) {
        return pairRest.join("=");
      }
    }
    return null;
  };

  const parseSquareCallbackData = (url) => {
    try {
      const dataValue = getQueryParamValue(url, "data");
      if (!dataValue) {
        console.warn("[Square] parseSquareCallbackData: no data param in url", { url: url?.slice(0, 100) });
        return null;
      }
      const decoded = decodeURIComponent(dataValue.replace(/\+/g, "%20"));
      return JSON.parse(decoded);
    } catch (error) {
      console.error("[Square] parseSquareCallbackData error", { message: error.message, url: url?.slice(0, 120) });
      return null;
    }
  };

  const finalizeSquarePayment = async (result) => {
    setLoading(true);
    try {
      const pendingJson = await SecureStore.getItemAsync(
        "pendingSquareTransaction",
      );
      const pending = pendingJson ? JSON.parse(pendingJson) : null;
      const pendingGuid = pending?.guid || pending?.orderId || "";
      const parts = pendingGuid.includes("#||#") ? pendingGuid.split("#||#") : [];
      const pendingOrderId = pending?.orderId || (parts[0] ? parseInt(parts[0], 10) : null);
      const pendingState = parts[1] || pendingGuid;
      const stateValue = result?.state || pendingState;
      if (!stateValue) {
        console.error("[Square] finalizeSquarePayment: missing state", { result, pending: !!pending });
        Alert.alert("Payment Error", "Missing Square payment reference");
        return;
      }
      const idForBackend = Number.isFinite(pendingOrderId)
        ? `${pendingOrderId}#||#${stateValue}`
        : stateValue;

      const payload = {
        id: idForBackend,
        transactionid: result?.transaction_id || "",
        clientTransactionId: result?.client_transaction_id || "",
        error: result?.error_code || "",
      };
      const effectiveTenantId = pending?.tenantId || tenantId;
      console.log("[Square] finalizeSquarePayment sending", { payload, effectiveTenantId, callbackResult: result });
      const response = await completeSquarePayment(
        payload,
        token,
        effectiveTenantId,
      );
      const statusText = String(result?.status || "").toUpperCase();
      const isSquareSuccessStatus = ["SUCCESS", "OK", "COMPLETED"].includes(
        statusText,
      );
      if (response?.isSuccess && isSquareSuccessStatus) {
        posthog?.capture('payment_completed', { order_id: orderId, payment_method: 'square' });
        await SecureStore.deleteItemAsync("pendingSquareTransaction");
        Alert.alert("Payment Success", "Square payment completed");
        navigation.goBack();
        return;
      }

      const message =
        response?.message ||
        result?.error_code ||
        "Square payment not completed";
      posthog?.capture('payment_failed', { order_id: orderId, payment_method: 'square' });
      console.warn("[Square] finalizeSquarePayment non-success", { response, result, statusText: String(result?.status) });
      Alert.alert("Payment Failed", message);
    } catch (error) {
      console.error("[Square] finalizeSquarePayment error", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Unable to complete Square payment";
      Alert.alert("Payment Error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSquareCallbackUrl = async (url) => {
    if (!url || !url.startsWith("appointyios://")) return;
    try {
      const pendingJson = await SecureStore.getItemAsync(
        "pendingSquareTransaction",
      );
      const pending = pendingJson ? JSON.parse(pendingJson) : null;
      if (pending?.source === "push_notification") {
        return;
      }
    } catch (error) {
      console.warn("[Square] Unable to read pending transaction source", {
        message: error?.message,
      });
    }
    const result = parseSquareCallbackData(url);
    if (!result) return;
    if (squareCallbackHandledRef.current) return;
    squareCallbackHandledRef.current = true;
    await finalizeSquarePayment(result);
  };

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  useEffect(() => {
    const handleUrlEvent = ({ url }) => {
      handleSquareCallbackUrl(url);
    };
    const subscription = Linking.addEventListener("url", handleUrlEvent);
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleSquareCallbackUrl(url);
      }
    });
    return () => {
      subscription.remove();
    };
  }, [token, tenantId]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require("../../assets/Photo.jpg");

  // Get current date
  const getCurrentDate = () => {
    const date = new Date();
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handlePaymentNotePress = () => {
    setTempNote(paymentNote);
    setShowNoteDialog(true);
  };

  const handleSaveNote = () => {
    setPaymentNote(tempNote);
    setShowNoteDialog(false);
  };

  const handleCancelNote = () => {
    setTempNote("");
    setShowNoteDialog(false);
  };
  
  // Gift certificate handlers
  const handleGiftCodePress = () => {
    setTempGiftCode(appliedGiftCertificate?.code || "");
    setShowGiftCodeDialog(true);
  };
  
  const handleApplyGiftCode = async () => {
    if (!tempGiftCode.trim()) {
      Alert.alert("Error", "Please enter a gift certificate code");
      return;
    }
    
    setValidatingGiftCode(true);
    try {
      const giftCert = await validateGiftCertificate(tempGiftCode.trim(), token, tenantId);
      
      // Validate gift certificate
      const currentDate = new Date();
      const expiryDate = new Date(giftCert.expiresOn);
      
      if (!giftCert.isEnabled) {
        Alert.alert("Error", "This gift certificate is not enabled");
        setValidatingGiftCode(false);
        return;
      }
      
      if (expiryDate < currentDate) {
        Alert.alert("Error", "This gift certificate has expired");
        setValidatingGiftCode(false);
        return;
      }
      
      if (giftCert.balance <= 0) {
        Alert.alert("Error", "This gift certificate has no remaining balance");
        setValidatingGiftCode(false);
        return;
      }
      
	      // Apply gift certificate
	      setAppliedGiftCertificate(giftCert);
	      setShowGiftCodeDialog(false);
	      
	    } catch (error) {
      console.error("Gift certificate validation error:", error);
      const errorMessage = error.response?.data?.message || "Invalid gift certificate code";
      Alert.alert("Error", errorMessage);
    } finally {
      setValidatingGiftCode(false);
    }
  };
  
  const handleCancelGiftCode = () => {
    setTempGiftCode("");
    setShowGiftCodeDialog(false);
  };
  
	  const handleRemoveGiftCertificate = () => {
	    setAppliedGiftCertificate(null);
	    setTempGiftCode("");
	  };

  const showPaymentOptions = (options, modes) => {
    // Check if any online payment gateway is enabled
    const enabledGateways =
      options.paymentGateway?.filter((gw) => {
        const enableSetting = gw.setting?.find((s) => s.name === "Enable");
        const isEnabled = enableSetting?.value?.toLowerCase() === "true";
        return isEnabled;
      }) || [];

    if (enabledGateways.length > 0) {
      // Show payment options (OFFLINE, SQUARE, etc.)
      const paymentOptionsList = ["OFFLINE"];
      enabledGateways.forEach((gateway) => {
        paymentOptionsList.push(gateway.name.toUpperCase());
      });
      paymentOptionsList.push("Cancel");

      const cancelButtonIndex = paymentOptionsList.length - 1;

      showActionSheetWithOptions(
        {
          options: paymentOptionsList,
          cancelButtonIndex,
          title: "PAYMENT OPTIONS",
          message: "Pay By",
        },
        (selectedIndex) => {
          if (
            selectedIndex === undefined ||
            selectedIndex === cancelButtonIndex
          ) {
            return;
          }

          if (selectedIndex === 0) {
            // OFFLINE selected - show payment modes
            showPaymentModes(modes);
          } else {
            // Online gateway selected
            const gateway = enabledGateways[selectedIndex - 1];
            console.log(`Selected payment option: ${gateway.name}`);

            if (gateway.name.toUpperCase() === "SQUARE") {
              handleSquarePayment();
            } else {
              // Future implementation for other online payments
              Alert.alert(
                "Coming Soon",
                `${gateway.name} payment integration coming soon`,
              );
            }
          }
        },
      );
    } else {
      // Only offline is available, show payment modes directly
      showPaymentModes(modes);
    }
  };

  const showPaymentModes = (modes) => {
    const modeOptions = modes.map((mode) => mode.name);
    modeOptions.push("Cancel");

    const cancelButtonIndex = modeOptions.length - 1;

    showActionSheetWithOptions(
      {
        options: modeOptions,
        cancelButtonIndex,
        title: "PAYMENT MODES",
        message: "Pay By",
      },
      (selectedIndex) => {
        if (
          selectedIndex === undefined ||
          selectedIndex === cancelButtonIndex
        ) {
          return;
        }

        const selectedMode = modes[selectedIndex];
        console.log(
          `Selected payment mode: ${selectedMode.name} (ID: ${selectedMode.id})`,
        );
        // Process the payment
        processPayment(selectedMode);
      },
    );
  };

	  const processPayment = async (paymentMode) => {
	    setLoading(true);
	    try {
	      const remainingBalance = calculateRemainingBalance();

	      if (remainingBalance > 0 && paymentMode.id === 11) {
	        Alert.alert("Alert", "Invalid Payment Mode");
	        setLoading(false);
        return;
      }
      
      const paymentData = {
        orderId: orderId,
        paymentModeId: paymentMode.id,
        amountToPay: parseFloat(toPay) || 0,
        additionalAmount: parseFloat(additionalCharges) || 0,
        discount: parseFloat(discount) || 0,
        giftcertificateCode: appliedGiftCertificate?.code || "",
        paymentNote: paymentNote || "",
      };

      const response = await processOfflinePayment(
        paymentData,
        token,
        tenantId,
      );

      if (response.isSuccess) {
        posthog?.capture('payment_completed', {
          order_id: orderId,
          payment_method: 'offline',
          payment_mode: paymentMode.name,
          amount: calculateTotal(),
        });
        navigation.goBack();
      } else {
        posthog?.capture('payment_failed', { order_id: orderId, payment_method: 'offline' });
        Alert.alert(
          "Payment Failed",
          response.message || "Unable to process payment",
        );
      }
    } catch (error) {
      posthog?.capture('payment_failed', { order_id: orderId, payment_method: 'offline' });
      console.error("Payment error:", error);
      const errorMessage =
        error.response?.data?.message || "Unable to process payment";
      Alert.alert("Payment Error", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSquarePayment = async () => {
    setLoading(true);
    try {
      const paymentData = {
        orderId: orderId,
        amountToPay: parseFloat(toPay) || 0,
        additionalAmount: parseFloat(additionalCharges) || 0,
        discount: parseFloat(discount) || 0,
        giftcertificateCode: appliedGiftCertificate?.code || "",
        paymentNote: paymentNote || "",
      };

      console.log("[Square] handleSquarePayment request data", paymentData);

      const morderResponse = await initializeSquarePayment(
        paymentData,
        token,
        tenantId,
      );

      if (morderResponse.isSuccess) {
        const squareData = morderResponse.result[0];
        console.log("[Square] Phase 1 complete, square data", squareData);

        await launchSquarePOS(squareData);
      } else {
        throw new Error(
          morderResponse.message || "Failed to initialize Square payment",
        );
      }
    } catch (error) {
      console.error("[Square] handleSquarePayment error", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Unable to process Square payment";
      Alert.alert("Payment Error", errorMessage);
      setLoading(false);
    }
  };

  const launchSquarePOS = async (squareData) => {
    try {
      console.log("Phase 2: Storing transaction and launching Square POS");

      // Store transaction data for Phase 3 callback
      const transactionData = {
        guid: squareData.id,
        orderId: orderId,
        amount: squareData.amount,
        currency: squareData.currencycode,
        locationId: squareData.locationId,
        tenantId: tenantId,
      };

      await SecureStore.setItemAsync(
        "pendingSquareTransaction",
        JSON.stringify(transactionData),
      );
      console.log("[Square] launchSquarePOS stored transaction", transactionData);
      squareCallbackHandledRef.current = false;

      // Construct Square POS request
      const callbackUrl = "appointyios://test"; // Must match Square dashboard configuration
      const squareRequest = {
        amount_money: {
          amount: squareData.amount * 100, // Convert to cents
          currency_code: squareData.currencycode || "INR",
        },
        callback_url: callbackUrl,
        client_id: "sq0idp-kcreGCuPAX5oQ5yhFj8z0w", // From old codebase
        location_id: squareData.locationId,
        version: "1.3",
        notes: squareData.id, // Store GUID in notes
        state: squareData.id.split("#||#")[1], // Extract GUID part
        options: {
          supported_tender_types: ["CREDIT_CARD", "CASH", "OTHER"],
          clear_default_fees: false,
          auto_return: true,
        },
      };

      const encodedData = encodeURIComponent(JSON.stringify(squareRequest));
      const squareUrl = `square-commerce-v1://payment/create?data=${encodedData}`;

      console.log("[Square] launchSquarePOS request", squareRequest);

      try {
        await Linking.openURL(squareUrl);
        console.log("[Square] Square POS launched");
      } catch (error) {
        console.error("[Square] launchSquarePOS error", {
          message: error.message,
          squareRequest,
        });

        // Square POS not installed or failed to launch
        const storeUrl = Platform.select({
          ios: "https://apps.apple.com/us/app/square-point-of-sale/id335393788",
          android: "https://play.google.com/store/apps/details?id=com.squareup",
        });

        Alert.alert(
          "Square POS Required",
          "Square Point of Sale app is not installed or failed to launch. Install it to process payments.",
          [
            {
              text: "Cancel",
              style: "cancel",
              onPress: () => setLoading(false),
            },
            { text: "Install", onPress: () => Linking.openURL(storeUrl) },
          ],
        );
        return;
      }

      // Loading will be cleared by Phase 3 callback or user can manually dismiss
    } catch (error) {
      console.error("[Square] launchSquarePOS error", {
        message: error.message,
        response: error.response?.data,
      });
      Alert.alert("Error", "Failed to launch Square POS app");
      setLoading(false);
    }
  };

  const handlePay = async () => {
    // Use cached data if available
    if (paymentOptions && paymentModes) {
      showPaymentOptions(paymentOptions, paymentModes);
      return;
    }

    setLoading(true);
    try {
      // Fetch payment options and modes
      const [optionsResponse, modesResponse] = await Promise.all([
        getPaymentOptions(token, tenantId),
        getPaymentModes(token, tenantId),
      ]);

      // Cache the responses
      setPaymentOptions(optionsResponse);
      setPaymentModes(modesResponse);

      // Show appropriate action sheet
      showPaymentOptions(optionsResponse, modesResponse);
    } catch (error) {
      console.error("Error fetching payment methods:", error);
      Alert.alert("Error", "Unable to fetch payment methods");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ImageBackground
        source={backgroundSource}
        style={styles.background}
        resizeMode="cover"
      >
        {/* Service color overlay */}
        <View style={[styles.overlay, { backgroundColor: "#03A9F4" }]} />

        <SafeAreaView style={styles.safeArea}>
          {/* Payment Card */}
          <View style={styles.paymentCard}>
            {/* Close Button */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => navigation.goBack()}
             testID="paymentscreen-touchableopacity-1-btn">
              <Ionicons name="close" size={24} color="#999" />
            </TouchableOpacity>

            {/* Date */}
            <Text style={styles.dateText}>{getCurrentDate()}</Text>

            <ScrollView
              style={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Payment Fields */}
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>To Pay</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={toPay}
                    onChangeText={setToPay}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                </View>
              </View>

              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Additional Charges</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={additionalCharges}
                    onChangeText={setAdditionalCharges}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                </View>
              </View>

              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Discount</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={discount}
                    onChangeText={setDiscount}
                    keyboardType="numeric"
                    placeholder="0"
                  />
                </View>
              </View>

              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>GST</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                  <Text style={styles.fieldValue}>
                    {calculateTaxAmount().toFixed(2)}
                  </Text>
                </View>
              </View>

              {/* Total */}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalAmount}>
                  {currencySymbol} {calculateTotal().toFixed(2)}
                </Text>
              </View>
              
              {/* Applied Gift Certificate */}
              {appliedGiftCertificate && (
                <View style={styles.giftCertSection}>
                  {/* Line 1: Gift icon + code + pencil + X */}
                  <View style={styles.giftCertHeader}>
                    <View style={styles.giftCertCodeRow}>
                      <Ionicons name="gift-outline" size={20} color="#03A9F4" />
                      <Text style={styles.giftCertCode}>{appliedGiftCertificate.code}</Text>
                      <TouchableOpacity onPress={handleGiftCodePress} testID="paymentscreen-touchableopacity-2-btn">
                        <Ionicons name="pencil-outline" size={18} color="#03A9F4" />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity onPress={handleRemoveGiftCertificate} testID="paymentscreen-touchableopacity-3-btn">
                      <Ionicons name="close-circle-outline" size={20} color="#999" />
                    </TouchableOpacity>
                  </View>
                  
                  {/* Line 2 & 3: Gift Certificate amount and Remaining Balance */}
                  <View style={styles.giftCertDetails}>
                    <View style={styles.giftCertRow}>
                      <Text style={styles.giftCertLabel}>Gift Certificate</Text>
                      <Text style={styles.giftCertAmount}>
                        {currencySymbol} {Math.min(appliedGiftCertificate.balance, calculateTotal()).toFixed(2)}
                      </Text>
                    </View>
                    <View style={[styles.giftCertRow, {marginBottom: 0}]}>
                      <Text style={styles.remainingLabel}>Remaining Balance</Text>
                      <Text style={styles.remainingAmount}>
                        {currencySymbol} {calculateRemainingBalance().toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Action Buttons */}
              {!appliedGiftCertificate && (
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={handleGiftCodePress}
                 testID="paymentscreen-touchableopacity-4-btn">
                  <Ionicons name="gift-outline" size={20} color="#03A9F4" />
                  <Text style={styles.actionButtonText}>
                    Redeem Gift Certificate
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handlePaymentNotePress}
               testID="paymentscreen-touchableopacity-5-btn">
                <Ionicons name="add-circle-outline" size={20} color="#03A9F4" />
                <Text style={styles.actionButtonText}>
                  {paymentNote
                    ? `Payment Note: ${paymentNote}`
                    : "Payment Note"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Bottom Payment Bar */}
          <View style={styles.bottomBar}>
            <Text style={styles.paidText}>
              Paid {currencySymbol}
              {amountPaid.toFixed(2)}
            </Text>
            <TouchableOpacity
              style={styles.payButton}
              onPress={handlePay}
              disabled={loading}
             testID="paymentscreen-touchableopacity-6-btn">
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.payButtonText}>
                  Pay {currencySymbol}
                  {calculateRemainingBalance().toFixed(2)}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </ImageBackground>

      {/* Payment Note Modal */}
      <Modal visible={showNoteDialog} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Payment Note</Text>
            <TextInput
              style={styles.noteInput}
              value={tempNote}
              onChangeText={setTempNote}
              placeholder="Enter payment note..."
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelModalButton]}
                onPress={handleCancelNote}
               testID="paymentscreen-touchableopacity-7-btn">
                <Text style={styles.cancelModalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveNote}
               testID="paymentscreen-touchableopacity-8-btn">
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      
      {/* Gift Certificate Modal */}
      <Modal visible={showGiftCodeDialog} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Gift Certificate</Text>
            <TextInput
              style={styles.giftCodeInput}
              value={tempGiftCode}
              onChangeText={setTempGiftCode}
              placeholder="Enter gift certificate code..."
              autoCapitalize="characters"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelModalButton]}
                onPress={handleCancelGiftCode}
                disabled={validatingGiftCode}
               testID="paymentscreen-touchableopacity-9-btn">
                <Text style={styles.cancelModalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.applyButton]}
                onPress={handleApplyGiftCode}
                disabled={validatingGiftCode}
               testID="paymentscreen-touchableopacity-10-btn">
                {validatingGiftCode ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={styles.applyButtonText}>Apply</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.85,
  },
  safeArea: {
    flex: 1,
    justifyContent: "flex-end",
  },
  paymentCard: {
    flex: 1,
    backgroundColor: "white",
    marginTop: 100,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    paddingBottom: 100,
    marginBottom: 20,
  },
  closeButton: {
    position: "absolute",
    top: 30,
    right: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f5f5f5",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
  dateText: {
    fontSize: 18,
    color: "#333",
    textAlign: "center",
    marginTop: 40,
    marginBottom: 30,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  fieldRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    paddingVertical: 8,
  },
  fieldLabel: {
    fontSize: 16,
    color: "#666",
    flex: 1,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    justifyContent: "flex-end",
  },
  currencySymbol: {
    fontSize: 16,
    color: "#999",
    marginRight: 5,
  },
  fieldInput: {
    fontSize: 16,
    color: "#333",
    textAlign: "right",
    minWidth: 80,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  fieldValue: {
    fontSize: 16,
    color: "#333",
    textAlign: "right",
    minWidth: 80,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 15,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  actionButtonText: {
    fontSize: 16,
    color: "#03A9F4",
    marginLeft: 10,
  },
  bottomBar: {
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: "#333",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  paidText: {
    fontSize: 16,
    color: "#999",
  },
  payButton: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
    minWidth: 140,
    alignItems: "center",
  },
  payButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "white",
    fontStyle: "italic",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    width: "85%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 15,
    color: "#333",
  },
  noteInput: {
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    minHeight: 100,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  modalButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 5,
    marginLeft: 10,
  },
  cancelModalButton: {
    backgroundColor: "#f5f5f5",
  },
  cancelModalButtonText: {
    color: "#666",
    fontSize: 16,
  },
  saveButton: {
    backgroundColor: "#03A9F4",
  },
  saveButtonText: {
    color: "white",
    fontSize: 16,
  },
  giftCodeInput: {
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    marginBottom: 20,
    textTransform: "uppercase",
  },
  applyButton: {
    backgroundColor: "#03A9F4",
    minWidth: 70,
    alignItems: "center",
    justifyContent: "center",
  },
  applyButtonText: {
    color: "white",
    fontSize: 16,
  },
  giftCertSection: {
    marginTop: 5,
    paddingTop: 5,
  },
  giftCertHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  giftCertCodeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  giftCertCode: {
    fontSize: 16,
    color: "#03A9F4",
    fontWeight: "600",
    marginLeft: 8,
    marginRight: 10,
  },
  giftCertDetails: {
    backgroundColor: "#f8f8f8",
    borderRadius: 8,
    padding: 15,
  },
  giftCertRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  giftCertLabel: {
    fontSize: 15,
    color: "#666",
  },
  giftCertAmount: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },
  remainingLabel: {
    fontSize: 15,
    color: "#666",
    fontWeight: "500",
  },
  remainingAmount: {
    fontSize: 16,
    color: "#333",
    fontWeight: "600",
  },
});

export default PaymentScreen;
