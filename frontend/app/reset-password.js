import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AuthLayout from '../ui/AuthLayout';
import { Field } from '../ui/Form';
import { Button } from '../ui/primitives';
import axios from 'axios';

const ResetPassword = () => {
  const router = useRouter();
  const { token } = useLocalSearchParams();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleResetPassword = async () => {
    if (!password || !confirmPassword) {
      Alert.alert('Validation Error', 'Please fill in all fields.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Validation Error', 'Passwords do not match.');
      return;
    }

    if (!token) {
      Alert.alert('Error', 'Invalid or missing token.');
      return;
    }

    try {
      const response = await axios.post('http://localhost:5000/api/v1.0/reset-password', {
        token,
        password,
      });

      if (response.data.message) {
        Alert.alert('Success', 'Your password has been updated. Please log in.', [
          { text: 'OK', onPress: () => router.replace('/login') },
        ]);
      } else {
        Alert.alert('Error', response.data.error || 'Something went wrong.');
      }
    } catch (error) {
      Alert.alert('Error', error?.response?.data?.error || 'Could not connect to the server.');
    }
  };

  return (
    <AuthLayout title="Reset password" description="Choose a new password for your account."
      back="/login" backLabel="Back to log in">
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Field label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" />
      <Button label="Update password" onPress={handleResetPassword} />
    </AuthLayout>
  );
};

export default ResetPassword;
