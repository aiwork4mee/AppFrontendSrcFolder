import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import { getOrderPayments, refundOrderPayment } from "../api/appointyClient";
import {
  formatDateTime,
  getNextUrl,
  getPagedResults,
  getPaymentAmount,
  getPaymentDate,
  getPaymentMode,
  getPaymentType,
  pickValue,
  sanitizeText,
} from "./customerProfileUtils";

const getPaymentId = (payment) =>
  pickValue(payment, ["id", "Id", "paymentId", "PaymentId"], null);

const getPaymentStatus = (payment) => pickValue(payment, ["status", "Status"], null);

const isRefundedPayment = (payment) => {
  const status = getPaymentStatus(payment);
  if (typeof status === "string") {
    const normalized = status.trim().toLowerCase();
    return normalized === "refunded" || normalized === "2";
  }
  return Number(status) === 2;
};

const getStatusLabel = (payment) => {
  if (isRefundedPayment(payment)) return "REFUNDED";
  const status = getPaymentStatus(payment);
  if (typeof status === "string" && status.trim()) return status.trim().toUpperCase();
  return "PAID";
};

const getPaymentNote = (payment) =>
  sanitizeText(pickValue(payment, ["paymentNote", "PaymentNote", "note", "Note"], ""));

const getAdditionalAmount = (payment) =>
  Number(pickValue(payment, ["additionalAmount", "AdditionalAmount"], 0) || 0);

const getDiscountAmount = (payment) =>
  Number(pickValue(payment, ["discount", "Discount"], 0) || 0);

