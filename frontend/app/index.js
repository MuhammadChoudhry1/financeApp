import React from 'react';
import { useRouter } from 'expo-router';
import AuthLayout from '../ui/AuthLayout';
import { Button } from '../ui/primitives';

export default function IndexPage() {
  const router = useRouter();
  return (
    <AuthLayout title="Welcome to FinanceApp" description="See where your money goes and plan what comes next.">
      <Button label="Log in" icon="arrow-right" onPress={() => router.navigate('/login')} />
      <Button label="Create account" variant="secondary" onPress={() => router.navigate('/create_account')} />
    </AuthLayout>
  );
}
