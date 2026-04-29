import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ImageBackground,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getAllReviews, replyToReview } from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const ReviewsScreen = () => {
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [replyModalVisible, setReplyModalVisible] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchReviews();
  }, [dispatch]);

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const data = await getAllReviews(token, tenantId, 0, 50);
      setReviews(data.results || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReplyPress = (review) => {
    setSelectedReview(review);
    setReplyText('');
    setReplyModalVisible(true);
  };

  const handleCloseReplyModal = () => {
    setReplyModalVisible(false);
    setSelectedReview(null);
    setReplyText('');
  };

  const handleSubmitReply = async () => {
    if (!replyText.trim()) {
      Alert.alert('Error', 'Please enter a reply message');
      return;
    }

    try {
      setSubmittingReply(true);
      const response = await replyToReview(selectedReview.id, replyText.trim(), token, tenantId);

      if (response?.isSuccess) {
        // Update the review in the local state
        setReviews(prevReviews =>
          prevReviews.map(review =>
            review.id === selectedReview.id
              ? { ...review, reply: replyText.trim() }
              : review
          )
        );
        Alert.alert('Success', 'Reply posted successfully');
        handleCloseReplyModal();
      } else {
        Alert.alert('Error', 'Failed to post reply');
      }
    } catch (err) {
      console.error('Failed to submit reply:', err);
      Alert.alert('Error', err.message || 'Failed to post reply');
    } finally {
      setSubmittingReply(false);
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  // Rating to label mapping based on iOS app
  const getRatingLabel = (rating) => {
    if (rating === 100) return 'Excellent';
    if (rating === 80) return 'Very Good';
    if (rating === 60) return 'Good';
    if (rating === 40) return 'Bad';
    if (rating === 20) return 'Very Bad';
    return '';
  };

  // Rating to color mapping
  const getRatingColor = (rating) => {
    if (rating === 100) return '#66CC33'; // Green for Excellent
    if (rating === 80) return '#8BC34A';  // Light green for Very Good
    if (rating === 60) return '#FFC107';  // Yellow for Good
    if (rating === 40) return '#FF9800';  // Orange for Bad
    if (rating === 20) return '#F44336';  // Red for Very Bad
    return '#999';
  };

  // Group reviews by date
  const groupReviewsByDate = (reviewsList) => {
    const grouped = {};
    reviewsList.forEach((review) => {
      const date = new Date(review.reviewDate);
      const dateKey = date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(review);
    });
    return grouped;
  };

  const groupedReviews = groupReviewsByDate(reviews);
  const sections = Object.keys(groupedReviews).map((date) => ({
    date,
    data: groupedReviews[date],
  }));

  const renderReviewCard = ({ item }) => {
    const ratingLabel = getRatingLabel(item.rating);
    const ratingColor = getRatingColor(item.rating);
    const customerName = `${item.customerFirstName || ''} ${item.customerLastName || ''}`.trim() || 'Anonymous';

    return (
      <View style={styles.card}>
        {ratingLabel && (
          <View style={[styles.ratingBadge, { backgroundColor: ratingColor }]}>
            <Text style={styles.ratingText}>{ratingLabel}</Text>
          </View>
        )}

        <View style={styles.quoteContainer}>
          <Ionicons name="chatbox-outline" size={24} color="#999" style={styles.quoteIcon} />
          <Text style={styles.commentText}>{item.comment || ''}</Text>
        </View>

        <View style={styles.customerInfo}>
          <View style={styles.customerAvatar}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
          <Text style={styles.customerName}>{customerName}</Text>

          {item.reply ? null : (
            <TouchableOpacity style={styles.replyButton} onPress={() => handleReplyPress(item)} testID={`reviewsscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
              <Ionicons name="arrow-undo-outline" size={16} color="#03A9F4" />
              <Text style={styles.replyText}>Reply</Text>
            </TouchableOpacity>
          )}
        </View>

        {item.reply && (
          <View style={styles.replyContainer}>
            <Text style={styles.replyLabel}>Admin Reply:</Text>
            <Text style={styles.replyContent}>{item.reply}</Text>
          </View>
        )}
      </View>
    );
  };

  const renderSection = ({ item: section }) => (
    <View style={styles.section}>
      <Text style={styles.dateHeader}>{section.date}</Text>
      {section.data.map((review, index) => (
        <View key={review.id || index}>
          {renderReviewCard({ item: review })}
        </View>
      ))}
    </View>
  );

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

  return (
    <>
      <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
        <View style={styles.overlay} />
        <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
          <View style={styles.headerSpacer} />
          {sections.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="star-outline" size={64} color="#fff" />
              <Text style={styles.emptyText}>No Reviews Yet</Text>
            </View>
          ) : (
            <FlatList
              data={sections}
              renderItem={renderSection}
              keyExtractor={(item) => item.date}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}
        </SafeAreaView>
      </ImageBackground>

      {/* Reply Modal */}
      <Modal
        visible={replyModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={handleCloseReplyModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={handleCloseReplyModal}
           testID="reviewsscreen-touchableopacity-2-btn"/>
          <View style={styles.replyModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reply to Review</Text>
              <TouchableOpacity onPress={handleCloseReplyModal} testID="reviewsscreen-touchableopacity-3-btn">
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            {selectedReview && (
              <View style={styles.reviewPreview}>
                <Text style={styles.reviewPreviewLabel}>Customer Review:</Text>
                <Text style={styles.reviewPreviewText} numberOfLines={2}>
                  {selectedReview.comment}
                </Text>
              </View>
            )}

            <TextInput
              style={styles.replyInput}
              placeholder="Type your reply here..."
              placeholderTextColor="#999"
              value={replyText}
              onChangeText={setReplyText}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoFocus
            />

            <TouchableOpacity
              style={[styles.submitButton, submittingReply && styles.submitButtonDisabled]}
              onPress={handleSubmitReply}
              disabled={submittingReply}
             testID="reviewsscreen-touchableopacity-4-btn">
              {submittingReply ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Send Reply</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  container: {
    flex: 1,
  },
  headerSpacer: {
    height: 100,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  dateHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  ratingBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  ratingText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  quoteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingRight: 80, // Space for rating badge
  },
  quoteIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  commentText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  customerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  customerName: {
    flex: 1,
    fontSize: 14,
    color: '#999',
    fontWeight: '500',
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  replyText: {
    color: '#03A9F4',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
  },
  replyContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  replyContent: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    color: '#fff',
    marginTop: 16,
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  replyModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  reviewPreview: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  reviewPreviewLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    marginBottom: 4,
  },
  reviewPreviewText: {
    fontSize: 14,
    color: '#333',
    fontStyle: 'italic',
  },
  replyInput: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#333',
    minHeight: 100,
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: '#03A9F4',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#999',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ReviewsScreen;
