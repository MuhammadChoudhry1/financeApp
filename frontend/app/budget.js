import React, { useState, useEffect, useCallback } from 'react';
import { Alert, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordsPage } from '../ui/Records';
import * as Notifications from 'expo-notifications';
import BudgetForm from './components/Budget/BudgetForm'; // Import BudgetForm
import BudgetItem from './components/Budget/BudgetItem'; // Import BudgetItem

const API_BASE = 'http://localhost:5000/api/v1.0/budgets';

async function sendNotification(message) {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Budget Alert!', body: message, sound: 'default' },
    trigger: null,
  });
}

const BudgetTracking = () => {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [budgets, setBudgets] = useState([]);
  const [newBudget, setNewBudget] = useState({ category: '', monthly_limit: '' });
  const [editedBudget, setEditedBudget] = useState({ category: '', monthly_limit: '' });
  const [categories] = useState(['Food', 'Groceries', 'Dining', 'Transport', 'Entertainment', 'Utilities', 'Investments']);
  const [showInputBudget, setShowInputBudget] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }, []);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const token = await AsyncStorage.getItem('token');
      const response = await fetch(API_BASE, {
        headers: { 'x-access-token': token },
      });
      if (!response.ok) throw new Error('Failed to fetch budgets');
      const data = await response.json();

      const exceededBudgets = data.filter(budget => budget.exceeded);
      if (exceededBudgets.length > 0) {
        const message = `You have exceeded your budget for: ${exceededBudgets.map(b => b.category).join(', ')}.`;
        sendNotification(message).catch((error) => console.warn('Could not show budget notification:', error));
      }

      setBudgets(data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    fetchBudgets();
  }, [fetchBudgets]));

  const handleDeleteBudget = async (id) => {
    try {
      const token = await AsyncStorage.getItem('token');
      const response = await fetch(`${API_BASE}/${id}`, {
        method: 'DELETE',
        headers: { 'x-access-token': token },
      });

      if (response.ok) {
        setBudgets((current) => current.filter((budget) => budget.id !== id));
      } else {
        Alert.alert('Error', 'Failed to delete budget.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while deleting the budget.');
    }
  };

  const toggleEditMode = (budget) => {
    setEditedBudget(budget);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (id) => {
    if (!editedBudget.category || !editedBudget.monthly_limit) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('token');
      const formData = new URLSearchParams();
      formData.append('category', editedBudget.category);
      formData.append('monthly_limit', editedBudget.monthly_limit);

      const response = await fetch(`${API_BASE}/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-access-token': token,
        },
        body: formData.toString(),
      });

      if (response.ok) {
        await fetchBudgets();
        setEditedBudget({ category: '', monthly_limit: '' });
        setShowEditModal(false);
      } else {
        Alert.alert('Error', 'Failed to edit budget.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while editing the budget.');
    }
  };

  const handleAddBudget = async () => {
    if (!newBudget.category || !newBudget.monthly_limit) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('token');
      const formData = new URLSearchParams();
      formData.append('category', newBudget.category);
      formData.append('monthly_limit', newBudget.monthly_limit);

      const response = await fetch(API_BASE, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-access-token': token,
        },
        body: formData.toString(),
      });

      if (response.ok) {
        await fetchBudgets(); // reload so the "used" amount worked out by the server shows
        setNewBudget({ category: '', monthly_limit: '' });
        setShowInputBudget(false);
      } else {
        Alert.alert('Error', 'Failed to add budget.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while adding the budget.');
    }
  };

  return (
    <RecordsPage
      title="Budgets"
      description="Set monthly limits and see how much is left to spend."
      action="Add budget"
      onAdd={() => setShowInputBudget(true)}
      records={budgets}
      loading={loading}
      failed={failed}
      onRetry={fetchBudgets}
      empty={{ icon: 'pie-chart', title: 'No budgets yet', detail: 'Set a monthly limit for a spending category.' }}
      renderItem={({ item }) => (
        <BudgetItem item={item} onDelete={() => handleDeleteBudget(item.id)} onEdit={() => toggleEditMode(item)} />
      )}
    >
      {showInputBudget && (
        <BudgetForm
          title="Add budget"
          values={newBudget}
          categories={categories}
          onChange={setNewBudget}
          onSubmit={handleAddBudget}
          onCancel={() => setShowInputBudget(false)}
        />
      )}

      {showEditModal && (
        <BudgetForm
          title="Edit budget"
          values={editedBudget}
          categories={categories}
          onChange={setEditedBudget}
          onSubmit={() => handleSaveEdit(editedBudget.id)}
          onCancel={() => setShowEditModal(false)}
        />
      )}
    </RecordsPage>
  );
};

export default BudgetTracking;
