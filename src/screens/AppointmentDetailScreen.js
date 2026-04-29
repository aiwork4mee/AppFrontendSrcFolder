 import React, { useEffect, useState, useRef } from "react";
	 import {
	   View,
	   Text,
	  TouchableOpacity,
	  Image,
	  ImageBackground,
	  StyleSheet,
	  ActivityIndicator,
  Modal,
  TextInput,
  Keyboard,
  Switch,
  Alert,
  ScrollView,
	 } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import { usePostHog } from 'posthog-react-native';
import { getOrderDetails, updateAppointmentNote, cancelAppointment, requestReview, updateAppointmentCustomer, getAppointmentStatusList, updateArrivalStatus, createCustomStatus, approveAppointment, getTaxes, getCustomerById, getOrderPayments } from "../api/appointyClient";
import { useActionSheet } from "@expo/react-native-action-sheet";
import { loadBackgroundImage } from "../store/backgroundSlice";
import { isStaffRole } from "../utils/roles";
import { resolveServiceColor } from "../utils/serviceColor";

 const AppointmentDetailScreen = () => {
   const navigation = useNavigation();
   const route = useRoute();
   const dispatch = useDispatch();
   const { showActionSheetWithOptions } = useActionSheet();

   const posthog = usePostHog();
   const { orderId, refresh, appointmentFromFeed, appointmentId } = route.params;
   const { token, tenantId, user } = useSelector((state) => state.auth);
   const { customBackgroundUri } = useSelector((state) => state.background);
   const { currencySymbol } = useSelector((state) => state.business);

   const [orderDetails, setOrderDetails] = useState(null);
   const [loading, setLoading] = useState(true);
   const [error, setError] = useState(null);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [sendEmailOnCancel, setSendEmailOnCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [requestingReview, setRequestingReview] = useState(false);
  const [statusList, setStatusList] = useState([]);
  const [currentArrivalStatus, setCurrentArrivalStatus] = useState(null);
  const [approveModalVisible, setApproveModalVisible] = useState(false);
  const [sendEmailOnApprove, setSendEmailOnApprove] = useState(false);
  const [approving, setApproving] = useState(false);
  const [taxesPercent, setTaxesPercent] = useState(0);
  const [customerPrivateNote, setCustomerPrivateNote] = useState('');
  const [paymentHistoryMeta, setPaymentHistoryMeta] = useState({
    hasPaymentHistory: false,
    refundedAmount: 0,
  });
  const textInputRef = useRef(null);

  const sanitizeNoteText = (value) => (typeof value === 'string' ? value.trim() : '');

  const getPrivateNoteFromCustomer = (customerData) =>
    sanitizeNoteText(
      customerData?.profile?.note ??
      customerData?.profile?.Note ??
      customerData?.Profile?.note ??
      customerData?.Profile?.Note ??
      customerData?.note ??
      customerData?.Note ??
      ''
    );

  const getPagedPaymentResults = (payload) => {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload.results)) return payload.results;
    if (Array.isArray(payload.Results)) return payload.Results;
    return [];
  };

  const getPaymentStatusValue = (payment) => payment?.status ?? payment?.Status;

  const isRefundedPayment = (payment) => {
    const status = getPaymentStatusValue(payment);
    if (typeof status === "string") {
      const normalized = status.trim().toLowerCase();
      return normalized === "refunded" || normalized === "2";
    }
    return Number(status) === 2;
  };

  const getPaymentAmountValue = (payment) => {
    const value = Number(payment?.amountPaid ?? payment?.AmountPaid ?? payment?.amount ?? payment?.Amount ?? 0);
    return Number.isFinite(value) ? value : 0;
  };

  const fetchTaxes = async () => {
    try {
      if (!token || !tenantId) return;
      const taxes = await getTaxes(token, tenantId);
      const totalPercent = Array.isArray(taxes)
        ? taxes.reduce((sum, t) => {
            const p =
              Number(t?.Percentage ?? t?.percentage ?? t?.percent ?? t?.Percent ?? t?.rate ?? t?.Rate) || 0;
            return sum + p;
          }, 0)
        : 0;
      setTaxesPercent(totalPercent);
    } catch (error) {
      console.error('Failed to fetch taxes:', error);
    }
  };

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchOrderDetails();
    fetchStatusList();
    fetchTaxes();
  }, [dispatch, orderId, refresh, token, tenantId]);

  const fetchStatusList = async () => {
    try {
      const statuses = await getAppointmentStatusList(token, tenantId);
      setStatusList(statuses);
    } catch (error) {
      console.error('Failed to fetch status list:', error);
    }
  };

  // Handle new customer from AddCustomerScreen
  useEffect(() => {
    const handleNewCustomer = async () => {
      if (route.params?.newCustomer) {
        try {
          setLoading(true);
          // Update the appointment with the new customer
          await updateAppointmentCustomer(orderId, route.params.newCustomer.id, token, tenantId);
          // Refresh the order details to show the updated customer
          await fetchOrderDetails();
        } catch (error) {
          console.error('Failed to update customer:', error);
        } finally {
          setLoading(false);
        }
      }
    };
    
    handleNewCustomer();
  }, [route.params?.newCustomer]);

  // Refresh when returning from payment screen
  useFocusEffect(
    React.useCallback(() => {
      fetchOrderDetails();
    }, [])
  );

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const details = await getOrderDetails(orderId, token, tenantId);
      setOrderDetails(details);
      const hasPaymentHistoryFromOrder =
        Boolean(details?.hasPaymentHistory) || Boolean(details?.HasPaymentHistory);

      let hasPaymentHistory = hasPaymentHistoryFromOrder;
      let refundedAmount = 0;

      try {
        const paymentResponse = await getOrderPayments(orderId, token, tenantId, {
          offset: 0,
          limit: 100,
        });
        const payments = getPagedPaymentResults(paymentResponse);
        if (payments.length > 0) {
          hasPaymentHistory = true;
        }
        refundedAmount = payments
          .filter(isRefundedPayment)
          .reduce((sum, payment) => sum + getPaymentAmountValue(payment), 0);
      } catch (paymentErr) {
        console.error("Failed to fetch payment history:", paymentErr);
      }

      setPaymentHistoryMeta({
        hasPaymentHistory,
        refundedAmount: Math.round(refundedAmount * 100) / 100,
      });

      const customerFromOrder = details?.customer;
      const noteFromOrder = getPrivateNoteFromCustomer(customerFromOrder);

      if (noteFromOrder) {
        setCustomerPrivateNote(noteFromOrder);
      } else if (customerFromOrder?.id && customerFromOrder.id !== 1) {
        try {
          const customerDetails = await getCustomerById(customerFromOrder.id, token, tenantId);
          setCustomerPrivateNote(getPrivateNoteFromCustomer(customerDetails));
        } catch {
          setCustomerPrivateNote('');
        }
      } else {
        setCustomerPrivateNote('');
      }
      const targetAppointmentId = appointmentId || appointmentFromFeed?.id;
      const targetAppointment = details?.appointments?.find(a => a.id === targetAppointmentId) || details?.appointments?.[0];
      const arrivalStatus = targetAppointment?.appointmentStatus?.id;
      if (arrivalStatus !== undefined && arrivalStatus !== null) {
        setCurrentArrivalStatus(arrivalStatus);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
        <Text style={styles.errorText}>Error: {error}</Text>
      </View>
    );
  }

  const targetId = appointmentId || appointmentFromFeed?.id;
  const appointment = orderDetails?.appointments?.find(a => a.id === targetId) || orderDetails?.appointments?.[0];
  const customer = orderDetails?.customer;
  const customerProfilePicture = customer?.profilePicture;
  const customerId = customer?.id ?? customer?.Id ?? customer?.customerId ?? customer?.CustomerId ?? null;
  const isStaffUser = isStaffRole(user?.role);
  const serviceColor = resolveServiceColor(appointment);

  // Check if customer is unknown (customerId = 1 or no customer)
  const isUnknownCustomer = !customerId || Number(customerId) === 1;
  
  // Check payment status - prioritize fresh data from API over stale feed data
  const isPaid = appointment?.isPaid || false;
  const isCancelled = appointment?.isCancelled || false;
  // Use approval status from fresh order details (API), fallback to feed data only if not available
  const isApproved = appointment?.isApproved !== undefined 
    ? appointment.isApproved 
    : (appointmentFromFeed?.isApproved !== undefined ? appointmentFromFeed.isApproved : true);
  const isUnapproved = isApproved === false;
  const isFailed = appointment?.isFailed || false;
  const orderAddOns = orderDetails?.addOn || orderDetails?.AddOn || [];
  const orderAddOnAmountFallback = orderAddOns.reduce((sum, addon) => {
    const cost = addon?.cost ?? addon?.Cost ?? addon?.amount ?? addon?.Amount ?? 0;
    return sum + Number(cost || 0);
  }, 0);
  const orderAddOnAmount = orderDetails?.addOnAmount ?? orderDetails?.AddOnAmount ?? orderAddOnAmountFallback;
  const isSingleAppointmentOrder = (orderDetails?.appointments?.length || 0) <= 1;
  const totalCost =
    (appointment?.cost || 0) +
    (appointment?.addOnAmount || 0) +
    (isSingleAppointmentOrder ? orderAddOnAmount : 0);
  const appointmentDiscount = appointment?.discountAmount || 0;
  const orderDiscount = orderDetails?.discount || 0;
  const totalDiscount = isSingleAppointmentOrder
    ? (orderDiscount || appointmentDiscount)
    : (appointmentDiscount + orderDiscount);
  const normalizeNumber = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  };
  const round2 = (value) => Math.round(normalizeNumber(value) * 100) / 100;

  const pickFirstNumber = (obj, keys) => {
    if (!obj) return 0;
    for (const key of keys) {
      const value = obj?.[key];
      const n = normalizeNumber(value);
      if (n) return n;
    }
    return 0;
  };

  const sumTaxArray = (taxes, taxableAmount) => {
    if (!Array.isArray(taxes) || taxes.length === 0) return 0;

    const amountSum = taxes.reduce((sum, t) => {
      const n = pickFirstNumber(t, ['amount', 'Amount', 'taxAmount', 'TaxAmount', 'value', 'Value', 'total', 'Total']);
      return sum + n;
    }, 0);
    if (amountSum) return amountSum;

    const percentSum = taxes.reduce((sum, t) => {
      const n = pickFirstNumber(t, ['percentage', 'Percentage', 'percent', 'Percent', 'rate', 'Rate']);
      return sum + n;
    }, 0);
    if (!percentSum) return 0;
    return (normalizeNumber(taxableAmount) * percentSum) / 100;
  };

  const sumTaxPercent = (taxes) => {
    if (!Array.isArray(taxes) || taxes.length === 0) return 0;
    return taxes.reduce((sum, t) => {
      const n = pickFirstNumber(t, ['percentage', 'Percentage', 'percent', 'Percent', 'rate', 'Rate']);
      return sum + n;
    }, 0);
  };

  const subtotalAfterDiscount = totalCost - totalDiscount;
  const taxAmountDirect =
    pickFirstNumber(orderDetails, [
      'taxAmount',
      'TaxAmount',
      'tax',
      'Tax',
      'totalTax',
      'TotalTax',
      'taxTotal',
      'TaxTotal',
      'totalTaxAmount',
      'TotalTaxAmount',
      'taxesAmount',
      'TaxesAmount',
      'taxesTotal',
      'TaxesTotal',
    ]) ||
    pickFirstNumber(appointment, [
      'taxAmount',
      'TaxAmount',
      'tax',
      'Tax',
      'totalTax',
      'TotalTax',
      'taxTotal',
      'TaxTotal',
    ]);

  const taxAmountFromArray =
    sumTaxArray(orderDetails?.taxes ?? orderDetails?.Taxes, subtotalAfterDiscount) +
    sumTaxArray(appointment?.taxes ?? appointment?.Taxes, subtotalAfterDiscount);

  const candidateGrandTotal =
    pickFirstNumber(orderDetails, [
      'grandTotal',
      'GrandTotal',
      'totalAmount',
      'TotalAmount',
      'total',
      'Total',
      'amount',
      'Amount',
      'totalCost',
      'TotalCost',
      'actualCost',
      'ActualCost',
      'netAmount',
      'NetAmount',
      'finalAmount',
      'FinalAmount',
    ]) || pickFirstNumber(appointment, ['grandTotal', 'GrandTotal', 'totalAmount', 'TotalAmount', 'total', 'Total']);

  const taxAmountDerived =
    candidateGrandTotal > subtotalAfterDiscount ? candidateGrandTotal - subtotalAfterDiscount : 0;

  const amountPaid = normalizeNumber(orderDetails?.amountPaid);

  const taxAmountComputed =
    normalizeNumber(taxAmountDirect) ||
    normalizeNumber(taxAmountFromArray) ||
    normalizeNumber(taxAmountDerived);

  const taxPercentFromOrder =
    sumTaxPercent(orderDetails?.taxes ?? orderDetails?.Taxes) ||
    sumTaxPercent(appointment?.taxes ?? appointment?.Taxes);
  const taxPercentDerived =
    normalizeNumber(subtotalAfterDiscount) > 0 && normalizeNumber(taxAmountComputed)
      ? (normalizeNumber(taxAmountComputed) / normalizeNumber(subtotalAfterDiscount)) * 100
      : 0;
  const taxPercentValue =
    normalizeNumber(taxesPercent) ||
    normalizeNumber(taxPercentFromOrder) ||
    normalizeNumber(taxPercentDerived);
  const taxAmountFromRates =
    taxPercentValue ? (normalizeNumber(subtotalAfterDiscount) * normalizeNumber(taxPercentValue)) / 100 : 0;
  const taxAmount = round2(taxAmountComputed || taxAmountFromRates || 0);
  const paidWithoutTax =
    taxPercentValue > 0
      ? (normalizeNumber(amountPaid) * 100) / (100 + normalizeNumber(taxPercentValue))
      : normalizeNumber(amountPaid);
  const remainingAmountBase = round2(subtotalAfterDiscount - paidWithoutTax);
  const actualCost = round2(subtotalAfterDiscount + taxAmount);
  const remainingAmount = actualCost - amountPaid;
  
  const isFullyPaid = remainingAmount <= 0;
  const hasPaymentHistory = paymentHistoryMeta.hasPaymentHistory || amountPaid > 0;
  const isAmountRefunded = hasPaymentHistory && amountPaid <= 0;

  const totalOrderCost =
    orderDetails?.appointments?.reduce((sum, apt) => {
      return sum + (apt.cost || 0) + (apt.addOnAmount || 0);
    }, 0) +
    orderAddOnAmount -
    orderDiscount;
  const paymentSummaryTotal = isSingleAppointmentOrder
    ? actualCost
    : round2(normalizeNumber(candidateGrandTotal) || normalizeNumber(totalOrderCost));

  const appointmentAddOns = appointment?.addOn || [];
  const allAddOns = [...appointmentAddOns, ...orderAddOns];

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require("../../assets/Photo.jpg");

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleAddCustomer = () => {
    navigation.navigate("SelectCustomer", {
      orderId: orderId,
      returnScreen: "AppointmentDetail",
    });
  };

  const handleEditCustomer = () => {
    navigation.navigate("SelectCustomer", {
      orderId: orderId,
      currentCustomerId: customer?.id,
      returnScreen: "AppointmentDetail",
    });
  };

  const handleViewCustomerProfile = () => {
    if (isStaffUser) return;
    if (!customerId || Number(customerId) === 1) return;
    navigation.navigate('CustomerProfile', {
      customerId,
      customer,
    });
  };

   const handleAddPayment = () => {
     navigation.navigate("Payment", {
       orderId: orderId,
       remainingAmount: remainingAmount,
       remainingAmountBase: Math.max(0, remainingAmountBase),
       taxPercent: taxPercentValue,
       amountPaid: amountPaid,
       orderDetails: orderDetails,
       appointmentDiscount: totalDiscount,
     });
   };

   const handleViewPaymentDetails = () => {
     navigation.navigate("PaymentDetails", {
       orderId: orderId,
     });
   };

   const handleCheckInPress = () => {
     if (!statusList || statusList.length === 0) return;

     const options = statusList.map(s => s.status);
     options.push('Add New Status');
     options.push('Cancel');

     showActionSheetWithOptions(
       {
         options,
         cancelButtonIndex: options.length - 1,
         title: 'Select Status',
       },
       async (buttonIndex) => {
         if (buttonIndex === undefined || buttonIndex === options.length - 1) return;

         // Check if "Add New Status" was selected
         if (buttonIndex === options.length - 2) {
           handleAddNewStatus();
           return;
         }

         const selectedStatus = statusList[buttonIndex];
         try {
           const appointmentId = appointment?.id;
           if (!appointmentId) return;

           const response = await updateArrivalStatus(appointmentId, selectedStatus.id, token, tenantId);

           if (response?.isSuccess) {
             setCurrentArrivalStatus(selectedStatus.id);
             await fetchOrderDetails();
           }
         } catch (error) {
           console.error('Failed to update arrival status:', error);
           alert('Failed to update status');
         }
       }
     );
   };

   const handleAddNewStatus = () => {
     Alert.prompt(
       'Add New Status',
       'Enter the name for the new status:',
       [
         {
           text: 'Cancel',
           style: 'cancel',
         },
         {
           text: 'Add',
           onPress: async (statusName) => {
             if (!statusName || !statusName.trim()) {
               Alert.alert('Error', 'Please enter a status name');
               return;
             }

             try {
               const response = await createCustomStatus(statusName.trim(), token, tenantId);

               if (response?.isSuccess && response.result && response.result.length > 0) {
                 const newStatus = response.result[0];

                 // Refresh the status list
                 await fetchStatusList();

                 // Update the appointment with the new status
                 const appointmentId = appointment?.id;
                 if (appointmentId) {
                   const updateResponse = await updateArrivalStatus(appointmentId, newStatus.id, token, tenantId);

                   if (updateResponse?.isSuccess) {
                     setCurrentArrivalStatus(newStatus.id);
                     await fetchOrderDetails();
                   }
                 }
               } else {
                 Alert.alert('Error', response?.message || 'Failed to create status');
               }
             } catch (error) {
               console.error('Failed to create custom status:', error);
               Alert.alert('Error', 'Failed to create custom status');
             }
           },
         },
       ],
       'plain-text'
     );
   };

   const handleNotePress = () => {
     setNoteText(orderDetails?.note || '');
     setNoteModalVisible(true);
     // Focus the text input after modal opens
     setTimeout(() => {
       if (textInputRef.current) {
         textInputRef.current.focus();
       }
     }, 100);
   };

   const handleSaveNote = async () => {
     if (!noteText.trim() && !orderDetails?.note) {
       setNoteModalVisible(false);
       return;
     }

     setSavingNote(true);
     try {
       // Use the API function from appointyClient
       const response = await updateAppointmentNote(orderId, noteText.trim(), token, tenantId);

       if (response?.isSuccess) {
         posthog?.capture('appointment_note_updated', { order_id: orderId });
         setOrderDetails(prev => ({
           ...prev,
           note: noteText.trim()
         }));
         setNoteModalVisible(false);
       } else {
         throw new Error('Failed to update note');
       }
     } catch (error) {
       console.error('Failed to update note:', error);
       alert('Failed to update note. Please try again.');
     } finally {
       setSavingNote(false);
     }
   };

    const handleCancelNote = () => {
      setNoteModalVisible(false);
      setNoteText('');
    };

    const handleMenuPress = () => {
      setMenuVisible(true);
    };

    const handleCancelAppointment = () => {
      setMenuVisible(false);
      setCancelModalVisible(true);
    };

    const handleConfirmCancel = async () => {
      if (!appointment?.id) {
        alert('Appointment ID not found');
        return;
      }

      setCancelling(true);
      try {
        const response = await cancelAppointment(appointment.id, sendEmailOnCancel, token, tenantId);
        
        if (response?.isSuccess) {
          posthog?.capture('appointment_cancelled', { order_id: orderId, email_sent: sendEmailOnCancel });
          setCancelModalVisible(false);
          alert('Appointment cancelled successfully');
          fetchOrderDetails();
        } else {
          throw new Error(response?.message || 'Failed to cancel appointment');
        }
      } catch (error) {
        console.error('Failed to cancel appointment:', error);
        alert(error.message || 'Failed to cancel appointment. Please try again.');
      } finally {
        setCancelling(false);
      }
    };

    const handleCancelModalClose = () => {
      setCancelModalVisible(false);
      setSendEmailOnCancel(false);
    };

    const handleRequestReview = () => {
      setMenuVisible(false);
      setReviewModalVisible(true);
    };

    const handleConfirmReview = async () => {
      if (!appointment?.id) {
        alert('Appointment ID not found');
        return;
      }

      setRequestingReview(true);
      try {
        const response = await requestReview(appointment.id, token, tenantId);
        
        if (response?.isSuccess) {
          posthog?.capture('review_requested', { order_id: orderId });
          setReviewModalVisible(false);
          alert(response?.message || 'Review request sent successfully');
          fetchOrderDetails();
        } else {
          throw new Error(response?.message || 'Failed to send review request');
        }
      } catch (error) {
        console.error('Failed to request review:', error);
        alert(error.message || 'Failed to send review request. Please try again.');
      } finally {
        setRequestingReview(false);
      }
    };

    const handleReviewModalClose = () => {
      setReviewModalVisible(false);
    };

    const handleApprovePress = () => {
      setMenuVisible(false);
      setApproveModalVisible(true);
    };

    const handleConfirmApprove = async () => {
      if (!orderId) {
        alert('Order ID not found');
        return;
      }

      try {
        setApproving(true);
        await approveAppointment(orderId, sendEmailOnApprove, token, tenantId);
        posthog?.capture('appointment_approved', { order_id: orderId, email_sent: sendEmailOnApprove });
        setApproveModalVisible(false);
        setSendEmailOnApprove(false);
        await fetchOrderDetails();
        alert('Appointment approved successfully');
      } catch (error) {
        alert('Failed to approve appointment: ' + error.message);
      } finally {
        setApproving(false);
      }
    };

    const handleApproveModalClose = () => {
      setApproveModalVisible(false);
      setSendEmailOnApprove(false);
    };

  return (
    <View style={{ flex: 1 }}>
      <ImageBackground
        source={backgroundSource}
        style={styles.background}
        resizeMode="cover"
      >
        {/* Service color overlay */}
        <View style={[styles.overlay, { backgroundColor: serviceColor }]} />

        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} testID="appointmentdetailscreen-touchableopacity-1-btn">
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
             {!isCancelled && (
               <TouchableOpacity onPress={handleMenuPress} testID="appointmentdetailscreen-touchableopacity-2-btn">
                 <Ionicons name="ellipsis-vertical" size={24} color="#fff" />
               </TouchableOpacity>
             )}
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.customerSection}>
                <TouchableOpacity
                  onPress={handleViewCustomerProfile}
                  disabled={isUnknownCustomer || isStaffUser}
                  activeOpacity={0.7}
		               testID="appointmentdetailscreen-touchableopacity-3-btn">
	                <View style={styles.customerCircle}>
	                  {customerProfilePicture ? (
	                    <Image source={{ uri: customerProfilePicture }} style={styles.customerAvatarImage} />
	                  ) : (
	                    <Ionicons name="person" size={28} color="#fff" />
	                  )}
	                </View>
	              </TouchableOpacity>

              {isUnknownCustomer ? (
                <>
                  <Text style={styles.customerName}>Unknown User</Text>
                  <Text style={styles.customerSubtext}>unknown</Text>
                  <TouchableOpacity
                    style={styles.addCustomerButton}
                    onPress={handleAddCustomer}
                   testID="appointmentdetailscreen-touchableopacity-4-btn">
                    <Text style={styles.addCustomerText}>Add Customer</Text>
                    <Ionicons
                      name="create-outline"
                      size={16}
                      color="#fff"
                      style={styles.editIcon}
                    />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.customerMetaBlock}
                    onPress={handleViewCustomerProfile}
                    disabled={isUnknownCustomer || isStaffUser}
                    activeOpacity={0.7}
                   testID="appointmentdetailscreen-touchableopacity-5-btn">
                    <Text style={styles.customerName}>
                      {customer.firstName} {customer.lastName}
                    </Text>
                    <Text style={styles.customerSubtext}>{customer.userName}</Text>
                    <Text style={styles.customerSubtext}>
                      {customer.contactNumber?.cell}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={handleEditCustomer}
                   testID="appointmentdetailscreen-touchableopacity-6-btn">
                    <Ionicons name="create-outline" size={20} color="#fff" />
                  </TouchableOpacity>

                  {!isCancelled && !isUnapproved && (
                    <TouchableOpacity
                      style={[
                        styles.checkInButton,
                        currentArrivalStatus === 2 && { backgroundColor: '#66CC33', borderWidth: 0 },
                        currentArrivalStatus === 4 && { backgroundColor: 'rgba(255, 0, 0, 0.5)', borderWidth: 1, borderColor: '#fff' },
                      ]}
                      onPress={handleCheckInPress}
                     testID="appointmentdetailscreen-touchableopacity-7-btn">
                      <Text style={styles.checkInText}>
                        {statusList.find(s => s.id === currentArrivalStatus)?.status || 'Check-In'}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color="#fff" />
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>

            {!isCancelled && (
              <TouchableOpacity 
                style={styles.topEditButton}
                onPress={() => navigation.navigate('RescheduleAppointment', {
                  orderId: orderId,
                  appointment: appointment,
                  orderDetails: orderDetails
                })}
               testID="appointmentdetailscreen-touchableopacity-8-btn">
                <Ionicons name="pencil-outline" size={24} color="#fff" />
              </TouchableOpacity>
            )}

            <View style={styles.contentSection}>
          <Text style={[
              styles.confirmBookingText, 
              isPaid && { color: '#179C20' },
              isCancelled && { color: '#999999' },
              (isUnapproved && isFailed) && { color: '#999999' },
              (isUnapproved && !isFailed && !isPaid && !isCancelled) && { color: '#FF0000' }
            ]}>
            {isCancelled ? 'Cancelled Booking' : 
             (isUnapproved && isFailed) ? 'Failed' : 
             isPaid ? 'Paid' : 
             (isUnapproved && !isCancelled) ? 'Waiting for approval' : 
             'Confirm Booking'}
          </Text>

          {/* Date */}
          <Text style={styles.dateText}>
            {appointment && formatDate(appointment.startTime)}
          </Text>

          {/* Service Details */}
          <View style={styles.serviceDetails}>
            <View style={styles.serviceRow}>
              <View style={styles.serviceColumn}>
                <View
                  style={[styles.serviceCircle, { borderColor: serviceColor }]}
                />
                <View style={styles.connectingLine} />
              </View>
              <View style={styles.serviceInfo}>
                <Text style={styles.serviceName}>
                  {appointment?.serviceName}
                </Text>
                <Text style={styles.serviceTime}>
                  {appointment &&
                    `${formatTime(appointment.startTime)} → ${formatTime(appointment.endTime)}`}
                </Text>
                <Text style={styles.staffText}>
                  Staff: {appointment?.staffName}
                </Text>
              </View>
              <Text style={styles.priceText}>{currencySymbol}{appointment?.cost}</Text>
            </View>
          </View>

          {/* Intake Form Section */}
          {appointment?.customField && appointment.customField.length > 0 && (
            <View style={styles.compactSection}>
              <Ionicons name="information-circle" size={20} color="#03A9F4" style={styles.compactIcon} />
              <View style={styles.compactContent}>
                {appointment.customField.map((field, index) => (
                  <Text key={index} style={styles.compactText}>
                    {field.option} - {field.value || '—'}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {/* Add-ons Section */}
          {allAddOns.length > 0 && (
            <View style={styles.compactSection}>
              <Ionicons name="document-text-outline" size={20} color="#03A9F4" style={styles.compactIcon} />
              <View style={styles.compactContent}>
                {allAddOns.map((addon, index) => (
                  <Text key={index} style={styles.compactText}>
                    {addon.title || addon.option} - {currencySymbol}{addon.cost || 0}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {/* Notes Section */}
          <View style={styles.notesSection}>
            <View style={styles.notesRow}>
              <Ionicons name="document-outline" size={24} color="#03A9F4" />
              <View style={styles.notesContent}>
                <Text style={styles.notesLabel}>Note</Text>
                {orderDetails?.note ? (
                  <>
                    <Text style={styles.noteText}>
                      {orderDetails.note}
                    </Text>
                   <TouchableOpacity onPress={handleNotePress} testID="appointmentdetailscreen-touchableopacity-9-btn">
                     <Text style={styles.editNoteText}>Edit Note</Text>
                   </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity onPress={handleNotePress} testID="appointmentdetailscreen-touchableopacity-10-btn">
                    <Text style={styles.addNoteText}>Add Note</Text>
                  </TouchableOpacity>
                 )}
              </View>
            </View>
          </View>

          <View style={[styles.notesSection, styles.notesSectionLast]}>
            <View style={styles.notesRow}>
              <Ionicons name="lock-closed-outline" size={24} color="#03A9F4" />
              <View style={styles.notesContent}>
                <Text style={styles.notesLabel}>Customer Note</Text>
                {customerPrivateNote ? (
                  <Text style={styles.noteText}>{customerPrivateNote}</Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* Payment Button - only show if customer is selected and not cancelled */}
          {orderDetails?.appointments?.length > 1 && (
            <View style={styles.groupOrderCard}>
              <Text style={styles.groupOrderText}>
                This appointment is a part of group order ({currencySymbol}{totalOrderCost}) value.
              </Text>
              <TouchableOpacity 
                onPress={() => navigation.navigate('OrderList', { orderDetails, orderId })}
               testID="appointmentdetailscreen-touchableopacity-11-btn">
                <Text style={styles.seeFullOrderText}>See Full Order</Text>
              </TouchableOpacity>
            </View>
          )}

          {!isUnknownCustomer && (
            isCancelled ? (
              (amountPaid > 0 || isAmountRefunded || hasPaymentHistory) ? (
                <View style={[styles.paymentButton, { backgroundColor: '#4CAF5020', marginBottom: 10 }]}> 
                  <View style={styles.paymentSummaryRow}>
                    <Text style={[styles.paymentButtonText, styles.paymentSummaryText]}>
                      {isAmountRefunded
                        ? "Amount Refunded"
                        : (
                          <>
                            Paid <Text style={{ fontWeight: 'bold' }}>{currencySymbol}{amountPaid}</Text> out of <Text style={{ fontWeight: 'bold' }}>{currencySymbol}{paymentSummaryTotal}</Text> (incl of taxes)
                          </>
                        )}
                    </Text>
                    {hasPaymentHistory ? (
                      <TouchableOpacity onPress={handleViewPaymentDetails} testID="appointmentdetailscreen-touchableopacity-12-btn">
                        <Text style={styles.paymentInlineLinkText}>
                          {isAmountRefunded ? "View History" : "View"}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null
            ) : isUnapproved ? (
              <TouchableOpacity
                style={[styles.paymentButton, { backgroundColor: '#66CC33' }]}
                onPress={handleApprovePress}
               testID="appointmentdetailscreen-touchableopacity-13-btn">
                <Text style={styles.paymentButtonText}>
                  Approve
                </Text>
              </TouchableOpacity>
            ) : isFullyPaid ? (
              <>
                <View style={[styles.paymentButton, { backgroundColor: '#4CAF5020', marginBottom: 10 }]}>
                  <View style={styles.paymentSummaryRow}>
                    <Text style={[styles.paymentButtonText, styles.paymentSummaryText]}>
                      Paid <Text style={{ fontWeight: 'bold' }}>{currencySymbol}{amountPaid}</Text> out of <Text style={{ fontWeight: 'bold' }}>{currencySymbol}{paymentSummaryTotal}</Text> (incl of taxes)
                    </Text>
                    {hasPaymentHistory ? (
                      <TouchableOpacity onPress={handleViewPaymentDetails} testID="appointmentdetailscreen-touchableopacity-14-btn">
                        <Text style={styles.paymentInlineLinkText}>View</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              </>
            ) : (
              <>
                {(amountPaid > 0 || isAmountRefunded) && (
                  <View style={[styles.paymentButton, { backgroundColor: '#4CAF5020', marginBottom: 10 }]}>
                    <View style={styles.paymentSummaryRow}>
                      <Text style={[styles.paymentButtonText, styles.paymentSummaryText]}>
                        {isAmountRefunded
                          ? "Amount Refunded"
                          : (
                            <>
                              Paid <Text style={{ fontWeight: 'bold' }}>{currencySymbol}{amountPaid}</Text> out of <Text style={{ fontWeight: 'bold' }}>{currencySymbol}{paymentSummaryTotal}</Text> (incl of taxes)
                            </>
                          )}
                      </Text>
                      {hasPaymentHistory ? (
                        <TouchableOpacity onPress={handleViewPaymentDetails} testID="appointmentdetailscreen-touchableopacity-15-btn">
                          <Text style={styles.paymentInlineLinkText}>
                            {isAmountRefunded ? "View History" : "View"}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                )}
                <TouchableOpacity
                  style={[styles.paymentButton, { backgroundColor: serviceColor }]}
                  onPress={handleAddPayment}
                 testID="appointmentdetailscreen-touchableopacity-16-btn">
                  <Text style={styles.paymentButtonText}>
                    Add Payment ({currencySymbol}{remainingAmount})
                  </Text>
                </TouchableOpacity>
              </>
            )
          )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </ImageBackground>

      {/* Note Modal */}
      <Modal
        visible={noteModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={handleCancelNote}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {orderDetails?.note ? 'Edit Note' : 'Add Note'}
            </Text>
            
            <TextInput
              ref={textInputRef}
              style={styles.noteInput}
              placeholder="Enter your note here..."
              placeholderTextColor="#999"
              value={noteText}
              onChangeText={setNoteText}
              multiline={true}
              numberOfLines={4}
              textAlignVertical="top"
              autoFocus={true}
              returnKeyType="done"
              blurOnSubmit={true}
              onSubmitEditing={() => Keyboard.dismiss()}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]} 
                onPress={handleCancelNote}
                disabled={savingNote}
               testID="appointmentdetailscreen-touchableopacity-17-btn">
                <Text style={[styles.modalButtonText, styles.cancelButtonText]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.modalButton, styles.saveButton]} 
                onPress={handleSaveNote}
                disabled={savingNote}
               testID="appointmentdetailscreen-touchableopacity-18-btn">
                {savingNote ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={[styles.modalButtonText, styles.saveButtonText]}>
                    Save
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Three-dot Menu Modal */}
      <Modal
        visible={menuVisible}
        transparent={true}
        animationType="none"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity 
          style={styles.menuOverlay} 
          activeOpacity={1} 
          onPress={() => setMenuVisible(false)}
         testID="appointmentdetailscreen-touchableopacity-19-btn">
          <View style={styles.menuContainer}>
            <TouchableOpacity style={styles.menuItem} onPress={handleCancelAppointment} testID="appointmentdetailscreen-touchableopacity-20-btn">
              <Ionicons name="close-circle-outline" size={20} color="#333" />
              <Text style={styles.menuItemText}>Cancel</Text>
            </TouchableOpacity>
            
            {!isUnknownCustomer && (
              <TouchableOpacity style={styles.menuItem} onPress={handleRequestReview} testID="appointmentdetailscreen-touchableopacity-21-btn">
                <Ionicons name="star-outline" size={20} color="#333" />
                <Text style={styles.menuItemText}>Request for Review</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Cancel Appointment Modal */}
      <Modal
        visible={cancelModalVisible}
        transparent={true}
        animationType="none"
        onRequestClose={handleCancelModalClose}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cancel Appointment</Text>
            
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Send email to client</Text>
              <Switch
                value={sendEmailOnCancel}
                onValueChange={setSendEmailOnCancel}
                trackColor={{ false: '#E0E0E0', true: serviceColor + '80' }}
                thumbColor={sendEmailOnCancel ? '#FFFFFF' : '#F5F5F5'}
                ios_backgroundColor="#E0E0E0"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]} 
                onPress={handleCancelModalClose}
                disabled={cancelling}
               testID="appointmentdetailscreen-touchableopacity-22-btn">
                <Text style={[styles.modalButtonText, styles.cancelButtonText]}>
                  Back
                </Text>
              </TouchableOpacity>
              
                <TouchableOpacity 
                  style={[styles.modalButton, styles.cancelAppointmentButton, { backgroundColor: serviceColor }]} 
                  onPress={handleConfirmCancel}
                  disabled={cancelling}
                 testID="appointmentdetailscreen-touchableopacity-23-btn">
                  {cancelling ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={[styles.modalButtonText, styles.saveButtonText]}>
                      Cancel Appointment
                    </Text>
                  )}
                </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Request Review Modal */}
      <Modal
        visible={reviewModalVisible}
        transparent={true}
        animationType="none"
        onRequestClose={handleReviewModalClose}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Request for Review</Text>
            
            <Text style={styles.reviewDescription}>
              An email would be sent to client to leave a review.
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]} 
                onPress={handleReviewModalClose}
                disabled={requestingReview}
               testID="appointmentdetailscreen-touchableopacity-24-btn">
                <Text style={[styles.modalButtonText, styles.cancelButtonText]}>
                  Close
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.modalButton, styles.saveButton, { backgroundColor: serviceColor }]} 
                onPress={handleConfirmReview}
                disabled={requestingReview}
               testID="appointmentdetailscreen-touchableopacity-25-btn">
                {requestingReview ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={[styles.modalButtonText, styles.saveButtonText]}>
                    Send
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Approve Modal */}
      <Modal
        visible={approveModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={handleApproveModalClose}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Approve Appointment</Text>
            
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Send Email Notification</Text>
              <Switch
                value={sendEmailOnApprove}
                onValueChange={setSendEmailOnApprove}
                trackColor={{ false: '#ddd', true: '#03A9F4' }}
                thumbColor="#fff"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={handleApproveModalClose}
               testID="appointmentdetailscreen-touchableopacity-26-btn">
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleConfirmApprove}
                disabled={approving}
               testID="appointmentdetailscreen-touchableopacity-27-btn">
                {approving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={[styles.modalButtonText, styles.saveButtonText]}>
                    Approve
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Three-dot Menu Modal */}
      <Modal
        visible={menuVisible}
        transparent={true}
        animationType="none"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity 
          style={styles.menuOverlay} 
          activeOpacity={1} 
          onPress={() => setMenuVisible(false)}
         testID="appointmentdetailscreen-touchableopacity-28-btn">
          <View style={styles.menuContainer}>
            <TouchableOpacity style={styles.menuItem} onPress={handleCancelAppointment} testID="appointmentdetailscreen-touchableopacity-29-btn">
              <Ionicons name="close-circle-outline" size={20} color="#333" />
              <Text style={styles.menuItemText}>Cancel</Text>
            </TouchableOpacity>
            
            {!isUnknownCustomer && (
              <TouchableOpacity style={styles.menuItem} onPress={handleRequestReview} testID="appointmentdetailscreen-touchableopacity-30-btn">
                <Ionicons name="star-outline" size={20} color="#333" />
                <Text style={styles.menuItemText}>Request for Review</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
 };

const styles = StyleSheet.create({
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
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    color: "red",
    fontSize: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    zIndex: 10,
  },
  customerSection: {
    alignItems: "center",
    marginTop: 20,
    zIndex: 10,
  },
  customerMetaBlock: {
    alignItems: "center",
  },
	  customerCircle: {
	    width: 80,
	    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
	    alignItems: "center",
	    justifyContent: "center",
	    marginBottom: 16,
	    overflow: 'hidden',
	  },
	  customerAvatarImage: {
	    width: '100%',
	    height: '100%',
	  },
  customerName: {
    fontSize: 24,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 4,
  },
  customerSubtext: {
    fontSize: 16,
    color: "#fff",
    opacity: 0.8,
    marginBottom: 2,
  },
  addCustomerButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#fff",
    marginTop: 20,
  },
  addCustomerText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "500",
  },
  editIcon: {
    marginLeft: 8,
  },
  editButton: {
    position: "absolute",
    top: 0,
    right: -150,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 20,
    padding: 8,
  },
  checkInButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#fff",
    marginTop: 12,
    minWidth: 150,
    alignSelf: "center",
  },
  checkInText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
    marginRight: 6,
  },
  topEditButton: {
    alignSelf: "flex-end",
    marginRight: 30,
    marginTop: 10,
    backgroundColor: "#03A9F4",
    borderRadius: 24,
    padding: 12,
  },
   contentSection: {
     backgroundColor: "#fff",
     paddingTop: 20,
     paddingHorizontal: 20,
     paddingBottom: 20,
     marginTop: 20,
   },
  scrollContent: {
    paddingBottom: 40,
  },
  confirmBookingText: {
    fontSize: 18,
    color: "#03A9F4",
    marginBottom: 20,
  },
  dateText: {
    fontSize: 16,
    color: "#FF5722",
    fontWeight: "500",
    marginBottom: 20,
  },
  serviceDetails: {
    marginBottom: 12,
  },
  serviceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  serviceColumn: {
    alignItems: "center",
    marginRight: 15,
  },
  serviceCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: "transparent",
  },
  connectingLine: {
    width: 2,
    height: 60,
    backgroundColor: "#E0E0E0",
    marginTop: 8,
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: 18,
    fontWeight: "500",
    color: "#000",
    marginBottom: 4,
  },
  serviceTime: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  staffText: {
    fontSize: 14,
    color: "#666",
  },
  priceText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#000",
  },
  compactSection: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  compactIcon: {
    marginRight: 8,
    marginTop: 1,
  },
  compactContent: {
    flex: 1,
  },
  compactText: {
    fontSize: 11,
    color: "#333",
    marginBottom: 2,
    lineHeight: 14,
  },
   notesSection: {
     marginBottom: 12,
   },
   notesSectionLast: {
     marginBottom: 30,
   },
   notesRow: {
     flexDirection: "row",
     alignItems: "flex-start",
   },
   notesContent: {
     marginLeft: 15,
   },
  notesLabel: {
    fontSize: 12,
    color: "#999",
    fontWeight: "bold",
    marginBottom: 4,
  },
   addNoteText: {
     fontSize: 16,
     color: "#03A9F4",
   },
    noteText: {
      fontSize: 14,
      color: "#333",
      marginTop: 4,
      marginBottom: 8,
    },
   editNoteText: {
     fontSize: 16,
     color: "#03A9F4",
     marginTop: 4,
   },
   modalContainer: {
     flex: 1,
     justifyContent: 'center',
     alignItems: 'center',
     backgroundColor: 'rgba(0, 0, 0, 0.5)',
   },
   modalContent: {
     backgroundColor: '#fff',
     borderRadius: 12,
     padding: 20,
     width: '90%',
     maxWidth: 400,
     shadowColor: '#000',
     shadowOffset: {
       width: 0,
       height: 2,
     },
     shadowOpacity: 0.25,
     shadowRadius: 3.84,
     elevation: 5,
   },
   modalTitle: {
     fontSize: 18,
     fontWeight: '600',
     color: '#333',
     marginBottom: 16,
     textAlign: 'center',
   },
   noteInput: {
     borderWidth: 1,
     borderColor: '#ddd',
     borderRadius: 8,
     padding: 12,
     fontSize: 16,
     color: '#333',
     minHeight: 100,
     textAlignVertical: 'top',
     marginBottom: 20,
   },
   modalButtons: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     gap: 12,
   },
   modalButton: {
     flex: 1,
     paddingVertical: 12,
     paddingHorizontal: 20,
     borderRadius: 8,
     alignItems: 'center',
     justifyContent: 'center',
   },
   cancelButton: {
     backgroundColor: '#f5f5f5',
     borderWidth: 1,
     borderColor: '#ddd',
   },
   saveButton: {
     backgroundColor: '#03A9F4',
   },
   modalButtonText: {
     fontSize: 16,
     fontWeight: '600',
   },
   cancelButtonText: {
     color: '#666',
   },
   saveButtonText: {
     color: '#fff',
   },
  paymentButton: {
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: "auto",
    marginBottom: 20,
  },
   paymentButtonText: {
     color: "#fff",
     fontSize: 16,
     fontWeight: "600",
   },
   paymentSummaryRow: {
     width: "100%",
     flexDirection: "row",
     alignItems: "center",
     justifyContent: "space-between",
     gap: 10,
     paddingHorizontal: 12,
   },
   paymentSummaryText: {
     color: "#4CAF50",
     flex: 1,
   },
   paymentInlineLinkText: {
     color: "#2E7D32",
     fontSize: 14,
     fontWeight: "700",
   },
   menuOverlay: {
     flex: 1,
     backgroundColor: 'rgba(0, 0, 0, 0.3)',
   },
   menuContainer: {
     position: 'absolute',
     top: 65,
     right: 20,
     backgroundColor: '#fff',
     borderRadius: 8,
     paddingVertical: 8,
     minWidth: 180,
     shadowColor: '#000',
     shadowOffset: {
       width: 0,
       height: 2,
     },
     shadowOpacity: 0.25,
     shadowRadius: 3.84,
     elevation: 5,
   },
   menuItem: {
     flexDirection: 'row',
     alignItems: 'center',
     paddingHorizontal: 16,
     paddingVertical: 12,
   },
   menuItemText: {
     fontSize: 16,
     color: '#333',
     marginLeft: 12,
   },
   toggleRow: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     alignItems: 'center',
     marginVertical: 20,
     paddingHorizontal: 10,
   },
   toggleLabel: {
     fontSize: 16,
     color: '#333',
   },
   cancelAppointmentButton: {
     flex: 1.5,
     paddingVertical: 10,
     borderRadius: 8,
     alignItems: 'center',
     justifyContent: 'center',
     minWidth: 160,
   },
  reviewDescription: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginVertical: 20,
    lineHeight: 22,
  },
  groupOrderCard: {
    backgroundColor: '#FFF9E6',
    padding: 14,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  groupOrderText: {
    fontSize: 13,
    color: '#8B6914',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 18,
  },
  seeFullOrderText: {
    fontSize: 14,
    color: '#4A9ECC',
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 20,
    paddingHorizontal: 10,
  },
  switchLabel: {
    fontSize: 16,
    color: '#333',
  },
});

export default AppointmentDetailScreen;
