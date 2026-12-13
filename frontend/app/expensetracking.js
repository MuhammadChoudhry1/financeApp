import React, { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordsPage } from '../ui/Records';
import { readTransactions } from '../ui/financeData';
import ExpenseForm from './components/Expenses/ExpenseForm';
import ExpenseItem from './components/Expenses/ExpenseItem';

const ExpenseTracking = () => {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [newExpense, setNewExpense] = useState({ description: '', amount: '', category: '' });
  const [editedExpense, setEditedExpense] = useState({ description: '', amount: '', category: '' });
  const [categories] = useState(['Food', 'Groceries', 'Dining', 'Transport', 'Entertainment', 'Utilities', 'Investments', 'Uncategorized']);
  const [showInputExpense, setShowInputExpense] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const router = useRouter();
  const { add } = useLocalSearchParams();

  useEffect(() => {
    if (add === '1') {
      setShowInputExpense(true);
      router.setParams({ add: '' });
    }
  }, [add, router]);

  const API_BASE = 'http://localhost:5000/api/v1.0/expenses';

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const token = await AsyncStorage.getItem('token');
      setExpenses(await readTransactions(token, 'expenses'));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    fetchExpenses();
  }, [fetchExpenses]));

  const handleDeleteExpense = async (id) => {
    try {
      const token = await AsyncStorage.getItem('token');
      const response = await fetch(`${API_BASE}/${id}`, {
        method: 'DELETE',
        headers: { 'x-access-token': token }, 
      });

      if (response.ok) {
        setExpenses((current) => current.filter((expense) => expense.id !== id));
      } else {
        Alert.alert('Error', 'Failed to delete expense.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while deleting the expense.');
    }
  };

  const toggleEditMode = (expense) => {
    setEditedExpense(expense);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (id) => {
    if (!editedExpense.description || !editedExpense.amount || !editedExpense.category) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('token'); 
      const formData = new URLSearchParams();
      formData.append('description', editedExpense.description);
      formData.append('amount', editedExpense.amount.toString());
      formData.append('category', editedExpense.category);

      const response = await fetch(`${API_BASE}/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-access-token': token,
        },
        body: formData.toString(),
      });

      if (response.ok) {
        await fetchExpenses();
        setEditedExpense({ description: '', amount: '', category: '' });
        setShowEditModal(false);
      } else {
        Alert.alert('Error', 'Failed to edit expense.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while editing the expense.');
    }
  };

  const handleAddExpense = async () => {
    if (!newExpense.description || !newExpense.amount || !newExpense.category) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('token'); 
      const formData = new URLSearchParams();
      formData.append('description', newExpense.description);
      formData.append('amount', newExpense.amount);
      formData.append('category', newExpense.category);

      const response = await fetch(API_BASE, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'x-access-token': token,
        },
        body: formData.toString(),
      });

      if (response.ok) {
        await fetchExpenses();
        setNewExpense({ description: '', amount: '', category: '' });
        setShowInputExpense(false);
      } else {
        Alert.alert('Error', 'Failed to add expense.');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while adding the expense.');
    }
  };

  return (
    <RecordsPage
      title="Expenses"
      description="Record purchases and keep track of what you spend."
      action="Add expense"
      onAdd={() => setShowInputExpense(true)}
      records={expenses}
      loading={loading}
      failed={failed}
      onRetry={fetchExpenses}
      filterBy="category"
      empty={{ icon: 'credit-card', title: 'No expenses yet', detail: 'Add an expense to start tracking your spending.' }}
      renderItem={({ item }) => (
        <ExpenseItem item={item} onDelete={() => handleDeleteExpense(item.id)} onEdit={() => toggleEditMode(item)} />
      )}
    >
      {showInputExpense && (
        <ExpenseForm
          title="Add expense"
          values={newExpense}
          onChange={setNewExpense}
          onSubmit={handleAddExpense}
          onCancel={() => setShowInputExpense(false)}
          categories={categories}
        />
      )}

      {showEditModal && (
        <ExpenseForm
          title="Edit expense"
          values={editedExpense}
          onChange={setEditedExpense}
          onSubmit={() => handleSaveEdit(editedExpense.id)}
          onCancel={() => setShowEditModal(false)}
          categories={categories}
        />
      )}
    </RecordsPage>
  );
};

export default ExpenseTracking;
