import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import AuthLayout from '../ui/AuthLayout';
import { Field } from '../ui/Form';
import { Button } from '../ui/primitives';
import axios from 'axios';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const router = useRouter();
  const handleForgotPassword = async () => {
    try {
      if (!email) {
        Alert.alert('Validation Error', 'Please enter your email.');
        return;
      }

      const response = await axios.post('http://localhost:5000/api/v1.0/forgot-password', { email });

      if (response.data.message) {
        Alert.alert('Success', response.data.message);
        if (response.data.token) {
          router.navigate({ pathname: '/reset-password', params: { token: response.data.token } });
        }
      } else {
        Alert.alert('Error', response.data.error || 'Something went wrong.');
      }
    } catch (error) {
      console.error('Forgot Password error:', error);
      Alert.alert('Error', error?.response?.data?.error || 'Could not connect to the server.');
    }
  };

  return (
    <AuthLayout title="Forgot password?" description="Enter the email address on your account to request a reset link."
      back="/login" backLabel="Back to log in">
      <Field label="Email" placeholder="you@example.com" value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" onSubmitEditing={handleForgotPassword} />
      <Button label="Send reset link" onPress={handleForgotPassword} />
    </AuthLayout>
  );
};

export default ForgotPassword;
