import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Image, Switch, Animated, Dimensions, KeyboardAvoidingView, Platform, Alert, ScrollView } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useForm, Controller } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { usePostHog } from 'posthog-react-native';
import { login } from '../store/authSlice';
import { fetchBusinessSettings } from '../store/businessSlice';

const LoginScreen = ({ navigation }) => {
  const { control, handleSubmit, formState: { errors }, setValue, clearErrors } = useForm({
    defaultValues: {
      username: '',
      password: '',
      tenantName: ''
    }
  });

  const dispatch = useDispatch();
  const posthog = usePostHog();
  const { isLoading, error, token, tenantId, user, businessProfile } = useSelector((state) => state.auth);

  const onSubmit = data => {
    const payload = {
      username: data.username,
      password: data.password,
      role,
      rememberMe,
    };

    if (role === 'Staff') {
      payload.tenantName = data.tenantName?.trim();
    }

    dispatch(login(payload));
  };

  const triggerShakeAnimation = () => {
    shakeAnimation.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnimation, { toValue: 10, duration: 100, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 100, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 10, duration: 100, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 0, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  const handleForgotPassword = async () => {
    if (role === 'Admin') {
      const url = 'https://business.appointy.com/account/forgotpassword/admin';
      try {
        await WebBrowser.openBrowserAsync(url);
      } catch (err) {
        console.error('Failed to open URL:', err);
        Alert.alert('Error', 'Could not open the forgot password page');
      }
    } else {
      // Show alert for Staff users
      Alert.alert(
        'Message',
        'If you are staff?\nContact your administrator',
        [{ text: 'OK' }]
      );
    }
  };

  useEffect(() => {
    if (token && tenantId) {
      posthog?.identify(user?.staffId || user?.username, {
        name: user?.name,
        role: user?.role,
        company_name: businessProfile?.businessName,
        company_id: tenantId,
      });
      posthog?.capture('user_logged_in', { login_role: role });
      dispatch(fetchBusinessSettings({ token, tenantId }));
      navigation.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
      console.log('Login successful, token:', token);
    }
  }, [token, tenantId, navigation, dispatch]);

  useEffect(() => {
    if (error) {
      posthog?.capture('login_failed', { login_role: role });
      triggerShakeAnimation();
    }
  }, [error]);

  const [role, setRole] = useState('Admin'); // 'Admin' or 'Staff'
  const [rememberMe, setRememberMe] = useState(false);
  useEffect(() => {
    if (role !== 'Staff') {
      setValue('tenantName', '');
      clearErrors('tenantName');
    }
  }, [role, setValue, clearErrors]);


  // Animation setup
  const { height: screenHeight } = Dimensions.get('window');
  const isSmallScreen = screenHeight < 700;
  const logoPosition = useRef(new Animated.Value(0)).current;
  const loginPanelOpacity = useRef(new Animated.Value(0)).current;
  const roleSelectionOpacity = useRef(new Animated.Value(0)).current;
  const loginButtonOpacity = useRef(new Animated.Value(0)).current;
  const forgotPasswordOpacity = useRef(new Animated.Value(0)).current;
  const shakeAnimation = useRef(new Animated.Value(0)).current;

  const launchLogin = () => {
    // Phase 1: Logo movement animation (1.5 seconds)
    Animated.timing(logoPosition, {
      toValue: -screenHeight / 2 + (isSmallScreen ? 150 : 200), // Move to top, adjusted for small screens
      duration: 1500,
      useNativeDriver: true,
    }).start(() => {
      // Phase 2: Login panels fade to 50% opacity (0.5 seconds)
      Animated.parallel([
        Animated.timing(loginPanelOpacity, {
          toValue: 0.5,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(roleSelectionOpacity, {
          toValue: 0.5,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(loginButtonOpacity, {
          toValue: 0.5,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(forgotPasswordOpacity, {
          toValue: 0.5,
          duration: 500,
          useNativeDriver: true,
        })
      ]).start(() => {
        // Phase 3: Login panels fade to 100% opacity (0.5 seconds)
        Animated.parallel([
          Animated.timing(loginPanelOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(roleSelectionOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(loginButtonOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(forgotPasswordOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          })
        ]).start();
      });
    });
  };

  useEffect(() => {
    // Trigger the launch animation when component mounts
    const timer = setTimeout(() => {
      launchLogin();
    }, 500); // Small delay to ensure component is fully rendered

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/1.png')}
        style={styles.backgroundImage}
        resizeMode="cover"
      />
      <Animated.Image
        source={require('../../assets/3.png')}
        style={[
          styles.backgroundLogo,
          {
            transform: [{ translateY: logoPosition }]
          }
        ]}
        resizeMode="cover"
      />
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.spacer} />
          <Animated.View style={[
            styles.content,
            {
              opacity: loginPanelOpacity,
              transform: [{ translateX: shakeAnimation }]
            }
          ]}>
          <Text style={styles.title}>{role === 'Staff' ? 'Staff/Manager Login' : 'Admin Login'}</Text>

          <Controller
            control={control}
            rules={{
             required: true,
            }}
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={styles.inputWrapper}>
                <Ionicons name="person" size={20} color="#fff" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Username"
                  placeholderTextColor="#ffffff99"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  autoCapitalize="none"
                />
              </View>
            )}
            name="username"
          />
          {errors.username && <Text style={styles.errorText}>This is required.</Text>}

          <Controller
            control={control}
            rules={{
             required: true,
            }}
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed" size={20} color="#fff" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor="#ffffff99"
                  secureTextEntry
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                />
              </View>
            )}
            name="password"
          />
          {errors.password && <Text style={styles.errorText}>This is required.</Text>}

          {role === 'Staff' && (
            <>
              <Controller
                control={control}
                rules={{
                 validate: (value) => role !== 'Staff' || (value && value.trim().length > 0) || 'Appointy username is required.',
                }}
                render={({ field: { onChange, onBlur, value } }) => (
                  <View style={styles.inputWrapper}>
                    <Ionicons name="briefcase" size={20} color="#fff" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Business Username"
                      placeholderTextColor="#ffffff99"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      autoCapitalize="none"
                    />
                    <Text style={styles.inputSuffix}>.appointy.com</Text>
                  </View>
                )}
                name="tenantName"
              />
              {errors.tenantName && <Text style={styles.errorText}>{errors.tenantName.message}</Text>}
            </>
          )}

          <View style={styles.optionsContainer}>
            <TouchableOpacity
              style={styles.checkboxContainer}
              onPress={() => setRememberMe(!rememberMe)}
             testID="loginscreen-touchableopacity-1-btn">
              <View style={styles.checkbox}>
                {rememberMe && (
                  <Ionicons name="checkmark" size={16} color="#fff" style={styles.checkmark} />
                )}
              </View>
              <Text style={styles.checkboxLabel}>Remember me</Text>
            </TouchableOpacity>
          </View>

          {error && <Text style={styles.errorText}>{error.error_description || 'An error occurred'}</Text>}
          </Animated.View>

          <Animated.View style={[styles.loginButtonWrapper, { opacity: loginButtonOpacity }]}>
            <TouchableOpacity style={styles.loginButton} onPress={handleSubmit(onSubmit)} disabled={isLoading} testID="loginscreen-touchableopacity-2-btn">
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.loginButtonText}>Login</Text>
              )}
            </TouchableOpacity>
          </Animated.View>

          <Animated.View style={[styles.forgotPasswordWrapper, { opacity: forgotPasswordOpacity }]}>
            <TouchableOpacity onPress={handleForgotPassword} testID="loginscreen-touchableopacity-3-btn">
              <Text style={styles.forgotPassword}>Forgot Password?</Text>
            </TouchableOpacity>
          </Animated.View>

          <Animated.View style={[styles.roleToggleContainer, { opacity: roleSelectionOpacity }]}>
            <Text style={role === 'Admin' ? styles.toggleLabelActive : styles.toggleLabel}>Admin</Text>
            <Switch
              value={role === 'Staff'}
              onValueChange={(v) => setRole(v ? 'Staff' : 'Admin')}
              trackColor={{ false: '#fff', true: '#fff' }}
              thumbColor={role === 'Staff' ? '#6d359f' : '#ffffff99'}
              ios_backgroundColor="#fff"
            />
            <Text style={role === 'Staff' ? styles.toggleLabelActive : styles.toggleLabel}>Staff</Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  spacer: {
    flex: 1,
  },
  backgroundImage: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    top: 0,
    left: 0,
  },
  backgroundLogo: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    top: 0,
    left: 0,
  },
  content: {
    alignItems: 'center',
    width: '100%',
  },
  title: {
    fontSize: 18,
    color: '#fff',
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  inputWrapper: {
    width: '100%',
    height: 50,
    backgroundColor: '#ffffff33',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  inputIcon: {
    marginLeft: 15,
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
  },
  inputSuffix: {
    color: '#ffffffcc',
    fontSize: 18,
    marginRight: 12,
  },
  errorText: {
    color: '#ff8080',
    alignSelf: 'flex-start',
    marginLeft: 10,
    marginBottom: 10,
  },
  optionsContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#fff',
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    marginTop: -1, // Fine-tune vertical alignment
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#fff',
  },
  forgotPassword: {
    fontSize: 14,
    color: '#fff',
  },
  forgotPasswordWrapper: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  roleToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
  },
  toggleLabel: {
    fontSize: 14,
    color: '#ffffff80',
    marginHorizontal: 8,
  },
  toggleLabelActive: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
    marginHorizontal: 8,
  },
  loginButtonWrapper: {
    marginBottom: 20,
  },
  loginButton: {
    height: 50,
    backgroundColor: '#7ed321',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default LoginScreen;
