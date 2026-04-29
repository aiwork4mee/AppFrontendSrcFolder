import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  TouchableOpacity,
  ImageBackground,
  Linking,
  Alert,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { getStaff } from '../api/appointyClient';
import { isManagerRole, isStaffRole } from '../utils/roles';

const SettingsScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { customBackgroundUri } = useSelector((state) => state.background);
  const { user, token, tenantId } = useSelector((state) => state.auth);
  
  const [staffProfile, setStaffProfile] = useState(null);

  const isStaff = isStaffRole(user?.role);
  const isManager = isManagerRole(user?.role);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    if (isStaff) {
      fetchStaffProfile();
    }
  }, [dispatch, isStaff]);

  const fetchStaffProfile = async () => {
    try {
      const allStaff = await getStaff(token, tenantId);
      // Match by ID (preferred) or Email/Username
      const myProfile = allStaff.find(s => s.id === parseInt(user.staffId)) 
                     || allStaff.find(s => s.email === user.username)
                     || allStaff.find(s => s.userName === user.username);
      
      if (myProfile) {
        setStaffProfile(myProfile);
      }
    } catch (error) {
      console.error('Failed to fetch staff profile', error);
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const handleCall = () => {
    if (staffProfile?.mobile) {
      Linking.openURL(`tel:${staffProfile.mobile}`);
    } else {
      Alert.alert('No Mobile', 'No mobile number available for this profile.');
    }
  };

  const handleEmail = () => {
    if (staffProfile?.email) {
      Linking.openURL(`mailto:${staffProfile.email}`);
    } else {
      Alert.alert('No Email', 'No email address available for this profile.');
    }
  };

  const handleStaffServices = async () => {
    if (!staffProfile) return;
    
    const assignedServiceIds = staffProfile.assignedService?.map(s => s.serviceId) || [];
    
    navigation.navigate('StaffServices', {
      assignedServiceIds: assignedServiceIds
    });
  };

  const staffSections = [
    {
      title: '',
      data: [
        { id: 'schedule', label: 'SCHEDULE', icon: null, action: () => navigation.navigate('BusinessHours') }, // TODO: Filter for staff
        { id: 'block', label: 'BLOCK TIMES', icon: null, action: () => navigation.navigate('StaffBlockTimes', { staffId: user.staffId, staffName: staffProfile?.name || user?.name || 'Staff', staffProfilePicture: staffProfile?.profilePicture || null }) },
        { id: 'postal', label: 'POSTAL CODES', icon: null, action: () => navigation.navigate('PostalCode') },
        { id: 'services', label: 'SERVICES', icon: null, action: handleStaffServices },
      ],
    },
  ];

  const adminSections = [
    {
      title: 'Resource Management',
      data: [
        { id: 'staff', label: 'Staff Management', icon: 'people-outline', screen: 'StaffManagement' },
        { id: 'service', label: 'Service Management', icon: 'list-outline', screen: 'ServiceManagement' },
        { id: 'resource', label: 'Resource', icon: 'cube-outline', screen: 'ResourceManagement' },
        { id: 'postal', label: 'Postal Code', icon: 'location-outline', screen: 'PostalCode' },
        { id: 'hours', label: 'Business Hours', icon: 'time-outline', screen: 'BusinessHours' },
      ],
    },
    {
      title: 'Account',
      data: [
        { id: 'business', label: 'Your Business', icon: 'business-outline', screen: 'BusinessProfile' },
      ],
    },
    {
      title: 'Payment Rules',
      data: [
        { id: 'tax', label: 'Tax', icon: 'calculator-outline', screen: 'Tax' },
      ],
    },
    {
      title: 'Customization',
      data: [
        { id: 'addons', label: 'Add-Ons', icon: 'add-circle-outline', screen: 'AddOns' },
        { id: 'intake', label: 'Intake-Form', icon: 'clipboard-outline', screen: 'IntakeForm' },
      ],
    },
  ];

  const managerSections = [
    {
      title: 'Resource Management',
      data: [
        { id: 'staff', label: 'Staff Management', icon: 'people-outline', screen: 'StaffManagement' },
      ],
    },
  ];

  const activeSections = isStaff ? staffSections : (isManager ? managerSections : adminSections);

  const renderSectionHeader = ({ section }) => (
    section.title ? (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionHeaderText}>{section.title}</Text>
      </View>
    ) : null
  );

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.item}
      onPress={() => {
        if (item.action) {
          item.action();
        } else if (item.screen) {
          navigation.navigate(item.screen);
        }
      }}
     testID={`settingsscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
      <View style={styles.itemLeft}>
        {item.icon && <Ionicons name={item.icon} size={22} color="#333" style={styles.itemIcon} />}
        <Text style={styles.itemLabel}>{item.label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#ccc" />
    </TouchableOpacity>
  );

  const renderStaffHeader = () => {
    if (!isStaff) return <View style={styles.headerSpacer} />;
    
    const displayName = staffProfile?.name || user?.name || 'Staff';
    const initials = displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

    return (
      <View style={styles.staffHeader}>
         <View style={styles.avatarContainer}>
            {staffProfile?.profilePicture ? (
               <Image source={{ uri: staffProfile.profilePicture }} style={styles.avatarImage} />
            ) : (
               <View style={styles.avatarPlaceholder}>
                 <Text style={styles.avatarText}>{initials}</Text>
               </View>
            )}
            <View style={styles.cameraIconBadge}>
               <Ionicons name="camera" size={12} color="#999" />
            </View>
         </View>
         
         <Text style={styles.staffName}>{displayName}</Text>
         
         <View style={styles.contactRow}>
           <TouchableOpacity style={[styles.contactButton, { backgroundColor: '#66CC33' }]} onPress={handleCall} testID="settingsscreen-touchableopacity-2-btn">
              <Ionicons name="call" size={20} color="#fff" />
           </TouchableOpacity>
           <TouchableOpacity style={[styles.contactButton, { backgroundColor: '#03A9F4' }]} onPress={handleEmail} testID="settingsscreen-touchableopacity-3-btn">
              <Ionicons name="mail" size={20} color="#fff" />
           </TouchableOpacity>
         </View>

         <TouchableOpacity 
           style={styles.editIcon} 
           onPress={() => navigation.navigate('EditStaff', { staffProfile })}
          testID="settingsscreen-touchableopacity-4-btn">
           <Ionicons name="create-outline" size={24} color="#03A9F4" />
         </TouchableOpacity>
      </View>
    );
  };

  const renderSectionFooter = () => <View style={styles.sectionFooter} />;

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        {renderStaffHeader()}
        <SectionList
          sections={activeSections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          renderSectionFooter={renderSectionFooter}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
        />
      </SafeAreaView>
    </ImageBackground>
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
    backgroundColor: 'rgba(0, 0, 0, 0.4)', // Slightly darker for better contrast
  },
  container: {
    flex: 1,
  },
  headerSpacer: {
    height: 100,
  },
  staffHeader: {
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: 30,
  },
  avatarContainer: {
    marginBottom: 12,
    position: 'relative',
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
  },
  cameraIconBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffName: {
    fontSize: 20,
    color: '#fff',
    fontWeight: '600',
    marginBottom: 16,
  },
  contactRow: {
    flexDirection: 'row',
    gap: 20,
  },
  contactButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  editIcon: {
    position: 'absolute',
    top: 60, // Align with top padding
    right: 20,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },
  sectionHeader: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginTop: 12,
  },
  sectionHeaderText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionFooter: {
    height: 12,
  },
  item: {
    backgroundColor: '#fff',
    borderRadius: 8, // Less rounded for list look
    padding: 16,
    marginVertical: 1, // Tighter list
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  itemIcon: {
    marginRight: 12,
  },
  itemLabel: {
    fontSize: 16,
    color: '#333',
    fontWeight: '400', // Lighter font weight for list items
  },
});

export default SettingsScreen;
