import React, { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import AuthLayout from '../ui/AuthLayout';
import { Field } from '../ui/Form';
import { Button } from '../ui/primitives';
import { useRouter } from 'expo-router';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';


WebBrowser.maybeCompleteAuthSession();
const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const router = useRouter();

  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'financeapp', useProxy: false });

  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: '221679920089-2ed69qm42skt4ghg18vvhphdj4hs29fm.apps.googleusercontent.com',
    webClientId: '221679920089-ri13km3m7v39moqcnld7dg2grveiac1n.apps.googleusercontent.com',
    scopes: ['profile', 'email'],
    prompt: 'select_account',
    redirectUri: redirectUri,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { authentication } = response;
      fetchGoogleProfile(authentication.accessToken);
    }
  }, [response]);

  const handleLogin = async () => {
    if (!email || !password) return Alert.alert('Validation Error', 'Please enter both email and password.');
    try {
      const res = await axios.post('http://localhost:5000/api/v1.0/login', null, {
        auth: { username: email, password },
      });
      if (res.data.token) {
        await AsyncStorage.setItem('token', res.data.token);
        router.replace('/homepage');
      } else {
        Alert.alert('Login Failed', res.data.error || 'Invalid login credentials.');
      }
    } catch (error) {
      Alert.alert('Error', error?.response?.data?.error || 'Could not connect to the server.');
    }
  };

  const fetchGoogleProfile = async (token) => {
    try {
      const res = await fetch('https://www.googleapis.com/userinfo/v2/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const profile = await res.json();

      const backendRes = await axios.post('http://localhost:5000/api/v1.0/google-login', {
        email: profile.email,
        name: profile.name,
      });

      if (backendRes.data.token) {
        await AsyncStorage.setItem('token', backendRes.data.token);
        router.replace('/homepage');
      } else {
        Alert.alert('Login Failed', backendRes.data.error || 'Something went wrong.');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to login with Google');
    }
  };

  return (
    <AuthLayout title="Log in" description="Enter your details to open your overview." back="/" backLabel="Home">
      <Field label="Email or username" placeholder="Email or username" value={email}
        onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="username" />
      <Field label="Password" placeholder="Enter your password" value={password} onChangeText={setPassword}
        secureTextEntry autoComplete="current-password" onSubmitEditing={handleLogin} />
      <Button label="Log in" onPress={handleLogin} />
      <Button label="Continue with Google" variant="secondary" disabled={!request} onPress={async () => {
        if (response?.authentication?.accessToken) {
          await AuthSession.revokeAsync(
            { token: response.authentication.accessToken },
            { revocationEndpoint: 'https://oauth2.googleapis.com/revoke' }
          );
        }
        promptAsync({ useProxy: false, prompt: 'select_account' });
      }} />
      <Button label="Forgot password?" variant="plain" onPress={() => router.navigate('/forgot-password')} />
      <Button label="Create account" variant="plain" onPress={() => router.navigate('/create_account')} />
    </AuthLayout>
  );
};

export default Login;