const PaymentDetailsScreen = ({ route }) => {
  const { orderId } = route.params || {};
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);

  const [payments, setPayments] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refundingPaymentId, setRefundingPaymentId] = useState(null);
  const [error, setError] = useState(null);
  const nextUrlRef = useRef(null);

  useEffect(() => {
    nextUrlRef.current = nextUrl;
  }, [nextUrl]);

  const loadPayments = useCallback(
    async ({ reset = false } = {}) => {
      if (!orderId || !token || !tenantId) {
        setError("Payment details are unavailable.");
        setLoading(false);
        setRefreshing(false);
        return;
      }
      setError(null);

      if (reset) {
        setRefreshing(true);
        setNextUrl(null);
        nextUrlRef.current = null;
      }

      const activeNextUrl = reset ? null : nextUrlRef.current;

      if (!reset && activeNextUrl) {
        setLoadingMore(true);
      } else if (!reset) {
        setLoading(true);
      }

      try {
        const response = await getOrderPayments(orderId, token, tenantId, {
          offset: 0,
          limit: 100,
          nextUrl: activeNextUrl,
        });
        const incoming = getPagedResults(response).sort((a, b) => {
          const dateA = new Date(getPaymentDate(a)).getTime() || 0;
          const dateB = new Date(getPaymentDate(b)).getTime() || 0;
          return dateB - dateA;
        });

        if (reset || !activeNextUrl) {
          setPayments(incoming);
        } else {
          setPayments((prev) => [...prev, ...incoming]);
        }

        const updatedNextUrl = getNextUrl(response);
        setNextUrl(updatedNextUrl);
        nextUrlRef.current = updatedNextUrl;
      } catch (loadError) {
        console.error("Failed to load order payments:", loadError);
        setError("Unable to load payment details.");
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [orderId, tenantId, token]
  );

  useEffect(() => {
    loadPayments({ reset: true });
  }, [loadPayments]);

  const handleRefundPayment = useCallback(
    async (paymentId) => {
      setRefundingPaymentId(paymentId);
      try {
        const response = await refundOrderPayment(paymentId, token);
        if (response?.isSuccess === false) {
          Alert.alert("Refund Failed", response.message || "Unable to refund payment.");
          return;
        }
        await loadPayments({ reset: true });
      } catch (refundError) {
        console.error("Refund payment failed:", refundError);
        const message =
          refundError.response?.data?.message ||
          refundError.message ||
          "Unable to refund payment.";
        Alert.alert("Refund Failed", message);
      } finally {
        setRefundingPaymentId(null);
      }
    },
    [loadPayments, token]
  );

  const handleRefundPress = useCallback(
    (payment) => {
      const paymentId = getPaymentId(payment);
      if (!paymentId) {
        Alert.alert("Refund Failed", "Invalid payment selected.");
        return;
      }
      Alert.alert("Refund Payment?", "Are you sure you want to refund this payment?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Refund",
          style: "destructive",
          onPress: () => handleRefundPayment(paymentId),
        },
      ]);
    },
    [handleRefundPayment]
  );

  const renderItem = ({ item, index }) => {
    const paymentId = getPaymentId(item);
    const refunded = isRefundedPayment(item);
    const refunding = refundingPaymentId === paymentId;
    const paymentNote = getPaymentNote(item);

    return (
      <View key={`payment-${index}`} style={styles.card}>
        <View style={styles.mainRow}>
          <View style={styles.leftColumn}>
            <Text style={styles.dateText}>{formatDateTime(getPaymentDate(item))}</Text>
            <Text style={styles.metaText}>Mode: {getPaymentMode(item) || "-"}</Text>
            <Text style={styles.metaText}>
              Additional: {currencySymbol}
              {getAdditionalAmount(item).toFixed(2)}
            </Text>
            <Text style={styles.metaText}>
              Discount: {currencySymbol}
              {getDiscountAmount(item).toFixed(2)}
            </Text>
            {paymentNote ? <Text style={styles.noteText}>Note: {paymentNote}</Text> : null}
          </View>

          <View style={styles.rightColumn}>
            <Text style={styles.amountText}>
              {currencySymbol}
              {getPaymentAmount(item).toFixed(2)}
            </Text>
            <Text style={styles.typeText}>{getPaymentType(item) || "-"}</Text>
            <View style={[styles.statusPill, refunded ? styles.refundedPill : styles.paidPill]}>
              <Text style={[styles.statusText, refunded ? styles.refundedText : styles.paidText]}>
                {getStatusLabel(item)}
              </Text>
            </View>
          </View>
        </View>

        {!refunded ? (
          <TouchableOpacity
            style={[styles.refundButton, refunding && styles.refundButtonDisabled]}
            onPress={() => handleRefundPress(item)}
            disabled={refunding}
           testID={`paymentdetailsscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
            {refunding ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.refundButtonText}>Refund</Text>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => loadPayments({ reset: true })} testID="paymentdetailsscreen-touchableopacity-2-btn">
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={payments}
        keyExtractor={(item, index) => String(getPaymentId(item) || `${index}`)}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadPayments({ reset: true })}
          />
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No payment history found.</Text>}
        ListFooterComponent={
          nextUrl ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.loadMoreDisabled]}
              onPress={() => loadPayments()}
              disabled={loadingMore}
             testID="paymentdetailsscreen-touchableopacity-3-btn">
              {loadingMore ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.loadMoreText}>Load More</Text>
              )}
            </TouchableOpacity>
          ) : null
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F7F9",
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    padding: 12,
    marginBottom: 12,
  },
  mainRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  leftColumn: {
    flex: 1,
    paddingRight: 12,
  },
  rightColumn: {
    minWidth: 90,
    alignItems: "flex-end",
  },
  amountText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
    textAlign: "right",
  },
  typeText: {
    marginTop: 2,
    fontSize: 12,
    color: "#5A5A5A",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  dateText: {
    fontSize: 12,
    color: "#777",
    marginBottom: 4,
  },
  statusPill: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  paidPill: {
    backgroundColor: "#E8F6EA",
  },
  refundedPill: {
    backgroundColor: "#FDECEA",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  paidText: {
    color: "#1E8E3E",
  },
  refundedText: {
    color: "#C62828",
  },
  metaText: {
    fontSize: 13,
    color: "#555",
    marginTop: 2,
  },
  noteText: {
    fontSize: 12,
    color: "#666",
    marginTop: 6,
    lineHeight: 18,
  },
  refundButton: {
    marginTop: 12,
    backgroundColor: "#EFAC56",
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  refundButtonDisabled: {
    backgroundColor: "#BDBDBD",
  },
  refundButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    backgroundColor: "#F6F7F9",
  },
  errorText: {
    color: "#D32F2F",
    fontSize: 15,
    textAlign: "center",
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: "#03A9F4",
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  emptyText: {
    marginTop: 12,
    color: "#777",
    fontSize: 13,
    textAlign: "center",
  },
  loadMoreButton: {
    alignSelf: "center",
    marginTop: 8,
    backgroundColor: "#03A9F4",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: 120,
    alignItems: "center",
  },
  loadMoreText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
  },
  loadMoreDisabled: {
    opacity: 0.75,
  },
});

export default PaymentDetailsScreen;
