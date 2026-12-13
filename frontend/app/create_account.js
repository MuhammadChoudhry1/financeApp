import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import AuthLayout from '../ui/AuthLayout';
import { Field } from '../ui/Form';
import { Button } from '../ui/primitives';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CreateAccount = () => {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleCreateAccount = async () => {
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/v1.0/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ name, email, username, password }).toString(),
      });

      const data = await response.json();

      if (response.ok) {
        // Log the new user straight in, so the home screen has a token to load their data with
        const loginRes = await fetch('http://localhost:5000/api/v1.0/login', {
          method: 'POST',
          headers: { Authorization: 'Basic ' + btoa(`${username}:${password}`) },
        });
        const loginData = await loginRes.json();
        if (!loginRes.ok || !loginData.token) {
          Alert.alert('Account created', 'Please log in with your new account.');
          router.replace('/login');
          return;
        }
        await AsyncStorage.setItem('token', loginData.token);
        Alert.alert('Success', 'Account created successfully');
        router.replace('/homepage');
      } else {
        Alert.alert('Error', data.error || 'Registration failed');
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Something went wrong. Please try again later.');
    }
  };

  return (
    <AuthLayout title="Create account" description="Set up your personal finance workspace." back="/" backLabel="Home">
      <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoComplete="username" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Field label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" />
      <Button label="Create account" onPress={handleCreateAccount} />
      <Button label="Already have an account? Log in" variant="plain" onPress={() => router.navigate('/login')} />
    </AuthLayout>
  );
};

export default CreateAccount;
